import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppProvider } from "@/lib/store";
import { DemoBanner, MobileTabBar, Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: "SkillSwap — Share What You Know. Learn What You Don’t.", template: "%s · SkillSwap" },
  description: "Exchange skills with people near you or online. Teach what you know, learn what you’ve always wanted, and grow together — without expensive lessons.",
  keywords: ["skill exchange", "skill swap", "learn languages", "time bank", "peer learning", "teach and learn"],
  openGraph: { title: "SkillSwap", description: "Share What You Know. Learn What You Don’t.", type: "website", siteName: "SkillSwap" },
  twitter: { card: "summary_large_image", title: "SkillSwap", description: "Share What You Know. Learn What You Don’t." },
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = { themeColor: "#08142A", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-full focus:bg-white focus:px-4 focus:py-2">Skip to content</a>
        <AppProvider>
          <DemoBanner />
          <Navbar />
          <main id="main" className="min-h-[70vh]">{children}</main>
          <Footer />
          <MobileTabBar />
        </AppProvider>
      </body>
    </html>
  );
}
