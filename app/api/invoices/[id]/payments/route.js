import { route, parseBody } from "@/lib/api/route";
import { BILLING_EDIT_ROLES } from "@/lib/billing";
import { paymentSchema } from "@/lib/validations/billing";
import { recordPayment } from "@/lib/services/invoice.service";

/** POST — record a (possibly partial) payment against the invoice. */
export const POST = route(
  BILLING_EDIT_ROLES,
  async ({ request, params, session }) => {
    const input = await parseBody(request, paymentSchema);
    const payment = await recordPayment(params.id, input, session.user.id);
    return { body: { payment }, status: 201 };
  },
  "POST /api/invoices/[id]/payments",
);
