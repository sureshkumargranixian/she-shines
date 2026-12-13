import { Header } from "@/components/store/Header";
import { Footer } from "@/components/store/Footer";
import { StoreProvider } from "@/components/store/StoreProvider";
import { WhatsAppButton } from "@/components/store/WhatsAppButton";
import { Analytics } from "@/components/store/Analytics";
import { getSettings } from "@/lib/settings";
import { isDevOtpMode } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const s = await getSettings();
  return (
    <StoreProvider>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-white">
        Skip to content
      </a>
      {isDevOtpMode() && (
        <div className="bg-amber-100 py-1 text-center text-[11px] font-medium text-amber-900">Development mode — login OTP is the last 5 digits of the mobile number. Disabled when APP_ENV=production.</div>
      )}
      <Header />
      <main id="main" className="min-h-[60vh] pb-20 md:pb-0">
        {children}
      </main>
      <Footer />
      {s.general.whatsappButton && s.general.whatsapp && <WhatsAppButton number={s.general.whatsapp} />}
      <Analytics ga4Id={s.analytics.ga4Id} pixelId={s.analytics.metaPixelId} />
    </StoreProvider>
  );
}
