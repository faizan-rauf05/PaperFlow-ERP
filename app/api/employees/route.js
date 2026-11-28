import { route, parseBody } from "@/lib/api/route";
import { EMPLOYEE_ROLES } from "@/lib/employees";
import { employeeSchema } from "@/lib/validations/employee";
import { createEmployee, listEmployees } from "@/lib/services/employee.service";

const VIEWS = ["ACTIVE", "ON_LEAVE", "FORMER", "ALL"];

/** GET /api/employees?view=ACTIVE|ON_LEAVE|FORMER|ALL&department=&search= (HR/Admin) */
export const GET = route(
  EMPLOYEE_ROLES,
  async ({ request }) => {
    const sp = new URL(request.url).searchParams;
    const view = sp.get("view");
    const employees = await listEmployees({
      view: VIEWS.includes(view) ? view : "ACTIVE",
      department: sp.get("department") || undefined,
      search: sp.get("search")?.trim() || undefined,
    });
    return { employees };
  },
  "GET /api/employees",
);

/** POST /api/employees — add an employee (HR/Admin). */
export const POST = route(
  EMPLOYEE_ROLES,
  async ({ request, session }) => {
    const input = await parseBody(request, employeeSchema);
    const employee = await createEmployee(input, session.user.id);
    return { body: { employee }, status: 201 };
  },
  "POST /api/employees",
);
