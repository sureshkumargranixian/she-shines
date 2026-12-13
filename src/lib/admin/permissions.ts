export type Permission =
  | "dashboard"
  | "catalog"
  | "content"
  | "marketing"
  | "orders"
  | "customers"
  | "reports"
  | "settings"
  | "users";

export const ROLE_PERMISSIONS: Record<string, Permission[]> = {
  SUPER_ADMIN: ["dashboard", "catalog", "content", "marketing", "orders", "customers", "reports", "settings", "users"],
  MANAGER: ["dashboard", "catalog", "content", "marketing", "orders", "customers", "reports", "settings"],
  EDITOR: ["dashboard", "catalog", "content", "marketing"],
  SUPPORT: ["dashboard", "orders", "customers"],
};

export const ROLE_LABEL: Record<string, string> = {
  SUPER_ADMIN: "Owner (full access)",
  MANAGER: "Store manager",
  EDITOR: "Catalogue & content editor",
  SUPPORT: "Customer support",
};

export function can(role: string | undefined, permission: Permission) {
  return !!role && (ROLE_PERMISSIONS[role] || []).includes(permission);
}
