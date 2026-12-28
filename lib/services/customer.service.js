import { prisma } from "@/lib/prisma";

/**
 * Resolves the sales person a customer is assigned to: null for "nobody",
 * else an active SALES user. Anything else is rejected rather than stored.
 */
export async function resolveCustomerSalesRep(salesRepId) {
  if (!salesRepId) return null;
  const rep = await prisma.user.findFirst({
    where: { id: salesRepId, role: "SALES", isActive: true },
    select: { id: true, name: true },
  });
  if (!rep) throw Object.assign(new Error("Selected sales person is not an active sales user"), { status: 400 });
  return rep;
}
