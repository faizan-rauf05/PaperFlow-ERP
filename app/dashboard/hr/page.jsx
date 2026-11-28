import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getRoleDashboard } from "@/lib/roleAccess";
import { getBusinessPeriods, greetingForHour, formatBusinessDate, formatBusinessTime } from "@/lib/business-time";
import { RefreshButton } from "@/components/dashboard/refresh-button";
import { HrDashboardContent } from "./_components/hr-dashboard-content";

export const metadata = { title: "HR Dashboard" };

/**
 * HR overview, rendered on the server. Nothing polls — the figures load when
 * the page opens and again only when someone presses Refresh.
 */
export default async function HrDashboardPage() {
  const session = await auth();
  const role = session?.user?.role;
  if (role !== "HR") redirect(role ? getRoleDashboard(role) : "/login");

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
            {formatBusinessDate(now)} · Updated {formatBusinessTime(now)} · Here&apos;s your people overview
          </p>
        </div>
        <RefreshButton />
      </div>
      <HrDashboardContent />
    </div>
  );
}
