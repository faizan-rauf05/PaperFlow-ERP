import { route } from "@/lib/api/route";
import { PAYROLL_ROLES } from "@/lib/payroll";
import { listAddableEmployees } from "@/lib/services/payroll.service";

export const GET = route(
  PAYROLL_ROLES,
  async ({ params }) => ({ employees: await listAddableEmployees(params.id) }),
  "GET /api/payroll/[id]/addable-employees",
);
