import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCustomer } from "@/lib/auth/customer";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { razorpayConfigured } from "@/lib/env";
import { CheckoutFlow } from "@/components/store/CheckoutFlow";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const customer = await getCustomer();
  if (!customer) redirect("/login?next=/checkout");
  const [addresses, s, last] = await Promise.all([
    db.address.findMany({ where: { customerId: customer.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] }),
    getSettings(),
    db.order.findFirst({ where: { customerId: customer.id, status: { not: "CANCELLED" } }, orderBy: { placedAt: "desc" }, select: {
        paymentMethod: true, shipName: true, shipPhone: true, shipHouse: true, shipStreet: true, shipArea: true, shipPincode: true,
        billName: true, billPhone: true, billAddress: true, billCity: true, billState: true, billPincode: true, billGstin: true, billBusinessName: true,
      },
    }),
  ]);
  const online = razorpayConfigured();
  // Remember last time's bill-to (e.g. a business GSTIN) so a repeat buyer doesn't retype it.
  const lastBilling =
    last?.billName && last.billAddress && last.billCity && last.billState && last.billPincode && last.billPhone
      ? {
          name: last.billName, phone: last.billPhone, address: last.billAddress, city: last.billCity, state: last.billState, pincode: last.billPincode,
          gstin: last.billGstin || "", businessName: last.billBusinessName || "",
          sameAsDelivery: last.billName === last.shipName && last.billPincode === last.shipPincode && last.billAddress === [last.shipHouse, last.shipStreet, last.shipArea].join(", "),
        }
      : null;
  return (
    <div className="container-x pt-5 sm:pt-6">
      <h1 className="font-display text-[1.9rem] sm:text-[2.6rem]">Checkout</h1>
      <CheckoutFlow
        customer={{ name: customer.name || "", email: customer.email || "", phone: customer.phone }}
        addresses={addresses}
        payments={{ UPI: online && s.payments.upi, CARD: online && s.payments.card, NETBANKING: online && s.payments.netbanking, COD: s.payments.cod && s.shipping.codEnabled }}
        onlineConfigured={online}
        lastPayment={(last?.paymentMethod as "UPI" | "CARD" | "NETBANKING" | "COD" | undefined) ?? null}
        lastBilling={lastBilling}
        shipping={{ expressEnabled: s.shipping.expressEnabled, expressFee: s.shipping.expressFee, expressDaysSaved: s.shipping.expressDaysSaved }}
      />
    </div>
  );
}
