import { CustomersManager } from "@/components/customers/customers-manager";

export const metadata = { title: "Customers" };

export default function CustomersPage() {
  return <CustomersManager canDelete />;
}
