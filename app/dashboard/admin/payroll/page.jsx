import { PayrollList } from "@/components/payroll/payroll-list";

export const metadata = { title: "Payroll" };

export default function PayrollPage() {
  return <PayrollList base="/dashboard/admin" />;
}
