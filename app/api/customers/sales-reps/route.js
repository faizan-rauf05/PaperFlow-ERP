import { NextResponse } from "next/server";
import { requireRoles } from "@/lib/apiAuth";
import { getSalesRepresentatives } from "@/lib/services/order-workflow.service";

/** Active sales people a customer can be assigned to. */
export async function GET() {
  try {
    const authResult = await requireRoles(["ADMIN", "MANAGER", "FINANCE"]);
    if (authResult.error) {
      return NextResponse.json(authResult.error.body, { status: authResult.error.status });
    }
    return NextResponse.json({ salesReps: await getSalesRepresentatives() });
  } catch (error) {
    console.error("GET /api/customers/sales-reps error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
