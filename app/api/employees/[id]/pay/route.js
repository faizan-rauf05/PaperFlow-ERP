import { route, parseBody } from "@/lib/api/route";
import { PAYROLL_ROLES } from "@/lib/payroll";
import { employeePaySchema } from "@/lib/validations/payroll";
import { updateEmployeePay } from "@/lib/services/employee.service";

/** PUT /api/employees/[id]/pay — salary, allowance and payment method (HR/Admin). */
export const PUT = route(
  PAYROLL_ROLES,
  async ({ request, params, session }) => {
    const input = await parseBody(request, employeePaySchema);
    return { employee: await updateEmployeePay(params.id, input, session.user.id) };
  },
  "PUT /api/employees/[id]/pay",
);
