"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/components/language-provider";

type MobileAppNavProps = { accountHref: string };

export function MobileAppNav({ accountHref }: MobileAppNavProps) {
  const pathname = usePathname();
  const { en } = useLanguage();
  const items = [
    { href: "/", sw: "Nyumbani", en: "Home", icon: "⌂", exact: true },
    { href: "/vitabu", sw: "Vitabu", en: "Books", icon: "▤" },
    { href: "/vitabu", sw: "Ombi la Coupon", en: "Coupon", icon: "▣" },
    { href: accountHref, sw: "Akaunti", en: "Account", icon: "♙" },
    { href: "/mafunzo", sw: "Zaidi", en: "More", icon: "•••" },
  ];

  return (
    <nav className="mobile-app-nav ref-mobile-tabs mb-bottom-nav" aria-label={en ? "App navigation" : "Menyu ya app"}>
      {items.map((item, index) => {
        const destination = item.href.split("?")[0].split("#")[0];
        const active = item.exact ? pathname === "/" : destination === "/vitabu" ? pathname === "/vitabu" : pathname === destination || pathname.startsWith(destination + "/");
        return (
          <Link className={active ? "on" : ""} href={item.href} key={index} aria-current={active ? "page" : undefined}>
            <span className="mb-nav-icon" aria-hidden="true">{item.icon}</span>
            <span>{en ? item.en : item.sw}</span>
          </Link>
        );
      })}
    </nav>
  );
}
