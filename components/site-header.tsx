import Link from "next/link";
import { signOut } from "@/app/auth/actions";
import { createClient } from "@/lib/supabase/server";
import { LanguageToggle, LanguageText } from "@/components/language-provider";

export async function SiteHeader() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const [{ data: profile }, { data: sellerApplication }] = user
    ? await Promise.all([
        supabase.from("profiles").select("role").eq("id", user.id).maybeSingle(),
        supabase.from("seller_applications").select("status").eq("user_id", user.id).maybeSingle(),
      ])
    : [{ data: null }, { data: null }];

  const sellerApproved = sellerApplication?.status === "approved";

  return (
    <>
      <header className="site-header ref-bar">
        <div className="ref-wrap ref-top">
          <Link className="ref-logo" href="/" aria-label="MaarifaBooks mwanzo">MaarifaBooks<span>.</span></Link>
          <form className="ref-search" action="/" method="get" role="search">
            <input type="search" name="q" placeholder="Tafuta kitabu au mwandishi" aria-label="Tafuta kitabu au mwandishi" />
            <button type="submit" aria-label="Tafuta"><LanguageText sw="Tafuta" en="Search" /></button>
          </form>
          <Link className="ref-top-link" href="/mafunzo"><LanguageText sw="Muongozo" en="Guide" /></Link>
          {user ? (
            <>
              {profile?.role === "buyer" ? (
                <Link className="ref-top-link" href="/dashboard/jihudumie"><LanguageText sw="Jihudumie" en="Self-service" /></Link>
              ) : (
                <Link className="ref-top-link" href={sellerApproved ? "/dashboard/kitabu" : "/wauzaji"}>{sellerApproved ? <LanguageText sw="Pakia kitabu" en="Upload a book" /> : <LanguageText sw="Uza vitabu" en="Sell books" />}</Link>
              )}
              {profile?.role === "admin" ? <Link className="ref-top-link" href="/admin">Admin</Link> : (
                <details className="account-menu">
                  <summary className="ref-top-link"><LanguageText sw="Akaunti" en="Account" /></summary>
                  <div className="account-menu-panel">
                    <Link href="/dashboard"><LanguageText sw="Dashibodi" en="Dashboard" /></Link>
                    {profile?.role === "buyer" && <Link href="/dashboard/jihudumie"><LanguageText sw="Jihudumie" en="Self-service" /></Link>}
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
          <LanguageToggle />
        </div>
      </header>
      <nav className="ref-sub" aria-label="Menyu ya vitabu">
        <div className="ref-wrap">
          <Link href="/#vitabu"><LanguageText sw="Vitabu" en="Books" /></Link>
          <Link href="/?category=Maendeleo%20binafsi"><LanguageText sw="Maendeleo binafsi" en="Personal development" /></Link>
          <Link href="/?category=Biashara"><LanguageText sw="Biashara" en="Business" /></Link>
          <Link href="/?category=Elimu"><LanguageText sw="Elimu" en="Education" /></Link>
          <Link href="/wauzaji"><LanguageText sw="Kwa waandishi" en="For authors" /></Link>
        </div>
      </nav>
    </>
  );
}
