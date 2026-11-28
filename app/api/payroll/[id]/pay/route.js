import { route, parseBody } from "@/lib/api/route";
import { PAYROLL_ROLES } from "@/lib/payroll";
import { markManyPaidSchema } from "@/lib/validations/payroll";
import { markManyPaid } from "@/lib/services/payroll.service";

/** POST: mark everyone unpaid (or only those paid by one method) as paid. */
export const POST = route(
  PAYROLL_ROLES,
  async ({ request, params, session }) => {
    const input = await parseBody(request, markManyPaidSchema);
    return { run: await markManyPaid(params.id, input, session.user.id) };
  },
  "POST /api/payroll/[id]/pay",
);
