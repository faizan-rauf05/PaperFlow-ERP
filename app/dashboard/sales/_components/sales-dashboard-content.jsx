import Link from "next/link";
import { ChevronRight, Clock, FileText, Send, XCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { RankedBarsCard } from "@/components/dashboard/charts";
import { RefreshButton } from "@/components/dashboard/refresh-button";
import { getSalesDashboard } from "@/lib/services/sales-dashboard.service";
import { formatKWD } from "@/lib/currency";
import { formatBusinessShortDate } from "@/lib/business-time";
import { OrderStatusBadge } from "@/components/shared/status-badge";

function versusText(current, previous, versus) {
  if (!previous) return `None ${versus}`;
  const pct = ((current - previous) / previous) * 100;
  return `${pct > 0 ? "+" : ""}${pct.toFixed(1)}% vs ${versus}`;
}

export async function SalesDashboardContent({ user, range }) {
  let data;
  try {
    data = await getSalesDashboard(user, range);
  } catch (error) {
    console.error("Sales dashboard failed to load:", error);
    return (
      <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4">
        <p className="text-sm font-medium text-destructive">The dashboard couldn&apos;t be loaded.</p>
        <RefreshButton label="Try again" />
      </div>
    );
  }

  const kpis = [
    { label: "Orders created", value: data.total, note: versusText(data.total, data.previousCount, range.versus), icon: FileText, cls: "bg-primary/5 border-primary/20", iconCls: "text-primary" },
    { label: "Awaiting approval", value: data.awaitingApproval, icon: Clock, cls: "bg-amber-500/10 border-amber-500/30", iconCls: "text-amber-600" },
    { label: "Quotes with customers", value: data.quotesWithCustomers, icon: Send, cls: "bg-violet-500/10 border-violet-500/30", iconCls: "text-violet-600" },
    { label: "Rejected", value: data.rejected, icon: XCircle, cls: "bg-destructive/10 border-destructive/30", iconCls: "text-destructive" },
  ];
  const now = new Date();

  return (
    <div className="space-y-6">
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.label} className={k.cls}>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase">{k.label}</p>
                <span className="text-2xl font-bold tabular-nums">{k.value}</span>
                {k.note && <p className="text-xs text-muted-foreground mt-0.5">{k.note}</p>}
              </div>
              <k.icon className={`h-6 w-6 ${k.iconCls}`} />
            </CardContent>
          </Card>
        ))}
      </div>

      <p className="text-sm text-muted-foreground">
        Value of these orders still in progress:{" "}
        <span className="font-medium text-foreground tabular-nums">{formatKWD(data.openValue)}</span>
      </p>

      <div className="grid gap-6 lg:grid-cols-3">
        <RankedBarsCard
          title="Orders by stage"
          subtitle={`Created ${range.label.toLowerCase()}, excluding cancelled`}
          data={data.pipeline}
          emptyText="No orders in this period."
          labelWidth={140}
        />
        <Card className="lg:col-span-2">
          <CardContent className="p-0">
            <div className="flex items-center justify-between px-4 py-3 border-b">
              <h2 className="font-semibold">Latest activity</h2>
              <Link href="/dashboard/sales/orders" className="text-sm text-primary hover:underline inline-flex items-center">
                All orders <ChevronRight className="h-4 w-4" />
              </Link>
            </div>
            {data.recent.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">No orders in this period.</p>
            ) : (
              <ul className="divide-y">
                {data.recent.map((o) => (
                  <li key={o.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-mono font-semibold">{o.orderNo}</p>
                      <p className="truncate text-muted-foreground">{o.customer || "—"}</p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="hidden sm:block text-xs text-muted-foreground">{formatBusinessShortDate(new Date(o.updatedAt), now)}</span>
                      <OrderStatusBadge order={o} />
                    </div>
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
