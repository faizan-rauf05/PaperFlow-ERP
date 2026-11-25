import { NextResponse } from "next/server";
import { requireRoles } from "@/lib/apiAuth";
import { serializeModel } from "@/lib/serialize";

/**
 * Wraps a route handler: checks the caller has one of `roles`, passes
 * `{ request, params, session, scope }`, serializes the returned data, and
 * turns errors carrying a `status` (business-rule errors) into JSON errors.
 * Return `{ body, status }` for a non-200, or a Response to stream as-is.
 */
export function route(roles, handler, label) {
  return async (request, context) => {
    const authResult = await requireRoles(roles);
    if (authResult.error) {
      return NextResponse.json(authResult.error.body, { status: authResult.error.status });
    }
    const { session } = authResult;
    try {
      const params = context?.params ? await context.params : {};
      const result = await handler({
        request,
        params,
        session,
        scope: { role: session.user.role, userId: session.user.id },
      });
      if (result instanceof Response) return result;
      if (result && "body" in result && "status" in result) {
        return NextResponse.json(serializeModel(result.body), { status: result.status });
      }
      return NextResponse.json(serializeModel(result));
    } catch (error) {
      if (error?.status && error.message) {
        return NextResponse.json({ error: error.message }, { status: error.status });
      }
      console.error(`${label} error:`, error);
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
  };
}

/** Parses a JSON body with a zod schema; throws a 400 with the first message. */
export async function parseBody(request, schema) {
  let raw;
  try {
    raw = await request.json();
  } catch {
    throw Object.assign(new Error("Invalid request body"), { status: 400 });
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw Object.assign(new Error(parsed.error.issues[0]?.message || "Invalid input"), { status: 400 });
  }
  return parsed.data;
}
