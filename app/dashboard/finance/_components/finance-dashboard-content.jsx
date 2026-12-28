import Link from "next/link";
import { AlertTriangle, Banknote, ChevronRight, FileText, Receipt, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";
import { PAYMENT_METHOD_LABELS, formatKwd } from "@/lib/billing";
import { formatBalances } from "@/lib/supplier-billing";
import { formatBusinessShortDate } from "@/lib/business-time";
import { getFinanceDashboard } from "@/lib/services/finance-dashboard.service";
import { RefreshButton } from "@/components/dashboard/refresh-button";
import { ColumnsChartCard, DonutCard, RankedBarsCard } from "@/components/dashboard/charts";

const BASE = "/dashboard/finance";
const oneDecimal = new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export async function FinanceDashboardContent({ range }) {
  let data;
  try {
    data = await getFinanceDashboard(range);
  } catch (error) {
    console.error("Finance dashboard failed to load:", error);
    return (
      <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4">
        <p className="text-sm font-medium text-destructive">The dashboard couldn&apos;t be loaded.</p>
        <RefreshButton label="Try again" />
      </div>
    );
  }

  const now = new Date(data.generatedAt);
  const date = (iso) => (iso ? formatBusinessShortDate(new Date(iso), now) : "—");
  const collectedNote =
    data.collected.changePercent == null
      ? `${plural(data.collected.payments, "payment")} ${range.label.toLowerCase()}`
      : `${data.collected.changePercent >= 0 ? "+" : ""}${oneDecimal.format(data.collected.changePercent)}% vs ${range.versus}`;

  const kpis = [
    {
      title: "Outstanding",
      value: formatKwd(data.outstanding.amount),
      note: `${plural(data.outstanding.invoices, "unpaid invoice")}`,
      icon: Wallet,
      href: `${BASE}/invoices?tab=open`,
    },
    {
      title: "Overdue",
      value: formatKwd(data.overdue.amount),
      note: data.overdue.invoices ? `${plural(data.overdue.invoices, "invoice")} past due date` : "Nothing overdue",
      icon: AlertTriangle,
      critical: data.overdue.invoices > 0,
      href: `${BASE}/invoices?tab=overdue`,
    },
    { title: `Collected · ${range.label}`, value: formatKwd(data.collected.amount), note: collectedNote, icon: Banknote },
    {
      title: "To Invoice",
      value: String(data.readyToInvoice),
      note: `approved order${data.readyToInvoice === 1 ? "" : "s"} without an invoice`,
      icon: Receipt,
      critical: false,
      href: `${BASE}/invoices?tab=ready`,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => (
          <Link
            key={k.title}
            href={k.href ?? `${BASE}/invoices`}
            className={cn("block rounded-lg border bg-card p-4 transition-colors hover:bg-muted/40", k.critical && "border-destructive/30")}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm text-muted-foreground">{k.title}</p>
              <k.icon className={cn("h-4 w-4", k.critical ? "text-destructive" : "text-muted-foreground")} />
            </div>
            <p className={cn("mt-2 text-xl font-semibold tabular-nums", k.critical && "text-destructive")}>{k.value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{k.note}</p>
          </Link>
        ))}
      </div>

      <Link
        href={`${BASE}/supplier-bills`}
        className="flex flex-wrap items-center gap-x-6 gap-y-1 rounded-lg border bg-card px-4 py-3 text-sm transition-colors hover:bg-muted/40"
      >
        <span className="font-medium">Owed to suppliers</span>
        <span className="tabular-nums">{formatBalances(data.payable.owed)}</span>
        <span className={cn("tabular-nums", Object.values(data.payable.overdue).some((v) => v > 0) ? "text-destructive" : "text-muted-foreground")}>
          Overdue: {formatBalances(data.payable.overdue)}
        </span>
        <span className="text-muted-foreground">
          {plural(data.payable.unbilledCount, "delivery", "deliveries")} received, not billed yet
        </span>
        <ChevronRight className="ml-auto h-4 w-4 text-muted-foreground/60" />
      </Link>

      <p className="text-sm text-muted-foreground">
        Invoiced {range.label.toLowerCase()}: <span className="font-medium text-foreground">{formatKwd(data.invoiced.amount)}</span> across{" "}
        {plural(data.invoiced.invoices, "invoice")}. Outstanding, overdue and to-invoice are balances right now.
      </p>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ColumnsChartCard
            title="Invoiced and collected"
            subtitle="Per month, last 6 months (KWD)"
            data={data.charts.moneyTrend}
            series={[
              { key: "invoiced", label: "Invoiced" },
              { key: "collected", label: "Collected" },
            ]}
            format="kwd"
          />
        </div>
        <DonutCard
          title={`Collected · ${range.label}`}
          subtitle="Payments by method"
          data={data.charts.methods.map((m) => ({ name: PAYMENT_METHOD_LABELS[m.method], value: m.value }))}
          format="kwd"
          centerLabel="KWD"
          emptyText="No payments in this period."
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <ColumnsChartCard
          title="Unpaid invoices by age"
          subtitle="What customers owe, by how late it is (KWD)"
          data={data.charts.aging.map((b) => ({ label: b.label, owed: b.value }))}
          series={[{ key: "owed", label: "Unpaid balance" }]}
          format="kwd"
        />
        <RankedBarsCard
          title="Customers owing the most"
          subtitle="Unpaid balance (KWD)"
          data={data.charts.debtors}
          format="kwd"
          emptyText="No unpaid invoices."
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Overdue invoices" href={`${BASE}/invoices?tab=overdue`} empty="Nothing overdue." items={data.overdueList}>
          {(i) => (
            <Row
              key={i.id}
              href={`${BASE}/invoices/${i.id}`}
              title={i.invoiceNo}
              sub={`${i.customer ?? ""} · due ${date(i.dueDate)}`}
              amount={formatKwd(i.balance)}
              danger
            />
          )}
        </Panel>
        <Panel title="To invoice" href={`${BASE}/invoices?tab=ready`} empty="Every approved order is invoiced." items={data.readyList}>
          {(o) => (
            <Row
              key={o.id}
              href={`${BASE}/invoices/new?orderId=${o.id}`}
              title={o.orderNo}
              sub={o.customer ?? ""}
              amount={formatKwd(o.amount)}
            />
          )}
        </Panel>
        <Panel title="Recent payments" href={`${BASE}/invoices?tab=paid`} empty="No payments in this period." items={data.recentPayments}>
          {(pay) => (
            <Row
              key={pay.id}
              href={`${BASE}/invoices/${pay.invoiceId}`}
              title={pay.invoiceNo}
              sub={`${pay.customer ?? ""} · ${PAYMENT_METHOD_LABELS[pay.method]} · ${date(pay.paidAt)}`}
              amount={formatKwd(pay.amount)}
            />
          )}
        </Panel>
      </div>
    </div>
  );
}

function Panel({ title, href, empty, items, children }) {
  return (
    <section className="rounded-lg border bg-card">
      <div className="flex items-center gap-2 px-4 py-3 border-b">
        <h2 className="text-section-heading flex-1">{title}</h2>
        <Link href={href} className="text-xs font-medium text-primary hover:underline">
          View all
        </Link>
      </div>
      {items.length ? (
        <ul className="divide-y">{items.map(children)}</ul>
      ) : (
        <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
          <FileText className="h-6 w-6 text-muted-foreground/60" />
          <p className="text-sm text-muted-foreground">{empty}</p>
        </div>
      )}
    </section>
  );
}

function Row({ href, title, sub, amount, danger }) {
  return (
    <li>
      <Link href={href} className="group flex items-center gap-3 px-4 py-3 hover:bg-muted/40 transition-colors">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">{title}</p>
          <p className="text-caption truncate">{sub}</p>
        </div>
        <span className={cn("text-sm tabular-nums shrink-0", danger && "text-destructive font-medium")}>{amount}</span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/50 group-hover:text-muted-foreground" />
      </Link>
    </li>
  );
}
