"use client";

import Link from "next/link";
import { FileDown, Plus, Receipt, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { INVOICEABLE_ORDER_STATUSES, formatKwd, formatQty } from "@/lib/billing";
import { DeliveryStatusBadge, InvoiceStatusBadge, shortDate, useApiData } from "./shared";

/**
 * An order's invoices and delivery notes, for the order dialogs. With a
 * `base` (that role's dashboard path) entries link to their pages;
 * without one (Sales) they open the PDF. Loads once when shown.
 * `canCreateDelivery` / `canCreateInvoice` add the buttons for roles that may.
 */
export function OrderBillingSummary({ order, base, canCreateDelivery = false, canCreateInvoice = false }) {
  if (!INVOICEABLE_ORDER_STATUSES.includes(order?.status)) return null;
  // Nothing can be delivered before the order goes to production.
  const deliverable = canCreateDelivery && order.status !== "CUSTOMER_APPROVED";
  return <Summary orderId={order.id} base={base} canCreateDelivery={deliverable} canCreateInvoice={canCreateInvoice} />;
}

function Summary({ orderId, base, canCreateDelivery, canCreateInvoice }) {
  const { data, error, loading } = useApiData(`/orders/${orderId}/billing`);
  const notes = data?.deliveryNotes ?? [];
  const invoices = data?.invoices ?? [];
  const live = invoices.filter((i) => i.status === "ISSUED");
  const balance = live.reduce((s, i) => s + Number(i.total) - Number(i.amountPaid), 0);

  return (
    <section className="space-y-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Receipt className="h-4 w-4 text-muted-foreground" /> Invoice &amp; delivery
        </h3>
        <div className="flex flex-wrap gap-2">
          {canCreateInvoice && data?.canInvoice && base && (
            <Button asChild size="sm">
              <Link href={`${base}/invoices/new?orderId=${orderId}`}>
                <Plus className="h-4 w-4" /> Invoice
              </Link>
            </Button>
          )}
          {canCreateDelivery && base && (
            <Button asChild size="sm" variant="outline">
              <Link href={`${base}/deliveries/new?orderId=${orderId}`}>
                <Plus className="h-4 w-4" /> Delivery note
              </Link>
            </Button>
          )}
        </div>
      </div>

      {loading && !data ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : (
        <>
          {invoices.length > 0 && (
            <>
              <ul className="divide-y text-sm">
                {invoices.map((inv) => (
                  <li key={inv.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                    <EntryLink base={base} path={`invoices/${inv.id}`} pdf={`/api/invoices/${inv.id}/pdf`} label={inv.invoiceNo} />
                    <span className="tabular-nums">{formatKwd(inv.total)}</span>
                    <span className="ml-auto">
                      <InvoiceStatusBadge invoice={inv} />
                    </span>
                  </li>
                ))}
              </ul>
              {live.length > 0 && (
                <p className="text-sm">
                  Balance due: <span className="font-semibold tabular-nums">{formatKwd(balance)}</span>
                </p>
              )}
            </>
          )}

          <div className={invoices.length > 0 ? "border-t pt-3" : undefined}>
            <p className="mb-1 flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <Truck className="h-3.5 w-3.5" /> Deliveries
            </p>
            {notes.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing delivered yet.</p>
            ) : (
              <ul className="divide-y text-sm">
                {notes.map((n) => (
                  <li key={n.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                    <EntryLink base={base} path={`deliveries/${n.id}`} pdf={`/api/deliveries/${n.id}/pdf`} label={n.deliveryNo} />
                    <span className="text-muted-foreground tabular-nums">{formatQty(n.totalBags)} bags</span>
                    <span className="text-muted-foreground">{n.deliveredAt ? `delivered ${shortDate(n.deliveredAt)}` : ""}</span>
                    <span className="ml-auto">
                      <DeliveryStatusBadge status={n.status} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  );
}

function EntryLink({ base, path, pdf, label }) {
  return base ? (
    <Link href={`${base}/${path}`} className="font-medium hover:underline">
      {label}
    </Link>
  ) : (
    <a href={pdf} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium hover:underline">
      {label} <FileDown className="h-3.5 w-3.5" />
    </a>
  );
}
