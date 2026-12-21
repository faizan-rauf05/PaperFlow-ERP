import { BillDetail } from "@/components/supplier-bills/bill-detail";

export const metadata = { title: "Supplier bill" };

export default async function Page({ params }) {
  const { id } = await params;
  return <BillDetail id={id} base="/dashboard/finance" />;
}
