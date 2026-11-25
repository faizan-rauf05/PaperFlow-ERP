"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, FileDown, Loader2, Receipt, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ProofPhotosInput } from "@/components/inventory/proof-photos-input";
import api, { getApiErrorMessage } from "@/lib/api/client";
import { formatKwd, formatQty } from "@/lib/billing";
import { bagSizeLabel } from "@/lib/order-labels";
import { businessDateString } from "@/lib/business-time";
import { markDeliveredSchema } from "@/lib/validations/billing";
import { validateForm } from "@/lib/validations/form-utils";
import {
  CancelWithReasonDialog,
  DeliveryStatusBadge,
  Detail,
  ErrorBanner,
  InvoiceStatusBadge,
  LoadingBlock,
  PageHeading,
  PhotoThumbs,
  shortDate,
  useApiData,
} from "./shared";

/**
 * One delivery note. `canEdit`: may deliver/cancel it. `billingBase`: the
 * dashboard path for invoice links (roles that see invoices). `canInvoice`:
 * may issue its invoice.
 */
export function DeliveryNoteDetail({ id, base, canEdit, billingBase, canInvoice }) {
  const { data, error, loading, reload } = useApiData(`/deliveries/${id}`);
  const [delivering, setDelivering] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const note = data?.deliveryNote;

  if (loading && !note) return <LoadingBlock text="Loading delivery note…" />;
  if (!note) return <ErrorBanner message={error || "Delivery note not found"} />;

  const totalBags = note.lines.reduce((s, l) => s + Number(l.bags), 0);
  const totalCartons = note.lines.reduce((s, l) => s + (l.cartons || 0), 0);
  const activeInvoice = note.invoices?.find((i) => i.status === "ISSUED");

  return (
    <div className="space-y-6 max-w-5xl">
      <Button asChild variant="ghost" size="sm">
        <Link href={`${base}/deliveries`}>
          <ArrowLeft className="h-4 w-4" /> Deliveries
        </Link>
      </Button>

      <PageHeading
        title={
          <span className="flex flex-wrap items-center gap-2">
            {note.deliveryNo} <DeliveryStatusBadge status={note.status} />
          </span>
        }
        description={`Order ${note.order.orderNo} · ${note.order.customer?.name ?? ""}`}
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <a href={`/api/deliveries/${note.id}/pdf`} target="_blank" rel="noreferrer">
                <FileDown className="h-4 w-4" /> Print / PDF
              </a>
            </Button>
            {canEdit && note.status === "PENDING" && (
              <Button size="sm" onClick={() => setDelivering(true)}>
                <CheckCircle2 className="h-4 w-4" /> Mark delivered
              </Button>
            )}
            {canInvoice && note.status === "DELIVERED" && !note.invoiced && (
              <Button asChild size="sm">
                <Link href={`${billingBase}/invoices/new?deliveryNoteId=${note.id}`}>
                  <Receipt className="h-4 w-4" /> Create invoice
                </Link>
              </Button>
            )}
            {canEdit && note.status !== "CANCELLED" && !note.invoiced && (
              <Button variant="outline" size="sm" onClick={() => setCancelling(true)}>
                <XCircle className="h-4 w-4" /> Cancel note
              </Button>
            )}
          </>
        }
      />

      <ErrorBanner message={error} />

      <div className="grid gap-4 rounded-lg border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Detail label="Customer">
          {note.order.customer?.name}
          {note.order.customer?.address && <p className="text-caption">{note.order.customer.address}</p>}
        </Detail>
        <Detail label="Created">
          {shortDate(note.createdAt)} {note.createdBy?.name && `· ${note.createdBy.name}`}
        </Detail>
        <Detail label="Driver / vehicle">{[note.driverName, note.vehicleNo].filter(Boolean).join(" · ")}</Detail>
        {note.status === "DELIVERED" && (
          <Detail label="Delivered">
            {shortDate(note.deliveredAt)} · received by {note.receivedByName}
          </Detail>
        )}
        {note.status === "CANCELLED" && <Detail label="Cancelled">{note.cancelReason}</Detail>}
        {note.notes && <Detail label="Notes">{note.notes}</Detail>}
      </div>

      <div className="rounded-lg border bg-card overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Line</TableHead>
              <TableHead className="text-right">Bags</TableHead>
              <TableHead className="text-right">Cartons</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {note.lines.map((l) => (
              <TableRow key={l.id}>
                <TableCell>
                  Line {l.orderLine.lineNo} · {bagSizeLabel(l.orderLine)}
                  <span className="text-caption">
                    {" "}
                    · {l.orderLine.withHandle ? "with handle" : "no handle"} ·{" "}
                    {l.orderLine.colorCount > 0 ? `${l.orderLine.colorCount} colors` : "plain"}
                  </span>
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatQty(l.bags)}</TableCell>
                <TableCell className="text-right tabular-nums">{l.cartons ?? "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell>Total</TableCell>
              <TableCell className="text-right tabular-nums">{formatQty(totalBags)}</TableCell>
              <TableCell className="text-right tabular-nums">{totalCartons || "—"}</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </div>

      {Array.isArray(note.proofUrls) && note.proofUrls.length > 0 && (
        <div className="space-y-2">
          <p className="text-section-heading">Signed copy</p>
          <PhotoThumbs urls={note.proofUrls} alt="Signed delivery note" />
        </div>
      )}

      {billingBase && note.invoices?.length > 0 && (
        <div className="space-y-2">
          <p className="text-section-heading">Invoice</p>
          <ul className="divide-y rounded-lg border bg-card">
            {note.invoices.map((inv) => (
              <li key={inv.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <Link href={`${billingBase}/invoices/${inv.id}`} className="font-medium hover:underline">
                  {inv.invoiceNo}
                </Link>
                <span className="text-sm tabular-nums">{formatKwd(inv.total)}</span>
                <InvoiceStatusBadge invoice={inv} />
              </li>
            ))}
          </ul>
          {!activeInvoice && note.status === "DELIVERED" && (
            <p className="text-caption">The earlier invoice was cancelled; this note can be invoiced again.</p>
          )}
        </div>
      )}

      <MarkDeliveredDialog open={delivering} onOpenChange={setDelivering} noteId={note.id} onDone={reload} />
      <CancelWithReasonDialog
        open={cancelling}
        onOpenChange={setCancelling}
        title={`Cancel ${note.deliveryNo}?`}
        description="Its bags become available for another delivery note."
        url={`/deliveries/${note.id}/cancel`}
        confirmLabel="Cancel note"
        onDone={() => {
          toast.success("Delivery note cancelled");
          reload();
        }}
      />
    </div>
  );
}

function MarkDeliveredDialog({ open, onOpenChange, noteId, onDone }) {
  const today = businessDateString();
  const [form, setForm] = useState({ deliveredOn: today, receivedByName: "", proofUrls: [] });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  async function submit() {
    const result = validateForm(markDeliveredSchema, form);
    if (!result.success) {
      setErrors(result.errors);
      return;
    }
    if (form.deliveredOn > today) {
      setErrors({ deliveredOn: "The delivery date can't be in the future" });
      return;
    }
    setSaving(true);
    try {
      await api.post(`/deliveries/${noteId}/deliver`, form);
      toast.success("Marked as delivered");
      onOpenChange(false);
      onDone();
    } catch (e) {
      toast.error(getApiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  const set = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !saving && onOpenChange(v)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Mark delivered</DialogTitle>
          <DialogDescription>Record who received the goods. Finance is told it's ready to invoice.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <FormField label="Delivery date" required error={errors.deliveredOn}>
            <Input type="date" max={today} value={form.deliveredOn} onChange={(e) => set("deliveredOn", e.target.value)} />
          </FormField>
          <FormField label="Received by" required error={errors.receivedByName}>
            <Input
              value={form.receivedByName}
              maxLength={100}
              onChange={(e) => set("receivedByName", e.target.value)}
              placeholder="Name of the person who signed"
            />
          </FormField>
          <FormField label="Signed copy (photos)" hint="Optional. Photos of the signed delivery note.">
            <ProofPhotosInput value={form.proofUrls} onChange={(urls) => set("proofUrls", urls)} disabled={saving} />
          </FormField>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Mark delivered
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
