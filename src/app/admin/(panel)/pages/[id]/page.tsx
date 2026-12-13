import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/admin/ui";
import { PageEditor } from "@/components/admin/PageEditor";

export const metadata = { title: "Edit page" };

export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage("content");
  const p = await db.page.findUnique({ where: { id: (await params).id } });
  if (!p) notFound();
  return (
    <>
      <PageHeader title={p.title} back={{ href: "/admin/pages", label: "Website pages" }} />
      <PageEditor
        key={p.updatedAt.toISOString()}
        page={{ id: p.id, title: p.title, slug: p.slug, draftContent: p.draftContent, seoTitle: p.seoTitle || "", seoDescription: p.seoDescription || "", showInFooter: p.showInFooter, published: p.published, hasChanges: p.draftContent !== p.content }}
      />
    </>
  );
}
