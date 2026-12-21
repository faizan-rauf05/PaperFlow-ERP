"use client";

import { Input } from "@/components/ui/input";
import { bagSizeLabel } from "@/lib/order-labels";
import { formatKWD } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { currentLineTotal } from "@/lib/order-line-price";

/**
 * The editable price per line, as strings keyed by line id, starting at each
 * line's current price (the proposed price, or the last quoted one).
 */
export function initialLineTotals(order) {
  return Object.fromEntries(
    (order?.lines || []).map((l) => {
      const price = currentLineTotal(l);
      return [l.id, price == null ? "" : String(price)];
    }),
  );
}

/**
 * The total the order would be approved at: the proposed total moved by the
 * difference on each line the approver changed.
 */
export function approvedTotalFor(order, lineTotals) {
  const proposed = Number(order?.proposedTotal ?? order?.total ?? 0);
  const delta = (order?.lines || []).reduce((sum, l) => {
    const entered = lineTotals[l.id];
    if (entered === "" || entered == null || !Number.isFinite(Number(entered))) return sum;
    return sum + Number(entered) - Number(l.lineTotal || 0);
  }, 0);
  return Math.max(proposed + delta, 0);
}

/**
 * Price review for approvers: each line shows the price the sales rep
 * proposed and can be given a different one. A changed price simply becomes
 * that line's price on the customer's quote — it isn't shown as an adjustment.
 * With `newOffer`, the starting point is the quote the customer rejected.
 */
export function LinePriceReview({ order, value, onChange, newOffer = false }) {
  const lines = order?.lines || [];
  const approved = approvedTotalFor(order, value);
  const baseline = newOffer
    ? Number(order?.approvedTotal ?? order?.proposedTotal ?? order?.total ?? 0)
    : Number(order?.proposedTotal ?? order?.total ?? 0);
  const baselinePrice = (l) => (newOffer ? currentLineTotal(l) : l.lineTotal == null ? null : Number(l.lineTotal));

  return (
    <div className="space-y-2">
      <div className="overflow-hidden rounded-md border bg-background">
        <div className="grid grid-cols-[1fr_7rem_9rem] gap-2 border-b bg-muted/50 px-3 py-1.5 text-[11px] font-medium text-muted-foreground">
          <span>Line</span>
          <span className="text-right">{newOffer ? "Last quoted" : "Proposed"}</span>
          <span className="text-right">{newOffer ? "New price (KWD)" : "Approved price (KWD)"}</span>
        </div>
        {lines.map((l) => {
          const changed =
            value[l.id] !== "" && value[l.id] != null && Number(value[l.id]) !== Number(baselinePrice(l) || 0);
          return (
            <div key={l.id} className="grid grid-cols-[1fr_7rem_9rem] items-center gap-2 border-b px-3 py-1.5 text-xs last:border-b-0">
              <span className="min-w-0 truncate">
                <span className="font-semibold">#{l.lineNo}</span> {bagSizeLabel(l)} · {Number(l.quantity || 0).toLocaleString()} bags
              </span>
              <span className="text-right font-mono text-muted-foreground">
                {baselinePrice(l) == null ? "—" : formatKWD(baselinePrice(l))}
              </span>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={value[l.id] ?? ""}
                onChange={(e) => onChange({ ...value, [l.id]: e.target.value })}
                className={cn("h-8 text-right font-mono", changed && "border-emerald-500/60 font-bold text-emerald-700 dark:text-emerald-400")}
                aria-label={`${newOffer ? "New" : "Approved"} price for line ${l.lineNo}`}
              />
            </div>
          );
        })}
      </div>
      <p className="text-[11px] text-muted-foreground">
        Change a line's price to revise it — the customer's quote shows that price on the line, not an adjustment.
        Clichés and the discount stay as proposed.
      </p>
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">{newOffer ? "New offer total" : "Approved total"}</span>
        <span className={cn("font-mono text-lg font-bold", Math.abs(approved - baseline) > 0.0005 && "text-emerald-700 dark:text-emerald-400")}>
          {formatKWD(approved)}
        </span>
      </div>
    </div>
  );
}
