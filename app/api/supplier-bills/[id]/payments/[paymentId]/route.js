import { route } from "@/lib/api/route";
import { SUPPLIER_BILL_ROLES } from "@/lib/supplier-billing";
import { deletePayment } from "@/lib/services/supplier-bill.service";

/** DELETE — a payment recorded by mistake. */
export const DELETE = route(
  SUPPLIER_BILL_ROLES,
  async ({ params, session }) => {
    await deletePayment(params.id, params.paymentId, session.user.id);
    return { ok: true };
  },
  "DELETE /api/supplier-bills/[id]/payments/[paymentId]",
);
