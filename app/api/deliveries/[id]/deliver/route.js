import { route, parseBody } from "@/lib/api/route";
import { DELIVERY_EDIT_ROLES } from "@/lib/billing";
import { markDeliveredSchema } from "@/lib/validations/billing";
import { markDelivered } from "@/lib/services/delivery.service";

/** POST — record that the customer received the goods. */
export const POST = route(
  DELIVERY_EDIT_ROLES,
  async ({ request, params, session }) => {
    const input = await parseBody(request, markDeliveredSchema);
    await markDelivered(params.id, input, session.user.id);
    return { ok: true };
  },
  "POST /api/deliveries/[id]/deliver",
);
