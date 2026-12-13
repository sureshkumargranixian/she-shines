import NextLink from "next/link";
import { requireAdminPage } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/utils";
import { Badge, PageHeader, Table } from "@/components/admin/ui";
import { NewPageButton } from "@/components/admin/PageEditor";

export const metadata = { title: "Website pages" };

export default async function Pages() {
  await requireAdminPage("content");
  const pages = await db.page.findMany({ orderBy: { title: "asc" } });
  return (
    <>
      <PageHeader title="Website pages" description="About us, contact, policies and any other information pages. Edit a draft, preview it, then publish — no developer needed." actions={<NewPageButton />} />
      <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-white shadow-soft">
        <Table>
          <thead><tr><th>Page</th><th>Web address</th><th>Status</th><th>In footer</th><th>Last published</th></tr></thead>
          <tbody>
            {pages.map((p) => (
              <tr key={p.id}>
                <td><NextLink href={`/admin/pages/${p.id}`} className="font-medium hover:text-champagne-deep">{p.title}</NextLink></td>
                <td className="text-ink-soft">/pages/{p.slug}</td>
                <td>
                  {p.published ? <Badge tone="green">Published</Badge> : <Badge>Hidden</Badge>}
                  {p.published && p.draftContent !== p.content && <span className="ml-1.5"><Badge tone="amber">Unpublished changes</Badge></span>}
                </td>
                <td>{p.showInFooter ? "Yes" : "—"}</td>
                <td className="text-ink-soft">{p.publishedAt ? formatDate(p.publishedAt, true) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
      <p className="mt-4 text-sm text-muted">FAQs have their own editor in <NextLink className="underline" href="/admin/r/faqs">FAQs</NextLink>. Footer links are managed in <NextLink className="underline" href="/admin/r/menu-footer">Footer links</NextLink>.</p>
    </>
  );
}
