import type { Metadata } from "next";
import { db } from "@/lib/db";
import { PageIntro } from "@/components/store/Listing";

export const metadata: Metadata = { title: "FAQs", alternates: { canonical: "/faqs" } };

export default async function Faqs() {
  const faqs = await db.faq.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } });
  const topics = [...new Set(faqs.map((f) => f.topic))];
  const jsonLd = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })) };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <PageIntro title="Frequently asked questions" crumbs={[{ label: "FAQs" }]} />
      <div className="container-x mt-6 max-w-3xl space-y-8">
        {topics.map((t) => (
          <section key={t}>
            <h2 className="mb-2 font-display text-2xl">{t}</h2>
            <div className="divide-y divide-line rounded-[22px] border border-line">
              {faqs.filter((f) => f.topic === t).map((f) => (
                <details key={f.id} className="group px-5 py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                    {f.question} <span className="text-xl text-muted transition group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-2 text-ink-soft">{f.answer}</p>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
