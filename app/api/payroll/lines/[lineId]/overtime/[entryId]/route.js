import { route } from "@/lib/api/route";
import { PAYROLL_ROLES } from "@/lib/payroll";
import { deleteOvertime } from "@/lib/services/payroll.service";

export const DELETE = route(
  PAYROLL_ROLES,
  async ({ params }) => ({ line: await deleteOvertime(params.lineId, params.entryId) }),
  "DELETE /api/payroll/lines/[lineId]/overtime/[entryId]",
);
