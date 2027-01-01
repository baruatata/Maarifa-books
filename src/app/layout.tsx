import type { Metadata } from "next";
import "./globals.css";
import "./maarifabooks-3d.css";
import "./dashboard-theme.css";
import "./admin-dashboard-theme.css";

export const metadata: Metadata = {
  title: "MaarifaBooks — Soma · Jifunze · Endelea",
  description: "Soko la vitabu vya kidijitali Tanzania. Soma, jifunze na endelea kukua.",
  viewport: "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="sw"><body>{children}</body></html>;
}