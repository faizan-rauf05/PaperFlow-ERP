import { route } from "@/lib/api/route";
import { BILLING_VIEW_ROLES } from "@/lib/billing";
import { getInvoice } from "@/lib/services/invoice.service";

export const GET = route(
  BILLING_VIEW_ROLES,
  async ({ params, scope }) => ({ invoice: await getInvoice(params.id, scope) }),
  "GET /api/invoices/[id]",
);
