import { route } from "@/lib/api/route";
import { PAYROLL_ROLES } from "@/lib/payroll";
import { deleteRun, getRun } from "@/lib/services/payroll.service";

export const GET = route(PAYROLL_ROLES, async ({ params }) => ({ run: await getRun(params.id) }), "GET /api/payroll/[id]");

/** DELETE — a draft payroll only. */
export const DELETE = route(
  PAYROLL_ROLES,
  async ({ params, session }) => {
    await deleteRun(params.id, session.user.id);
    return { ok: true };
  },
  "DELETE /api/payroll/[id]",
);
