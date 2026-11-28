/**
 * Delivery notes, invoices and payments: roles, labels and formatting shared
 * by the server and the browser. See docs/DELIVERY_BILLING_DESIGN.md.
 */

/** Create, deliver and cancel delivery notes. */
export const DELIVERY_EDIT_ROLES = ["WAREHOUSE", "MANAGER", "ADMIN"];
/** See delivery notes (Sales: own orders only; no prices for anyone). */
export const DELIVERY_VIEW_ROLES = [...DELIVERY_EDIT_ROLES, "FINANCE", "SALES"];
/** Issue/void invoices, record/delete payments. */
export const BILLING_EDIT_ROLES = ["FINANCE", "ADMIN"];
/** See invoices and payments (Sales: own orders only). */
export const BILLING_VIEW_ROLES = [...BILLING_EDIT_ROLES, "MANAGER", "SALES"];

export const DELIVERY_STATUS_META = {
  PENDING: { label: "Out for delivery", className: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/40" },
  DELIVERED: { label: "Delivered", className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40" },
  CANCELLED: { label: "Cancelled", className: "bg-muted text-muted-foreground border-border" },
};

export const PAYMENT_STATUS_META = {
  UNPAID: { label: "Unpaid", className: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/40" },
  PARTLY_PAID: { label: "Partly paid", className: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/40" },
  PAID: { label: "Paid", className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40" },
  OVERDUE: { label: "Overdue", className: "bg-destructive/15 text-destructive border-destructive/40" },
  VOID: { label: "Void", className: "bg-muted text-muted-foreground border-border" },
};

export const PAYMENT_METHODS = [
  { value: "CASH", label: "Cash" },
  { value: "CHEQUE", label: "Cheque" },
  { value: "BANK_TRANSFER", label: "Bank transfer" },
  { value: "KNET", label: "K-Net" },
];

export const PAYMENT_METHOD_LABELS = Object.fromEntries(PAYMENT_METHODS.map((m) => [m.value, m.label]));

/**
 * An order can be invoiced from the moment the customer has approved the quote
 * (invoices don't wait for delivery; a void invoice covers goods never delivered).
 */
export const INVOICEABLE_ORDER_STATUSES = [
  "CUSTOMER_APPROVED",
  "AWAITING_MATERIALS",
  "READY_FOR_WORK",
  "PICKED",
  "IN_PROGRESS",
  "RUNNING",
  "COMPLETED",
];

/** "1,234.500 KWD" — KWD to the fils. */
export function formatKwd(amount) {
  return `${Number(amount || 0).toLocaleString("en-US", { minimumFractionDigits: 3, maximumFractionDigits: 3 })} KWD`;
}

/** "12,500" bags — whole numbers, up to 2 decimals if ever fractional. */
export function formatQty(n) {
  return Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 2 });
}

/** Unpaid (in part or full) after its due day. `todayStart` = start of the business day. */
export function isInvoiceOverdue(invoice, todayStart) {
  return (
    invoice.status === "ISSUED" &&
    invoice.paymentStatus !== "PAID" &&
    new Date(invoice.dueDate).getTime() < new Date(todayStart).getTime()
  );
}

/** The badge to show for an invoice: Void, Overdue, or its payment status. */
export function invoiceDisplayStatus(invoice, todayStart) {
  if (invoice.status === "VOID") return "VOID";
  if (isInvoiceOverdue(invoice, todayStart)) return "OVERDUE";
  return invoice.paymentStatus;
}
