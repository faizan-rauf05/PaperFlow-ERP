import { route, parseBody } from "@/lib/api/route";
import { portalAccessSchema } from "@/lib/validations/employee";
import { grantPortalAccess, unlinkPortal } from "@/lib/services/employee.service";

/**
 * POST /api/employees/[id]/portal — Admin only. Gives the employee a portal
 * account (`mode: "create"`) or links an existing user (`mode: "link"`).
 * Switching access on/off or changing the role goes through PUT /api/users/[id].
 */
export const POST = route(
  ["ADMIN"],
  async ({ request, params, session }) => {
    const input = await parseBody(request, portalAccessSchema);
    const result = await grantPortalAccess(params.id, input, session.user.id);
    return { body: result, status: 201 };
  },
  "POST /api/employees/[id]/portal",
);

/** DELETE /api/employees/[id]/portal — Admin only. Detaches the account (it stays as it is). */
export const DELETE = route(
  ["ADMIN"],
  async ({ params, session }) => {
    await unlinkPortal(params.id, session.user.id);
    return { success: true };
  },
  "DELETE /api/employees/[id]/portal",
);
