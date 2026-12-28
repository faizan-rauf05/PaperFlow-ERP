import { toneClass } from "@/lib/status-tones";
/**
 * Supplier bills and payments (what we owe and what we paid): roles, labels
 * and formatting shared by the server and the browser. A bill is held in the
 * currency the supplier billed in, and its payments are in that same currency.
 */

/** Create/edit/delete bills, record/delete payments. */
export const SUPPLIER_BILL_ROLES = ["FINANCE", "ADMIN"];

export const BILL_CURRENCIES = [
  { value: "KWD", label: "KWD" },
  { value: "USD", label: "USD" },
  { value: "EUR", label: "EUR" },
];

/** "1,234.500 KWD" / "1,234.50 USD" — KWD to the fils, other currencies to the cent. */
export function formatMoney(amount, currency = "KWD") {
  const digits = currency === "KWD" ? 3 : 2;
  return `${Number(amount || 0).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })} ${currency}`;
}

/** { KWD: 12, USD: 5 } → "12.000 KWD + 5.00 USD" ("—" when nothing). */
export function formatBalances(byCurrency) {
  const parts = Object.entries(byCurrency || {})
    .filter(([, amount]) => Number(amount) > 0)
    .map(([currency, amount]) => formatMoney(amount, currency));
  return parts.length ? parts.join(" + ") : "—";
}

export const BILL_STATUS_META = {
  UNPAID: { label: "Unpaid", className: toneClass("attention") },
  PARTLY_PAID: { label: "Partly paid", className: toneClass("progress") },
  PAID: { label: "Paid", className: toneClass("success") },
  OVERDUE: { label: "Overdue", className: toneClass("danger") },
};

/** Unpaid (in part or full) after its due day. `todayStart` = start of the business day. */
export function isBillOverdue(bill, todayStart) {
  return (
    Boolean(bill.dueDate) &&
    bill.paymentStatus !== "PAID" &&
    new Date(bill.dueDate).getTime() < new Date(todayStart).getTime()
  );
}

/** The badge key for a bill: Overdue, or its payment status. */
export function billDisplayStatus(bill, todayStart) {
  return isBillOverdue(bill, todayStart) ? "OVERDUE" : bill.paymentStatus;
}
