/**
 * Where a notification should take the person who received it. The stored
 * link is often a generic dashboard; when the notification is about an order
 * we send each role to that order itself, whatever the link was when it was
 * written (so older notifications work too).
 */
export function resolveNotificationLink(notification, role) {
  const { entityType, entityId, type, link } = notification;
  // The invoicing hand-off already points at the invoice form.
  if (entityType === "ProductionOrder" && entityId && type !== "ORDER_READY_TO_INVOICE") {
    if (role === "SALES") return `/dashboard/sales/orders?open=${entityId}`;
    if (role === "ADMIN") return `/dashboard/admin/production/${entityId}`;
    if (role === "MANAGER") return `/dashboard/manager/production/${entityId}`;
  }
  return link;
}
