import { requireAdminPage } from "@/lib/auth/admin";
import { ADMIN_NAV } from "@/lib/admin/nav";
import { can, ROLE_LABEL } from "@/lib/admin/permissions";
import { AdminShell } from "@/components/admin/AdminShell";
import { db } from "@/lib/db";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdminPage("dashboard");
  const nav = ADMIN_NAV.map((g) => ({ ...g, items: g.items.filter((i) => can(admin.role, i.permission)) })).filter((g) => g.items.length);
  const unread = await db.notification.count({ where: { read: false } });
  return (
    <AdminShell nav={nav} admin={{ name: admin.name, role: admin.role, roleLabel: ROLE_LABEL[admin.role] }} unread={unread}>
      {children}
    </AdminShell>
  );
}
