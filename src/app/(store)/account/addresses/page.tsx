import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireCustomerPage } from "@/lib/account";
import { AddressBook } from "@/components/store/AddressBook";

export const metadata: Metadata = { title: "Addresses", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Addresses() {
  const c = await requireCustomerPage("/account/addresses");
  const addresses = await db.address.findMany({ where: { customerId: c.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] });
  return (
    <div>
      <h1 className="mb-5 font-display text-3xl sm:text-4xl">Addresses</h1>
      <AddressBook initial={addresses} />
    </div>
  );
}
