import { route } from "@/lib/api/route";
import { listLinkableUsers } from "@/lib/services/employee.service";

/** GET /api/employees/linkable-users — Admin only: users not yet tied to an employee. */
export const GET = route(["ADMIN"], async () => ({ users: await listLinkableUsers() }), "GET /api/employees/linkable-users");
