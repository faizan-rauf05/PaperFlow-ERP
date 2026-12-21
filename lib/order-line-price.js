/**
 * A line's current price: the price set on approval when there is one (it is
 * what the customer was last quoted), otherwise the price proposed on the line.
 * Editing an order starts from this price, so an approver's change is never lost.
 */
export function currentLineTotal(line) {
  if (line?.approvedLineTotal != null) return Number(line.approvedLineTotal);
  return line?.lineTotal == null ? null : Number(line.lineTotal);
}

/** The unit price that goes with currentLineTotal, to the fils (3 decimals). */
export function currentUnitPrice(line) {
  if (line?.approvedLineTotal == null) return line?.unitPrice == null ? null : Number(line.unitPrice);
  const qty = Number(line.quantity || 0);
  return qty > 0 ? Number((Number(line.approvedLineTotal) / qty).toFixed(3)) : null;
}
