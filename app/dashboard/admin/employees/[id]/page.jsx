import { EmployeeDetail } from "@/components/employees/employee-detail";

export const metadata = { title: "Employee" };

export default async function EmployeePage({ params }) {
  const { id } = await params;
  return <EmployeeDetail id={id} base="/dashboard/admin" canManagePortal={true} />;
}
