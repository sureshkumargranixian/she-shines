"use client";
import { appFetch, withBase } from "@/lib/base-path";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell, ExternalLink, LogOut, Menu as MenuIcon, X, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { ICONS } from "./icons";
import type { NavGroup } from "@/lib/admin/nav";

type Props = {
  nav: NavGroup[];
  admin: { name: string; role: string; roleLabel: string };
  unread: number;
  children: React.ReactNode;
};

function isActive(pathname: string, href: string) {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(href + "/");
}

export function AdminShell({ nav, admin, unread, children }: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");
  useEffect(() => setOpen(false), [pathname]);

  const groups = nav
    .map((g) => ({ ...g, items: g.items.filter((i) => !filter || i.label.toLowerCase().includes(filter.toLowerCase())) }))
    .filter((g) => g.items.length);

  async function logout() {
    await appFetch("/api/admin/auth/logout", { method: "POST" });
    window.location.href = withBase("/admin/login");
  }

  const sidebar = (
    <nav aria-label="Admin" className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between px-5">
        <NextLink href="/admin" className="font-display text-xl tracking-[0.18em]">
          SHE <span className="text-champagne">✦</span> SHINES
        </NextLink>
        <button className="lg:hidden rounded-full p-2 hover:bg-mist" onClick={() => setOpen(false)} aria-label="Close menu">
          <X className="size-5" />
        </button>
      </div>
      <div className="px-4 pb-3">
        <label className="relative block">
          <span className="sr-only">Find a section</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Find a section" className="w-full rounded-full border border-line bg-mist py-2 pl-9 pr-3 text-sm outline-none focus:border-champagne" />
        </label>
      </div>
      <div className="flex-1 overflow-y-auto px-3 pb-6">
        {groups.map((g) => (
          <div key={g.label} className="mt-4 first:mt-1">
            <p className="px-3 pb-1.5 text-[0.7rem] font-medium text-muted">{g.label}</p>
            <ul className="space-y-0.5">
              {g.items.map((i) => {
                const Icon = ICONS[i.icon] || ICONS.Folder;
                const active = isActive(pathname, i.href);
                return (
                  <li key={i.href}>
                    <NextLink
                      href={i.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-full px-3 py-2 text-sm transition-colors",
                        active ? "bg-ink text-white shadow-soft" : "text-ink-soft hover:bg-mist hover:text-ink",
                      )}
                    >
                      <Icon className={cn("size-[1.05rem] shrink-0", active ? "text-champagne-light" : "text-muted")} />
                      <span className="truncate">{i.label}</span>
                      {i.href === "/admin/notifications" && unread > 0 && (
                        <span className="ml-auto rounded-full bg-rose px-1.5 text-[0.7rem] font-medium text-white">{unread}</span>
                      )}
                    </NextLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-line p-4">
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-full bg-gradient-to-br from-champagne-light to-blush font-medium text-champagne-deep">
            {admin.name.slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{admin.name}</p>
            <p className="truncate text-xs text-muted">{admin.roleLabel}</p>
          </div>
          <button onClick={logout} className="rounded-full p-2 text-muted hover:bg-mist hover:text-ink" aria-label="Sign out" title="Sign out">
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </nav>
  );

  return (
    <div className="lg:pl-72">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 border-r border-line bg-white lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button className="absolute inset-0 bg-ink/30 backdrop-blur-sm animate-fade" aria-label="Close menu" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[85%] max-w-xs bg-white shadow-lift animate-shine-in">{sidebar}</aside>
        </div>
      )}
      <header className="glass sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line/70 px-4 sm:px-6">
        <button className="rounded-full p-2 hover:bg-mist lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
          <MenuIcon className="size-5" />
        </button>
        <span className="font-display text-lg tracking-[0.14em] lg:hidden">SHE ✦ SHINES</span>
        <div className="ml-auto flex items-center gap-2">
          <a href={withBase("/")} target="_blank" rel="noopener" className="btn-outline btn-sm hidden sm:inline-flex">
            View store <ExternalLink className="size-3.5" />
          </a>
          <NextLink href="/admin/notifications" className="relative rounded-full p-2.5 hover:bg-mist" aria-label={`Notifications (${unread} unread)`}>
            <Bell className="size-5" />
            {unread > 0 && <span className="absolute right-1.5 top-1.5 size-2.5 rounded-full bg-rose ring-2 ring-white" />}
          </NextLink>
        </div>
      </header>
      <main id="admin-main" className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      <Toaster />
    </div>
  );
}

function Toaster() {
  const [items, setItems] = useState<{ id: number; text: string; tone: "ok" | "error" }[]>([]);
  useEffect(() => {
    const on = (e: Event) => {
      const t = (e as CustomEvent).detail;
      setItems((x) => [...x.slice(-2), t]);
      setTimeout(() => setItems((x) => x.filter((i) => i.id !== t.id)), 3800);
    };
    window.addEventListener("admin-toast", on);
    return () => window.removeEventListener("admin-toast", on);
  }, []);
  return (
    <div aria-live="polite" className="pointer-events-none fixed bottom-5 left-1/2 z-[60] flex -translate-x-1/2 flex-col items-center gap-2">
      {items.map((t) => (
        <div key={t.id} className={cn("animate-sheet-up rounded-full px-5 py-2.5 text-sm shadow-lift", t.tone === "error" ? "bg-danger text-white" : "bg-ink text-white")}>
          {t.text}
        </div>
      ))}
    </div>
  );
}
