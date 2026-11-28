import { route } from "@/lib/api/route";
import { BILLING_VIEW_ROLES } from "@/lib/billing";
import { getInvoice } from "@/lib/services/invoice.service";
import { renderInvoicePdf } from "@/lib/pdf/billing-documents";

/** GET — the invoice as a PDF, from its stored lines and payments. */
export const GET = route(
  BILLING_VIEW_ROLES,
  async ({ params, scope }) => {
    const invoice = await getInvoice(params.id, scope);
    const buffer = await renderInvoicePdf(invoice);
    return new Response(buffer, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${invoice.invoiceNo}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  },
  "GET /api/invoices/[id]/pdf",
);
