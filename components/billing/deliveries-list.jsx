"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  const [search, setSearch] = useState("");

  const params = new URLSearchParams();
  if (tab !== "ALL") params.set("status", tab);
  if (search) params.set("search", search);
  const { data, error, loading, reload } = useApiData(`/deliveries?${params}`);
  const notes = data?.deliveryNotes ?? [];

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

      <div className="flex flex-wrap items-center gap-3">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            {TABS.map((t) => (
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
            placeholder="Note, order or customer…"
            className="pl-8"
            aria-label="Search delivery notes"
          />
        </form>
      </div>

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
    </div>
  );
}
