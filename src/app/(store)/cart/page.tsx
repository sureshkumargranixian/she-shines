import type { Metadata } from "next";
import { CartView } from "@/components/store/CartView";

export const metadata: Metadata = { title: "Your bag", robots: { index: false } };

export default function CartPage() {
  return (
    <div className="container-x pt-6">
      <h1 className="font-display text-[2rem] sm:text-[2.6rem]">Your bag</h1>
      <CartView />
    </div>
  );
}
