import Link from "next/link";
import "./site-header.css";
import { signOut } from "@/app/auth/actions";
import { LanguageText } from "@/components/language-provider";

type SiteHeaderProps = {
  isLoggedIn: boolean;
  role: string | null;
  sellerApproved: boolean;
};

export function SiteHeader({ isLoggedIn, role, sellerApproved }: SiteHeaderProps) {
  return (
    <header className="site-header ref-bar">
      <div className="ref-wrap ref-top">
        <Link className="ref-logo" href="/" aria-label="MaarifaBooks mwanzo">MaarifaBooks<span>.</span></Link>
        <nav className="ref-tabs" aria-label="Menyu kuu">
          <Link className="ref-top-link" href="/mafunzo"><LanguageText sw="Muongozo" en="Guide" /></Link>
          {isLoggedIn ? (
            <>
              {role === "buyer" ? (
                <Link className="ref-top-link" href="/dashboard/jihudumie"><LanguageText sw="Jihudumie" en="Self-service" /></Link>
              ) : (
                <Link className="ref-top-link" href={sellerApproved ? "/dashboard/kitabu" : "/wauzaji"}>{sellerApproved ? <LanguageText sw="Pakia kitabu" en="Upload a book" /> : <LanguageText sw="Uza vitabu" en="Sell books" />}</Link>
              )}
              {role === "admin" ? <Link className="ref-top-link" href="/admin">Admin</Link> : (
                <details className="account-menu">
                  <summary className="ref-top-link"><LanguageText sw="Akaunti" en="Account" /></summary>
                  <div className="account-menu-panel">
                    <Link href="/dashboard"><LanguageText sw="Dashibodi" en="Dashboard" /></Link>
                    {role === "buyer" && <Link href="/dashboard/jihudumie"><LanguageText sw="Jihudumie" en="Self-service" /></Link>}
                    {sellerApproved && <Link href="/dashboard/kitabu"><LanguageText sw="Pakia kitabu" en="Upload a book" /></Link>}
                    <form action={signOut}><button type="submit"><LanguageText sw="Toka" en="Sign out" /></button></form>
                  </div>
                </details>
              )}
            </>
          ) : (
            <>
              <Link className="ref-top-link" href="/ingia?next=%2Fdashboard%2Fjihudumie"><LanguageText sw="Jihudumie" en="Self-service" /></Link>
              <Link className="ref-top-link" href="/ingia#jisajili"><LanguageText sw="Jisajili" en="Sign up" /></Link>
            </>
          )}
        </nav>
        <form className="ref-search" action="/" method="get" role="search">
          <input type="search" name="q" placeholder="Tafuta kitabu au mwandishi" aria-label="Tafuta kitabu au mwandishi" />
          <button type="submit" aria-label="Tafuta"><LanguageText sw="Tafuta" en="Search" /></button>
        </form>
      </div>
    </header>
  );
}
