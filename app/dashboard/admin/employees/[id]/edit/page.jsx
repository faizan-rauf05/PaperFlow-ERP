import { EmployeeEdit } from "@/components/employees/employee-edit";

export const metadata = { title: "Edit employee" };

export default async function EditEmployeePage({ params }) {
  const { id } = await params;
  return <EmployeeEdit id={id} base="/dashboard/admin" />;
}
