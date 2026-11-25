"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/ui/form-field";
import api, { getApiErrorMessage } from "@/lib/api/client";
import { Detail, ErrorBanner, LoadingBlock, PageHeading, shortDate, useApiData } from "./shared";
import { InvoiceLinesTable } from "./invoice-lines-table";

/** Preview of the invoice a delivered note will get, then issue it. */
export function InvoiceIssue({ base }) {
  const router = useRouter();
  const deliveryNoteId = useSearchParams().get("deliveryNoteId");
  const { data, error, loading } = useApiData(deliveryNoteId ? `/invoices/preview?deliveryNoteId=${deliveryNoteId}` : null);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const draft = data?.draft;

  async function issue() {
    setSaving(true);
    try {
      const { data: res } = await api.post("/invoices", { deliveryNoteId, notes });
      toast.success(`${res.invoice.invoiceNo} issued`);
      router.push(`${base}/invoices/${res.invoice.id}`);
    } catch (e) {
      toast.error(getApiErrorMessage(e));
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <Button asChild variant="ghost" size="sm">
        <Link href={`${base}/invoices?tab=ready`}>
          <ArrowLeft className="h-4 w-4" /> Ready to invoice
        </Link>
      </Button>
      <PageHeading
        title="Create invoice"
        description="Delivered bags at the order's unit prices. Check it, then issue: issued lines can't be edited (cancel and re-issue instead)."
      />

      {!deliveryNoteId ? (
        <ErrorBanner message="Choose a delivery note from Ready to invoice." />
      ) : loading ? (
        <LoadingBlock text="Preparing the invoice…" />
      ) : !draft ? (
        <ErrorBanner message={error || "This delivery note can't be invoiced."} />
      ) : (
        <>
          <div className="grid gap-4 rounded-lg border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
            <Detail label="Customer">{draft.customer?.name}</Detail>
            <Detail label="Order">{draft.orderNo}</Detail>
            <Detail label="Delivery note">
              {draft.deliveryNote.deliveryNo} · {shortDate(draft.deliveryNote.deliveredAt)}
            </Detail>
            <Detail label="Due">{shortDate(draft.dueDate)} (on delivery)</Detail>
          </div>

          <InvoiceLinesTable lines={draft.lines} subtotal={draft.subtotal} total={draft.total} />

          <FormField label="Notes" hint="Optional. Printed on the invoice.">
            <Textarea value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} />
          </FormField>

          <div className="flex justify-end gap-2">
            <Button asChild variant="outline">
              <Link href={`${base}/invoices?tab=ready`}>Cancel</Link>
            </Button>
            <Button onClick={issue} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Issue invoice
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
