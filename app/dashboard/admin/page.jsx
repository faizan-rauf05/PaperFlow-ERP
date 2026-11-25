import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getRoleDashboard } from "@/lib/roleAccess";
import { getBusinessPeriods, greetingForHour, formatBusinessDate, formatBusinessTime } from "@/lib/business-time";
import { RefreshButton } from "@/components/dashboard/refresh-button";
import { DashboardContent } from "./_components/dashboard-content";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";

export const metadata = { title: "Admin Dashboard" };

/**
 * Admin overview. Rendered on the server: the header shows at once and the
 * figures stream in behind a skeleton. Nothing polls — the data is loaded
 * when the page opens and again only when someone presses Refresh.
 */
export default async function AdminDashboardPage() {
  const session = await auth();
  const role = session?.user?.role;
  if (role !== "ADMIN") redirect(role ? getRoleDashboard(role) : "/login");

  const now = new Date();
  const { hour } = getBusinessPeriods(now);
  const firstName = session.user.name?.trim().split(/\s+/)[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-page-title">
            {greetingForHour(hour)}
            {firstName ? `, ${firstName}` : ""}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {formatBusinessDate(now)} · Updated {formatBusinessTime(now)} · Here&apos;s your factory overview
          </p>
        </div>
        <RefreshButton />
      </div>

      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardContent />
      </Suspense>
    </div>
  );
}
