import Link from "next/link";
import { AlertTriangle, Banknote, ChevronRight, FileText, Receipt, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";
import { PAYMENT_METHOD_LABELS, formatKwd } from "@/lib/billing";
import { formatBusinessShortDate } from "@/lib/business-time";
import { getFinanceDashboard } from "@/lib/services/finance-dashboard.service";
import { RefreshButton } from "@/components/dashboard/refresh-button";

const BASE = "/dashboard/finance";
const oneDecimal = new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const plural = (n, one) => `${n} ${n === 1 ? one : `${one}s`}`;

export async function FinanceDashboardContent() {
  let data;
  try {
    data = await getFinanceDashboard();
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
      ? `${plural(data.collected.payments, "payment")} this month`
      : `${data.collected.changePercent >= 0 ? "+" : ""}${oneDecimal.format(data.collected.changePercent)}% vs same period last month`;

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
      note: data.overdue.invoices ? `${plural(data.overdue.invoices, "invoice")} past delivery date` : "Nothing overdue",
      icon: AlertTriangle,
      critical: data.overdue.invoices > 0,
      href: `${BASE}/invoices?tab=overdue`,
    },
    { title: "Collected This Month", value: formatKwd(data.collected.amount), note: collectedNote, icon: Banknote },
    {
      title: "Ready to Invoice",
      value: String(data.readyToInvoice),
      note: `delivered note${data.readyToInvoice === 1 ? "" : "s"} without an invoice`,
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

      <p className="text-sm text-muted-foreground">
        Invoiced this month: <span className="font-medium text-foreground">{formatKwd(data.invoicedThisMonth.amount)}</span> across{" "}
        {plural(data.invoicedThisMonth.invoices, "invoice")}.
      </p>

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
        <Panel title="Ready to invoice" href={`${BASE}/invoices?tab=ready`} empty="Every delivered note is invoiced." items={data.readyList}>
          {(n) => (
            <Row
              key={n.id}
              href={`${BASE}/invoices/new?deliveryNoteId=${n.id}`}
              title={n.deliveryNo}
              sub={`${n.orderNo} · ${n.customer ?? ""} · delivered ${date(n.deliveredAt)}`}
              amount="Invoice"
            />
          )}
        </Panel>
        <Panel title="Recent payments" href={`${BASE}/invoices?tab=paid`} empty="No payments recorded yet." items={data.recentPayments}>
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
