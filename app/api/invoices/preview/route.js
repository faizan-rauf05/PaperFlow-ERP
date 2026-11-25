import { route } from "@/lib/api/route";
import { BILLING_EDIT_ROLES } from "@/lib/billing";
import { buildInvoiceDraft } from "@/lib/services/invoice.service";

/** GET /api/invoices/preview?deliveryNoteId= — what the invoice will contain. */
export const GET = route(
  BILLING_EDIT_ROLES,
  async ({ request }) => {
    const id = new URL(request.url).searchParams.get("deliveryNoteId");
    if (!id) return { body: { error: "deliveryNoteId is required" }, status: 400 };
    const { order, ...draft } = await buildInvoiceDraft(id);
    return { draft: { ...draft, orderNo: order.orderNo } };
  },
  "GET /api/invoices/preview",
);
