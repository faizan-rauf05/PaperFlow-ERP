import { route } from "@/lib/api/route";
import { BILLING_EDIT_ROLES } from "@/lib/billing";
import { deletePayment } from "@/lib/services/invoice.service";

/** DELETE — remove a payment recorded by mistake (audited). */
export const DELETE = route(
  BILLING_EDIT_ROLES,
  async ({ params, session }) => {
    await deletePayment(params.id, params.paymentId, session.user.id);
    return { ok: true };
  },
  "DELETE /api/invoices/[id]/payments/[paymentId]",
);
