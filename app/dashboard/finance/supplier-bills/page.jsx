import { SupplierBillsPage } from "@/components/supplier-bills/bills-page";

export const metadata = { title: "Supplier bills" };

export default function Page() {
  return <SupplierBillsPage base="/dashboard/finance" />;
}
