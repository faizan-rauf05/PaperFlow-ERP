import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/apiAuth";
import { countNotifications, getNotifications, getUnreadCount } from "@/lib/services/notification.service";
import { resolveNotificationLink } from "@/lib/notification-links";
import { pageInfo, readPaging, wantsPaging } from "@/lib/pagination";
import { serializeModel } from "@/lib/serialize";

export async function GET(request) {
  try {
    const authResult = await requireAuth();
    if (authResult.error) {
      return NextResponse.json(authResult.error.body, { status: authResult.error.status });
    }

    const userId = authResult.session.user.id;
    const { searchParams } = new URL(request.url);
    const unreadOnly = searchParams.get("unreadOnly") === "true";
    const role = authResult.session.user.role;
    // ?page= returns one page of the full history; without it, the latest few (the bell).
    const paging = wantsPaging(searchParams) ? readPaging(searchParams) : null;
    const limit = paging ? paging.take : Number(searchParams.get("limit")) || 20;

    const [rows, unreadCount, total] = await Promise.all([
      getNotifications(userId, { unreadOnly, limit, skip: paging?.skip ?? 0 }),
      getUnreadCount(userId),
      paging ? countNotifications(userId, { unreadOnly }) : Promise.resolve(null),
    ]);
    const notifications = rows.map((n) => ({ ...n, link: resolveNotificationLink(n, role) }));

    return NextResponse.json({
      notifications: serializeModel(notifications),
      unreadCount,
      ...(paging ? { pagination: pageInfo(total, paging) } : {}),
    });
  } catch (error) {
    console.error("GET /api/notifications error:", error);
    return NextResponse.json({ error: "Failed to load notifications" }, { status: 500 });
  }
}
