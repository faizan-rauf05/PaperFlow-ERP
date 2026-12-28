import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRoles } from "@/lib/apiAuth";
import { getOrderTimeline } from "@/lib/services/order-events.service";
import { serializeModel } from "@/lib/serialize";

/** The order's history — what changed, who, when and why. Everyone who sees sales orders, except workers. */
export async function GET(request, { params }) {
  try {
    const authResult = await requireRoles(["ADMIN", "MANAGER", "SALES", "FINANCE"]);
    if (authResult.error) {
      return NextResponse.json(authResult.error.body, { status: authResult.error.status });
    }

    const { id } = await params;
    const { id: userId, role } = authResult.session.user;

    // Sales only see the history of their own orders.
    const order = await prisma.productionOrder.findFirst({
      where: { id, ...(role === "SALES" ? { salesRepId: userId } : {}) },
      select: { id: true },
    });
    if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

    const events = await getOrderTimeline(id);
    return NextResponse.json({ events: serializeModel(events) });
  } catch (error) {
    console.error("GET /api/orders/[id]/timeline error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
