import { route } from "@/lib/api/route";
import { BILLING_EDIT_ROLES } from "@/lib/billing";
import { applyQuantityAdjustment, previewQuantityAdjustment } from "@/lib/services/invoice.service";

/** GET — what adjusting this invoice to the delivered quantities would change. */
export const GET = route(
  BILLING_EDIT_ROLES,
  async ({ params }) => ({ adjustment: await previewQuantityAdjustment(params.id) }),
  "GET /api/invoices/[id]/adjustment",
);

/** POST — adjust the invoice to the quantities actually delivered (replaces any earlier adjustment). */
export const POST = route(
  BILLING_EDIT_ROLES,
  async ({ params, session }) => ({ result: await applyQuantityAdjustment(params.id, session.user.id) }),
  "POST /api/invoices/[id]/adjustment",
);
