"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Banknote, FileDown, Loader2, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ProofPhotosInput } from "@/components/inventory/proof-photos-input";
import { Detail, ErrorBanner, LoadingBlock, PageHeading, PhotoThumbs, shortDate, useApiData } from "@/components/billing/shared";
import api, { getApiErrorMessage } from "@/lib/api/client";
import { PAYMENT_METHODS, PAYMENT_METHOD_LABELS, formatKwd } from "@/lib/billing";
import { businessDateString, getBusinessPeriods } from "@/lib/business-time";
import { formatQuantity } from "@/lib/material-catalog";
import { BILL_STATUS_META, billDisplayStatus, formatMoney } from "@/lib/supplier-billing";
import { paymentSchema } from "@/lib/validations/billing";
import { validateForm } from "@/lib/validations/form-utils";

export function BillStatusBadge({ bill }) {
  const meta = BILL_STATUS_META[billDisplayStatus(bill, getBusinessPeriods().todayStart)];
  return (
    <Badge variant="outline" className={meta.className}>
      {meta.label}
    </Badge>
  );
}

/** One supplier bill with its deliveries and payments. */
export function BillDetail({ id, base }) {
  const router = useRouter();
  const { data, error, loading, reload } = useApiData(`/supplier-bills/${id}`);
  const [paying, setPaying] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [removing, setRemoving] = useState(null);
  const bill = data?.bill;

  if (loading && !bill) return <LoadingBlock text="Loading bill…" />;
  if (!bill) return <ErrorBanner message={error || "Bill not found"} />;

  const balance = Number(bill.total) - Number(bill.amountPaid);
  const money = (n) => formatMoney(n, bill.currency);
  const receivedValueKwd = bill.receipts.reduce((sum, r) => sum + Number(r.totalCostKwd), 0);

  return (
    <div className="space-y-6 max-w-5xl">
      <Button asChild variant="ghost" size="sm">
        <Link href={`${base}/supplier-bills`}>
          <ArrowLeft className="h-4 w-4" /> Supplier bills
        </Link>
      </Button>

      <PageHeading
        title={
          <span className="flex flex-wrap items-center gap-2">
            {bill.supplier.name} · {bill.billNo} <BillStatusBadge bill={bill} />
          </span>
        }
        description={`Invoice dated ${shortDate(bill.billDate)}${bill.dueDate ? ` · due ${shortDate(bill.dueDate)}` : ""}`}
        actions={
          <>
            {balance > 0 && (
              <Button size="sm" onClick={() => setPaying(true)}>
                <Banknote className="h-4 w-4" /> Record payment
              </Button>
            )}
            <Button asChild variant="outline" size="sm">
              <Link href={`${base}/supplier-bills/${bill.id}/edit`}>
                <Pencil className="h-4 w-4" /> Edit
              </Link>
            </Button>
            {bill.payments.length === 0 && (
              <Button variant="outline" size="sm" className="text-destructive" onClick={() => setDeleting(true)}>
                <Trash2 className="h-4 w-4" /> Delete
              </Button>
            )}
          </>
        }
      />

      <ErrorBanner message={error} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Invoice total" value={money(bill.total)} />
        <Stat label="Paid" value={money(bill.amountPaid)} />
        <Stat label="Still owed" value={money(balance)} tone={balance > 0 ? "text-primary" : undefined} />
        <Stat label="Received value" value={formatKwd(receivedValueKwd)} hint="Deliveries on this bill, at their entered cost" />
      </div>

      <div className="grid gap-4 rounded-lg border bg-card p-4 sm:grid-cols-2 lg:grid-cols-3">
        <Detail label="Supplier">{bill.supplier.name}</Detail>
        <Detail label="Entered by">{bill.createdBy?.name}</Detail>
        <Detail label="Currency">{bill.currency}</Detail>
        {bill.notes && <Detail label="Notes">{bill.notes}</Detail>}
        {Array.isArray(bill.attachmentUrls) && bill.attachmentUrls.length > 0 && (
          <Detail label="Invoice scan">
            <PhotoThumbs urls={bill.attachmentUrls} alt="Supplier invoice" />
          </Detail>
        )}
      </div>

      <section className="space-y-3">
        <h2 className="text-section-heading">Deliveries</h2>
        {bill.receipts.length === 0 ? (
          <p className="rounded-lg border bg-card px-4 py-6 text-center text-sm text-muted-foreground">No deliveries are linked to this bill. Use Edit to link them.</p>
        ) : (
          <div className="rounded-lg border bg-card overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Received</TableHead>
                  <TableHead>Item</TableHead>
                  <TableHead className="text-right">Quantity</TableHead>
                  <TableHead>Supplier invoice</TableHead>
                  <TableHead className="text-right">Value</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {bill.receipts.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>{shortDate(r.receivedAt)}</TableCell>
                    <TableCell className="max-w-64 truncate">{r.material.name}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatQuantity(r.quantity, r.material.unit)}</TableCell>
                    <TableCell>{r.supplierInvoiceNo || "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatKwd(r.totalCostKwd)}</TableCell>
                    <TableCell className="text-right">
                      <Button asChild variant="ghost" size="icon-sm" title="Goods received note (PDF)">
                        <a href={`/api/inventory/receipts/${r.id}/grn`} target="_blank" rel="noreferrer">
                          <FileDown className="h-4 w-4" />
                        </a>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-section-heading">Payments</h2>
        {bill.payments.length === 0 ? (
          <p className="rounded-lg border bg-card px-4 py-6 text-center text-sm text-muted-foreground">Nothing paid yet.</p>
        ) : (
          <div className="rounded-lg border bg-card overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>Recorded by</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {bill.payments.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>{shortDate(p.paidAt)}</TableCell>
                    <TableCell>{PAYMENT_METHOD_LABELS[p.method]}</TableCell>
                    <TableCell className="whitespace-normal">
                      {p.reference || "—"}
                      {p.notes && <p className="text-caption">{p.notes}</p>}
                      {Array.isArray(p.proofUrls) && p.proofUrls.length > 0 && (
                        <div className="mt-1">
                          <PhotoThumbs urls={p.proofUrls} alt="Payment proof" />
                        </div>
                      )}
                    </TableCell>
                    <TableCell>{p.recordedBy?.name || "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">{money(p.amount)}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" aria-label="Delete payment" onClick={() => setRemoving(p)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <PaymentDialog open={paying} onOpenChange={setPaying} bill={bill} balance={balance} onDone={reload} />
      <DeletePaymentDialog bill={bill} payment={removing} onClose={() => setRemoving(null)} onDone={reload} />
      <DeleteBillDialog
        open={deleting}
        onOpenChange={setDeleting}
        bill={bill}
        onDone={() => router.push(`${base}/supplier-bills`)}
      />
    </div>
  );
}

function Stat({ label, value, tone, hint }) {
  return (
    <div className="rounded-lg border bg-card p-3" title={hint}>
      <p className="text-caption">{label}</p>
      <p className={`mt-1 text-lg font-semibold tabular-nums ${tone ?? ""}`}>{value}</p>
    </div>
  );
}

function PaymentDialog({ open, onOpenChange, bill, balance, onDone }) {
  const today = businessDateString();
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  // Fresh form each time it opens, pre-filled with the full balance.
  useEffect(() => {
    if (open) {
      setForm({ amount: balance.toFixed(3), method: "", paidOn: today, reference: "", notes: "", proofUrls: [] });
      setErrors({});
    }
  }, [open, balance, today]);

  const set = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  async function submit() {
    const result = validateForm(paymentSchema, form);
    const extra = {};
    if (result.success && result.data.amount > balance + 1e-9) extra.amount = `The balance is ${formatMoney(balance, bill.currency)}`;
    if (form.paidOn > today) extra.paidOn = "The payment date can't be in the future";
    if (!result.success || Object.keys(extra).length) {
      setErrors({ ...(result.success ? {} : result.errors), ...extra });
      return;
    }
    setSaving(true);
    try {
      await api.post(`/supplier-bills/${bill.id}/payments`, form);
      toast.success("Payment recorded");
      onOpenChange(false);
      onDone();
    } catch (e) {
      toast.error(getApiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  if (!form) return null;
  return (
    <Dialog open={open} onOpenChange={(v) => !saving && onOpenChange(v)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record payment to {bill.supplier.name}</DialogTitle>
          <DialogDescription>
            {bill.billNo} · still owed {formatMoney(balance, bill.currency)}. Partial payments are fine.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label={`Amount (${bill.currency})`} required error={errors.amount}>
            <Input type="number" inputMode="decimal" step="0.001" min="0" value={form.amount} onChange={(e) => set("amount", e.target.value)} />
          </FormField>
          <FormField label="Date" required error={errors.paidOn}>
            <Input type="date" max={today} value={form.paidOn} onChange={(e) => set("paidOn", e.target.value)} />
          </FormField>
          <FormField label="Method" required error={errors.method}>
            <Select value={form.method} onValueChange={(v) => set("method", v)}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Choose…" />
              </SelectTrigger>
              <SelectContent>
                {PAYMENT_METHODS.map((m) => (
                  <SelectItem key={m.value} value={m.value}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
          <FormField label="Reference" error={errors.reference} hint="Cheque no. or transfer reference">
            <Input value={form.reference} maxLength={100} onChange={(e) => set("reference", e.target.value)} />
          </FormField>
          <FormField label="Notes" error={errors.notes} className="sm:col-span-2">
            <Textarea value={form.notes} maxLength={500} onChange={(e) => set("notes", e.target.value)} />
          </FormField>
          <FormField label="Proof (photos)" className="sm:col-span-2" hint="Optional. Cheque, receipt or transfer slip.">
            <ProofPhotosInput value={form.proofUrls} onChange={(urls) => set("proofUrls", urls)} disabled={saving} />
          </FormField>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Record payment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DeletePaymentDialog({ bill, payment, onClose, onDone }) {
  const [saving, setSaving] = useState(false);

  async function confirm(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.delete(`/supplier-bills/${bill.id}/payments/${payment.id}`);
      toast.success("Payment deleted");
      onClose();
      onDone();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <AlertDialog open={Boolean(payment)} onOpenChange={(v) => !v && !saving && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this payment?</AlertDialogTitle>
          <AlertDialogDescription>
            {payment && `${formatMoney(payment.amount, bill.currency)} (${PAYMENT_METHOD_LABELS[payment.method]}) on ${shortDate(payment.paidAt)}. `}
            Only for a payment recorded by mistake. The deletion is kept in the audit log.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={saving}>Keep it</AlertDialogCancel>
          <AlertDialogAction onClick={confirm} disabled={saving} className="bg-destructive text-white hover:bg-destructive/90">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Delete payment
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function DeleteBillDialog({ open, onOpenChange, bill, onDone }) {
  const [saving, setSaving] = useState(false);

  async function confirm(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.delete(`/supplier-bills/${bill.id}`);
      toast.success("Bill deleted");
      onDone();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
      setSaving(false);
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={(v) => !saving && onOpenChange(v)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete bill {bill.billNo}?</AlertDialogTitle>
          <AlertDialogDescription>
            Only for a bill entered by mistake. Its deliveries go back to &quot;not billed&quot;. The deletion is kept in the audit log.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={saving}>Keep it</AlertDialogCancel>
          <AlertDialogAction onClick={confirm} disabled={saving} className="bg-destructive text-white hover:bg-destructive/90">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Delete bill
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
