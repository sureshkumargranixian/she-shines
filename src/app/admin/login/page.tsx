import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/auth/admin";
import { Logo } from "@/components/store/Logo";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import { isDevOtpMode } from "@/lib/env";

export const metadata = { title: "Sign in" };

export default async function AdminLogin() {
  if (await getAdmin()) redirect("/admin");
  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden px-4 py-10">
      <div aria-hidden className="pointer-events-none absolute -top-40 -right-32 size-[34rem] rounded-full bg-blush/70 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-48 -left-40 size-[36rem] rounded-full bg-champagne-light/80 blur-3xl" />
      <div className="relative w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-2 text-center">
          <Logo />
          <p className="text-sm text-muted">Store admin</p>
        </div>
        <div className="glass rounded-[var(--radius-hero)] border border-white/70 p-7 shadow-lift">
          <h1 className="font-display text-2xl">Welcome back</h1>
          <p className="mt-1 mb-6 text-sm text-ink-soft">Sign in to manage your store.</p>
          <AdminLoginForm />
        </div>
        {isDevOtpMode() && (
          <p className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            Development mode — demo owner login: <b>owner@sheshines.in</b> / <b>SheShines@2026</b>. Change it before going live.
          </p>
        )}
      </div>
    </div>
  );
}
