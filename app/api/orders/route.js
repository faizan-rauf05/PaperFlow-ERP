import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireSalesOrAbove } from "@/lib/apiAuth";
import { createSalesOrder } from "@/lib/services/order-workflow.service";
import { salesOrderSchema } from "@/lib/validations/sales-order";
import { canSeeCost, withoutOrderMaterialCost } from "@/lib/api/cost-visibility";
import { serializeModel } from "@/lib/serialize";
import { pageInfo, readPaging, wantsPaging } from "@/lib/pagination";

/** The three list views: archived hides an order whatever its status. */
const VIEW_WHERE = {
  active: { isArchived: false, status: { not: "CANCELLED" } },
  cancelled: { isArchived: false, status: "CANCELLED" },
  archived: { isArchived: true },
};

export async function GET(request) {
  try {
    const authResult = await requireAuth();
    if (authResult.error) {
      return NextResponse.json(authResult.error.body, { status: authResult.error.status });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const customerId = searchParams.get("customerId");
    const salesRepId = searchParams.get("salesRepId");

    const where = {};
    if (status) where.status = status;
    if (customerId) where.customerId = customerId;
    if (salesRepId) where.salesRepId = salesRepId;

    // If logged in user is SALES role, optionally limit or include their orders unless admin/manager
    const user = authResult.session.user;
    if (user.role === "SALES" && !salesRepId) {
      where.OR = [{ salesRepId: user.id }, { salesRep: user.name }];
    }

    // Optional list filters: ?view=active|cancelled|archived and ?q= (order no., customer, sales rep).
    const view = searchParams.get("view");
    const q = searchParams.get("q")?.trim();
    const and = [];
    if (VIEW_WHERE[view]) and.push(VIEW_WHERE[view]);
    if (q) {
      and.push({
        OR: [
          { orderNo: { contains: q, mode: "insensitive" } },
          { customer: { name: { contains: q, mode: "insensitive" } } },
          { salesRep: { contains: q, mode: "insensitive" } },
          { salesRepUser: { name: { contains: q, mode: "insensitive" } } },
        ],
      });
    }
    if (and.length) where.AND = and;

    // With ?page= the list comes one page at a time; without it, the full list as before.
    const paging = wantsPaging(searchParams) ? readPaging(searchParams) : null;

    // Headline counts for the list pages' cards: every live order, whatever page or filter is showing.
    const countWhere = { ...where, isArchived: false };
    delete countWhere.status;
    delete countWhere.AND;

    const [orders, total, statusCounts] = await Promise.all([
      prisma.productionOrder.findMany({
      where,
      include: {
        customer: true,
        salesRepUser: { select: { id: true, name: true, email: true } },
        assignedWorker: { select: { id: true, name: true, email: true } },
        lines: {
          orderBy: { lineNo: "asc" },
          include: {
            cliche: true,
            stages: { orderBy: { sequence: "asc" } },
            suggestedMaterials: { orderBy: { role: "asc" }, include: { material: true } },
          },
        },
        approvals: {
          orderBy: { createdAt: "desc" },
          take: 1,
          include: {
            requestedBy: { select: { id: true, name: true, email: true } },
            reviewedBy: { select: { id: true, name: true, email: true } },
          },
        },
        quoteApprovals: {
          orderBy: { generatedAt: "desc" },
          include: {
            sentBy: { select: { id: true, name: true, email: true } },
            markedBy: { select: { id: true, name: true, email: true } },
          },
        },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      ...(paging ? { skip: paging.skip, take: paging.take } : {}),
    }),
      paging ? prisma.productionOrder.count({ where }) : Promise.resolve(null),
      paging ? prisma.productionOrder.groupBy({ by: ["status"], where: countWhere, _count: { _all: true } }) : Promise.resolve(null),
    ]);

    // Material cost is Admin/Manager-only (same rule as /api/materials).
    const ordersOut = canSeeCost(user.role) ? orders : orders.map(withoutOrderMaterialCost);

    return NextResponse.json({
      orders: serializeModel(ordersOut),
      ...(paging
        ? {
            pagination: pageInfo(total, paging),
            counts: Object.fromEntries(statusCounts.map((r) => [r.status, r._count._all])),
          }
        : {}),
    });
  } catch (error) {
    console.error("GET /api/orders error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// Proposals can be created by Sales, Admin and Manager.
export async function POST(request) {
  try {
    const authResult = await requireSalesOrAbove();
    if (authResult.error) {
      return NextResponse.json(authResult.error.body, { status: authResult.error.status });
    }

    const parsed = salesOrderSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid order data" }, { status: 400 });
    }

    const { id: userId, role } = authResult.session.user;
    const order = await createSalesOrder({
      ...parsed.data,
      // A sales rep's proposal is always their own; Admin/Manager pick a rep (or none).
      salesRepId: role === "SALES" ? userId : parsed.data.salesRepId,
      createdById: userId,
    });

    return NextResponse.json({ order: serializeModel(order) }, { status: 201 });
  } catch (error) {
    console.error("POST /api/orders error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to create order" },
      { status: error.status || 400 },
    );
  }
}
