import { route, parseBody } from "@/lib/api/route";
import { PAYROLL_ROLES } from "@/lib/payroll";
import { lineSchema } from "@/lib/validations/payroll";
import { removeLine, updateLine } from "@/lib/services/payroll.service";

/** PUT — change how this line is paid. */
export const PUT = route(
  PAYROLL_ROLES,
  async ({ request, params }) => {
    const input = await parseBody(request, lineSchema);
    return { line: await updateLine(params.lineId, input) };
  },
  "PUT /api/payroll/lines/[lineId]",
);

/** DELETE — take the employee off this draft payroll. */
export const DELETE = route(
  PAYROLL_ROLES,
  async ({ params }) => {
    await removeLine(params.lineId);
    return { ok: true };
  },
  "DELETE /api/payroll/lines/[lineId]",
);
