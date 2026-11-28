import { route, parseBody } from "@/lib/api/route";
import { BILLING_EDIT_ROLES } from "@/lib/billing";
import { cancelSchema } from "@/lib/validations/billing";
import { voidInvoice } from "@/lib/services/invoice.service";

/** POST /api/invoices/[id]/void — body `{ reason }`. Only while the invoice has no payments. */
export const POST = route(
  BILLING_EDIT_ROLES,
  async ({ request, params, session }) => {
    const { reason } = await parseBody(request, cancelSchema);
    await voidInvoice(params.id, reason, session.user.id);
    return { ok: true };
  },
  "POST /api/invoices/[id]/void",
);
