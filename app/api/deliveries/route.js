import { route, parseBody } from "@/lib/api/route";
import { DELIVERY_EDIT_ROLES, DELIVERY_VIEW_ROLES } from "@/lib/billing";
import { deliveryNoteSchema } from "@/lib/validations/billing";
import { createDeliveryNote, listDeliveryNotes } from "@/lib/services/delivery.service";
import { pageInfo, readPaging } from "@/lib/pagination";

const STATUSES = ["PENDING", "DELIVERED", "CANCELLED"];

/** GET /api/deliveries?status=&orderId=&search= */
export const GET = route(
  DELIVERY_VIEW_ROLES,
  async ({ request, scope }) => {
    const sp = new URL(request.url).searchParams;
    const status = sp.get("status");
    const paging = readPaging(sp);
    const { notes, total } = await listDeliveryNotes(
      {
        status: STATUSES.includes(status) ? status : undefined,
        orderId: sp.get("orderId") || undefined,
        search: sp.get("search")?.trim() || undefined,
      },
      scope,
      paging,
    );
    return { deliveryNotes: notes, pagination: pageInfo(total, paging) };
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
