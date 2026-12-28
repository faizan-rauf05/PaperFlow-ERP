import { route } from "@/lib/api/route";
import { PAYROLL_ROLES, payMethodLabel } from "@/lib/payroll";
import { getRun } from "@/lib/services/payroll.service";
import { buildXlsx } from "@/lib/xlsx";

const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** GET — the month's payroll as an Excel sheet: salary, extras and how each person is paid. */
export const GET = route(
  PAYROLL_ROLES,
  async ({ params }) => {
    const run = await getRun(params.id);
    const n = (v) => Number(v ?? 0);
    const buffer = buildXlsx({
      name: `Payroll ${run.month}`,
      headers: [
        "No.",
        "Name",
        "Job title",
        "Salary paid by",
        "Basic salary",
        "Allowance",
        "Overtime",
        "Bonus",
        "Deductions",
        "Net pay",
        "Bank transfer",
        "Cash",
      ],
      rows: run.lines.map((l) => [
        l.employeeNo,
        l.employeeName,
        l.jobTitle,
        payMethodLabel(l.paymentMethod),
        n(l.basicSalary),
        n(l.allowance),
        n(l.overtimeTotal),
        n(l.bonusTotal),
        n(l.deductionTotal),
        n(l.netPay),
        n(l.bank),
        n(l.cash),
      ]),
      totals: [
        "Total",
        "",
        "",
        "",
        run.totals.basic,
        run.totals.allowance,
        run.totals.overtime,
        run.totals.bonus,
        run.totals.deductions,
        run.totals.net,
        run.totals.bank,
        run.totals.cash,
      ],
      widths: [10, 28, 24, 16, 14, 12, 12, 12, 12, 14, 14, 12],
      moneyColumns: [4, 5, 6, 7, 8, 9, 10, 11],
    });
    return new Response(buffer, {
      headers: {
        "Content-Type": XLSX_TYPE,
        "Content-Disposition": `attachment; filename="payroll-${run.month}.xlsx"`,
        "Cache-Control": "private, no-store",
      },
    });
  },
  "GET /api/payroll/[id]/export",
);
