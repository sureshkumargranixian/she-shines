"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Heart, LifeBuoy, LogOut, MapPin, Package, RotateCcw, User } from "lucide-react";
import { api, useStore } from "./StoreProvider";
import { cn } from "@/lib/utils";

const links = [
  { href: "/account", label: "Profile", icon: User },
  { href: "/account/orders", label: "My orders", icon: Package },
  { href: "/account/returns", label: "Returns & refunds", icon: RotateCcw },
  { href: "/account/addresses", label: "Addresses", icon: MapPin },
  { href: "/wishlist", label: "Wishlist", icon: Heart },
  { href: "/pages/customer-support", label: "Customer support", icon: LifeBuoy },
];

export function AccountNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { customer, refresh } = useStore();
  return (
    <nav aria-label="Account" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:gap-1 lg:rounded-[22px] lg:border lg:border-line lg:p-3">
      {customer && <p className="hidden px-3 pb-2 pt-1 text-sm lg:block"><span className="block font-display text-xl">{customer.name || "Hello!"}</span><span className="text-muted">+91 {customer.phone}</span></p>}
      {links.map((l) => {
        const active = l.href === "/account" ? pathname === "/account" : pathname.startsWith(l.href);
        return (
          <Link key={l.href} href={l.href} className={cn("flex shrink-0 items-center gap-2.5 rounded-full px-4 py-2.5 text-sm transition lg:rounded-xl", active ? "bg-ink text-white" : "bg-mist text-ink-soft hover:text-ink lg:bg-transparent lg:hover:bg-mist")}>
            <l.icon className="size-4" /> {l.label}
          </Link>
        );
      })}
      <button
        onClick={async () => {
          await api("/api/auth/logout", { method: "POST" });
          await refresh();
          router.push("/");
          router.refresh();
        }}
        className="flex shrink-0 items-center gap-2.5 rounded-full bg-mist px-4 py-2.5 text-sm text-ink-soft hover:text-danger lg:rounded-xl lg:bg-transparent lg:hover:bg-mist"
      >
        <LogOut className="size-4" /> Log out
      </button>
    </nav>
  );
}
