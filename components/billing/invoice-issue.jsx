"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/ui/form-field";
import { SearchableSelect } from "@/components/ui/searchable-select";
import api, { getApiErrorMessage } from "@/lib/api/client";
import { formatKwd } from "@/lib/billing";
import { Detail, ErrorBanner, LoadingBlock, PageHeading, useApiData } from "./shared";
import { InvoiceLinesTable } from "./invoice-lines-table";

/** Choose an approved order, check the invoice it will get, then issue it. */
export function InvoiceIssue({ base }) {
  const router = useRouter();
  const presetOrderId = useSearchParams().get("orderId") ?? "";
  const [orderId, setOrderId] = useState(presetOrderId);
  const orders = useApiData("/invoices/invoiceable-orders");
  const preview = useApiData(orderId ? `/invoices/preview?orderId=${orderId}` : null);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const draft = preview.data?.draft;

  async function issue() {
    setSaving(true);
    try {
      const { data: res } = await api.post("/invoices", { orderId, notes });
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
        <Link href={`${base}/invoices`}>
          <ArrowLeft className="h-4 w-4" /> Invoices
        </Link>
      </Button>
      <PageHeading
        title="Create invoice"
        description="Every line of the approved order, at the approved price. Check it, then issue. An issued invoice can't be edited: void it and issue a new one if something changes."
      />

      <ErrorBanner message={orders.error} />
      <FormField label="Order" required className="max-w-md" hint="Orders the customer has approved and that have no active invoice.">
        <SearchableSelect
          value={orderId}
          onValueChange={(id) => {
            setOrderId(id);
            setNotes("");
          }}
          options={(orders.data?.orders ?? []).map((o) => ({
            value: o.id,
            label: `${o.orderNo} · ${o.customer?.name ?? ""} · ${formatKwd(o.amount)}`,
          }))}
          placeholder={orders.loading ? "Loading orders…" : "Select an order…"}
          searchPlaceholder="Search order or customer…"
        />
      </FormField>

      {!orderId ? null : preview.loading ? (
        <LoadingBlock text="Preparing the invoice…" />
      ) : !draft ? (
        <ErrorBanner message={preview.error || "This order can't be invoiced."} />
      ) : (
        <>
          <div className="grid gap-4 rounded-lg border bg-card p-4 sm:grid-cols-3">
            <Detail label="Customer">{draft.customer?.name}</Detail>
            <Detail label="Order">{draft.orderNo}</Detail>
            <Detail label="Due">On issue</Detail>
          </div>

          <InvoiceLinesTable lines={draft.lines} subtotal={draft.subtotal} total={draft.total} />

          <FormField label="Notes" hint="Optional. Printed on the invoice.">
            <Textarea value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} />
          </FormField>

          <div className="flex justify-end gap-2">
            <Button asChild variant="outline">
              <Link href={`${base}/invoices`}>Cancel</Link>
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
