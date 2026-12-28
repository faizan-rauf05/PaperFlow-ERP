import Link from "next/link";
import {
  AlertTriangle,
  Banknote,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Factory,
  PackageCheck,
  Send,
  Wrench,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { formatBusinessShortDate } from "@/lib/business-time";
import { getAdminDashboard } from "@/lib/services/admin-dashboard.service";
import { FactoryGlueAlert } from "@/components/inventory/factory-glue-alert";
import { RefreshButton } from "@/components/dashboard/refresh-button";
import { AreaChartCard, ColumnsChartCard, DonutCard, RankedBarsCard } from "@/components/dashboard/charts";

const ORDERS_HREF = "/dashboard/admin/production";
const MACHINES_HREF = "/dashboard/admin/machines";
const AUDIT_HREF = "/dashboard/admin/audit-logs";

const integer = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const kwd = new Intl.NumberFormat("en-US", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const oneDecimal = new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const MACHINE_LABELS = { ACTIVE: "Active", INACTIVE: "Inactive", MAINTENANCE: "Under maintenance", DOWN: "Down" };
const MACHINE_TONES = { ACTIVE: "good", INACTIVE: "muted", MAINTENANCE: "warning", DOWN: "critical" };

const plural = (n, one, many = `${one}s`) => `${integer.format(n)} ${n === 1 ? one : many}`;

/** "+12.5% vs …" with a tone, or a plain note when there's nothing to compare. */
function changeLine(percent, versus, emptyNote) {
  if (percent == null) return { text: emptyNote, tone: "neutral" };
  const sign = percent > 0 ? "+" : "";
  return {
    text: `${sign}${oneDecimal.format(percent)}% vs ${versus}`,
    tone: percent >= 0 ? "up" : "down",
  };
}

function timeAgo(iso, now) {
  const minutes = Math.max(0, Math.round((now - new Date(iso)) / 60000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return formatBusinessShortDate(new Date(iso), now);
}

/** Loads the figures and renders everything below the page header. */
export async function DashboardContent({ range }) {
  let data;
  try {
    data = await getAdminDashboard(range);
  } catch (error) {
    console.error("Admin dashboard failed to load:", error);
    return (
      <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4">
        <p className="text-sm font-medium text-destructive">The dashboard couldn&apos;t be loaded.</p>
        <p className="text-sm text-muted-foreground">Check the connection and try again.</p>
        <RefreshButton label="Try again" />
      </div>
    );
  }

  const now = new Date(data.generatedAt);
  const { production, orders, sales, stock, deadlines, machines, activity } = data;

  const bagsChange =
    production.bags === 0 && production.bagsPrevious === 0
      ? { text: "No bags passed QC in this period", tone: "neutral" }
      : changeLine(production.bagsChangePercent, range.versus, `None in the ${range.versus}`);
  const salesChange = changeLine(sales.changePercent, range.versus, `None in the ${range.versus}`);
  const period = range.label.toLowerCase();

  const primaryKpis = [
    {
      title: "Bags Produced",
      value: integer.format(production.bags),
      unit: "passed QC",
      icon: Factory,
      ...bagsChange,
    },
    {
      title: "Orders in Production",
      value: integer.format(orders.inProduction),
      unit: "orders",
      icon: PackageCheck,
      text: orders.awaitingMaterials ? `${plural(orders.awaitingMaterials, "order")} awaiting materials` : "None waiting for materials",
      tone: "neutral",
      href: ORDERS_HREF,
    },
    {
      title: "Confirmed Sales",
      value: kwd.format(sales.amount),
      unit: sales.currency,
      icon: Banknote,
      ...salesChange,
      footnote: `${plural(sales.confirmedOrders, "order")} confirmed by customers`,
    },
    {
      title: "Low Glue Stock",
      value: integer.format(stock.lowGlue.length),
      unit: stock.lowGlue.length === 1 ? "glue type" : "glue types",
      icon: AlertTriangle,
      text: stock.lowGlue.length ? "Below the factory minimum" : "All glue above the factory minimum",
      tone: stock.lowGlue.length ? "critical" : "neutral",
    },
  ];

  const secondaryKpis = [
    {
      title: "Print Waste",
      value: production.printWastePercent == null ? "—" : `${oneDecimal.format(production.printWastePercent)}%`,
      note: production.printWastePercent == null ? "No printing recorded" : `${integer.format(production.printWasteMeters)} m of paper`,
    },
    {
      title: "Bag QC Rejects",
      value: production.qcRejectPercent == null ? "—" : `${oneDecimal.format(production.qcRejectPercent)}%`,
      note: production.qcRejectPercent == null ? "No QC recorded" : plural(production.qcRejectedBags, "bag"),
    },
    {
      title: "Awaiting Approval",
      value: integer.format(orders.pendingApproval),
      note: "proposals to review",
      href: ORDERS_HREF,
    },
    {
      title: "Awaiting Customer",
      value: integer.format(orders.awaitingCustomer),
      note: "quotes not yet confirmed",
      href: ORDERS_HREF,
    },
  ];

  const alerts = buildAlerts({ orders, deadlines, machines, now });
  const { charts } = data;

  return (
    <div className="space-y-6">
      {stock.lowGlue.length > 0 && <FactoryGlueAlert levels={stock.lowGlue} />}

      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        {primaryKpis.map((kpi) => (
          <PrimaryKpiCard key={kpi.title} {...kpi} />
        ))}
      </div>

      <div className="rounded-lg border bg-card px-4 py-1">
        <div className="flex flex-wrap divide-x divide-border">
          {secondaryKpis.map((kpi) => (
            <SecondaryKpiStat key={kpi.title} {...kpi} />
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <AreaChartCard
            title="Bags passed quality check"
            subtitle={`Per day, ${range.chartDays} days up to ${range.toDate}`}
            data={charts.productionTrend}
            seriesKey="passed"
            seriesLabel="Passed"
            extra={[{ key: "rejected", label: "Rejected at QC" }]}
          />
        </div>
        <RankedBarsCard
          title="Orders by stage"
          subtitle="Open orders and completed"
          data={charts.pipeline}
          emptyText="No orders yet."
          labelWidth={120}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ColumnsChartCard
            title="Sales confirmed by customers"
            subtitle="Order value per month, last 6 months (KWD)"
            data={charts.salesTrend}
            series={[{ key: "sales", label: "Confirmed sales" }]}
            format="kwd"
          />
        </div>
        <DonutCard
          title="Machines"
          subtitle="By status"
          data={charts.machineCounts.map((m) => ({ name: MACHINE_LABELS[m.status], value: m.value, tone: MACHINE_TONES[m.status] }))}
          centerLabel="machines"
          emptyText="No machines set up."
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ColumnsChartCard
            title="Invoiced and collected"
            subtitle="Per month, last 6 months (KWD)"
            data={charts.moneyTrend}
            series={[
              { key: "invoiced", label: "Invoiced" },
              { key: "collected", label: "Collected" },
            ]}
            format="kwd"
          />
        </div>
        <ColumnsChartCard
          title="Unpaid invoices by age"
          subtitle="What customers owe (KWD)"
          data={charts.aging.map((b) => ({ label: b.label, owed: b.value }))}
          series={[{ key: "owed", label: "Unpaid balance" }]}
          format="kwd"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border bg-card" aria-labelledby="alerts-heading">
          <div className="flex items-center gap-2 px-4 py-3 border-b border-border">
            <h2 id="alerts-heading" className="text-section-heading flex-1">
              Needs Attention
            </h2>
            <Badge variant="secondary">{alerts.length}</Badge>
          </div>
          {alerts.length ? (
            <ul className="divide-y divide-border">
              {alerts.map((alert) => (
                <AlertItem key={alert.id} {...alert} />
              ))}
            </ul>
          ) : (
            <EmptyState icon={CheckCircle2} text="Nothing needs attention right now." />
          )}
        </section>

        <section className="rounded-lg border bg-card" aria-labelledby="activity-heading">
          <div className="flex items-center gap-2 px-4 py-3 border-b border-border">
            <h2 id="activity-heading" className="text-section-heading flex-1">
              Recent Activity
            </h2>
            <Link href={AUDIT_HREF} className="text-xs font-medium text-primary hover:underline">
              View all
            </Link>
          </div>
          {activity.length ? (
            <ul className="px-4">
              {activity.map((item) => (
                <ActivityItem key={item.id} {...item} when={timeAgo(item.at, now)} />
              ))}
            </ul>
          ) : (
            <EmptyState icon={Clock} text="No activity recorded yet." />
          )}
        </section>
      </div>
    </div>
  );
}

/** Actionable items, most urgent first. */
function buildAlerts({ orders, deadlines, machines, now }) {
  const describe = (list, total) => {
    const shown = list.map(
      (o) => `${o.orderNo}${o.customer ? ` (${o.customer})` : ""} · due ${formatBusinessShortDate(new Date(o.deliveryDate), now)}`,
    );
    const more = total - list.length;
    return more > 0 ? [...shown, `and ${integer.format(more)} more`] : shown;
  };

  const alerts = [];
  if (deadlines.overdueCount) {
    alerts.push({
      id: "overdue",
      type: "critical",
      icon: CalendarClock,
      title: `${plural(deadlines.overdueCount, "order")} past delivery date`,
      lines: describe(deadlines.overdue, deadlines.overdueCount),
      href: ORDERS_HREF,
    });
  }
  const down = machines.filter((m) => m.status === "DOWN");
  if (down.length) {
    alerts.push({
      id: "machines-down",
      type: "critical",
      icon: Wrench,
      title: `${plural(down.length, "machine")} down`,
      lines: [down.map((m) => m.name).join(", ")],
      href: MACHINES_HREF,
    });
  }
  if (deadlines.dueSoonCount) {
    alerts.push({
      id: "due-soon",
      type: "warning",
      icon: CalendarClock,
      title: `${plural(deadlines.dueSoonCount, "order")} due within ${deadlines.dueSoonDays} days`,
      lines: describe(deadlines.dueSoon, deadlines.dueSoonCount),
      href: ORDERS_HREF,
    });
  }
  if (orders.pendingApproval) {
    alerts.push({
      id: "approval",
      type: "warning",
      icon: ClipboardCheck,
      title: `${plural(orders.pendingApproval, "proposal")} awaiting your approval`,
      lines: ["Review the cost and approve or reject."],
      href: ORDERS_HREF,
    });
  }
  if (orders.readyToSend) {
    alerts.push({
      id: "ready-to-send",
      type: "info",
      icon: Send,
      title: `${plural(orders.readyToSend, "order")} ready for production`,
      lines: ["Confirmed by the customer, not yet sent to production."],
      href: ORDERS_HREF,
    });
  }
  const maintenance = machines.filter((m) => m.status === "MAINTENANCE");
  if (maintenance.length) {
    alerts.push({
      id: "maintenance",
      type: "info",
      icon: Wrench,
      title: `${plural(maintenance.length, "machine")} under maintenance`,
      lines: [maintenance.map((m) => m.name).join(", ")],
      href: MACHINES_HREF,
    });
  }
  return alerts;
}

const alertMeta = {
  critical: { badge: "destructive", label: "Critical", border: "border-l-destructive", icon: "text-destructive" },
  warning: { badge: "warning", label: "Warning", border: "border-l-warning", icon: "text-warning" },
  info: { badge: "info", label: "Info", border: "border-l-info", icon: "text-info" },
};

const toneClass = {
  up: "text-success",
  down: "text-warning",
  critical: "text-destructive",
  neutral: "text-muted-foreground",
};

function PrimaryKpiCard({ title, value, unit, icon: Icon, text, tone, footnote, href }) {
  const isCritical = tone === "critical";
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{title}</p>
        <Icon className={cn("h-4 w-4 shrink-0", isCritical ? "text-destructive" : "text-muted-foreground")} />
      </div>
      <div className="mt-2 flex flex-wrap items-baseline gap-x-2">
        <span className={cn("text-kpi-value tabular-nums", isCritical && "text-destructive")}>{value}</span>
        <span className="text-xs text-muted-foreground">{unit}</span>
      </div>
      <p className={cn("mt-1 text-xs font-medium", toneClass[tone])}>{text}</p>
      {footnote && <p className="mt-0.5 text-xs text-muted-foreground">{footnote}</p>}
    </>
  );
  const className = cn("block rounded-lg border bg-card p-4", isCritical && "border-destructive/30");
  return href ? (
    <Link href={href} className={cn(className, "transition-colors hover:bg-muted/40")}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

function SecondaryKpiStat({ title, value, note, href }) {
  const body = (
    <>
      <p className="text-caption">{title}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">{value}</p>
      <p className="text-xs text-muted-foreground">{note}</p>
    </>
  );
  const className = "flex-1 min-w-40 px-4 py-3 first:pl-0 last:pr-0";
  return href ? (
    <Link href={href} className={cn(className, "hover:bg-muted/40 transition-colors")}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

function AlertItem({ type, title, lines, icon: Icon, href }) {
  const meta = alertMeta[type];
  return (
    <li>
      <Link
        href={href}
        className={cn("group flex items-start gap-3 border-l-2 py-2.5 pl-3 pr-2 transition-colors hover:bg-muted/40", meta.border)}
      >
        <Icon className={cn("h-4 w-4 mt-0.5 shrink-0", meta.icon)} />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-foreground">{title}</p>
          {lines.map((line) => (
            <p key={line} className="text-caption mt-0.5 truncate">
              {line}
            </p>
          ))}
        </div>
        <Badge variant={meta.badge} className="shrink-0">
          {meta.label}
        </Badge>
        <ChevronRight className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground/50 group-hover:text-muted-foreground" />
      </Link>
    </li>
  );
}

function ActivityItem({ actor, message, when }) {
  const initials =
    actor
      .split(/\s+/)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "?";
  return (
    <li className="flex items-start gap-3 py-3 border-b border-border last:border-0">
      <div
        aria-hidden="true"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground text-xs font-semibold"
      >
        {initials}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-foreground leading-snug">{message}</p>
        <p className="text-caption flex items-center gap-1 mt-1">
          <Clock className="h-3 w-3" />
          {when}
        </p>
      </div>
    </li>
  );
}

function EmptyState({ icon: Icon, text }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
      <Icon className="h-6 w-6 text-muted-foreground/60" />
      <p className="text-sm text-muted-foreground">{text}</p>
    </div>
  );
}
