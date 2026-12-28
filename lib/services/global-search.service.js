import { prisma } from "@/lib/prisma";
import { ROLE_DASHBOARDS } from "@/lib/roleAccess";
import { inventoryConfigFor } from "@/lib/inventory-routes";
import { GLOBAL_SEARCH_MIN_LENGTH, globalSearchGroupsFor } from "@/lib/global-search";

/** Results per group: enough to find the record, short enough to scan. */
const PER_GROUP = 5;

const like = (q) => ({ contains: q, mode: "insensitive" });

/** Where an order opens for each role (Sales opens it in the orders list's detail dialog). */
const ORDER_HREF = {
  ADMIN: (o) => `/dashboard/admin/production/${o.id}`,
  MANAGER: (o) => `/dashboard/manager/production/${o.id}`,
  WAREHOUSE: (o) => `/dashboard/warehouse/orders/${o.id}`,
  SALES: (o) => `/dashboard/sales/orders?open=${o.id}`,
};

/**
 * How each group in GLOBAL_SEARCH_GROUPS is looked up. Which roles get which
 * group lives in lib/global-search.js; every link opens that role's own page.
 */
const FINDERS = {
  orders: async (q, user) => {
    const where = {
      OR: [{ orderNo: like(q) }, { customer: { name: like(q) } }],
      // Sales only ever sees their own orders (same rule as GET /api/orders).
      ...(user.role === "SALES" ? { AND: [{ OR: [{ salesRepId: user.id }, { salesRep: user.name }] }] } : {}),
    };
    const orders = await prisma.productionOrder.findMany({
      where,
      select: { id: true, orderNo: true, customer: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: PER_GROUP,
    });
    return orders.map((o) => ({
      id: o.id,
      title: o.orderNo,
      subtitle: o.customer?.name,
      href: ORDER_HREF[user.role](o),
    }));
  },
  customers: async (q, user) => {
    const customers = await prisma.customer.findMany({
      where: { OR: [{ name: like(q) }, { phone: like(q) }, { email: like(q) }] },
      select: { id: true, name: true, phone: true, email: true },
      orderBy: { name: "asc" },
      take: PER_GROUP,
    });
    return customers.map((c) => ({
      id: c.id,
      title: c.name,
      subtitle: c.phone || c.email,
      href: `${ROLE_DASHBOARDS[user.role]}/customers?q=${encodeURIComponent(c.name)}`,
    }));
  },
  suppliers: async (q, user) => {
    const suppliers = await prisma.supplier.findMany({
      where: { OR: [{ name: like(q) }, { contactPerson: like(q) }] },
      select: { id: true, name: true, contactPerson: true },
      orderBy: { name: "asc" },
      take: PER_GROUP,
    });
    return suppliers.map((s) => ({
      id: s.id,
      title: s.name,
      subtitle: s.contactPerson,
      href: `${ROLE_DASHBOARDS[user.role]}/suppliers?q=${encodeURIComponent(s.name)}`,
    }));
  },
  materials: async (q, user) => {
    const materials = await prisma.material.findMany({
      where: { OR: [{ name: like(q) }, { code: like(q) }, { barCode: like(q) }] },
      select: { id: true, name: true, code: true, barCode: true, supplier: { select: { name: true } } },
      orderBy: { name: "asc" },
      take: PER_GROUP,
    });
    const { materialHref } = inventoryConfigFor(user.role);
    return materials.map((m) => ({
      id: m.id,
      title: m.barCode || m.name,
      subtitle: [m.barCode ? m.name : m.code, m.supplier?.name].filter(Boolean).join(" · "),
      href: materialHref(m.id),
    }));
  },
  invoices: async (q, user) => {
    const invoices = await prisma.invoice.findMany({
      where: { OR: [{ invoiceNo: like(q) }, { order: { orderNo: like(q) } }, { customer: { name: like(q) } }] },
      select: { id: true, invoiceNo: true, customer: { select: { name: true } }, order: { select: { orderNo: true } } },
      orderBy: { issueDate: "desc" },
      take: PER_GROUP,
    });
    return invoices.map((i) => ({
      id: i.id,
      title: i.invoiceNo,
      subtitle: [i.order?.orderNo, i.customer?.name].filter(Boolean).join(" · "),
      href: `${ROLE_DASHBOARDS[user.role]}/invoices/${i.id}`,
    }));
  },
  deliveries: async (q, user) => {
    const notes = await prisma.deliveryNote.findMany({
      where: {
        OR: [{ deliveryNo: like(q) }, { order: { orderNo: like(q) } }, { order: { customer: { name: like(q) } } }],
      },
      select: { id: true, deliveryNo: true, order: { select: { orderNo: true, customer: { select: { name: true } } } } },
      orderBy: { createdAt: "desc" },
      take: PER_GROUP,
    });
    return notes.map((n) => ({
      id: n.id,
      title: n.deliveryNo,
      subtitle: [n.order?.orderNo, n.order?.customer?.name].filter(Boolean).join(" · "),
      href: `${ROLE_DASHBOARDS[user.role]}/deliveries/${n.id}`,
    }));
  },
  supplierBills: async (q, user) => {
    const bills = await prisma.supplierBill.findMany({
      where: { OR: [{ billNo: like(q) }, { supplier: { name: like(q) } }] },
      select: { id: true, billNo: true, supplier: { select: { name: true } } },
      orderBy: { billDate: "desc" },
      take: PER_GROUP,
    });
    return bills.map((b) => ({
      id: b.id,
      title: b.billNo,
      subtitle: b.supplier?.name,
      href: `${ROLE_DASHBOARDS[user.role]}/supplier-bills/${b.id}`,
    }));
  },
  employees: async (q, user) => {
    const employees = await prisma.employee.findMany({
      where: { OR: [{ fullName: like(q) }, { employeeNo: like(q) }, { jobTitle: like(q) }] },
      select: { id: true, fullName: true, employeeNo: true, jobTitle: true },
      orderBy: { fullName: "asc" },
      take: PER_GROUP,
    });
    return employees.map((e) => ({
      id: e.id,
      title: e.fullName,
      subtitle: [e.employeeNo, e.jobTitle].filter(Boolean).join(" · "),
      href: `${ROLE_DASHBOARDS[user.role]}/employees/${e.id}`,
    }));
  },
  machines: async (q) => {
    const machines = await prisma.machine.findMany({
      where: { OR: [{ machineCode: like(q) }, { name: like(q) }] },
      select: { id: true, machineCode: true, name: true },
      orderBy: { machineCode: "asc" },
      take: PER_GROUP,
    });
    return machines.map((m) => ({
      id: m.id,
      title: m.machineCode,
      subtitle: m.name,
      href: `/dashboard/admin/machines?q=${encodeURIComponent(m.machineCode)}`,
    }));
  },
  users: async (q) => {
    const users = await prisma.user.findMany({
      where: { OR: [{ name: like(q) }, { email: like(q) }] },
      select: { id: true, name: true, email: true },
      orderBy: { name: "asc" },
      take: PER_GROUP,
    });
    return users.map((u) => ({
      id: u.id,
      title: u.name,
      subtitle: u.email,
      href: `/dashboard/admin/users?q=${encodeURIComponent(u.email)}`,
    }));
  },
};

/**
 * Search everything `user` has a page for. Returns only non-empty groups:
 * [{ key, label, results: [{ id, title, subtitle, href }] }].
 */
export async function globalSearch(q, user) {
  const query = q?.trim() ?? "";
  if (query.length < GLOBAL_SEARCH_MIN_LENGTH) return [];
  const groups = globalSearchGroupsFor(user.role);
  const results = await Promise.all(groups.map((g) => FINDERS[g.key](query, user)));
  return groups
    .map((g, i) => ({ key: g.key, label: g.label, results: results[i] }))
    .filter((g) => g.results.length > 0);
}
