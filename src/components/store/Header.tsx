import Link from "next/link";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { getCategoryTree } from "@/lib/catalog";
import { safeHref } from "@/lib/utils";
import { Logo } from "./Logo";
import { HeaderActions, MobileMenuButton, MobileTabBar } from "./HeaderClient";
import { SearchBar } from "./SearchBar";
import { LocationBar } from "./LocationBar";

export async function Header() {
  const [settings, menu, tree, popular] = await Promise.all([
    getSettings(),
    db.menuItem.findMany({ where: { menu: "header", active: true, parentId: null }, orderBy: { sortOrder: "asc" }, include: { children: { where: { active: true }, orderBy: { sortOrder: "asc" } } } }),
    getCategoryTree(),
    db.searchTerm.findMany({ where: { isPopular: true }, orderBy: { sortOrder: "asc" }, take: 8 }),
  ]);
  const nav = menu.map((m) => ({ label: m.label, href: safeHref(m.href), highlight: m.highlight, children: m.children.map((c) => ({ label: c.label, href: safeHref(c.href) })) }));
  const categories = tree.map((c) => ({ name: c.name, slug: c.slug, image: c.image, children: c.children.map((s) => ({ name: s.name, slug: s.slug })) }));
  const popularTerms = settings.search.showPopular ? popular.map((p) => p.term) : [];

  return (
    <>
      <header className={settings.header.sticky ? "sticky top-0 z-50" : "relative z-50"}>
        <div className="glass border-b border-line/80">
          <div className="container-x flex h-16 items-center gap-3 md:h-[72px] md:gap-6">
            <MobileMenuButton nav={nav} categories={categories} />
            <Logo />
            <div className="hidden flex-1 justify-center md:flex">
              <SearchBar placeholder={settings.header.searchPlaceholder} popular={popularTerms} showRecent={settings.search.showRecent} />
            </div>
            <HeaderActions />
          </div>
          <nav aria-label="Main" className="hidden border-t border-line/70 md:block">
            <ul className="container-x flex h-11 items-center justify-center gap-1 text-[14px]">
              {nav.map((n, i) => (
                <li key={n.label} className="group relative">
                  <Link href={n.href} className={`inline-flex h-11 items-center rounded-full px-3.5 transition-colors hover:text-champagne-deep ${n.highlight ? "font-medium text-rose" : "text-ink-soft"}`}>
                    {n.label}
                  </Link>
                  {(() => {
                    const cat = categories.find((c) => n.href === `/c/${c.slug}`);
                    const kids = n.children.length ? n.children : cat?.children.map((c) => ({ label: c.name, href: `/c/${c.slug}` })) ?? [];
                    if (!kids.length) return null;
                    return (
                      <div className={`invisible absolute top-full z-50 w-[min(420px,calc(100vw-2rem))] translate-y-1 ${i === 0 ? "left-0" : i >= nav.length - 2 ? "right-0" : "left-1/2 -translate-x-1/2"} rounded-2xl border border-line bg-white p-5 opacity-0 shadow-lift transition-all duration-200 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100`}>
                        <ul className="grid grid-cols-2 gap-x-6 gap-y-1">
                          {kids.map((k) => (
                            <li key={k.href}>
                              <Link href={k.href} className="block rounded-lg px-2 py-1.5 text-ink-soft hover:bg-mist hover:text-ink">
                                {k.label}
                              </Link>
                            </li>
                          ))}
                        </ul>
                        <Link href={n.href} className="mt-3 block border-t border-line px-2 pt-3 text-sm font-medium text-champagne-deep">
                          View all {n.label.toLowerCase()}
                        </Link>
                      </div>
                    );
                  })()}
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="glass border-b border-line/80 px-4 pb-2.5 pt-0.5 md:hidden">
          <SearchBar placeholder={settings.header.searchPlaceholder} popular={popularTerms} showRecent={settings.search.showRecent} />
        </div>
        {/* Reading progress, driven by scrolling (CSS only) */}
        <div aria-hidden className="scroll-progress pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-champagne via-blush-deep to-champagne-deep" />
      </header>
      {settings.header.showLocationBar && <LocationBar prompt={settings.location.promptText} geo={settings.location.enableGeolocation} note={settings.location.serviceMessage} />}
      <MobileTabBar />
    </>
  );
}
