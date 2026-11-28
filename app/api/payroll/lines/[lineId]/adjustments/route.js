import { route, parseBody } from "@/lib/api/route";
import { PAYROLL_ROLES } from "@/lib/payroll";
import { adjustmentSchema } from "@/lib/validations/payroll";
import { addAdjustment } from "@/lib/services/payroll.service";

/** POST — add a bonus or deduction with a note. */
export const POST = route(
  PAYROLL_ROLES,
  async ({ request, params }) => {
    const input = await parseBody(request, adjustmentSchema);
    return { body: { line: await addAdjustment(params.lineId, input) }, status: 201 };
  },
  "POST /api/payroll/lines/[lineId]/adjustments",
);
