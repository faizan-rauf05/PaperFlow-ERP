import { route } from "@/lib/api/route";
import { BILLING_VIEW_ROLES, DELIVERY_VIEW_ROLES } from "@/lib/billing";
import { getOrderBillingSummary } from "@/lib/services/invoice.service";

/** GET — an order's delivery notes and (for roles that see prices) invoices. */
export const GET = route(
  DELIVERY_VIEW_ROLES,
  async ({ params, scope }) =>
    getOrderBillingSummary(params.id, scope, { includeBilling: BILLING_VIEW_ROLES.includes(scope.role) }),
  "GET /api/orders/[id]/billing",
);
