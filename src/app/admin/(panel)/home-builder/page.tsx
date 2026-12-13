import { requireAdminPage } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import type { HomeLayout } from "@/lib/home";
import { PageHeader } from "@/components/admin/ui";
import { HomeBuilder } from "@/components/admin/HomeBuilder";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Home page builder" };

export default async function HomeBuilderPage() {
  await requireAdminPage("content");
  const doc = await db.contentDocument.findUnique({ where: { key: "home" } });
  const draft = (doc?.draft as HomeLayout) || { sections: [] };
  const hasChanges = JSON.stringify(doc?.draft) !== JSON.stringify(doc?.published);
  return (
    <>
      <PageHeader
        title="Home page builder"
        description={`Arrange the sections of your homepage. Changes stay in a draft until you publish.${doc?.publishedAt ? ` Last published ${formatDate(doc.publishedAt, true)}.` : ""}`}
      />
      <HomeBuilder initial={draft.sections} hasChanges={hasChanges} />
    </>
  );
}
