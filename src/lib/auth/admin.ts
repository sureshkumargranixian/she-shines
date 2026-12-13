import { cookies } from "next/headers";
import { cache } from "react";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { ADMIN_COOKIE, verifyToken } from "./jwt";
import { can, type Permission } from "@/lib/admin/permissions";
import { HttpError } from "./customer";

export const getAdmin = cache(async () => {
  const store = await cookies();
  const payload = await verifyToken(store.get(ADMIN_COOKIE)?.value);
  if (!payload || payload.typ !== "admin") return null;
  const admin = await db.adminUser.findUnique({
    where: { id: payload.sub },
    select: { id: true, name: true, email: true, role: true, active: true },
  });
  if (!admin || !admin.active) return null;
  return admin;
});

/** For admin pages (server components): redirects to login / shows 403. */
export async function requireAdminPage(permission: Permission = "dashboard") {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login");
  if (!can(admin.role, permission)) redirect("/admin?denied=" + permission);
  return admin;
}

/** For admin API routes: throws HttpError. */
export async function requireAdminApi(permission: Permission = "dashboard") {
  const admin = await getAdmin();
  if (!admin) throw new HttpError(401, "Admin login required");
  if (!can(admin.role, permission)) throw new HttpError(403, "You do not have permission for this action");
  return admin;
}

export async function audit(adminId: string | null, action: string, entity: string, entityId?: string, summary?: string) {
  try {
    await db.auditLog.create({ data: { adminId, action, entity, entityId, summary: summary?.slice(0, 300) } });
  } catch {}
}
