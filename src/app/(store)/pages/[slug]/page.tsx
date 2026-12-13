import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { cleanHtml } from "@/lib/sanitize";
import { getAdmin } from "@/lib/auth/admin";
import { PageIntro } from "@/components/store/Listing";
import { ContactForm } from "@/components/store/ContactForm";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ preview?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await db.page.findUnique({ where: { slug: (await params).slug } });
  return p ? { title: p.seoTitle || p.title, description: p.seoDescription || undefined, alternates: { canonical: `/pages/${p.slug}` } } : {};
}

export default async function CmsPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const preview = (await searchParams).preview === "draft" && !!(await getAdmin());
  const p = await db.page.findUnique({ where: { slug } });
  if (!p || (!p.published && !preview)) notFound();
  return (
    <>
      {preview && <div className="bg-champagne py-2 text-center text-sm">Previewing unpublished draft</div>}
      <PageIntro title={p.title} crumbs={[{ label: p.title }]} />
      <article className="container-x mt-6">
        <div className="prose-shine" dangerouslySetInnerHTML={{ __html: cleanHtml(preview ? p.draftContent : p.content) }} />
        {(slug === "contact-us" || slug === "customer-support") && (
          <div className="mt-10 max-w-2xl">
            <ContactForm />
          </div>
        )}
      </article>
    </>
  );
}
