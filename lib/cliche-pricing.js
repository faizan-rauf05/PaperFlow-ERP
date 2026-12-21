/**
 * Cliché (printing plate) size and price, derived from the bag on the line:
 *   height = bag height
 *   width  = (bag width × 2 + bag base × 2) + 3
 *   cost   = width × height × 0.022
 * All in the same unit as the bag dimensions. Profit is a percentage on the
 * cost; a discount is an amount taken off the resulting price.
 */

export const CLICHE_WIDTH_ALLOWANCE = 3;
export const CLICHE_COST_RATE = 0.022;

const num = (v) => {
  if (v === "" || v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const round3 = (n) => Math.round(n * 1000) / 1000;
const round2 = (n) => Math.round(n * 100) / 100;

/** { heightCm, widthCm } of the cliché a bag line needs, or null until the bag size is complete. */
export function clicheSizeForLine(line) {
  const height = num(line?.heightCm);
  const width = num(line?.widthCm);
  const base = num(line?.baseCm);
  if (!(height > 0) || !(width > 0) || !(base > 0)) return null;
  return { heightCm: round2(height), widthCm: round2(width * 2 + base * 2 + CLICHE_WIDTH_ALLOWANCE) };
}

/** The calculated cost price of the line's cliché, or null until the bag size is complete. */
export function clicheCostForLine(line) {
  const size = clicheSizeForLine(line);
  return size ? round3(size.heightCm * size.widthCm * CLICHE_COST_RATE) : null;
}

/** Cost plus the line's profit percentage — the price before any discount. */
export function clichePriceForLine(line) {
  const cost = clicheCostForLine(line);
  if (cost == null) return 0;
  const profitPct = Math.max(num(line?.clicheProfitPct) ?? 0, 0);
  return round3(cost * (1 + profitPct / 100));
}

/** The line's cliché discount, never more than its price. */
export function clicheDiscountForLine(line) {
  return Math.min(Math.max(num(line?.clicheDiscount) ?? 0, 0), clichePriceForLine(line));
}

/** Does an existing cliché have exactly the size this bag line needs? */
export function clicheMatchesLine(cliche, line) {
  const size = clicheSizeForLine(line);
  if (!size) return false;
  const near = (a, b) => a != null && Math.abs(Number(a) - b) < 0.01;
  return near(cliche?.heightCm, size.heightCm) && near(cliche?.widthCm, size.widthCm);
}
