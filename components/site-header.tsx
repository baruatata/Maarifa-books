import Link from "next/link";
import "./site-header.css";
import { LanguageText } from "@/components/language-provider";
import { AuthPopupButton } from "@/components/auth-popup-provider";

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
          <img src="/maarifabooks-brand.svg" alt="MaarifaBooks — Soma, Jifunze, Endelea" />
        </Link>
        <nav className="ref-tabs" aria-label="Menyu kuu">
          <Link className="ref-top-link" href="/vitabu">Maktaba</Link>
          {isLoggedIn && role === "buyer" ? <Link className="ref-top-link" href={selfServiceHref}><LanguageText sw="Jihudumie" en="Self-service" /></Link> : <AuthPopupButton className="ref-top-link mb-auth-nav-button" mode="signup" title="jihudumie"><LanguageText sw="Jihudumie" en="Self-service" /></AuthPopupButton>}
          {isLoggedIn ? <Link className="ref-top-link" href={accountHref}><LanguageText sw="Akaunti" en="Account" /></Link> : <><AuthPopupButton className="ref-top-link mb-auth-nav-button" mode="signup" title="signup"><LanguageText sw="Jisajili" en="Sign up" /></AuthPopupButton><AuthPopupButton className="ref-top-link mb-auth-nav-button" mode="login" title="login"><LanguageText sw="Login" en="Log in" /></AuthPopupButton></>}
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
