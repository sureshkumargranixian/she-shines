"use client";

import Link from "next/link";
import Image from "@/components/AppImage";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Heart, Home, LayoutGrid, Menu, ShoppingBag, User, X, ChevronDown } from "lucide-react";
import { useStore } from "./StoreProvider";
import { Logo } from "./Logo";
import { cn } from "@/lib/utils";

function Badge({ n }: { n: number }) {
  if (!n) return null;
  return (
    // key on the count: the badge bumps each time it changes
    <span key={n} className="animate-bump absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-rose px-1 text-[10px] font-semibold leading-none text-white ring-2 ring-white">
      {n > 99 ? "99+" : n}
    </span>
  );
}

export function HeaderActions() {
  const { cartCount, wishlist, customer } = useStore();
  const iconBtn = "relative grid size-10 place-items-center rounded-full text-ink transition hover:bg-mist";
  return (
    <div className="ml-auto flex items-center gap-0.5 sm:gap-1.5 md:ml-0">
      <Link href="/wishlist" className={cn(iconBtn, "hidden sm:grid")} aria-label={`Wishlist, ${wishlist.size} items`}>
        <Heart className="size-[22px]" strokeWidth={1.6} />
        <Badge n={wishlist.size} />
      </Link>
      <Link href={customer ? "/account" : "/login"} className={cn(iconBtn, "hidden sm:grid")} aria-label={customer ? "My account" : "Log in"}>
        <User className="size-[22px]" strokeWidth={1.6} />
        {customer && <span className="absolute bottom-1.5 right-1.5 size-2 rounded-full bg-success ring-2 ring-white" />}
      </Link>
      <Link href="/cart" className={iconBtn} aria-label={`Shopping bag, ${cartCount} items`} data-testid="header-cart">
        <ShoppingBag className="size-[22px]" strokeWidth={1.6} />
        <Badge n={cartCount} />
      </Link>
    </div>
  );
}

type Nav = { label: string; href: string; highlight: boolean; children: { label: string; href: string }[] }[];
type Cats = { name: string; slug: string; image: string | null; children: { name: string; slug: string }[] }[];

export function MobileMenuButton({ nav, categories }: { nav: Nav; categories: Cats }) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const pathname = usePathname();
  const { customer } = useStore();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <button className="-ml-2 grid size-10 place-items-center rounded-full hover:bg-mist md:hidden" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}>
        <Menu className="size-6" strokeWidth={1.6} />
      </button>
      {open && (
        <div className="fixed inset-0 z-[90] md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 animate-fade bg-ink/40 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[86%] max-w-sm flex-col bg-white shadow-lift" style={{ animation: "shine-in .25s ease both" }}>
            <div className="flex h-16 items-center justify-between border-b border-line px-4">
              <Logo size="sm" />
              <button aria-label="Close menu" className="grid size-10 place-items-center rounded-full hover:bg-mist" onClick={() => setOpen(false)}>
                <X className="size-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-2 py-3">
              <Link href={customer ? "/account" : "/login"} className="mx-2 mb-3 flex items-center gap-3 rounded-2xl bg-blush/60 p-3">
                <span className="grid size-10 place-items-center rounded-full bg-white">
                  <User className="size-5" strokeWidth={1.6} />
                </span>
                <span>
                  <span className="block text-sm font-medium">{customer ? `Hi, ${customer.name || "there"}` : "Log in or sign up"}</span>
                  <span className="block text-xs text-ink-soft">{customer ? "Orders, addresses & more" : "Track orders, save your wishlist"}</span>
                </span>
              </Link>
              <p className="px-3 pb-1 pt-2 text-xs font-medium text-muted">Shop by category</p>
              <ul>
                {categories.map((c) => (
                  <li key={c.slug}>
                    <div className="flex items-center">
                      <Link href={`/c/${c.slug}`} className="flex flex-1 items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-mist">
                        {c.image && <Image src={c.image} alt="" width={36} height={36} className="size-9 rounded-full object-cover" />}
                        <span className="text-[15px]">{c.name}</span>
                      </Link>
                      {c.children.length > 0 && (
                        <button className="grid size-10 place-items-center rounded-full hover:bg-mist" aria-label={`Show ${c.name} subcategories`} aria-expanded={expanded === c.slug} onClick={() => setExpanded(expanded === c.slug ? null : c.slug)}>
                          <ChevronDown className={cn("size-4 transition", expanded === c.slug && "rotate-180")} />
                        </button>
                      )}
                    </div>
                    {expanded === c.slug && (
                      <ul className="mb-2 ml-14 grid grid-cols-1 gap-0.5">
                        {c.children.map((s) => (
                          <li key={s.slug}>
                            <Link href={`/c/${s.slug}`} className="block rounded-lg px-3 py-1.5 text-sm text-ink-soft hover:bg-mist">
                              {s.name}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
              <div className="my-3 border-t border-line" />
              <ul>
                {nav
                  .filter((n) => !categories.some((c) => n.href === `/c/${c.slug}`))
                  .map((n) => (
                    <li key={n.href}>
                      <Link href={n.href} className={cn("block rounded-xl px-3 py-2.5 hover:bg-mist", n.highlight && "font-medium text-rose")}>
                        {n.label}
                      </Link>
                    </li>
                  ))}
                <li>
                  <Link href="/bulk-order" className="block rounded-xl px-3 py-2.5 hover:bg-mist">
                    Bulk orders
                  </Link>
                </li>
                <li>
                  <Link href="/faqs" className="block rounded-xl px-3 py-2.5 hover:bg-mist">
                    Help & FAQs
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function MobileTabBar() {
  const pathname = usePathname();
  const { cartCount, wishlist, customer } = useStore();
  const tabs = [
    { href: "/", label: "Home", icon: Home },
    { href: "/categories", label: "Categories", icon: LayoutGrid },
    { href: "/wishlist", label: "Wishlist", icon: Heart, n: wishlist.size },
    { href: "/cart", label: "Bag", icon: ShoppingBag, n: cartCount },
    { href: customer ? "/account" : "/login", label: customer ? "Account" : "Log in", icon: User },
  ];
  if (pathname.startsWith("/checkout")) return null;
  return (
    <nav aria-label="Quick links" className="glass fixed inset-x-0 bottom-0 z-50 border-t border-line pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="grid grid-cols-5">
        {tabs.map((t) => {
          const active = t.href === "/" ? pathname === "/" : pathname.startsWith(t.href);
          return (
            <li key={t.label}>
              <Link href={t.href} aria-label={t.n ? `${t.label}, ${t.n} ${t.n === 1 ? "item" : "items"}` : undefined} aria-current={active ? "page" : undefined} className={cn("flex h-14 flex-col items-center justify-center gap-0.5 text-[11px]", active ? "text-ink" : "text-muted")}>
                <span className="relative">
                  <t.icon className="size-[21px]" strokeWidth={active ? 2 : 1.6} />
                  {t.n ? <Badge n={t.n} /> : null}
                </span>
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
