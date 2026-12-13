import NextLink from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { getSettingsGroup } from "@/lib/admin/settings-schema";
import { requireAdminPage } from "@/lib/auth/admin";
import { getSettings, type SettingKey } from "@/lib/settings";
import { PageHeader } from "@/components/admin/ui";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { razorpayConfigured } from "@/lib/env";

export async function generateMetadata({ params }: { params: Promise<{ group: string }> }) {
  return { title: getSettingsGroup((await params).group)?.title || "Settings" };
}

export default async function SettingsPage({ params }: { params: Promise<{ group: string }> }) {
  const group = getSettingsGroup((await params).group);
  if (!group) notFound();
  await requireAdminPage(group.permission);
  const settings = await getSettings();
  const initial = settings[group.key as SettingKey] as Record<string, unknown>;
  return (
    <>
      <PageHeader title={group.title} description={group.description} />
      {group.key === "payments" && (
        <div className={`mb-5 rounded-2xl border px-4 py-3 text-sm ${razorpayConfigured() ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-amber-200 bg-amber-50 text-amber-900"}`}>
          {razorpayConfigured()
            ? "Razorpay is connected. UPI, card and net banking payments are verified on the server."
            : "Razorpay keys are not set on the server yet, so only Cash on Delivery is offered at checkout. Add RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET to enable online payments."}
        </div>
      )}
      <div className="grid gap-6 xl:grid-cols-[1fr_18rem]">
        <SettingsForm groupKey={group.key} initial={initial} />
        {group.related && (
          <aside className="space-y-3">
            <p className="text-sm font-medium text-ink-soft">Related</p>
            {group.related.map((r) => (
              <NextLink key={r.href} href={r.href} className="group block rounded-2xl border border-line bg-white p-4 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift">
                <span className="flex items-center justify-between font-medium">
                  {r.label} <ArrowUpRight className="size-4 text-muted group-hover:text-champagne-deep" />
                </span>
                <span className="mt-1 block text-sm text-muted">{r.description}</span>
              </NextLink>
            ))}
          </aside>
        )}
      </div>
    </>
  );
}
