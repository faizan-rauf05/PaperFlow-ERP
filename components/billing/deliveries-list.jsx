"use client";

import { PaginationBar } from "@/components/shared/pagination-bar";
import { usePaging } from "@/hooks/use-page-size";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FilterChips, ListToolbar } from "@/components/shared/list-controls";
import { SearchInput } from "@/components/shared/search-input";
import { useDebounced } from "@/hooks/use-debounced";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatQty } from "@/lib/billing";
import {
  DeliveryStatusBadge,
  EmptyCard,
  ErrorBanner,
  LoadingBlock,
  PageHeading,
  ReloadButton,
  shortDate,
  useApiData,
} from "./shared";

const TABS = [
  { value: "PENDING", label: "Out for delivery" },
  { value: "DELIVERED", label: "Delivered" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "ALL", label: "All" },
];

/** Delivery notes for one role's dashboard. `base` = that dashboard's path. */
export function DeliveriesList({ base, canEdit }) {
  const router = useRouter();
  const [tab, setTab] = useState("PENDING");
  const [searchInput, setSearchInput] = useState("");
  const search = useDebounced(searchInput.trim());

  const params = new URLSearchParams();
  if (tab !== "ALL") params.set("status", tab);
  if (search) params.set("search", search);
  const { page, setPage, pageSize, setPageSize } = usePaging(`${tab}|${search}`);
  params.set("page", page);
  params.set("pageSize", pageSize);
  const { data, error, loading, reload } = useApiData(`/deliveries?${params}`);
  const notes = data?.deliveryNotes ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      <PageHeading
        title="Deliveries"
        description="Delivery notes for packed order lines. An order can be delivered in several trips."
        actions={
          <>
            <ReloadButton onClick={reload} loading={loading} />
            {canEdit && (
              <Button asChild size="sm">
                <Link href={`${base}/deliveries/new`}>
                  <Plus className="h-4 w-4" /> New delivery note
                </Link>
              </Button>
            )}
          </>
        }
      />

      <ListToolbar>
        <FilterChips value={tab} onChange={setTab} options={TABS} label="Delivery status" />
        <SearchInput value={searchInput} onChange={setSearchInput} placeholder="Search deliveries by note #, order # or customer…" label="Search deliveries" />
      </ListToolbar>

      <ErrorBanner message={error} />

      {loading && !data ? (
        <LoadingBlock text="Loading delivery notes…" />
      ) : notes.length === 0 ? (
        <EmptyCard text={search ? "No delivery notes match your search." : "No delivery notes here yet."} />
      ) : (
        <div className="rounded-lg border bg-card overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Delivery note</TableHead>
                <TableHead>Order</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead className="text-right">Bags</TableHead>
                <TableHead className="text-right">Cartons</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Delivered</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {notes.map((n) => (
                <TableRow
                  key={n.id}
                  className="cursor-pointer"
                  onClick={() => router.push(`${base}/deliveries/${n.id}`)}
                >
                  <TableCell className="font-medium">
                    <Link href={`${base}/deliveries/${n.id}`} onClick={(e) => e.stopPropagation()} className="hover:underline">
                      {n.deliveryNo}
                    </Link>
                  </TableCell>
                  <TableCell>{n.order.orderNo}</TableCell>
                  <TableCell className="max-w-48 truncate">{n.order.customer?.name}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatQty(n.totalBags)}</TableCell>
                  <TableCell className="text-right tabular-nums">{n.totalCartons || "—"}</TableCell>
                  <TableCell>{shortDate(n.createdAt)}</TableCell>
                  <TableCell>{n.deliveredAt ? `${shortDate(n.deliveredAt)} · ${n.receivedByName}` : "—"}</TableCell>
                  <TableCell>
                    <DeliveryStatusBadge status={n.status} />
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
