"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormField } from "@/components/ui/form-field";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ProofPhotosInput } from "@/components/inventory/proof-photos-input";
import { EmptyCard, ErrorBanner, LoadingBlock, PageHeading, shortDate, useApiData } from "@/components/billing/shared";
import api, { getApiErrorMessage } from "@/lib/api/client";
import { formatKwd } from "@/lib/billing";
import { formatQuantity } from "@/lib/material-catalog";
import { BILL_CURRENCIES } from "@/lib/supplier-billing";
import { businessDateString } from "@/lib/business-time";
import { supplierBillSchema } from "@/lib/validations/supplier-bill";
import { validateForm } from "@/lib/validations/form-utils";

const blank = (supplierId = "") => ({
  supplierId,
  billNo: "",
  billDate: businessDateString(),
  dueDate: "",
  currency: "KWD",
  total: "",
  receiptIds: [],
  notes: "",
  attachmentUrls: [],
});

const ymd = (iso) => (iso ? String(iso).slice(0, 10) : "");

/**
 * Enter (or correct) a supplier's invoice: its number, date, total and
 * currency, and which deliveries it covers. `billId` set = editing.
 */
export function BillForm({ base, billId }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isEdit = Boolean(billId);
  const existing = useApiData(isEdit ? `/supplier-bills/${billId}` : null);
  const suppliers = useApiData("/suppliers");
  const [form, setForm] = useState(() => blank(searchParams.get("supplierId") || ""));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(!isEdit);

  useEffect(() => {
    const bill = existing.data?.bill;
    if (!isEdit || !bill || loaded) return;
    setForm({
      supplierId: bill.supplierId,
      billNo: bill.billNo,
      billDate: ymd(bill.billDate),
      dueDate: ymd(bill.dueDate),
      currency: bill.currency,
      total: String(Number(bill.total)),
      receiptIds: bill.receipts.map((r) => r.id),
      notes: bill.notes || "",
      attachmentUrls: Array.isArray(bill.attachmentUrls) ? bill.attachmentUrls : [],
    });
    setLoaded(true);
  }, [existing.data, isEdit, loaded]);

  const receiptsUrl = form.supplierId
    ? `/supplier-bills/billable-receipts?supplierId=${form.supplierId}${isEdit ? `&billId=${billId}` : ""}`
    : null;
  const billable = useApiData(receiptsUrl);
  const receipts = billable.data?.receipts ?? [];
  const selected = useMemo(() => new Set(form.receiptIds), [form.receiptIds]);
  const receivedValueKwd = receipts.filter((r) => selected.has(r.id)).reduce((sum, r) => sum + Number(r.totalCostKwd), 0);

  const set = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  function toggleReceipt(receipt, checked) {
    setForm((f) => {
      const ids = new Set(f.receiptIds);
      if (checked) ids.add(receipt.id);
      else ids.delete(receipt.id);
      // A bill is in the currency its deliveries were priced in, until the user says otherwise.
      const currency = checked && f.receiptIds.length === 0 && !f.total ? receipt.costCurrency : f.currency;
      return { ...f, receiptIds: [...ids], currency };
    });
  }

  /** Tick the deliveries whose paperwork carries this invoice number. */
  function selectMatchingInvoice() {
    const no = form.billNo.trim().toLowerCase();
    if (!no) return;
    const matches = receipts.filter((r) => r.supplierInvoiceNo?.trim().toLowerCase() === no).map((r) => r.id);
    if (matches.length) setForm((f) => ({ ...f, receiptIds: [...new Set([...f.receiptIds, ...matches])] }));
  }

  async function submit() {
    const result = validateForm(supplierBillSchema, form);
    if (!result.success) {
      setErrors(result.errors);
      return;
    }
    setSaving(true);
    try {
      const { data } = isEdit ? await api.put(`/supplier-bills/${billId}`, form) : await api.post("/supplier-bills", form);
      toast.success(isEdit ? "Bill updated" : "Bill entered");
      router.push(`${base}/supplier-bills/${data.bill.id}`);
    } catch (e) {
      const message = getApiErrorMessage(e);
      toast.error(message);
      if (/already has a bill/i.test(message)) setErrors((prev) => ({ ...prev, billNo: message }));
    } finally {
      setSaving(false);
    }
  }

  if (isEdit && !loaded) return existing.error ? <ErrorBanner message={existing.error} /> : <LoadingBlock text="Loading bill…" />;
  const supplierList = suppliers.data?.suppliers ?? [];

  return (
    <div className="space-y-6 max-w-4xl">
      <Button asChild variant="ghost" size="sm">
        <Link href={isEdit ? `${base}/supplier-bills/${billId}` : `${base}/supplier-bills`}>
          <ArrowLeft className="h-4 w-4" /> {isEdit ? "Bill" : "Supplier bills"}
        </Link>
      </Button>
      <PageHeading
        title={isEdit ? "Edit supplier bill" : "Enter supplier bill"}
        description="Copy the supplier's invoice as printed: its number, dates, total and currency. Then tick the deliveries it covers."
      />
      <ErrorBanner message={suppliers.error} />

      <div className="grid gap-4 rounded-lg border bg-card p-4 sm:grid-cols-2">
        <FormField label="Supplier" required error={errors.supplierId}>
          <Select
            value={form.supplierId}
            disabled={isEdit}
            onValueChange={(v) => setForm((f) => ({ ...f, supplierId: v, receiptIds: [] }))}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Choose…" />
            </SelectTrigger>
            <SelectContent>
              {supplierList.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        <FormField label="Supplier invoice no." required error={errors.billNo}>
          <Input value={form.billNo} maxLength={60} onChange={(e) => set("billNo", e.target.value)} onBlur={selectMatchingInvoice} />
        </FormField>
        <FormField label="Invoice date" required error={errors.billDate}>
          <Input type="date" value={form.billDate} onChange={(e) => set("billDate", e.target.value)} />
        </FormField>
        <FormField label="Due date" error={errors.dueDate} hint="Optional. Leave blank if payable on demand.">
          <Input type="date" value={form.dueDate} onChange={(e) => set("dueDate", e.target.value)} />
        </FormField>
        <FormField label="Currency" required error={errors.currency}>
          <Select value={form.currency} onValueChange={(v) => set("currency", v)}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {BILL_CURRENCIES.map((c) => (
                <SelectItem key={c.value} value={c.value}>
                  {c.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        <FormField label="Invoice total" required error={errors.total} hint="As printed on the supplier's invoice, in the currency above.">
          <Input type="number" inputMode="decimal" step="0.001" min="0" value={form.total} onChange={(e) => set("total", e.target.value)} />
        </FormField>
        <FormField label="Notes" error={errors.notes} className="sm:col-span-2">
          <Textarea value={form.notes} maxLength={500} onChange={(e) => set("notes", e.target.value)} />
        </FormField>
        <FormField label="Invoice scan / photos" className="sm:col-span-2" hint="Optional.">
          <ProofPhotosInput value={form.attachmentUrls} onChange={(urls) => set("attachmentUrls", urls)} disabled={saving} />
        </FormField>
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-section-heading">Deliveries on this bill</h2>
          {form.receiptIds.length > 0 && (
            <p className="text-sm text-muted-foreground">
              {form.receiptIds.length} selected · received value{" "}
              <span className="font-medium text-foreground tabular-nums">{formatKwd(receivedValueKwd)}</span>
            </p>
          )}
        </div>
        {!form.supplierId ? (
          <EmptyCard text="Choose the supplier to see its deliveries." />
        ) : billable.loading && !billable.data ? (
          <LoadingBlock text="Loading deliveries…" />
        ) : receipts.length === 0 ? (
          <EmptyCard text="This supplier has no unbilled deliveries. You can still save the bill without any." />
        ) : (
          <div className="rounded-lg border bg-card overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10" />
                  <TableHead>Received</TableHead>
                  <TableHead>Item</TableHead>
                  <TableHead className="text-right">Quantity</TableHead>
                  <TableHead>Supplier invoice</TableHead>
                  <TableHead className="text-right">Value</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {receipts.map((r) => (
                  <TableRow key={r.id} className="cursor-pointer" onClick={() => toggleReceipt(r, !selected.has(r.id))}>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <Checkbox checked={selected.has(r.id)} onCheckedChange={(v) => toggleReceipt(r, v === true)} aria-label="Include delivery" />
                    </TableCell>
                    <TableCell>{shortDate(r.receivedAt)}</TableCell>
                    <TableCell className="max-w-64 truncate">{r.material.name}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatQuantity(r.quantity, r.material.unit)}</TableCell>
                    <TableCell>{r.supplierInvoiceNo || "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatKwd(r.totalCostKwd)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={() => router.back()} disabled={saving}>
          Cancel
        </Button>
        <Button onClick={submit} disabled={saving}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          {isEdit ? "Save changes" : "Save bill"}
        </Button>
      </div>
    </div>
  );
}
