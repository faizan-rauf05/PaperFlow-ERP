import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/apiAuth";
import { globalSearch } from "@/lib/services/global-search.service";

/**
 * GET /api/search?q= — the header search. Looks only through what the
 * signed-in role has pages for (lib/global-search.js), up to 5 hits per group.
 */
export async function GET(request) {
  try {
    const authResult = await requireAuth();
    if (authResult.error) {
      return NextResponse.json(authResult.error.body, { status: authResult.error.status });
    }
    const q = new URL(request.url).searchParams.get("q");
    const groups = await globalSearch(q, authResult.session.user);
    return NextResponse.json({ groups });
  } catch (error) {
    console.error("GET /api/search error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
