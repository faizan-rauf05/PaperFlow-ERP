import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { auth } from "@/lib/auth";
import { getRoleDashboard } from "@/lib/roleAccess";
import { formatBusinessDate, formatBusinessTime } from "@/lib/business-time";
import { resolveRange, rangeForClient } from "@/lib/dashboard-range";
import { Button } from "@/components/ui/button";
import { RefreshButton } from "@/components/dashboard/refresh-button";
import { RangeFilter } from "@/components/dashboard/range-filter";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { SalesDashboardContent } from "./_components/sales-dashboard-content";

export const metadata = { title: "Sales Dashboard" };

/** The salesperson's overview for the chosen time window (this month unless changed). */
export default async function SalesDashboardPage({ searchParams }) {
  const session = await auth();
  const role = session?.user?.role;
  if (role !== "SALES") redirect(role ? getRoleDashboard(role) : "/login");

  const now = new Date();
  const range = resolveRange(await searchParams, now);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
        <div>
          <h1 className="text-page-title">Sales Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {formatBusinessDate(now)} · Updated {formatBusinessTime(now)} · Showing {range.label.toLowerCase()}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <RangeFilter key={`${range.key}-${range.fromDate}-${range.toDate}`} range={rangeForClient(range)} />
          <RefreshButton />
          <Button asChild>
            <Link href="/dashboard/sales/orders/new">
              <Plus className="h-4 w-4" /> New Order Proposal
            </Link>
          </Button>
        </div>
      </div>
      <Suspense key={`${range.key}-${range.fromDate}-${range.toDate}`} fallback={<DashboardSkeleton />}>
        <SalesDashboardContent user={{ id: session.user.id, name: session.user.name }} range={range} />
      </Suspense>
    </div>
  );
}
