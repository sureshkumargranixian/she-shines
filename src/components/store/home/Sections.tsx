import { withBase } from "@/lib/base-path";
import Image from "@/components/AppImage";
import Link from "next/link";
import { Truck, Wallet, RotateCcw, ShieldCheck, Gift, Sparkles, BadgeCheck, Headphones } from "lucide-react";
import { safeHref } from "@/lib/utils";
import { SectionHeading } from "../ProductRail";
import { RailScroller } from "../RailScroller";
import { SocialIcon } from "../SocialIcons";

type Cat = { id: string; name: string; slug: string; image: string | null; description?: string | null };

export function CategoryCircles({ categories }: { categories: Cat[] }) {
  if (!categories.length) return null;
  return (
    <section aria-label="Shop categories" className="container-x pt-7 sm:pt-10">
      <div className="no-scrollbar -mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:gap-6 sm:px-6 lg:mx-0 lg:justify-center lg:px-0">
        {categories.map((c) => (
          <Link key={c.id} href={`/c/${c.slug}`} className="group flex w-[76px] shrink-0 snap-start flex-col items-center gap-2 sm:w-[104px]">
            <span className="gem-ring rounded-full p-[2.5px] shadow-soft transition duration-300 group-hover:shadow-gold">
              <span className="block rounded-full bg-white p-[3px]">
                <span className="relative block size-[66px] overflow-hidden rounded-full bg-mist sm:size-[92px]">
                  {c.image && <Image src={c.image} alt="" fill sizes="96px" className="object-cover transition duration-500 group-hover:scale-110" />}
                </span>
              </span>
            </span>
            <span className="text-center text-[12px] leading-tight text-ink-soft group-hover:text-ink sm:text-[13.5px]">{c.name}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function FeaturedCategories({ categories, title, subtitle, buttonLabel }: { categories: Cat[]; title?: string; subtitle?: string; buttonLabel?: string }) {
  if (!categories.length) return null;
  return (
    <section className="container-x py-8 sm:py-10">
      <SectionHeading title={title} subtitle={subtitle} href="/categories" linkLabel="All categories" />
      <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
        {categories.map((c, i) => (
          <Link key={c.id} href={`/c/${c.slug}`} className={`group relative overflow-hidden rounded-[var(--radius-card)] bg-mist ${i === 0 ? "md:row-span-2" : ""}`}>
            <div className={`relative ${i === 0 ? "aspect-[4/5] md:aspect-auto md:h-full" : "aspect-[4/5]"}`}>
              {c.image && <Image src={c.image} alt={c.name} fill sizes="(max-width: 768px) 50vw, 25vw" className="object-cover transition duration-700 group-hover:scale-105" />}
              <span className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/5 to-transparent" />
              <span className="absolute inset-x-0 bottom-0 p-3.5 text-white sm:p-5">
                <span className="block font-display text-lg leading-tight sm:text-2xl">{c.name}</span>
                {c.description && <span className="mt-1 hidden text-[13px] text-white/80 line-clamp-2 sm:block">{c.description}</span>}
                <span className="mt-2.5 inline-flex h-8 items-center rounded-full bg-white/95 px-3.5 text-[12.5px] font-medium text-ink transition group-hover:bg-blush">{buttonLabel || "Shop now"}</span>
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

type Coll = { id: string; title: string; slug: string; description: string | null; image: string | null; _count: { products: number } };

export function CollectionTiles({ collections, title, subtitle }: { collections: Coll[]; title?: string; subtitle?: string }) {
  if (!collections.length) return null;
  return (
    <section className="bg-gradient-to-b from-blush/45 to-white py-10 sm:py-14">
      <div className="container-x">
        <SectionHeading title={title} subtitle={subtitle} />
        <RailScroller>
          {collections.map((c) => (
            <Link key={c.id} href={`/collections/${c.slug}`} className="group w-[72%] shrink-0 snap-start sm:w-[44%] md:w-[31.5%] lg:w-[23.8%]">
              <div className="relative aspect-[3/4] overflow-hidden rounded-[22px] bg-mist shadow-soft">
                {c.image && <Image src={c.image} alt={c.title} fill sizes="(max-width: 640px) 72vw, 25vw" className="object-cover transition duration-700 group-hover:scale-105" />}
                <span className="absolute inset-0 bg-gradient-to-t from-black/55 to-transparent" />
                <span className="absolute inset-x-0 bottom-0 p-5 text-white">
                  <span className="block font-display text-2xl">{c.title}</span>
                  {c.description && <span className="mt-1 block text-[13px] text-white/80">{c.description}</span>}
                  <span className="mt-2 block text-[12px] text-champagne-light">{c._count.products} pieces</span>
                </span>
              </div>
            </Link>
          ))}
        </RailScroller>
      </div>
    </section>
  );
}

type Budget = { id: string; label: string; slug: string; tagline: string | null; image: string | null };

export function BudgetTiles({ items, title, subtitle }: { items: Budget[]; title?: string; subtitle?: string }) {
  if (!items.length) return null;
  return (
    <section className="container-x py-8 sm:py-10">
      <SectionHeading title={title} subtitle={subtitle} />
      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        {items.map((b, i) => (
          <Link key={b.id} href={`/budget/${b.slug}`} className="group relative flex min-h-[148px] flex-col justify-between overflow-hidden rounded-[22px] border border-line p-4 transition hover:border-champagne hover:shadow-gold sm:min-h-[180px] sm:p-6" style={{ background: i % 2 ? "linear-gradient(150deg,#fff 30%,#f7e1e1)" : "linear-gradient(150deg,#fff 30%,#efe2c9)" }}>
            {b.image && (
              <span className="absolute -bottom-6 -right-6 size-28 overflow-hidden rounded-full ring-4 ring-white sm:size-36">
                <Image src={b.image} alt="" fill sizes="144px" className="object-cover transition duration-500 group-hover:scale-110" />
              </span>
            )}
            <span className="relative text-[13px] text-ink-soft">{b.tagline}</span>
            <span className="relative max-w-[60%] font-display text-[1.6rem] leading-[1.05] sm:text-[2.1rem]">{b.label}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function PromoBanner({ title, subtitle, image, mobileImage, buttonLabel, link }: { title?: string; subtitle?: string; image?: string; mobileImage?: string; buttonLabel?: string; link?: string }) {
  if (!image) return null;
  return (
    <section className="container-x py-8 sm:py-10">
      <Link href={safeHref(link)} className="group relative block overflow-hidden rounded-[var(--radius-hero)] bg-ink">
        <div className="relative aspect-[4/5] sm:aspect-[16/6]">
          <picture>
            {mobileImage && <source media="(max-width: 639px)" srcSet={withBase(mobileImage)} />}
            <Image src={image} alt="" fill sizes="(max-width: 1320px) 100vw, 1320px" className="object-cover opacity-90 transition duration-700 group-hover:scale-[1.03]" />
          </picture>
          <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent sm:bg-gradient-to-r sm:from-black/65" />
          <span className="absolute inset-x-0 bottom-0 p-6 text-white sm:inset-y-0 sm:flex sm:max-w-lg sm:flex-col sm:justify-center sm:p-12">
            {title && <span className="block font-display text-3xl leading-tight sm:text-5xl">{title}</span>}
            {subtitle && <span className="mt-3 block text-white/85">{subtitle}</span>}
            {buttonLabel && <span className="btn-gold mt-6 w-fit">{buttonLabel}</span>}
          </span>
        </div>
      </Link>
    </section>
  );
}

const ICONS: Record<string, typeof Truck> = { truck: Truck, wallet: Wallet, rotate: RotateCcw, shield: ShieldCheck, gift: Gift, sparkles: Sparkles, badge: BadgeCheck, support: Headphones };

export function TrustBar({ items }: { items: { icon: string; title: string; text: string }[] }) {
  if (!items?.length) return null;
  return (
    <section aria-label="Why shop with us" className="container-x pt-8">
      <ul className="grid grid-cols-2 gap-2.5 rounded-[22px] bg-mist p-2.5 sm:gap-3 lg:grid-cols-4">
        {items.map((t) => {
          const Icon = ICONS[t.icon] || Sparkles;
          return (
            <li key={t.title} className="flex items-center gap-3 rounded-2xl bg-white p-3 sm:p-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-champagne-light/70 text-champagne-deep">
                <Icon className="size-5" strokeWidth={1.6} />
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-medium leading-tight sm:text-sm">{t.title}</span>
                <span className="block text-[12px] text-muted">{t.text}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function SocialSection({ title, subtitle, instagram, facebook, handle, posts = [] }: { title?: string; subtitle?: string; instagram?: string; facebook?: string; handle?: string; posts?: string[] }) {
  if (!instagram && !facebook) return null;
  return (
    <section className="container-x py-10">
      <div className="relative overflow-hidden rounded-[var(--radius-hero)] bg-ink px-6 py-10 text-center text-white sm:px-12 sm:py-14">
        <div className="pointer-events-none absolute -left-16 -top-16 size-56 rounded-full bg-champagne/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -right-10 size-64 rounded-full bg-blush-deep/25 blur-3xl" />
        <h2 className="relative font-display text-3xl sm:text-4xl">{title}</h2>
        {subtitle && <p className="relative mx-auto mt-2 max-w-md text-white/75">{subtitle}</p>}
        <div className="relative mt-7 flex flex-wrap justify-center gap-3">
          {instagram && (
            <a href={safeHref(instagram)} target="_blank" rel="noopener noreferrer" className="btn bg-gradient-to-r from-[#f9ce34] via-[#ee2a7b] to-[#6228d7] text-white hover:brightness-110">
              <SocialIcon kind="instagram" className="size-5" /> {handle || "Instagram"}
            </a>
          )}
          {facebook && (
            <a href={safeHref(facebook)} target="_blank" rel="noopener noreferrer" className="btn bg-[#1877f2] text-white hover:brightness-110">
              <SocialIcon kind="facebook" className="size-5" /> Facebook
            </a>
          )}
        </div>
        {posts.length > 0 && (
          <div className="relative mx-auto mt-8 grid max-w-4xl gap-4 sm:grid-cols-3">
            {posts.slice(0, 3).map((code) => (
              <iframe key={code} title="Instagram post" src={`https://www.instagram.com/p/${code}/embed`} loading="lazy" className="h-[460px] w-full rounded-2xl bg-white" />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
