"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/components/language-provider";

type MobileAppNavProps = { accountHref: string };

export function MobileAppNav({ accountHref }: MobileAppNavProps) {
  const pathname = usePathname();
  const { en } = useLanguage();
  const items = [
    { href: "/", sw: "Mwanzo", en: "Home", exact: true },
    { href: "/ingia?next=%2Fdashboard%2Fjihudumie", sw: "Jihudumie", en: "Self-service" },
    { href: "/mafunzo", sw: "Muongozo", en: "Guide" },
    { href: accountHref, sw: "Akaunti", en: "Account" },
  ];

  return (
    <nav className="mobile-app-nav ref-mobile-tabs" aria-label={en ? "App navigation" : "Menyu ya app"}>
      {items.map((item, index) => {
        const destination = item.href.split("?")[0].split("#")[0];
        const active = item.exact ? pathname === "/" : destination === "/" ? false : pathname === destination || pathname.startsWith(destination + "/");
        return (
          <Link className={active ? "on" : ""} href={item.href} key={index} aria-current={active ? "page" : undefined}>
            {en ? item.en : item.sw}
          </Link>
        );
      })}
    </nav>
  );
}
