import { route } from "@/lib/api/route";
import { PAYROLL_ROLES } from "@/lib/payroll";
import { resyncLine } from "@/lib/services/payroll.service";

/** POST — pick up the current salary details of the employee. */
export const POST = route(
  PAYROLL_ROLES,
  async ({ params }) => ({ line: await resyncLine(params.lineId) }),
  "POST /api/payroll/lines/[lineId]/resync",
);
