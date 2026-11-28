import { route } from "@/lib/api/route";
import { DELIVERY_VIEW_ROLES } from "@/lib/billing";
import { getDeliveryNote } from "@/lib/services/delivery.service";
import { renderDeliveryNotePdf } from "@/lib/pdf/billing-documents";

/** GET — the delivery note as a printable PDF (no prices). */
export const GET = route(
  DELIVERY_VIEW_ROLES,
  async ({ params, scope }) => {
    const note = await getDeliveryNote(params.id, scope);
    const buffer = await renderDeliveryNotePdf(note);
    return new Response(buffer, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${note.deliveryNo}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  },
  "GET /api/deliveries/[id]/pdf",
);
