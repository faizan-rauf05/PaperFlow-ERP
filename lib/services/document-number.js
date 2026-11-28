import { prisma } from "@/lib/prisma";

/**
 * Next "PREFIX-YYYY-NNNN" number for a model's unique number field: the
 * highest one this year + 1, so deleting or cancelling never reuses a number.
 */
export async function nextDocumentNo(model, field, prefix, db = prisma) {
  const yearPrefix = `${prefix}-${new Date().getFullYear()}-`;
  const latest = await db[model].findFirst({
    where: { [field]: { startsWith: yearPrefix } },
    orderBy: { [field]: "desc" },
    select: { [field]: true },
  });
  // Zero-padded to 4 digits, so text order = numeric order (up to 9999 a year).
  const seq = latest ? parseInt(latest[field].slice(yearPrefix.length), 10) || 0 : 0;
  return `${yearPrefix}${String(seq + 1).padStart(4, "0")}`;
}

function isNumberCollision(error, field) {
  if (error?.code !== "P2002") return false;
  const target = error.meta?.target ?? error.meta?.driverAdapterError?.cause?.constraint?.fields;
  return (Array.isArray(target) ? target.join(" ") : String(target || "")).includes(field) || !target;
}

/**
 * Runs `create(number)` with a fresh number, retrying when two documents
 * were numbered at the same moment (unique-constraint collision).
 */
export async function withDocumentNo(model, field, prefix, create, attempts = 3) {
  for (let attempt = 1; ; attempt++) {
    const number = await nextDocumentNo(model, field, prefix);
    try {
      return await create(number);
    } catch (error) {
      if (attempt >= attempts || !isNumberCollision(error, field)) throw error;
    }
  }
}
