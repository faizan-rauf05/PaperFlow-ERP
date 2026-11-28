import { route } from "@/lib/api/route";
import { DELIVERY_EDIT_ROLES } from "@/lib/billing";
import { getDeliverableOrders } from "@/lib/services/delivery.service";

/** GET — orders with packed lines that still have bags to deliver. */
export const GET = route(
  DELIVERY_EDIT_ROLES,
  async () => ({ orders: await getDeliverableOrders() }),
  "GET /api/deliveries/deliverable-orders",
);
