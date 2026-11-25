import { route, parseBody } from "@/lib/api/route";
import { DELIVERY_EDIT_ROLES, DELIVERY_VIEW_ROLES } from "@/lib/billing";
import { deliveryNoteSchema } from "@/lib/validations/billing";
import { createDeliveryNote, listDeliveryNotes } from "@/lib/services/delivery.service";

const STATUSES = ["PENDING", "DELIVERED", "CANCELLED"];

/** GET /api/deliveries?status=&toInvoice=1&orderId=&search= */
export const GET = route(
  DELIVERY_VIEW_ROLES,
  async ({ request, scope }) => {
    const sp = new URL(request.url).searchParams;
    const status = sp.get("status");
    const notes = await listDeliveryNotes(
      {
        status: STATUSES.includes(status) ? status : undefined,
        toInvoice: sp.get("toInvoice") === "1",
        orderId: sp.get("orderId") || undefined,
        search: sp.get("search")?.trim() || undefined,
      },
      scope,
    );
    return { deliveryNotes: notes };
  },
  "GET /api/deliveries",
);

/** POST /api/deliveries — create a delivery note (Warehouse/Manager/Admin). */
export const POST = route(
  DELIVERY_EDIT_ROLES,
  async ({ request, session }) => {
    const input = await parseBody(request, deliveryNoteSchema);
    const note = await createDeliveryNote(input, session.user.id);
    return { body: { deliveryNote: note }, status: 201 };
  },
  "POST /api/deliveries",
);
