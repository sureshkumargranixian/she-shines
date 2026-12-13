import { requireAdminPage } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/utils";
import { Empty, PageHeader, Panel, Table, StatusBadge } from "@/components/admin/ui";
import { NotificationList } from "@/components/admin/NotificationList";

export const metadata = { title: "Notifications" };

export default async function Notifications() {
  await requireAdminPage("dashboard");
  const [items, logs] = await Promise.all([
    db.notification.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
    db.messageLog.findMany({ orderBy: { createdAt: "desc" }, take: 30 }),
  ]);
  return (
    <>
      <PageHeader title="Notifications" description="New orders, low stock, enquiries, reviews and returns. Customer SMS and email activity is listed below." />
      <NotificationList items={JSON.parse(JSON.stringify(items))} />
      <Panel title="Messages sent to customers" className="mt-6" bodyClass="p-0">
        {logs.length ? (
          <Table>
            <thead><tr><th>When</th><th>Channel</th><th>To</th><th>Message</th><th>Result</th></tr></thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="whitespace-nowrap text-ink-soft">{formatDate(l.createdAt, true)}</td>
                  <td className="uppercase">{l.channel}</td>
                  <td className="tabular-nums">{l.to}</td>
                  <td>{l.template}</td>
                  <td>{l.status === "sent" ? <StatusBadge status="PAID" /> : <span className="text-xs text-muted">{l.status}{l.error && ` — ${l.error}`}</span>}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <Empty title="No messages yet" text="SMS and email are sent once a provider is configured on the server (see README)." />
        )}
      </Panel>
    </>
  );
}
