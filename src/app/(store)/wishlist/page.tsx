import type { Metadata } from "next";
import { WishlistView } from "@/components/store/WishlistView";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false } };

export default function WishlistPage() {
  return (
    <div className="container-x pt-6">
      <h1 className="font-display text-[2rem] sm:text-[2.6rem]">Wishlist</h1>
      <WishlistView />
    </div>
  );
}
