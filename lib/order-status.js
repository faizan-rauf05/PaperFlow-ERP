import { toneClass, withToneClasses } from "@/lib/status-tones";

/** Every production order status: its label and colour (see lib/status-tones.js). */
export const ORDER_STATUS_META = withToneClasses({
  DRAFT: { label: "Draft", tone: "neutral" },
  PENDING_APPROVAL: { label: "Pending Approval", tone: "attention" },
  REJECTED: { label: "Rejected", tone: "danger" },
  APPROVED: { label: "Approved", tone: "ready" },
  PENDING_CUSTOMER_APPROVAL: { label: "Quote Sent", tone: "waiting" },
  CUSTOMER_APPROVED: { label: "Customer Approved", tone: "ready" },
  AWAITING_MATERIALS: { label: "Awaiting Materials", tone: "attention" },
  READY_FOR_WORK: { label: "Ready for Work", tone: "ready" },
  PICKED: { label: "Picked", tone: "ready" },
  IN_PROGRESS: { label: "In Progress", tone: "progress" },
  COMPLETED: { label: "Completed", tone: "success" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
});

export const orderStatusMeta = (status) =>
  ORDER_STATUS_META[status] ?? { label: status, tone: "neutral", className: toneClass("neutral") };

/**
 * Rejected by the customer (not by an approver): the latest quote was turned
 * down and nothing has been re-submitted since — the last internal review is
 * still the approval that produced that quote. `approvals` and
 * `quoteApprovals` are newest first, as the order APIs return them.
 */
export function isCustomerRejected(order) {
  return (
    order?.status === "REJECTED" &&
    order.quoteApprovals?.[0]?.status === "REJECTED" &&
    order.approvals?.[0]?.status === "APPROVED"
  );
}

/** An order's status label and colour, telling a customer's rejection apart from an approver's. */
export function orderStatusMetaFor(order) {
  if (isCustomerRejected(order)) return { ...orderStatusMeta("REJECTED"), label: "Customer Rejected" };
  return orderStatusMeta(order?.status);
}

/** A production stage of an order line. */
export const STAGE_STATUS_META = withToneClasses({
  PENDING: { label: "Pending", tone: "neutral" },
  READY: { label: "Ready", tone: "ready" },
  IN_PROGRESS: { label: "In Progress", tone: "progress" },
  COMPLETED: { label: "Completed", tone: "success" },
});

/** The quote sent to the customer for approval. */
export const QUOTE_STATUS_META = withToneClasses({
  GENERATED: { label: "Not sent", tone: "attention" },
  SENT: { label: "Sent", tone: "waiting" },
  APPROVED: { label: "Approved", tone: "success" },
  REJECTED: { label: "Rejected", tone: "danger" },
});

/** Order priority: only High and Urgent are worth a colour. */
export const ORDER_PRIORITY_META = withToneClasses({
  LOW: { label: "Low", tone: "neutral" },
  NORMAL: { label: "Normal", tone: "neutral" },
  HIGH: { label: "High", tone: "attention" },
  URGENT: { label: "Urgent", tone: "danger" },
});
