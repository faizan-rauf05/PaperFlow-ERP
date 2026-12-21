import { toneClass } from "@/lib/status-tones";
/**
 * Delivered quantities may differ from the ordered quantity (clause 3 of the
 * terms: up to 15% more or less). Outside that range the managers and admins
 * are warned — production and delivery carry on regardless.
 */

export const QUANTITY_TOLERANCE_PERCENT = 15;

/**
 * How `actual` bags compare with `ordered`: signed percent difference and
 * whether it is WITHIN the tolerance, SHORT of it or OVER it. `actual` null
 * (not produced yet) has no level.
 */
export function quantityVariance(ordered, actual) {
  const o = Number(ordered);
  if (actual == null || !(o > 0)) return { percent: null, level: null };
  const percent = ((Number(actual) - o) / o) * 100;
  const rounded = Math.round(percent * 10) / 10;
  const level = rounded < -QUANTITY_TOLERANCE_PERCENT ? "SHORT" : rounded > QUANTITY_TOLERANCE_PERCENT ? "OVER" : "WITHIN";
  return { percent: rounded, level };
}

export const QUANTITY_LEVEL_META = {
  WITHIN: { label: "Within ±15%", className: toneClass("success") },
  SHORT: { label: "Short by more than 15%", className: toneClass("danger") },
  OVER: { label: "Over by more than 15%", className: toneClass("attention") },
};

/** "+4.2%" / "−18%" */
export function formatPercent(percent) {
  if (percent == null) return "—";
  const abs = Math.abs(percent).toLocaleString("en-US", { maximumFractionDigits: 1 });
  return `${percent > 0 ? "+" : percent < 0 ? "−" : ""}${abs}%`;
}
