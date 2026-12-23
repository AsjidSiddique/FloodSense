import "./globals.css";
import type { Metadata, Viewport } from "next";
import InstallPrompt from "@/components/layout/InstallPrompt";
import "./dark.css";
import { ModeProvider, NO_FLASH } from "@/lib/settings/mode";
import { PwaProvider } from "@/lib/pwa/pwa";
import Shell from "@/components/layout/Shell";
import AuthProvider from "@/components/providers/AuthProvider";
import { RequestBadgesProvider } from "@/lib/requests/badges";
import DataWarmer from "@/components/providers/DataWarmer";
import PushInit from "@/components/providers/PushInit";
import { AlertCenterProvider } from "@/lib/alerts/center";
import DiagInit from "@/components/providers/DiagInit";
import GuestWelcome from "@/components/features/GuestWelcome";
import AlertListener from "@/components/providers/AlertListener";
import { I18nProvider } from "@/lib/i18n";
import { OpsProvider } from "@/lib/auth/ops";
import { ConsentProvider } from "@/lib/auth/consent";
import RiskWatcher from "@/components/providers/RiskWatcher";
import OfflineBanner from "@/components/layout/OfflineBanner";
import NavProgress from "@/components/layout/NavProgress";

export const metadata: Metadata = {
  title: "FloodSense | Flood Risk Prediction",
  description: "Flood forecasting, officer-approved bilingual warnings, evacuation planning, shelters and citizen report verification.",
  manifest: "/manifest.webmanifest",
  applicationName: "FloodSense",
  appleWebApp: { capable: true, title: "FloodSense", statusBarStyle: "black-translucent" },
  icons: { icon: [{ url: "/icons/icon-192.png", sizes: "192x192" }], apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }] },
  formatDetection: { telephone: false },
  other: { "mobile-web-app-capable": "yes" },
};
export const viewport: Viewport = { themeColor: "#0284c7", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: NO_FLASH }} /><link rel="preconnect" href={process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"} crossOrigin="" /><link rel="preconnect" href="https://fonts.googleapis.com" /><link href="https://fonts.googleapis.com/css2?family=Noto+Naskh+Arabic:wght@400;600;700&display=swap" rel="stylesheet" media="print" id="fs-font" /><script dangerouslySetInnerHTML={{ __html: "var f=document.getElementById('fs-font');if(f){f.onload=function(){f.media='all'};setTimeout(function(){f.media='all'},3000)}" }} /></head>
      <body className="min-h-screen font-sans">
        <I18nProvider><ModeProvider><PwaProvider><OpsProvider><AuthProvider><ConsentProvider><AlertCenterProvider><RequestBadgesProvider><NavProgress /><RiskWatcher /><OfflineBanner />
          <PushInit />
          <DataWarmer />
          <AlertListener />
          <GuestWelcome />
          <DiagInit />
          <Shell>{children}</Shell>
        <InstallPrompt />
        </RequestBadgesProvider></AlertCenterProvider></ConsentProvider></AuthProvider></OpsProvider></PwaProvider></ModeProvider></I18nProvider>
      </body>
    </html>
  );
}
