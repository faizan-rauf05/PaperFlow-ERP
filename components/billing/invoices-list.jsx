"use client";

import { PaginationBar } from "@/components/shared/pagination-bar";
import { useClientPaging, usePaging } from "@/hooks/use-page-size";
import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FilterChips, ListToolbar, ViewTabs } from "@/components/shared/list-controls";
import { SearchInput } from "@/components/shared/search-input";
import { useDebounced } from "@/hooks/use-debounced";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatKwd } from "@/lib/billing";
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

const INVOICE_STATES = [
  { value: "open", label: "Unpaid" },
  { value: "overdue", label: "Overdue" },
  { value: "paid", label: "Paid" },
  { value: "void", label: "Void" },
  { value: "all", label: "All" },
];

const VIEWS = [
  { value: "ready", label: "To invoice" },
  { value: "invoices", label: "Invoices" },
];

/**
 * Invoices for one role's dashboard. With `canEdit` there's also a
 * "To invoice" view: approved orders that have no invoice yet.
 * `?tab=` opens a view or an invoice state (ready, open, overdue, paid, void, all).
 */
export function InvoicesList({ base, canEdit }) {
  const searchParams = useSearchParams();
  const linked = searchParams.get("tab");
  const linkedState = INVOICE_STATES.some((t) => t.value === linked) ? linked : null;
  const [view, setView] = useState(canEdit && (linked === "ready" || !linkedState) ? "ready" : "invoices");
  const [state, setState] = useState(linkedState ?? "open");
  const [searchInput, setSearchInput] = useState("");
  const search = useDebounced(searchInput.trim());

  return (
    <div className="space-y-4">
      {canEdit && <ViewTabs value={view} onChange={setView} options={VIEWS} label="Invoices view" />}
      <ListToolbar>
        {view === "invoices" && <FilterChips value={state} onChange={setState} options={INVOICE_STATES} label="Invoice status" />}
        <SearchInput
          value={searchInput}
          onChange={setSearchInput}
          placeholder={view === "ready" ? "Search orders by order # or customer…" : "Search invoices by invoice #, order # or customer…"}
          label={view === "ready" ? "Search orders to invoice" : "Search invoices"}
        />
      </ListToolbar>

      {view === "ready" ? (
        <OrdersToInvoice base={base} search={search} />
      ) : (
        <InvoiceTable base={base} state={state} search={search} />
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
        description="Issued from an approved order, due on issue. Record payments from the invoice, and void it if the goods are never delivered."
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
  const { page, setPage, pageSize, setPageSize } = usePaging(`${state}|${search}`);
  params.set("page", page);
  params.set("pageSize", pageSize);
  const { data, error, loading, reload } = useApiData(`/invoices?${params}`);
  const invoices = data?.invoices ?? [];
  const pagination = data?.pagination;
  const outstanding = data?.outstanding ?? 0;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {pagination?.total ?? 0} invoice{pagination?.total === 1 ? "" : "s"}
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
                    {inv.status === "VOID" ? "—" : formatKwd(Number(inv.total) - Number(inv.amountPaid))}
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
      {pagination && <PaginationBar {...pagination} loading={loading} onPage={setPage} onPageSize={setPageSize} />}
    </div>
  );
}

function OrdersToInvoice({ base, search }) {
  const params = new URLSearchParams();
  if (search) params.set("search", search);
  const { data, error, loading, reload } = useApiData(`/invoices/invoiceable-orders?${params}`);
  const { rows: orders, bar } = useClientPaging(data?.orders ?? [], search);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">Orders the customer has approved that don&apos;t have an invoice yet.</p>
        <ReloadButton onClick={reload} loading={loading} />
      </div>
      <ErrorBanner message={error} />
      {loading && !data ? (
        <LoadingBlock text="Loading orders…" />
      ) : (data?.orders ?? []).length === 0 ? (
        <EmptyCard text={search ? "No orders match your search." : "Every approved order has an invoice."} />
      ) : (
        <div className="rounded-lg border bg-card overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Approved total</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((o) => (
                <TableRow key={o.id}>
                  <TableCell className="font-medium">{o.orderNo}</TableCell>
                  <TableCell className="max-w-48 truncate">{o.customer?.name}</TableCell>
                  <TableCell>{shortDate(o.createdAt)}</TableCell>
                  <TableCell className="text-right tabular-nums">{o.amount == null ? "—" : formatKwd(o.amount)}</TableCell>
                  <TableCell className="text-right">
                    <Button asChild size="sm">
                      <Link href={`${base}/invoices/new?orderId=${o.id}`}>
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
      <PaginationBar {...bar} />
    </div>
  );
}
