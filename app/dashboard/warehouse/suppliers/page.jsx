import { SuppliersManager } from "@/components/suppliers/suppliers-manager";

export const metadata = { title: "Suppliers" };

export default function WarehouseSuppliersPage() {
  return <SuppliersManager readOnly />;
}
