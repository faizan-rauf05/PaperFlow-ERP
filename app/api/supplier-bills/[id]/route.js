import { route, parseBody } from "@/lib/api/route";
import { SUPPLIER_BILL_ROLES } from "@/lib/supplier-billing";
import { supplierBillSchema } from "@/lib/validations/supplier-bill";
import { deleteBill, getBill, updateBill } from "@/lib/services/supplier-bill.service";

export const GET = route(SUPPLIER_BILL_ROLES, async ({ params }) => ({ bill: await getBill(params.id) }), "GET /api/supplier-bills/[id]");

/** PUT — correct the bill's details, total or linked deliveries. */
export const PUT = route(
  SUPPLIER_BILL_ROLES,
  async ({ request, params, session }) => {
    const input = await parseBody(request, supplierBillSchema);
    return { bill: await updateBill(params.id, input, session.user.id) };
  },
  "PUT /api/supplier-bills/[id]",
);

/** DELETE — a bill entered by mistake, with no payments on it. */
export const DELETE = route(
  SUPPLIER_BILL_ROLES,
  async ({ params, session }) => {
    await deleteBill(params.id, session.user.id);
    return { ok: true };
  },
  "DELETE /api/supplier-bills/[id]",
);
