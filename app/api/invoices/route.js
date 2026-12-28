import { route, parseBody } from "@/lib/api/route";
import { BILLING_EDIT_ROLES, BILLING_VIEW_ROLES } from "@/lib/billing";
import { issueInvoiceSchema } from "@/lib/validations/billing";
import { issueInvoice, listInvoices } from "@/lib/services/invoice.service";
import { pageInfo, readPaging } from "@/lib/pagination";

const STATES = ["open", "overdue", "paid", "void"];

/** GET /api/invoices?state=open|overdue|paid|void&orderId=&search= */
export const GET = route(
  BILLING_VIEW_ROLES,
  async ({ request, scope }) => {
    const sp = new URL(request.url).searchParams;
    const state = sp.get("state");
    const paging = readPaging(sp);
    const { invoices, total, outstanding } = await listInvoices(
      {
        state: STATES.includes(state) ? state : undefined,
        orderId: sp.get("orderId") || undefined,
        search: sp.get("search")?.trim() || undefined,
      },
      scope,
      paging,
    );
    return { invoices, outstanding, pagination: pageInfo(total, paging) };
  },
  "GET /api/invoices",
);

/** POST /api/invoices — invoice a customer-approved order (Finance/Admin). */
export const POST = route(
  BILLING_EDIT_ROLES,
  async ({ request, session }) => {
    const input = await parseBody(request, issueInvoiceSchema);
    const invoice = await issueInvoice(input, session.user.id);
    return { body: { invoice }, status: 201 };
  },
  "POST /api/invoices",
);
