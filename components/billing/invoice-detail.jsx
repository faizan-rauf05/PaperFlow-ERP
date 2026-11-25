"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Banknote, FileDown, Loader2, Trash2, XCircle } from "lucide-react";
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

/** One invoice with its payments. `canEdit`: may record/delete payments and cancel. */
export function InvoiceDetail({ id, base, canEdit, deliveriesBase }) {
  const { data, error, loading, reload } = useApiData(`/invoices/${id}`);
  const [paying, setPaying] = useState(false);
  const [cancelling, setCancelling] = useState(false);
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
            {canEdit && isIssued && invoice.payments.length === 0 && (
              <Button variant="outline" size="sm" onClick={() => setCancelling(true)}>
                <XCircle className="h-4 w-4" /> Cancel invoice
              </Button>
            )}
          </>
        }
      />

      <ErrorBanner message={error} />

      <div className="grid gap-4 rounded-lg border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Detail label="Issued">
          {shortDate(invoice.issueDate)} {invoice.createdBy?.name && `· ${invoice.createdBy.name}`}
        </Detail>
        <Detail label="Due">{shortDate(invoice.dueDate)} (on delivery)</Detail>
        <Detail label="Delivery note">
          {deliveriesBase ? (
            <Link href={`${deliveriesBase}/deliveries/${invoice.deliveryNote.id}`} className="hover:underline">
              {invoice.deliveryNote.deliveryNo}
            </Link>
          ) : (
            invoice.deliveryNote.deliveryNo
          )}{" "}
          · received by {invoice.deliveryNote.receivedByName}
        </Detail>
        <Detail label="Sales rep">{invoice.order.salesRepUser?.name}</Detail>
        {invoice.status === "CANCELLED" && <Detail label="Cancelled">{invoice.cancelReason}</Detail>}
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
            open={cancelling}
            onOpenChange={setCancelling}
            title={`Cancel ${invoice.invoiceNo}?`}
            description="The delivery note can then be invoiced again. The number isn't reused."
            url={`/invoices/${invoice.id}/cancel`}
            confirmLabel="Cancel invoice"
            onDone={() => {
              toast.success("Invoice cancelled");
              reload();
            }}
          />
          <DeletePaymentDialog invoiceId={invoice.id} payment={removing} onClose={() => setRemoving(null)} onDone={reload} />
        </>
      )}
    </div>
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
