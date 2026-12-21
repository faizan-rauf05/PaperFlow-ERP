import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/apiAuth";
import { serializeModel } from "@/lib/serialize";
import { resolveCustomerSalesRep } from "@/lib/services/customer.service";

const SALES_REP_SELECT = { select: { id: true, name: true } };

export async function GET(request) {
  try {
    const authResult = await requireAuth();
    if (authResult.error) {
      return NextResponse.json(authResult.error.body, {
        status: authResult.error.status,
      });
    }

    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim();

    const customers = await prisma.customer.findMany({
      where: {
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { email: { contains: q, mode: "insensitive" } },
                { phone: { contains: q, mode: "insensitive" } },
                { address: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      include: { salesRep: SALES_REP_SELECT },
      orderBy: { name: "asc" },
    });

    return NextResponse.json({ customers: serializeModel(customers) });
  } catch (error) {
    console.error("GET /api/customers error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

export async function POST(request) {
  try {
    const authResult = await requireAuth();
    if (authResult.error) {
      return NextResponse.json(authResult.error.body, {
        status: authResult.error.status,
      });
    }

    const body = await request.json();
    const name = body?.name?.trim();
    if (!name || name.length < 2) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    // A sales person's new customer is theirs; others choose who it is assigned to (or nobody).
    const { id: userId, role } = authResult.session.user;
    const salesRep = role === "SALES" ? { id: userId } : await resolveCustomerSalesRep(body?.salesRepId);

    const customer = await prisma.customer.create({
      data: {
        name,
        phone: body?.phone?.trim() || null,
        email: body?.email?.trim() || null,
        address: body?.address?.trim() || null,
        notes: body?.notes?.trim() || null,
        salesRepId: salesRep?.id ?? null,
      },
      include: { salesRep: SALES_REP_SELECT },
    });

    return NextResponse.json(
      { customer: serializeModel(customer) },
      { status: 201 },
    );
  } catch (error) {
    if (error.status === 400) return NextResponse.json({ error: error.message }, { status: 400 });
    console.error("POST /api/customers error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
