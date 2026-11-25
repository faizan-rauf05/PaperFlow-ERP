import { route } from "@/lib/api/route";
import { BILLING_VIEW_ROLES, DELIVERY_VIEW_ROLES } from "@/lib/billing";
import { getDeliveryNote } from "@/lib/services/delivery.service";

export const GET = route(
  DELIVERY_VIEW_ROLES,
  async ({ params, scope }) => ({
    deliveryNote: await getDeliveryNote(params.id, scope, { includeBilling: BILLING_VIEW_ROLES.includes(scope.role) }),
  }),
  "GET /api/deliveries/[id]",
);
