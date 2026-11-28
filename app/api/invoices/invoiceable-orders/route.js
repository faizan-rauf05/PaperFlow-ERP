import { route } from "@/lib/api/route";
import { BILLING_EDIT_ROLES } from "@/lib/billing";
import { listInvoiceableOrders } from "@/lib/services/invoice.service";

/** GET /api/invoices/invoiceable-orders?search= — approved orders with no active invoice (Finance/Admin). */
export const GET = route(
  BILLING_EDIT_ROLES,
  async ({ request }) => {
    const search = new URL(request.url).searchParams.get("search")?.trim() || undefined;
    return { orders: await listInvoiceableOrders({ search }) };
  },
  "GET /api/invoices/invoiceable-orders",
);
