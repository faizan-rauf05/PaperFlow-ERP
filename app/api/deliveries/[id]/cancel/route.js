import { route, parseBody } from "@/lib/api/route";
import { DELIVERY_EDIT_ROLES } from "@/lib/billing";
import { cancelSchema } from "@/lib/validations/billing";
import { cancelDeliveryNote } from "@/lib/services/delivery.service";

export const POST = route(
  DELIVERY_EDIT_ROLES,
  async ({ request, params, session }) => {
    const { reason } = await parseBody(request, cancelSchema);
    await cancelDeliveryNote(params.id, reason, session.user.id);
    return { ok: true };
  },
  "POST /api/deliveries/[id]/cancel",
);
