import { route, parseBody } from "@/lib/api/route";
import { SUPPLIER_BILL_ROLES } from "@/lib/supplier-billing";
import { paymentSchema } from "@/lib/validations/billing";
import { recordPayment } from "@/lib/services/supplier-bill.service";

/** POST — record a (possibly partial) payment to the supplier, in the bill's currency. */
export const POST = route(
  SUPPLIER_BILL_ROLES,
  async ({ request, params, session }) => {
    const input = await parseBody(request, paymentSchema);
    const payment = await recordPayment(params.id, input, session.user.id);
    return { body: { payment }, status: 201 };
  },
  "POST /api/supplier-bills/[id]/payments",
);
