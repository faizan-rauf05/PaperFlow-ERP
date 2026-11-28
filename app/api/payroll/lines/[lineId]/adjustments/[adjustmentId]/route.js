import { route } from "@/lib/api/route";
import { PAYROLL_ROLES } from "@/lib/payroll";
import { deleteAdjustment } from "@/lib/services/payroll.service";

export const DELETE = route(
  PAYROLL_ROLES,
  async ({ params }) => ({ line: await deleteAdjustment(params.lineId, params.adjustmentId) }),
  "DELETE /api/payroll/lines/[lineId]/adjustments/[adjustmentId]",
);
