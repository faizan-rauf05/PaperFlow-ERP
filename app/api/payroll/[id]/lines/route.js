import { route, parseBody } from "@/lib/api/route";
import { PAYROLL_ROLES } from "@/lib/payroll";
import { addLineSchema } from "@/lib/validations/payroll";
import { addLine } from "@/lib/services/payroll.service";

/** POST — add an employee to a draft payroll. */
export const POST = route(
  PAYROLL_ROLES,
  async ({ request, params }) => {
    const { employeeId } = await parseBody(request, addLineSchema);
    return { body: { line: await addLine(params.id, employeeId) }, status: 201 };
  },
  "POST /api/payroll/[id]/lines",
);
