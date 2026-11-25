import { route, parseBody } from "@/lib/api/route";
import { BILLING_EDIT_ROLES, BILLING_VIEW_ROLES } from "@/lib/billing";
import { issueInvoiceSchema } from "@/lib/validations/billing";
import { issueInvoice, listInvoices } from "@/lib/services/invoice.service";

const STATES = ["open", "overdue", "paid", "cancelled"];

/** GET /api/invoices?state=open|overdue|paid|cancelled&orderId=&search= */
export const GET = route(
  BILLING_VIEW_ROLES,
  async ({ request, scope }) => {
    const sp = new URL(request.url).searchParams;
    const state = sp.get("state");
    const invoices = await listInvoices(
      {
        state: STATES.includes(state) ? state : undefined,
        orderId: sp.get("orderId") || undefined,
        search: sp.get("search")?.trim() || undefined,
      },
      scope,
    );
    return { invoices };
  },
  "GET /api/invoices",
);

/** POST /api/invoices — issue the invoice for a delivered note (Finance/Admin). */
export const POST = route(
  BILLING_EDIT_ROLES,
  async ({ request, session }) => {
    const input = await parseBody(request, issueInvoiceSchema);
    const invoice = await issueInvoice(input, session.user.id);
    return { body: { invoice }, status: 201 };
  },
  "POST /api/invoices",
);
