import { route, parseBody } from "@/lib/api/route";
import { EMPLOYEE_ROLES } from "@/lib/employees";
import { employeeSchema } from "@/lib/validations/employee";
import { getEmployee, updateEmployee } from "@/lib/services/employee.service";

/** GET /api/employees/[id] (HR/Admin) */
export const GET = route(
  EMPLOYEE_ROLES,
  async ({ params }) => ({ employee: await getEmployee(params.id) }),
  "GET /api/employees/[id]",
);

/** PUT /api/employees/[id] — update the record (HR/Admin). */
export const PUT = route(
  EMPLOYEE_ROLES,
  async ({ request, params, session }) => {
    const input = await parseBody(request, employeeSchema);
    return { employee: await updateEmployee(params.id, input, session.user.id) };
  },
  "PUT /api/employees/[id]",
);
