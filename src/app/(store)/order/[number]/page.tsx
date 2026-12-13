import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Clock } from "lucide-react";
import { getOwnOrder, requireCustomerPage } from "@/lib/account";
import { ScrollToTop } from "@/components/store/ScrollToTop";
import { formatINR } from "@/lib/utils";
import { OrderDetail } from "@/components/store/OrderDetail";

export const metadata: Metadata = { title: "Order placed", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function OrderPlaced({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const c = await requireCustomerPage(`/order/${number}`);
  const order = await getOwnOrder(number, c.id);
  const confirmed = order.status !== "PENDING" && order.status !== "CANCELLED";
  return (
    <div className="container-x pt-8">
      <ScrollToTop />
      <div className="mx-auto max-w-2xl text-center">
        {confirmed ? (
          <span className="mx-auto grid size-20 place-items-center rounded-full bg-success/10 animate-shine-in">
            <CheckCircle2 className="size-11 text-success" strokeWidth={1.4} />
          </span>
        ) : (
          <span className="mx-auto grid size-20 place-items-center rounded-full bg-champagne-light">
            <Clock className="size-10 text-champagne-deep" strokeWidth={1.4} />
          </span>
        )}
        <h1 className="mt-5 font-display text-[2.2rem] leading-tight sm:text-5xl">{confirmed ? "Thank you — your order is confirmed!" : order.status === "CANCELLED" ? "This order was cancelled" : "We're waiting for your payment"}</h1>
        <p className="mt-3 text-ink-soft">
          Order ID <b className="text-ink" data-testid="order-number">{order.orderNumber}</b> · {formatINR(order.total)} · {order.paymentMethod === "COD" ? "Pay on delivery" : order.paymentStatus === "PAID" ? "Paid online" : "Payment pending"}
        </p>
        {confirmed && <p className="mt-1 text-sm text-muted">We've sent the details to +91 {c.phone}{c.email ? ` and ${c.email}` : ""}.</p>}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href={`/account/orders/${order.orderNumber}`} className="btn-primary">
            Track this order
          </Link>
          <Link href="/" className="btn-outline">
            Continue shopping
          </Link>
        </div>
      </div>
      <div className="mx-auto mt-10 max-w-4xl">
        <OrderDetail order={order} compact />
      </div>
    </div>
  );
}
