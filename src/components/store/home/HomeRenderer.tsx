import { db } from "@/lib/db";
import { getProductsForRail } from "@/lib/catalog";
import { getSettings } from "@/lib/settings";
import type { HomeSection } from "@/lib/home";
import { PromoStrip } from "./PromoStrip";
import { HeroCarousel } from "./HeroCarousel";
import { BudgetTiles, CategoryCircles, CollectionTiles, FeaturedCategories, PromoBanner, SocialSection, TrustBar } from "./Sections";
import { ProductRail } from "../ProductRail";
import { RecentlyViewed } from "../RecentlyViewed";
import { BulkOrderBanner } from "../BulkEnquiry";

const now = () => new Date();
const NO_REVEAL = new Set(["promo-strip", "hero", "category-circles"]);
const activeWindow = () => ({ AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now() } }] }, { OR: [{ endsAt: null }, { endsAt: { gte: now() } }] }] });

async function renderSection(s: HomeSection) {
  const c = s.config as Record<string, unknown>;
  switch (s.type) {
    case "promo-strip": {
      const messages = await db.promoMessage.findMany({ where: { active: true, ...activeWindow() }, orderBy: { sortOrder: "asc" } });
      return <PromoStrip messages={messages} />;
    }
    case "hero": {
      const [slides, cats] = await Promise.all([
        db.banner.findMany({ where: { active: true, ...activeWindow() }, orderBy: { sortOrder: "asc" } }),
        db.category.findMany({ where: { active: true, parentId: null }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true, slug: true } }),
      ]);
      return <HeroCarousel slides={slides} interval={Number(c.interval) || 5} categories={cats} />;
    }
    case "category-circles": {
      const cats = await db.category.findMany({ where: { active: true, parentId: null }, orderBy: { sortOrder: "asc" } });
      return <CategoryCircles categories={cats} />;
    }
    case "featured-categories": {
      const ids = (c.categoryIds as string[] | undefined)?.filter(Boolean) ?? [];
      const cats = await db.category.findMany({
        where: ids.length ? { id: { in: ids }, active: true } : { active: true, parentId: null, featured: true },
        orderBy: { sortOrder: "asc" },
        take: Number(c.limit) || 8,
      });
      return <FeaturedCategories categories={cats} title={s.title} subtitle={s.subtitle} buttonLabel={c.buttonLabel as string} />;
    }
    case "product-rail": {
      const products = await getProductsForRail(String(c.source || "bestseller"), {
        limit: Number(c.limit) || 10,
        productIds: (c.productIds as string[]) || [],
        categoryId: (c.categoryId as string) || undefined,
      });
      return <ProductRail title={s.title} subtitle={s.subtitle} href={(c.viewAllLink as string) || undefined} products={products} />;
    }
    case "recently-viewed":
      return <RecentlyViewed title={s.title} />;
    case "collections": {
      const ids = (c.collectionIds as string[] | undefined)?.filter(Boolean) ?? [];
      const cols = await db.collection.findMany({ where: { active: true, ...(ids.length ? { id: { in: ids } } : {}) }, orderBy: { sortOrder: "asc" }, include: { _count: { select: { products: true } } } });
      return <CollectionTiles collections={cols} title={s.title} subtitle={s.subtitle} />;
    }
    case "budget": {
      const items = await db.priceCollection.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } });
      return <BudgetTiles items={items} title={s.title} subtitle={s.subtitle} />;
    }
    case "promo-banner":
      return <PromoBanner title={s.title} subtitle={s.subtitle} image={c.image as string} mobileImage={c.mobileImage as string} buttonLabel={c.buttonLabel as string} link={c.link as string} />;
    case "bulk-order": {
      const cats = await db.category.findMany({ where: { active: true, parentId: null }, orderBy: { sortOrder: "asc" }, select: { name: true } });
      return <BulkOrderBanner title={s.title} subtitle={s.subtitle} buttonLabel={c.buttonLabel as string} image={c.image as string} categories={cats.map((x) => x.name)} />;
    }
    case "trust":
      return <TrustBar items={(c.items as { icon: string; title: string; text: string }[]) || []} />;
    case "social": {
      const st = await getSettings();
      const posts = st.social.instagramFeedEnabled
        ? st.social.instagramPosts
            .split(/\s+/)
            .map((u) => u.match(/instagram\.com\/(?:p|reel)\/([A-Za-z0-9_-]+)/)?.[1])
            .filter((x): x is string => !!x)
        : [];
      return <SocialSection title={s.title} subtitle={s.subtitle} instagram={st.social.instagram} facebook={st.social.facebook} handle={st.social.instagramHandle} posts={posts} />;
    }
    default:
      return null;
  }
}

/** A section is shown when enabled and inside its optional schedule window. */
function scheduled(s: HomeSection) {
  const c = s.config as { startsAt?: string; endsAt?: string };
  const t = Date.now();
  if (c.startsAt && Date.parse(c.startsAt) > t) return false;
  if (c.endsAt && Date.parse(c.endsAt) < t) return false;
  return true;
}

export async function HomeRenderer({ sections }: { sections: HomeSection[] }) {
  const enabled = sections.filter((s) => s.enabled && scheduled(s));
  const rendered = await Promise.all(enabled.map((s) => renderSection(s)));
  return (
    <>
      {rendered.map((node, i) => (
        // Sections below the hero rise in as they scroll into view (CSS only; see .reveal).
        <div key={enabled[i].id} data-section={enabled[i].type} className={NO_REVEAL.has(enabled[i].type) ? undefined : "reveal"}>
          {node}
        </div>
      ))}
    </>
  );
}
