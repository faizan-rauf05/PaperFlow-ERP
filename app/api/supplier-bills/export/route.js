import { route } from "@/lib/api/route";
import { SUPPLIER_BILL_ROLES, billDisplayStatus, BILL_STATUS_META } from "@/lib/supplier-billing";
import { getBusinessPeriods } from "@/lib/business-time";
import { listBills } from "@/lib/services/supplier-bill.service";
import { buildXlsx } from "@/lib/xlsx";

const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const STATES = ["open", "overdue", "paid"];
const ymd = (d) => (d ? new Date(d).toISOString().slice(0, 10) : "");

/** GET ?state=&supplierId=&search= — the bills (same filters as the list) as an Excel sheet: what we owe and what we paid. */
export const GET = route(
  SUPPLIER_BILL_ROLES,
  async ({ request }) => {
    const sp = new URL(request.url).searchParams;
    const state = sp.get("state");
    // The sheet carries every bill that matches, not one page of them.
    const { bills } = await listBills(
      {
        state: STATES.includes(state) ? state : undefined,
        supplierId: sp.get("supplierId") || undefined,
        search: sp.get("search")?.trim() || undefined,
      },
      { skip: 0, take: 5000 },
    );
    const { todayStart } = getBusinessPeriods();
    const buffer = buildXlsx({
      name: "Supplier bills",
      headers: ["Supplier", "Invoice no.", "Invoice date", "Due date", "Currency", "Total", "Paid", "Balance", "Status", "Deliveries"],
      rows: bills.map((b) => [
        b.supplier.name,
        b.billNo,
        ymd(b.billDate),
        ymd(b.dueDate),
        b.currency,
        Number(b.total),
        Number(b.amountPaid),
        Number(b.total) - Number(b.amountPaid),
        BILL_STATUS_META[billDisplayStatus(b, todayStart)].label,
        b._count.receipts,
      ]),
      widths: [28, 18, 14, 14, 10, 14, 14, 14, 14, 12],
      moneyColumns: [5, 6, 7],
    });
    return new Response(buffer, {
      headers: {
        "Content-Type": XLSX_TYPE,
        "Content-Disposition": `attachment; filename="supplier-bills.xlsx"`,
        "Cache-Control": "private, no-store",
      },
    });
  },
  "GET /api/supplier-bills/export",
);
