import type { Metadata } from "next";
import { getOwnOrder, requireCustomerPage } from "@/lib/account";
import { OrderDetail } from "@/components/store/OrderDetail";
import { Breadcrumbs } from "@/components/store/Listing";

export const metadata: Metadata = { title: "Order details", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function OrderPage({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const c = await requireCustomerPage(`/account/orders/${number}`);
  const order = await getOwnOrder(number, c.id);
  return (
    <div>
      <div className="mb-4"><Breadcrumbs items={[{ label: "My orders", href: "/account/orders" }, { label: order.orderNumber }]} /></div>
      <OrderDetail order={order} />
    </div>
  );
}
