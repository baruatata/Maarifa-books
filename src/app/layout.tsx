import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./maarifabooks-3d.css";
import "./dashboard-theme.css";
import "./admin-dashboard-theme.css";

export const metadata: Metadata = {
  title: "MaarifaBooks — Soma · Jifunze · Endelea",
  description: "Soko la vitabu vya kidijitali Tanzania. Soma, jifunze na endelea kukua."
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="sw"><body>{children}</body></html>;
}