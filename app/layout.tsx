import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";
import "./bookworm.css";
import { SiteHeader } from "@/components/site-header";
import { MobileAppNav } from "@/components/mobile-app-nav";
import { AuthPopupProvider } from "@/components/auth-popup-provider";
import { LanguageProvider } from "@/components/language-provider";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/better-auth/current-user";
import { getBetterAuthProfileRole } from "@/lib/better-auth/server";
import { Ubuntu } from "next/font/google";

const siteUrl = "https://maarifabooks.vercel.app";
const ubuntu = Ubuntu({ subsets: ["latin"], weight: ["400", "500", "700"], display: "swap", variable: "--font-ubuntu" });

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "MaarifaBooks",
  title: { default: "MaarifaBooks | Vitabu vya Kidijitali", template: "%s | MaarifaBooks" },
  description: "Soma, sikiliza na gundua vitabu vya kidijitali vya Kiswahili na Kiingereza kupitia MaarifaBooks.",
  keywords: ["MaarifaBooks", "vitabu vya Kiswahili", "vitabu vya Kiingereza", "vitabu vya kidijitali", "kusoma vitabu online", "vitabu PDF", "audiobooks za Kiswahili"],
  verification: { google: "VwIPWIolhogVFqUanq6c9kV2nmbm74Vuox6ubicY-wE" },
  openGraph: { type: "website", locale: "sw_TZ", siteName: "MaarifaBooks", title: "MaarifaBooks | Vitabu vya Kidijitali", description: "Soma, sikiliza na gundua vitabu vya kidijitali vya Kiswahili na Kiingereza.", url: siteUrl },
  twitter: { card: "summary", title: "MaarifaBooks | Vitabu vya Kidijitali", description: "Soma, sikiliza na gundua vitabu vya kidijitali vya Kiswahili na Kiingereza." },
  robots: { index: true, follow: true },
  icons: { icon: "/icon.svg", shortcut: "/icon.svg", apple: "/icon.svg" },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const cookieStore = await cookies();
  const initialLanguage = cookieStore.get("maarifa-language")?.value === "en" ? "en" : "sw";
  // Resolve Better Auth identity to the existing MaarifaBooks profile ID.
  // Legacy Supabase remains only as a compatibility fallback in getCurrentUser.
  const currentUser = await getCurrentUser();
  const userId = typeof currentUser?.id === "string" ? currentUser.id : null;
  const authUserId = typeof currentUser?.authUserId === "string"
    ? currentUser.authUserId
    : null;

  let role: string | null = null;
  let sellerApproved = false;

  if (authUserId) {
    try {
      role = await getBetterAuthProfileRole(authUserId);
    } catch (error) {
      console.error("[MaarifaBooks layout] Could not resolve Better Auth role.", {
        errorName: error instanceof Error ? error.name : "UnknownError",
      });
    }
  }

  if (userId && !role) {
    try {
      const supabase = await createClient();
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", userId)
        .maybeSingle();
      role = profile?.role ?? null;
    } catch {
      // Keep public pages available if the legacy profile provider is offline.
    }
  }

  if (userId && role !== "buyer" && role !== "admin") {
    try {
      const supabase = await createClient();
      const { data: sellerApplication } = await supabase
        .from("seller_applications")
        .select("status")
        .eq("user_id", userId)
        .maybeSingle();
      sellerApproved = sellerApplication?.status === "approved";
    } catch {
      sellerApproved = false;
    }
  }

  return (
    <html lang="sw">
      <body className={ubuntu.variable}>
        <LanguageProvider initialLanguage={initialLanguage}>
          <AuthPopupProvider>
          <SiteHeader isLoggedIn={Boolean(userId)} role={role} sellerApproved={sellerApproved} />
          {children}
          {(!userId || role === "buyer") && (
            <MobileAppNav
              accountHref={userId ? "/dashboard" : "/ingia#jisajili"}
              selfServiceHref={userId && role === "buyer" ? "/dashboard/jihudumie" : "/ingia?next=%2Fdashboard%2Fjihudumie"}
            />
          )}
          </AuthPopupProvider>
        </LanguageProvider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
