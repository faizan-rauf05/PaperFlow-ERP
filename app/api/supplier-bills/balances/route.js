import { route } from "@/lib/api/route";
import { SUPPLIER_BILL_ROLES } from "@/lib/supplier-billing";
import { supplierBalances } from "@/lib/services/supplier-bill.service";

/** GET — what we owe each supplier (per currency), what's overdue, and deliveries not billed yet. */
export const GET = route(SUPPLIER_BILL_ROLES, async () => supplierBalances(), "GET /api/supplier-bills/balances");
