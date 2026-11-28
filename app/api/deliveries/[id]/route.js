import { route } from "@/lib/api/route";
import { DELIVERY_VIEW_ROLES } from "@/lib/billing";
import { getDeliveryNote } from "@/lib/services/delivery.service";

export const GET = route(
  DELIVERY_VIEW_ROLES,
  async ({ params, scope }) => ({
    deliveryNote: await getDeliveryNote(params.id, scope),
  }),
  "GET /api/deliveries/[id]",
);
