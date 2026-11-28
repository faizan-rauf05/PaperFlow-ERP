import { route } from "@/lib/api/route";
import { PAYROLL_APPROVE_ROLES } from "@/lib/payroll";
import { reopenRun } from "@/lib/services/payroll.service";

/** POST — Admin reopens an approved payroll. */
export const POST = route(
  PAYROLL_APPROVE_ROLES,
  async ({ params, session }) => ({ run: await reopenRun(params.id, session.user.id) }),
  "POST /api/payroll/[id]/reopen",
);
