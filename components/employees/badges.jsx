import { Badge } from "@/components/ui/badge";
import { EMPLOYEE_STATUS_META, PORTAL_STATE_META, portalAccessState } from "@/lib/employees";

export function EmployeeStatusBadge({ status }) {
  const meta = EMPLOYEE_STATUS_META[status];
  return (
    <Badge variant="outline" className={meta?.className}>
      {meta?.label ?? status}
    </Badge>
  );
}

/** Whether the employee can sign in: no account, account on, or account switched off. */
export function PortalBadge({ user }) {
  const meta = PORTAL_STATE_META[portalAccessState(user)];
  return (
    <Badge variant="outline" className={meta.className}>
      {meta.label}
    </Badge>
  );
}
