import { requireAdminPage } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/utils";
import { PageHeader, Pager, Table } from "@/components/admin/ui";

export const metadata = { title: "Activity log" };
const PAGE = 50;

export default async function Activity({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireAdminPage("users");
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const [rows, total] = await Promise.all([
    db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: PAGE, skip: (page - 1) * PAGE, include: { admin: { select: { name: true } } } }),
    db.auditLog.count(),
  ]);
  return (
    <>
      <PageHeader title="Activity log" description="Who changed what in the admin — sign-ins, edits, exports and refunds." />
      <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-white shadow-soft">
        <Table>
          <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Section</th><th>Details</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap text-ink-soft">{formatDate(r.createdAt, true)}</td>
                <td>{r.admin?.name || "—"}</td>
                <td className="capitalize">{r.action.replace(/_/g, " ")}</td>
                <td>{r.entity}</td>
                <td className="max-w-md truncate text-ink-soft" title={r.summary || ""}>{r.summary}</td>
              </tr>
            ))}
          </tbody>
        </Table>
        <Pager page={page} total={total} pageSize={PAGE} href={(p) => `/admin/activity?page=${p}`} />
      </div>
    </>
  );
}
