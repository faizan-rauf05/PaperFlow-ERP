"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Receipt, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatKwd, formatQty } from "@/lib/billing";
import {
  EmptyCard,
  ErrorBanner,
  InvoiceStatusBadge,
  LoadingBlock,
  PageHeading,
  ReloadButton,
  shortDate,
  useApiData,
} from "./shared";

const INVOICE_TABS = [
  { value: "open", label: "Unpaid" },
  { value: "overdue", label: "Overdue" },
  { value: "paid", label: "Paid" },
  { value: "cancelled", label: "Cancelled" },
  { value: "all", label: "All" },
];

/**
 * Invoices for one role's dashboard. With `canEdit` there's also a
 * "Ready to invoice" tab: delivered notes without an invoice.
 */
export function InvoicesList({ base, canEdit }) {
  const searchParams = useSearchParams();
  const tabs = canEdit ? [{ value: "ready", label: "Ready to invoice" }, ...INVOICE_TABS] : INVOICE_TABS;
  const initialTab = tabs.some((t) => t.value === searchParams.get("tab")) ? searchParams.get("tab") : canEdit ? "ready" : "open";
  const [tab, setTab] = useState(initialTab);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="flex-wrap h-auto">
            {tabs.map((t) => (
              <TabsTrigger key={t.value} value={t.value}>
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <form
          className="relative ml-auto w-full sm:w-72"
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(searchInput.trim());
          }}
        >
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onBlur={() => setSearch(searchInput.trim())}
            placeholder="Invoice, order or customer…"
            className="pl-8"
            aria-label="Search invoices"
          />
        </form>
      </div>

      {tab === "ready" ? (
        <ReadyToInvoice base={base} search={search} />
      ) : (
        <InvoiceTable base={base} state={tab} search={search} />
      )}
    </div>
  );
}

/** Page wrapper with the heading, for the role routes. */
export function InvoicesPage({ base, canEdit }) {
  return (
    <div className="space-y-6">
      <PageHeading
        title="Invoices"
        description="One invoice per delivered note, due on delivery. Record payments from the invoice."
      />
      <InvoicesList base={base} canEdit={canEdit} />
    </div>
  );
}

function InvoiceTable({ base, state, search }) {
  const router = useRouter();
  const params = new URLSearchParams();
  if (state !== "all") params.set("state", state);
  if (search) params.set("search", search);
  const { data, error, loading, reload } = useApiData(`/invoices?${params}`);
  const invoices = data?.invoices ?? [];
  const outstanding = invoices
    .filter((i) => i.status === "ISSUED")
    .reduce((sum, i) => sum + Number(i.total) - Number(i.amountPaid), 0);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {invoices.length} invoice{invoices.length === 1 ? "" : "s"}
          {outstanding > 0 && (
            <>
              {" "}
              · <span className="font-medium text-foreground">{formatKwd(outstanding)}</span> outstanding
            </>
          )}
        </p>
        <ReloadButton onClick={reload} loading={loading} />
      </div>
      <ErrorBanner message={error} />
      {loading && !data ? (
        <LoadingBlock text="Loading invoices…" />
      ) : invoices.length === 0 ? (
        <EmptyCard text={search ? "No invoices match your search." : "No invoices here."} />
      ) : (
        <div className="rounded-lg border bg-card overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice</TableHead>
                <TableHead>Order</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Issued</TableHead>
                <TableHead>Due</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Balance</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.map((inv) => (
                <TableRow key={inv.id} className="cursor-pointer" onClick={() => router.push(`${base}/invoices/${inv.id}`)}>
                  <TableCell className="font-medium">
                    <Link href={`${base}/invoices/${inv.id}`} onClick={(e) => e.stopPropagation()} className="hover:underline">
                      {inv.invoiceNo}
                    </Link>
                  </TableCell>
                  <TableCell>{inv.order.orderNo}</TableCell>
                  <TableCell className="max-w-48 truncate">{inv.customer?.name}</TableCell>
                  <TableCell>{shortDate(inv.issueDate)}</TableCell>
                  <TableCell>{shortDate(inv.dueDate)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatKwd(inv.total)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {inv.status === "CANCELLED" ? "—" : formatKwd(Number(inv.total) - Number(inv.amountPaid))}
                  </TableCell>
                  <TableCell>
                    <InvoiceStatusBadge invoice={inv} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

function ReadyToInvoice({ base, search }) {
  const params = new URLSearchParams({ toInvoice: "1" });
  if (search) params.set("search", search);
  const { data, error, loading, reload } = useApiData(`/deliveries?${params}`);
  const notes = data?.deliveryNotes ?? [];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">Delivered notes that don&apos;t have an invoice yet.</p>
        <ReloadButton onClick={reload} loading={loading} />
      </div>
      <ErrorBanner message={error} />
      {loading && !data ? (
        <LoadingBlock text="Loading delivered notes…" />
      ) : notes.length === 0 ? (
        <EmptyCard text="Every delivered note has been invoiced." />
      ) : (
        <div className="rounded-lg border bg-card overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Delivery note</TableHead>
                <TableHead>Order</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead className="text-right">Bags</TableHead>
                <TableHead>Delivered</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {notes.map((n) => (
                <TableRow key={n.id}>
                  <TableCell className="font-medium">
                    <Link href={`${base}/deliveries/${n.id}`} className="hover:underline">
                      {n.deliveryNo}
                    </Link>
                  </TableCell>
                  <TableCell>{n.order.orderNo}</TableCell>
                  <TableCell className="max-w-48 truncate">{n.order.customer?.name}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatQty(n.totalBags)}</TableCell>
                  <TableCell>{shortDate(n.deliveredAt)}</TableCell>
                  <TableCell className="text-right">
                    <Button asChild size="sm">
                      <Link href={`${base}/invoices/new?deliveryNoteId=${n.id}`}>
                        <Receipt className="h-4 w-4" /> Create invoice
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
