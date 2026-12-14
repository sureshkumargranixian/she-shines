import type { Metadata, Viewport } from "next";
import { withBase } from "@/lib/base-path";
import { Bodoni_Moda, Jost } from "next/font/google";
import { getSettings } from "@/lib/settings";
import { env } from "@/lib/env";
import "./globals.css";

const bodoni = Bodoni_Moda({ subsets: ["latin"], variable: "--font-bodoni", weight: ["400", "500", "600"], style: ["normal", "italic"], display: "swap" });
const jost = Jost({ subsets: ["latin"], variable: "--font-jost", weight: ["300", "400", "500", "600"], display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    metadataBase: new URL(env.appUrl),
    title: { default: s.seo.defaultTitle, template: s.seo.titleTemplate },
    description: s.seo.defaultDescription,
    openGraph: { type: "website", siteName: s.general.storeName, images: s.seo.ogImage ? [s.seo.ogImage] : [], locale: "en_IN" },
    twitter: { card: "summary_large_image" },
    verification: s.seo.googleVerification ? { google: s.seo.googleVerification } : undefined,
    icons: { icon: withBase("/icon.svg") },
  };
}

export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${bodoni.variable} ${jost.variable}`}>
      <body>{children}</body>
    </html>
  );
}
