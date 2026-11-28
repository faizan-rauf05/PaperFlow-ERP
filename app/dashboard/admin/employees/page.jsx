import { EmployeesList } from "@/components/employees/employees-list";

export const metadata = { title: "Employees" };

export default function EmployeesPage() {
  return <EmployeesList base="/dashboard/admin" />;
}
