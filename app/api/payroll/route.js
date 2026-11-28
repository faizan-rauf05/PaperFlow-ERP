import { route, parseBody } from "@/lib/api/route";
import { PAYROLL_ROLES } from "@/lib/payroll";
import { createRunSchema } from "@/lib/validations/payroll";
import { createRun, listRuns } from "@/lib/services/payroll.service";

/** GET /api/payroll — all payroll runs. */
export const GET = route(PAYROLL_ROLES, async () => ({ runs: await listRuns() }), "GET /api/payroll");

/** POST /api/payroll — start the payroll for a month. */
export const POST = route(
  PAYROLL_ROLES,
  async ({ request, session }) => {
    const input = await parseBody(request, createRunSchema);
    return { body: await createRun(input, session.user.id), status: 201 };
  },
  "POST /api/payroll",
);
