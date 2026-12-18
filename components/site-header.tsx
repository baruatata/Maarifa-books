import Link from "next/link";
import "./site-header.css";
import { signOut } from "@/app/auth/actions";
import { LanguageText, LanguageToggle } from "@/components/language-provider";

type SiteHeaderProps = {
  isLoggedIn: boolean;
  role: string | null;
  sellerApproved: boolean;
};

export function SiteHeader({ isLoggedIn, role, sellerApproved }: SiteHeaderProps) {
  const selfServiceHref = isLoggedIn && role === "buyer" ? "/dashboard/jihudumie" : "/ingia?next=%2Fdashboard%2Fjihudumie";
  const accountHref = isLoggedIn ? "/dashboard" : "/ingia#jisajili";
  const sellerHref = isLoggedIn && sellerApproved ? "/dashboard/kitabu" : "/wauzaji";
  return (
    <header className="site-header ref-bar">
      <div className="ref-wrap ref-top">
        <Link className="ref-logo" href="/" aria-label="MaarifaBooks mwanzo">
          <span className="ref-logo-mark" aria-hidden="true">▱</span>
          <span className="ref-logo-name">Maarifa<span>Books</span></span>
          <small>Soma · Jifunze · Endelea</small>
        </Link>
        <div className="ref-mobile-actions">
          <LanguageToggle />
          <details className="ref-menu">
            <summary aria-label="Fungua menyu"><span></span><span></span><span></span></summary>
            <div className="ref-menu-panel">
              <Link href="/vitabu">Maktaba</Link>
              <Link href={selfServiceHref}><LanguageText sw="Jihudumie" en="Self-service" /></Link>
              <Link href={accountHref}><LanguageText sw="Akaunti" en="Account" /></Link>
              <Link href="/mafunzo"><LanguageText sw="Muongozo" en="Guide" /></Link>
              <Link href={sellerHref}><LanguageText sw="Uza vitabu" en="Sell books" /></Link>
              {isLoggedIn && <form action={signOut}><button type="submit">Toka</button></form>}
            </div>
          </details>
        </div>
        <nav className="ref-tabs" aria-label="Menyu kuu">
          <Link className="ref-top-link" href="/vitabu">Maktaba</Link>
          <Link className="ref-top-link" href={selfServiceHref}><LanguageText sw="Jihudumie" en="Self-service" /></Link>
          <Link className="ref-top-link" href={accountHref}><LanguageText sw="Akaunti" en="Account" /></Link>
          <Link className="ref-top-link" href={sellerHref}><LanguageText sw="Uza vitabu" en="Sell books" /></Link>
        </nav>
        <form className="ref-search" action="/" method="get" role="search">
          <span aria-hidden="true">⌕</span>
          <input type="search" name="q" placeholder="Tafuta kitabu hapa..." aria-label="Tafuta kitabu au mwandishi" />
          <button type="submit" aria-label="Tafuta">⌕</button>
        </form>
      </div>
    </header>
  );
}
