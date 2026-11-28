import { PayrollDetail } from "@/components/payroll/payroll-detail";

export const metadata = { title: "Payroll" };

export default async function PayrollRunPage({ params }) {
  const { id } = await params;
  return <PayrollDetail id={id} base="/dashboard/admin" canApprove={true} />;
}
