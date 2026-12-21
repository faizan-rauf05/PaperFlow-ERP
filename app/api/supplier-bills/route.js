import { route, parseBody } from "@/lib/api/route";
import { SUPPLIER_BILL_ROLES } from "@/lib/supplier-billing";
import { supplierBillSchema } from "@/lib/validations/supplier-bill";
import { createBill, listBills } from "@/lib/services/supplier-bill.service";
import { pageInfo, readPaging } from "@/lib/pagination";

const STATES = ["open", "overdue", "paid"];

/** GET /api/supplier-bills?state=open|overdue|paid&supplierId=&search= */
export const GET = route(
  SUPPLIER_BILL_ROLES,
  async ({ request }) => {
    const sp = new URL(request.url).searchParams;
    const state = sp.get("state");
    const paging = readPaging(sp);
    const { bills, total } = await listBills(
      {
        state: STATES.includes(state) ? state : undefined,
        supplierId: sp.get("supplierId") || undefined,
        search: sp.get("search")?.trim() || undefined,
      },
      paging,
    );
    return { bills, pagination: pageInfo(total, paging) };
  },
  "GET /api/supplier-bills",
);

/** POST /api/supplier-bills — enter a supplier's invoice and link its deliveries. */
export const POST = route(
  SUPPLIER_BILL_ROLES,
  async ({ request, session }) => {
    const input = await parseBody(request, supplierBillSchema);
    const bill = await createBill(input, session.user.id);
    return { body: { bill }, status: 201 };
  },
  "POST /api/supplier-bills",
);
