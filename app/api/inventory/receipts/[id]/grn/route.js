import { route } from "@/lib/api/route";
import { prisma } from "@/lib/prisma";
import { RECEIPT_INCLUDE } from "@/lib/services/stock-receipt.service";
import { renderGrnPdf } from "@/lib/pdf/grn-document";

/** GET — the goods received note for a delivery, as a PDF. No prices on it. */
export const GET = route(
  ["WAREHOUSE", "MANAGER", "ADMIN", "FINANCE"],
  async ({ params }) => {
    const receipt = await prisma.stockReceipt.findUnique({ where: { id: params.id }, include: RECEIPT_INCLUDE });
    if (!receipt) return { body: { error: "Receipt not found" }, status: 404 };
    const buffer = await renderGrnPdf(receipt);
    return new Response(buffer, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="grn-${receipt.id.slice(-8).toUpperCase()}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  },
  "GET /api/inventory/receipts/[id]/grn",
);
