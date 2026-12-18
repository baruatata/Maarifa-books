"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/components/language-provider";
import { AuthPopupButton } from "@/components/auth-popup-provider";

type MobileAppNavProps = {
  accountHref: string;
  selfServiceHref: string;
};

export function MobileAppNav({ accountHref, selfServiceHref }: MobileAppNavProps) {
  const pathname = usePathname();
  const currentPath: string = typeof pathname === "string" ? pathname : "/";
  const { en } = useLanguage();
  const items = [
    { href: "/", sw: "Nyumbani", en: "Home", icon: "⌂", exact: true },
    { href: "/vitabu", sw: "Maktaba", en: "Books", icon: "▤" },
    { href: selfServiceHref, sw: "Jihudumie", en: "Support", icon: "◉" },
    { href: accountHref, sw: "Akaunti", en: "Account", icon: "♙" },
    { href: "/mafunzo", sw: "Zaidi", en: "More", icon: "•••" },
  ];

  return (
    <nav className="mobile-app-nav ref-mobile-tabs mb-bottom-nav" aria-label={en ? "App navigation" : "Menyu ya app"}>
      {items.map((item, index) => {
        const destination = item.href.split("?")[0].split("#")[0];
        const active = item.exact
          ? currentPath === "/"
          : destination === "/ingia"
            ? currentPath === "/ingia"
            : destination === "/vitabu"
              ? currentPath === "/vitabu" || currentPath.startsWith("/kitabu/")
              : currentPath === destination || currentPath.startsWith(destination + "/");
        if (index === 2 && destination === "/ingia") return <AuthPopupButton key={index} className={active ? "on" : ""} mode="signup" title="jihudumie"><span className="mb-nav-icon" aria-hidden="true">{item.icon}</span><span>{en ? item.en : item.sw}</span></AuthPopupButton>;
        if (index === 3 && destination === "/ingia") return <AuthPopupButton key={index} className={active ? "on" : ""} mode="login" title="login"><span className="mb-nav-icon" aria-hidden="true">{item.icon}</span><span>{en ? item.en : item.sw}</span></AuthPopupButton>;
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
