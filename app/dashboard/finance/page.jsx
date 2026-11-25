import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getRoleDashboard } from "@/lib/roleAccess";
import { formatBusinessDate, formatBusinessTime, getBusinessPeriods, greetingForHour } from "@/lib/business-time";
import { RefreshButton } from "@/components/dashboard/refresh-button";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { FinanceDashboardContent } from "./_components/finance-dashboard-content";

export const metadata = { title: "Finance Dashboard" };

/** Finance overview: server-rendered, loaded on open and on Refresh only. */
export default async function FinanceDashboardPage() {
  const session = await auth();
  const role = session?.user?.role;
  if (role !== "FINANCE" && role !== "ADMIN") redirect(role ? getRoleDashboard(role) : "/login");

  const now = new Date();
  const firstName = session.user.name?.trim().split(/\s+/)[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-page-title">
            {greetingForHour(getBusinessPeriods(now).hour)}
            {firstName ? `, ${firstName}` : ""}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {formatBusinessDate(now)} · Updated {formatBusinessTime(now)} · Invoices and payments
          </p>
        </div>
        <RefreshButton />
      </div>
      <Suspense fallback={<DashboardSkeleton />}>
        <FinanceDashboardContent />
      </Suspense>
    </div>
  );
}
