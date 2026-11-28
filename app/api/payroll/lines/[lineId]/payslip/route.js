import { route } from "@/lib/api/route";
import { PAYROLL_ROLES } from "@/lib/payroll";
import { getLine } from "@/lib/services/payroll.service";
import { renderPayslipPdf } from "@/lib/pdf/payslip-document";

/** GET — the payslip as a PDF, from the stored payroll line. */
export const GET = route(
  PAYROLL_ROLES,
  async ({ params }) => {
    const line = await getLine(params.lineId);
    const buffer = await renderPayslipPdf(line);
    return new Response(buffer, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="payslip-${line.employeeNo}-${line.run.month}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  },
  "GET /api/payroll/lines/[lineId]/payslip",
);
