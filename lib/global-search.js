/**
 * What the header search looks through, per role. Shared by the API (which
 * only searches these) and the header (whose placeholder names them), so the
 * box always says exactly what it searches.
 */
export const GLOBAL_SEARCH_GROUPS = [
  { key: "orders", label: "Orders", noun: "orders", roles: ["ADMIN", "MANAGER", "SALES", "WAREHOUSE"] },
  { key: "customers", label: "Customers", noun: "customers", roles: ["ADMIN", "SALES", "FINANCE"] },
  { key: "suppliers", label: "Suppliers", noun: "suppliers", roles: ["ADMIN", "FINANCE", "WAREHOUSE"] },
  { key: "materials", label: "Materials & paper rolls", noun: "materials", roles: ["ADMIN", "MANAGER", "FINANCE", "WAREHOUSE"] },
  { key: "invoices", label: "Invoices", noun: "invoices", roles: ["ADMIN", "MANAGER", "FINANCE"] },
  { key: "deliveries", label: "Deliveries", noun: "deliveries", roles: ["ADMIN", "MANAGER", "FINANCE", "WAREHOUSE"] },
  { key: "supplierBills", label: "Supplier bills", noun: "supplier bills", roles: ["ADMIN", "FINANCE"] },
  { key: "employees", label: "Employees", noun: "employees", roles: ["ADMIN", "HR"] },
  { key: "machines", label: "Machines", noun: "machines", roles: ["ADMIN"] },
  { key: "users", label: "Users", noun: "users", roles: ["ADMIN"] },
];

export const GLOBAL_SEARCH_MIN_LENGTH = 2;

export function globalSearchGroupsFor(role) {
  return GLOBAL_SEARCH_GROUPS.filter((g) => g.roles.includes(role));
}

const joinList = (items) => (items.length === 1 ? items[0] : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);

/** Everything the role's header search covers, e.g. "orders, customers and invoices". */
export function globalSearchScopeText(role) {
  return joinList(globalSearchGroupsFor(role).map((g) => g.noun));
}

/**
 * Header placeholder, e.g. "Search orders, customers and invoices…". Roles with
 * many groups get the first three and "more" (the full list shows on focus).
 * null when the role has nothing to search.
 */
export function globalSearchPlaceholder(role) {
  const nouns = globalSearchGroupsFor(role).map((g) => g.noun);
  if (nouns.length === 0) return null;
  if (nouns.length <= 3) return `Search ${joinList(nouns)}…`;
  return `Search ${nouns.slice(0, 3).join(", ")} and more…`;
}
