import Link from "next/link";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { safeHref } from "@/lib/utils";
import { Logo } from "./Logo";
import { SocialIcon } from "./SocialIcons";

export async function Footer() {
  const [s, menuItems, pages] = await Promise.all([
    getSettings(),
    db.menuItem.findMany({ where: { menu: { startsWith: "footer" }, active: true }, orderBy: { sortOrder: "asc" } }),
    db.page.findMany({ where: { published: true, showInFooter: true }, orderBy: { title: "asc" }, select: { id: true, slug: true, title: true } }),
  ]);
  // Published pages marked "Show in footer" are added to the Help column unless already linked.
  const linked = new Set(menuItems.map((i) => i.href));
  const items = [
    ...menuItems,
    ...pages.filter((p) => !linked.has(`/pages/${p.slug}`)).map((p) => ({ id: p.id, menu: "footer-help", label: p.title, href: `/pages/${p.slug}` })),
  ];
  const cols = [
    { key: "footer-shop", title: "Shop" },
    { key: "footer-help", title: "Help" },
    { key: "footer-company", title: "SHE SHINES" },
  ];
  const socials = [
    { kind: "instagram" as const, href: s.social.instagram },
    { kind: "facebook" as const, href: s.social.facebook },
    { kind: "youtube" as const, href: s.social.youtube },
    { kind: "whatsapp" as const, href: s.general.whatsapp ? `https://wa.me/${s.general.whatsapp.replace(/\D/g, "")}` : "" },
  ].filter((x) => x.href);

  return (
    <footer className="mt-16 bg-ink pb-24 text-white/80 md:pb-0">
      <div className="container-x grid gap-10 py-14 md:grid-cols-[1.3fr_2fr]">
        <div>
          <Logo light />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/65">{s.footer.about}</p>
          <div className="mt-6 flex gap-2.5">
            {socials.map((x) => (
              <a key={x.kind} href={safeHref(x.href)} target="_blank" rel="noopener noreferrer" aria-label={x.kind} className="grid size-10 place-items-center rounded-full bg-white/10 text-white transition hover:bg-champagne hover:text-ink">
                <SocialIcon kind={x.kind} className="size-[18px]" />
              </a>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {cols.map((c) => (
            <div key={c.key}>
              <h3 className="mb-3 font-display text-lg text-white">{c.title}</h3>
              <ul className="space-y-2 text-sm">
                {items
                  .filter((i) => i.menu === c.key)
                  .map((i) => (
                    <li key={i.id}>
                      <Link href={safeHref(i.href)} className="text-white/65 transition hover:text-champagne">
                        {i.label}
                      </Link>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
          <div className="col-span-2 sm:col-span-3">
            <h3 className="mb-2 font-display text-lg text-white">Customer care</h3>
            <p className="text-sm text-white/65">
              {s.general.supportPhone && <a href={`tel:${s.general.supportPhone.replace(/\s/g, "")}`} className="hover:text-champagne">{s.general.supportPhone}</a>}
              {s.general.supportEmail && <> · <a href={`mailto:${s.general.supportEmail}`} className="hover:text-champagne">{s.general.supportEmail}</a></>}
              {s.general.supportHours && <> · {s.general.supportHours}</>}
            </p>
          </div>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-x flex flex-col gap-3 py-5 text-xs text-white/50 sm:flex-row sm:items-center sm:justify-between">
          <p>{s.footer.copyright.replace("{year}", String(new Date().getFullYear()))}</p>
          {s.footer.showPaymentIcons && <p>Secure payments · UPI · Cards · Net Banking · Cash on Delivery</p>}
        </div>
      </div>
    </footer>
  );
}
