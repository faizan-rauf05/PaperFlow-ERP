import { EmployeeForm } from "@/components/employees/employee-form";

export const metadata = { title: "Add employee" };

export default function NewEmployeePage() {
  return <EmployeeForm base="/dashboard/admin" />;
}
