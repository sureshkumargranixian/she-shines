import { HomeRenderer } from "@/components/store/home/HomeRenderer";
import { getHomeLayout } from "@/lib/home";
import { getAdmin } from "@/lib/auth/admin";
import { getSettings } from "@/lib/settings";
import { env } from "@/lib/env";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function HomePage({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  const { preview } = await searchParams;
  const isPreview = preview === "draft" && !!(await getAdmin());
  const layout = await getHomeLayout(isPreview ? "draft" : "published");
  const s = await getSettings();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "OnlineStore",
    name: s.general.storeName,
    url: env.appUrl,
    logo: `${env.appUrl}/icon.svg`,
    contactPoint: { "@type": "ContactPoint", telephone: s.general.supportPhone, contactType: "customer service", areaServed: "IN" },
    potentialAction: { "@type": "SearchAction", target: `${env.appUrl}/search?q={query}`, "query-input": "required name=query" },
  };
  return (
    <>
      {isPreview && (
        <div className="sticky top-0 z-[60] flex items-center justify-center gap-3 bg-champagne py-2 text-sm text-ink">
          Previewing unpublished draft
          <Link href="/admin/home-builder" className="rounded-full bg-ink px-3 py-1 text-xs text-white">
            Back to builder
          </Link>
        </div>
      )}
      <h1 className="sr-only">{s.seo.defaultTitle}</h1>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <HomeRenderer sections={layout.sections} />
    </>
  );
}
