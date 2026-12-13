import type { Metadata } from "next";
import { getOwnOrder, requireCustomerPage } from "@/lib/account";
import { Invoice } from "@/components/Invoice";

export const metadata: Metadata = { title: "Invoice", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function InvoicePage({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const c = await requireCustomerPage(`/account/orders/${number}/invoice`);
  const order = await getOwnOrder(number, c.id);
  return <Invoice order={order} />;
}
