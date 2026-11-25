"use client";

import Link from "next/link";
import { FileDown, Plus, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatKwd, formatQty } from "@/lib/billing";
import { DeliveryStatusBadge, InvoiceStatusBadge, shortDate, useApiData } from "./shared";

/** Order statuses from which delivery/billing can exist. */
const SHOWN_FROM = ["AWAITING_MATERIALS", "READY_FOR_WORK", "PICKED", "IN_PROGRESS", "RUNNING", "COMPLETED"];

/**
 * An order's delivery notes and invoices, for the order dialogs. With a
 * `base` (that role's dashboard path) entries link to their pages;
 * without one (Sales) they open the PDF. Loads once when shown.
 */
export function OrderBillingSummary({ order, base, canCreateDelivery = false }) {
  if (!SHOWN_FROM.includes(order?.status)) return null;
  return <Summary orderId={order.id} base={base} canCreateDelivery={canCreateDelivery} />;
}

function Summary({ orderId, base, canCreateDelivery }) {
  const { data, error, loading } = useApiData(`/orders/${orderId}/billing`);
  const notes = data?.deliveryNotes ?? [];
  const invoices = data?.invoices ?? [];
  const live = invoices.filter((i) => i.status === "ISSUED");
  const balance = live.reduce((s, i) => s + Number(i.total) - Number(i.amountPaid), 0);

  return (
    <section className="space-y-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Truck className="h-4 w-4 text-muted-foreground" /> Delivery &amp; payment
        </h3>
        {canCreateDelivery && base && (
          <Button asChild size="sm" variant="outline">
            <Link href={`${base}/deliveries/new?orderId=${orderId}`}>
              <Plus className="h-4 w-4" /> Delivery note
            </Link>
          </Button>
        )}
      </div>

      {loading && !data ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : notes.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing delivered yet.</p>
      ) : (
        <>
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
          {invoices.length > 0 && (
            <>
              <ul className="divide-y border-t text-sm">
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
