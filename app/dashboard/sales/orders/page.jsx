import { SalesOrdersList } from "./_components/sales-orders-list";

export const metadata = { title: "Orders" };

export default async function SalesOrdersPage({ searchParams }) {
  const { open } = await searchParams;
  return <SalesOrdersList openOrderId={typeof open === "string" ? open : null} />;
}
