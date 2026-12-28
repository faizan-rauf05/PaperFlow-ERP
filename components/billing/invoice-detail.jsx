"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Banknote, FileDown, Loader2, Scale, Trash2, XCircle } from "lucide-react";
import { toast } from "sonner";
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
import api, { getApiErrorMessage } from "@/lib/api/client";
import { PAYMENT_METHODS, PAYMENT_METHOD_LABELS, formatKwd } from "@/lib/billing";
import { businessDateString } from "@/lib/business-time";
import { paymentSchema } from "@/lib/validations/billing";
import { validateForm } from "@/lib/validations/form-utils";
import {
  CancelWithReasonDialog,
  Detail,
  ErrorBanner,
  InvoiceStatusBadge,
  LoadingBlock,
  PageHeading,
  PhotoThumbs,
  shortDate,
  useApiData,
} from "./shared";
import { InvoiceLinesTable } from "./invoice-lines-table";

/** One invoice with its payments. `canEdit`: may record/delete payments and void. */
export function InvoiceDetail({ id, base, canEdit }) {
  const { data, error, loading, reload } = useApiData(`/invoices/${id}`);
  const [paying, setPaying] = useState(false);
  const [voiding, setVoiding] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
  const [removing, setRemoving] = useState(null);
  const invoice = data?.invoice;

  if (loading && !invoice) return <LoadingBlock text="Loading invoice…" />;
  if (!invoice) return <ErrorBanner message={error || "Invoice not found"} />;

  const balance = Number(invoice.total) - Number(invoice.amountPaid);
  const isIssued = invoice.status === "ISSUED";

  return (
    <div className="space-y-6 max-w-5xl">
      <Button asChild variant="ghost" size="sm">
        <Link href={`${base}/invoices`}>
          <ArrowLeft className="h-4 w-4" /> Invoices
        </Link>
      </Button>

      <PageHeading
        title={
          <span className="flex flex-wrap items-center gap-2">
            {invoice.invoiceNo} <InvoiceStatusBadge invoice={invoice} />
          </span>
        }
        description={`${invoice.customer?.name ?? ""} · order ${invoice.order.orderNo}`}
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <a href={`/api/invoices/${invoice.id}/pdf`} target="_blank" rel="noreferrer">
                <FileDown className="h-4 w-4" /> Print / PDF
              </a>
            </Button>
            {canEdit && isIssued && balance > 0 && (
              <Button size="sm" onClick={() => setPaying(true)}>
                <Banknote className="h-4 w-4" /> Record payment
              </Button>
            )}
            {canEdit && isIssued && (
              <Button variant="outline" size="sm" onClick={() => setAdjusting(true)}>
                <Scale className="h-4 w-4" /> Adjust to delivered
              </Button>
            )}
            {canEdit && isIssued && invoice.payments.length === 0 && (
              <Button variant="outline" size="sm" onClick={() => setVoiding(true)}>
                <XCircle className="h-4 w-4" /> Void invoice
              </Button>
            )}
          </>
        }
      />

      <ErrorBanner message={error} />

      <div className="grid gap-4 rounded-lg border bg-card p-4 sm:grid-cols-2 lg:grid-cols-3">
        <Detail label="Issued">
          {shortDate(invoice.issueDate)} {invoice.createdBy?.name && `· ${invoice.createdBy.name}`}
        </Detail>
        <Detail label="Due">{shortDate(invoice.dueDate)}</Detail>
        <Detail label="Sales rep">{invoice.order.salesRepUser?.name}</Detail>
        {invoice.status === "VOID" && (
          <Detail label="Voided">
            {shortDate(invoice.voidedAt)} · {invoice.voidReason}
          </Detail>
        )}
        {invoice.notes && <Detail label="Notes">{invoice.notes}</Detail>}
      </div>

      <InvoiceLinesTable lines={invoice.lines} subtotal={invoice.subtotal} total={invoice.total} />

      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-section-heading">Payments</h2>
          <p className="text-sm text-muted-foreground">
            Paid <span className="font-medium text-foreground tabular-nums">{formatKwd(invoice.amountPaid)}</span>
            {isIssued && (
              <>
                {" "}
                · balance <span className="font-medium text-foreground tabular-nums">{formatKwd(balance)}</span>
              </>
            )}
          </p>
        </div>
        {invoice.payments.length === 0 ? (
          <p className="rounded-lg border bg-card px-4 py-6 text-center text-sm text-muted-foreground">No payments recorded yet.</p>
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
                  {canEdit && <TableHead />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoice.payments.map((p) => (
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
                    <TableCell className="text-right tabular-nums">{formatKwd(p.amount)}</TableCell>
                    {canEdit && (
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" aria-label="Delete payment" onClick={() => setRemoving(p)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      {canEdit && (
        <>
          <PaymentDialog open={paying} onOpenChange={setPaying} invoice={invoice} balance={balance} onDone={reload} />
          <CancelWithReasonDialog
            open={voiding}
            onOpenChange={setVoiding}
            title={`Void ${invoice.invoiceNo}?`}
            description="Use this when the order isn't going ahead or the goods won't be delivered. The order can be invoiced again afterwards. The number isn't reused."
            placeholder="Why is this invoice being voided?"
            url={`/invoices/${invoice.id}/void`}
            confirmLabel="Void invoice"
            onDone={() => {
              toast.success("Invoice voided");
              reload();
            }}
          />
          <AdjustDialog open={adjusting} onOpenChange={setAdjusting} invoice={invoice} onDone={reload} />
          <DeletePaymentDialog invoiceId={invoice.id} payment={removing} onClose={() => setRemoving(null)} onDone={reload} />
        </>
      )}
    </div>
  );
}

/**
 * The invoice is issued at the quote price and ordered quantity. Terms allow
 * the final quantity to differ by up to 15%, so this brings it to what was
 * actually delivered (one row per line, at that line's unit price).
 */
function AdjustDialog({ open, onOpenChange, invoice, onDone }) {
  const url = open ? `/invoices/${invoice.id}/adjustment` : null;
  const { data, error, loading } = useApiData(url);
  const [saving, setSaving] = useState(false);
  const preview = data?.adjustment;
  const rows = preview?.rows ?? [];
  const hasChange = rows.some((r) => Number(r.difference) !== 0);

  async function apply() {
    setSaving(true);
    try {
      await api.post(`/invoices/${invoice.id}/adjustment`);
      toast.success("Invoice adjusted to the delivered quantities");
      onOpenChange(false);
      onDone();
    } catch (e) {
      toast.error(getApiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !saving && onOpenChange(v)}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Adjust {invoice.invoiceNo} to the delivered quantities</DialogTitle>
          <DialogDescription>
            Only bags on delivery notes marked delivered count. The unit prices stay as quoted. Doing this again replaces the earlier adjustment.
          </DialogDescription>
        </DialogHeader>
        <ErrorBanner message={error} />
        {loading && !preview ? (
          <LoadingBlock text="Working it out…" />
        ) : (
          preview && (
            <div className="space-y-3">
              {preview.pendingNotes > 0 && (
                <p className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm">
                  {preview.pendingNotes} delivery note{preview.pendingNotes === 1 ? " is" : "s are"} still out for delivery and not counted yet.
                </p>
              )}
              <div className="rounded-lg border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Line</TableHead>
                      <TableHead className="text-right">Ordered</TableHead>
                      <TableHead className="text-right">Delivered</TableHead>
                      <TableHead className="text-right">Difference</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((r) => (
                      <TableRow key={r.orderLineId}>
                        <TableCell>Line {r.lineNo}</TableCell>
                        <TableCell className="text-right tabular-nums">{Number(r.ordered).toLocaleString("en-US")}</TableCell>
                        <TableCell className="text-right tabular-nums">{Number(r.delivered).toLocaleString("en-US")}</TableCell>
                        <TableCell className="text-right tabular-nums">{Number(r.difference).toLocaleString("en-US")}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {Number(r.amount) > 0 ? "+" : Number(r.amount) < 0 ? "−" : ""}
                          {formatKwd(Math.abs(Number(r.amount)))}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <p className="text-sm">
                Total {formatKwd(preview.currentTotal)} → <span className="font-semibold tabular-nums">{formatKwd(preview.newTotal)}</span>
                {Number(preview.amountPaid) > 0 && <span className="text-muted-foreground"> · {formatKwd(preview.amountPaid)} already paid</span>}
              </p>
            </div>
          )
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={apply} disabled={saving || loading || !preview || !hasChange}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {hasChange ? "Adjust invoice" : "Nothing to adjust"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PaymentDialog({ open, onOpenChange, invoice, balance, onDone }) {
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

  function openChange(v) {
    if (!saving) onOpenChange(v);
  }

  const set = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  async function submit() {
    const result = validateForm(paymentSchema, form);
    const extra = {};
    if (result.success && result.data.amount > balance + 1e-9) extra.amount = `The balance is ${formatKwd(balance)}`;
    if (form.paidOn > today) extra.paidOn = "The payment date can't be in the future";
    if (!result.success || Object.keys(extra).length) {
      setErrors({ ...(result.success ? {} : result.errors), ...extra });
      return;
    }
    setSaving(true);
    try {
      await api.post(`/invoices/${invoice.id}/payments`, form);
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
    <Dialog open={open} onOpenChange={openChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record payment</DialogTitle>
          <DialogDescription>
            {invoice.invoiceNo} · balance {formatKwd(balance)}. Partial payments are fine.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Amount (KWD)" required error={errors.amount}>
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
          <FormField label="Reference" error={errors.reference} hint="Cheque no., transfer or K-Net reference">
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

function DeletePaymentDialog({ invoiceId, payment, onClose, onDone }) {
  const [saving, setSaving] = useState(false);

  async function confirm(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.delete(`/invoices/${invoiceId}/payments/${payment.id}`);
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
            {payment && `${formatKwd(payment.amount)} (${PAYMENT_METHOD_LABELS[payment.method]}) on ${shortDate(payment.paidAt)}. `}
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
