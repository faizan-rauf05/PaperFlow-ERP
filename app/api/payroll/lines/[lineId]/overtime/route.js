import { route, parseBody } from "@/lib/api/route";
import { PAYROLL_ROLES } from "@/lib/payroll";
import { overtimeSchema } from "@/lib/validations/payroll";
import { addOvertime } from "@/lib/services/payroll.service";

/** POST — add an overtime entry (type chosen each time). */
export const POST = route(
  PAYROLL_ROLES,
  async ({ request, params }) => {
    const input = await parseBody(request, overtimeSchema);
    return { body: { line: await addOvertime(params.lineId, input) }, status: 201 };
  },
  "POST /api/payroll/lines/[lineId]/overtime",
);
