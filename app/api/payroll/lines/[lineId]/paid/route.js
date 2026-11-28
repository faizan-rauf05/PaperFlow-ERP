import { route, parseBody } from "@/lib/api/route";
import { PAYROLL_ROLES } from "@/lib/payroll";
import { markPaidSchema } from "@/lib/validations/payroll";
import { markLinePaid, markLineUnpaid } from "@/lib/services/payroll.service";

/** POST: this employee has been paid. */
export const POST = route(
  PAYROLL_ROLES,
  async ({ request, params, session }) => {
    const input = await parseBody(request, markPaidSchema);
    return { run: await markLinePaid(params.lineId, input, session.user.id) };
  },
  "POST /api/payroll/lines/[lineId]/paid",
);

/** DELETE: undo a payment recorded by mistake. */
export const DELETE = route(
  PAYROLL_ROLES,
  async ({ params, session }) => ({ run: await markLineUnpaid(params.lineId, session.user.id, session.user.role) }),
  "DELETE /api/payroll/lines/[lineId]/paid",
);
