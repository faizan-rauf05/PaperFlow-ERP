const ROLE_DASHBOARDS = {
  ADMIN: "/dashboard/admin",
  MANAGER: "/dashboard/manager",
  WORKER: "/dashboard/worker",
  SALES: "/dashboard/sales",
  FINANCE: "/dashboard/finance",
  WAREHOUSE: "/dashboard/warehouse",
  HR: "/dashboard/hr",
};

const M2_ADMIN_PREFIXES = [
  "/dashboard/admin",
  "/api/users",
  "/api/employees",
  "/api/payroll",
  "/api/audit-logs",
  "/api/materials",
  "/api/customers",
  "/api/suppliers",
  "/api/inventory",
  "/api/machines",
  "/api/production",
  "/api/orders",
  "/api/cliches",
  "/api/bag-specs",
  "/api/workers",
  "/api/defect-types",
  "/api/defect-categories",
  "/api/uploads",
  "/api/units",
  "/api/kpi",
  "/api/deliveries",
  "/api/invoices",
  "/api/search",
  "/api/notifications",
  "/api/exchange-rate",
  "/api/supplier-bills",
];

const M2_MANAGER_PREFIXES = [
  "/dashboard/manager",
  "/api/production",
  "/api/orders",
  "/api/cliches",
  "/api/users",
  "/api/inventory",
  "/api/materials",
  "/api/customers",
  "/api/suppliers",
  "/api/machines",
  "/api/bag-specs",
  "/api/workers",
  "/api/defect-types",
  "/api/uploads",
  "/api/units",
  "/api/search",
  "/api/notifications",
  "/api/exchange-rate",
  "/api/deliveries",
  "/api/invoices",
];

const M2_WORKER_PREFIXES = [
  "/dashboard/worker",
  "/api/production",
  "/api/orders",
  "/api/materials",
  "/api/machines",
  "/api/defect-types",
  "/api/uploads",
  "/api/units",
  "/api/notifications",
];

const M2_SALES_PREFIXES = [
  "/dashboard/sales",
  "/api/customers",
  "/api/orders",
  "/api/cliches",
  "/api/users",
  "/api/quotations",
  "/api/sales-orders",
  "/api/visits",
  "/api/deliveries",
  "/api/invoices",
  "/api/uploads",
  "/api/units",
  "/api/search",
  "/api/notifications",
];

const M2_FINANCE_PREFIXES = [
  "/dashboard/finance",
  "/api/invoices",
  "/api/deliveries",
  "/api/orders",
  "/api/customers",
  "/api/suppliers",
  "/api/supplier-bills",
  "/api/materials",
  "/api/inventory",
  "/api/exchange-rate",
  "/api/uploads",
  "/api/units",
  "/api/search",
  "/api/notifications",
]

const M2_WAREHOUSE_PREFIXES = [
  "/dashboard/warehouse",
  "/api/materials",
  "/api/inventory",
  "/api/suppliers",
  "/api/orders",
  "/api/uploads",
  "/api/units",
  "/api/search",
  "/api/notifications",
  "/api/exchange-rate",
  "/api/deliveries",
];

// HR sees employee records and payroll only — nothing about orders, stock or customer money.
const M2_HR_PREFIXES = [
  "/dashboard/hr",
  "/api/employees",
  "/api/payroll",
  "/api/search",
  "/api/notifications",
];

export function isRouteAllowedForRole(role, pathname) {
  const rules = {
    ADMIN: M2_ADMIN_PREFIXES,
    MANAGER: M2_MANAGER_PREFIXES,
    WORKER: M2_WORKER_PREFIXES,
    SALES: M2_SALES_PREFIXES,
    FINANCE: M2_FINANCE_PREFIXES,
    WAREHOUSE: M2_WAREHOUSE_PREFIXES,
    HR: M2_HR_PREFIXES,
  };

  const prefixes = rules[role] || [];
  return prefixes.some((prefix) => pathname.startsWith(prefix));
}

export function getRoleDashboard(role) {
  return ROLE_DASHBOARDS[role] || "/login";
}

export { ROLE_DASHBOARDS };
