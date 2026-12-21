"use client";

import { PaginationBar } from "@/components/shared/pagination-bar";
import { useClientPaging, usePaging } from "@/hooks/use-page-size";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileSpreadsheet, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FilterChips, ListToolbar, ViewTabs } from "@/components/shared/list-controls";
import { SearchInput } from "@/components/shared/search-input";
import { useDebounced } from "@/hooks/use-debounced";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyCard, ErrorBanner, LoadingBlock, PageHeading, ReloadButton, shortDate, useApiData } from "@/components/billing/shared";
import { formatKwd } from "@/lib/billing";
import { formatBalances, formatMoney } from "@/lib/supplier-billing";
import { BillStatusBadge } from "./bill-detail";

const VIEWS = [
  { value: "suppliers", label: "By supplier" },
  { value: "bills", label: "Bills" },
];

const BILL_STATES = [
  { value: "open", label: "Unpaid" },
  { value: "overdue", label: "Overdue" },
  { value: "paid", label: "Paid" },
  { value: "all", label: "All" },
];

/** What we owe and what we paid: balances per supplier, and the bills behind them. */
export function SupplierBillsPage({ base }) {
  const [view, setView] = useState("suppliers");
  const [state, setState] = useState("open");
  const [searchInput, setSearchInput] = useState("");
  const search = useDebounced(searchInput.trim());

  const exportParams = new URLSearchParams();
  if (view === "bills") {
    if (state !== "all") exportParams.set("state", state);
    if (search) exportParams.set("search", search);
  }

  return (
    <div className="space-y-6">
      <PageHeading
        title="Supplier bills"
        description="What we owe each supplier and what we've paid. Enter the supplier's invoice, link the deliveries it covers, then record payments against it."
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <a href={`/api/supplier-bills/export?${exportParams}`} download>
                <FileSpreadsheet className="h-4 w-4" /> Export Excel
              </a>
            </Button>
            <Button asChild size="sm">
              <Link href={`${base}/supplier-bills/new`}>
                <Plus className="h-4 w-4" /> Enter bill
              </Link>
            </Button>
          </>
        }
      />

      <ViewTabs value={view} onChange={setView} options={VIEWS} label="Supplier bills view" />

      {view === "suppliers" ? (
        <SupplierBalances base={base} />
      ) : (
        <div className="space-y-4">
          <ListToolbar>
            <FilterChips value={state} onChange={setState} options={BILL_STATES} label="Bill status" />
            <SearchInput value={searchInput} onChange={setSearchInput} placeholder="Search bills by supplier or invoice #…" label="Search supplier bills" />
          </ListToolbar>
          <BillsTable base={base} state={state} search={search} />
        </div>
      )}
    </div>
  );
}

function SupplierBalances({ base }) {
  const router = useRouter();
  const { data, error, loading, reload } = useApiData("/supplier-bills/balances");
  const allSuppliers = data?.suppliers ?? [];
  const { rows: suppliers, bar } = useClientPaging(allSuppliers);
  const totals = data?.totals;

  return (
    <div className="space-y-3">
      {totals && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <Stat label="Total we owe" value={formatBalances(totals.owed)} tone="text-primary" />
          <Stat label="Overdue" value={formatBalances(totals.overdue)} tone={Object.values(totals.overdue).some((v) => v > 0) ? "text-destructive" : undefined} />
          <Stat label="Received, not billed yet" value={`${totals.unbilledCount} deliver${totals.unbilledCount === 1 ? "y" : "ies"} · ${formatKwd(totals.unbilledValueKwd)}`} />
        </div>
      )}
      <div className="flex justify-end">
        <ReloadButton onClick={reload} loading={loading} />
      </div>
      <ErrorBanner message={error} />
      {loading && !data ? (
        <LoadingBlock text="Loading balances…" />
      ) : allSuppliers.length === 0 ? (
        <EmptyCard text="Nothing owed and no unbilled deliveries. Receive stock, then enter the supplier's invoice here." />
      ) : (
        <div className="rounded-lg border bg-card overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Supplier</TableHead>
                <TableHead className="text-right">We owe</TableHead>
                <TableHead className="text-right">Overdue</TableHead>
                <TableHead className="text-right">Unpaid bills</TableHead>
                <TableHead className="text-right">Not billed yet</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {suppliers.map((s) => (
                <TableRow key={s.supplierId} className="cursor-pointer" onClick={() => router.push(`${base}/supplier-bills/new?supplierId=${s.supplierId}`)}>
                  <TableCell className="font-medium">{s.name}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatBalances(s.owed)}</TableCell>
                  <TableCell className="text-right tabular-nums text-destructive">{formatBalances(s.overdue)}</TableCell>
                  <TableCell className="text-right tabular-nums">{s.openBills || "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {s.unbilledCount ? `${s.unbilledCount} · ${formatKwd(s.unbilledValueKwd)}` : "—"}
                  </TableCell>
                  <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                    <Button asChild variant="outline" size="sm">
                      <Link href={`${base}/supplier-bills/new?supplierId=${s.supplierId}`}>
                        <Plus className="h-4 w-4" /> Enter bill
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

function Stat({ label, value, tone }) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <p className="text-caption">{label}</p>
      <p className={`mt-1 text-lg font-semibold tabular-nums ${tone ?? ""}`}>{value}</p>
    </div>
  );
}

function BillsTable({ base, state, search }) {
  const router = useRouter();
  const params = new URLSearchParams();
  if (state !== "all") params.set("state", state);
  if (search) params.set("search", search);
  const { page, setPage, pageSize, setPageSize } = usePaging(`${state}|${search}`);
  params.set("page", page);
  params.set("pageSize", pageSize);
  const { data, error, loading, reload } = useApiData(`/supplier-bills?${params}`);
  const bills = data?.bills ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {pagination?.total ?? 0} bill{pagination?.total === 1 ? "" : "s"}
        </p>
        <ReloadButton onClick={reload} loading={loading} />
      </div>
      <ErrorBanner message={error} />
      {loading && !data ? (
        <LoadingBlock text="Loading bills…" />
      ) : bills.length === 0 ? (
        <EmptyCard text={search ? "No bills match your search." : "No bills here."} />
      ) : (
        <div className="rounded-lg border bg-card overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Supplier</TableHead>
                <TableHead>Invoice no.</TableHead>
                <TableHead>Dated</TableHead>
                <TableHead>Due</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Balance</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {bills.map((b) => (
                <TableRow key={b.id} className="cursor-pointer" onClick={() => router.push(`${base}/supplier-bills/${b.id}`)}>
                  <TableCell className="max-w-56 truncate font-medium">{b.supplier.name}</TableCell>
                  <TableCell>
                    <Link href={`${base}/supplier-bills/${b.id}`} onClick={(e) => e.stopPropagation()} className="hover:underline">
                      {b.billNo}
                    </Link>
                  </TableCell>
                  <TableCell>{shortDate(b.billDate)}</TableCell>
                  <TableCell>{shortDate(b.dueDate)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMoney(b.total, b.currency)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMoney(Number(b.total) - Number(b.amountPaid), b.currency)}</TableCell>
                  <TableCell>
                    <BillStatusBadge bill={b} />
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
