import { route } from "@/lib/api/route";
import { SUPPLIER_BILL_ROLES } from "@/lib/supplier-billing";
import { listBillableReceipts } from "@/lib/services/supplier-bill.service";

/** GET ?supplierId=&billId= — a supplier's deliveries not on any bill (plus those already on `billId`). */
export const GET = route(
  SUPPLIER_BILL_ROLES,
  async ({ request }) => {
    const sp = new URL(request.url).searchParams;
    return { receipts: await listBillableReceipts(sp.get("supplierId"), sp.get("billId") || undefined) };
  },
  "GET /api/supplier-bills/billable-receipts",
);
