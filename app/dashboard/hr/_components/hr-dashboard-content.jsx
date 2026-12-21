import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatBusinessShortDate } from "@/lib/business-time";
import { EXPIRY_WARNING_DAYS } from "@/lib/employees";
import { getHrDashboard } from "@/lib/services/employee.service";
import { RefreshButton } from "@/components/dashboard/refresh-button";
import { cn } from "@/lib/utils";
import { toneClass } from "@/lib/status-tones";

const EMPLOYEES_HREF = "/dashboard/hr/employees";

function StatTile({ label, value, note }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <p className="text-caption">{label}</p>
        <p className="mt-1 text-3xl font-semibold tabular-nums">{value}</p>
        {note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}
      </CardContent>
    </Card>
  );
}

function expiryLabel(daysLeft) {
  if (daysLeft < 0) return `Expired ${Math.abs(daysLeft)} day${daysLeft === -1 ? "" : "s"} ago`;
  if (daysLeft === 0) return "Expires today";
  return `In ${daysLeft} day${daysLeft === 1 ? "" : "s"}`;
}

/** Loads the HR figures and renders everything below the page header. */
export async function HrDashboardContent() {
  let data;
  try {
    data = await getHrDashboard();
  } catch (error) {
    console.error("HR dashboard failed to load:", error);
    return (
      <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4">
        <p className="text-sm font-medium text-destructive">The dashboard couldn&apos;t be loaded.</p>
        <RefreshButton label="Try again" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Active employees" value={data.active} note={data.onLeave ? `${data.onLeave} more on leave` : undefined} />
        <StatTile label="Joined this month" value={data.joinedThisMonth} />
        <StatTile label="Former employees" value={data.former} note="Resigned or terminated" />
        <StatTile label="Without portal access" value={data.withoutPortal} note="Working, but can't sign in" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Documents to renew</CardTitle>
            <p className="text-sm text-muted-foreground">
              Civil ID, passport or residency that has expired or expires within {EXPIRY_WARNING_DAYS} days.
            </p>
          </CardHeader>
          <CardContent>
            {data.expiries.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Nothing needs renewing right now.</p>
            ) : (
              <ul className="divide-y">
                {data.expiries.map((x) => (
                  <li key={`${x.employeeId}-${x.document}`}>
                    <Link
                      href={`${EMPLOYEES_HREF}/${x.employeeId}`}
                      className="flex items-center justify-between gap-3 py-3 hover:bg-muted/40 -mx-2 px-2 rounded-md"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{x.fullName}</p>
                        <p className="text-xs text-muted-foreground">
                          {x.employeeNo} · {x.document} · {formatBusinessShortDate(new Date(`${x.date}T00:00:00Z`))}
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className={cn(
                          x.daysLeft < 0
                            ? toneClass("danger")
                            : toneClass("attention"),
                        )}
                      >
                        {expiryLabel(x.daysLeft)}
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">By department</CardTitle>
          </CardHeader>
          <CardContent>
            {data.departments.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No employees yet.</p>
            ) : (
              <ul className="space-y-2">
                {data.departments.map((d) => (
                  <li key={d.department} className="flex items-center justify-between text-sm">
                    <span>{d.department}</span>
                    <span className="tabular-nums font-medium">{d.count}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
