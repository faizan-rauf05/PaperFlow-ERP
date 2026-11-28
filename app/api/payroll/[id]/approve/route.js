import { route } from "@/lib/api/route";
import { PAYROLL_APPROVE_ROLES } from "@/lib/payroll";
import { approveRun } from "@/lib/services/payroll.service";

/** POST — Admin approves the payroll. */
export const POST = route(
  PAYROLL_APPROVE_ROLES,
  async ({ params, session }) => ({ run: await approveRun(params.id, session.user.id) }),
  "POST /api/payroll/[id]/approve",
);
