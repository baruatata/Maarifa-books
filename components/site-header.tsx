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
    <header className="site-header">
      <Link className="brand brand-text-logo" href="/" aria-label="MaarifaBooks mwanzo">
        <span className="brand-mark" aria-hidden="true">📚</span>
        <span className="brand-name">Maarifa<span>Books</span></span>
      </Link>

      <nav className="bl-header-links" aria-label="Menyu ya MaarifaBooks">
        <Link href="/#mpya"><LanguageText sw="Vitabu vipya" en="New books" /></Link>
        <Link href="/#vinavyovuma"><LanguageText sw="Vinavyovuma" en="Trending" /></Link>
        <Link href="/#mauzo"><LanguageText sw="Vitabu vya bure" en="Free books" /></Link>
        <Link href="/#waandishi"><LanguageText sw="Waandishi" en="Authors" /></Link>
        <Link href="/#vitabu"><LanguageText sw="Maktaba" en="Library" /></Link>
      </nav>

      <div className="bl-header-actions">
      <LanguageToggle />

      <details className="main-menu">
        <summary className="main-menu-trigger" aria-label="Fungua menyu" title="Menyu">
          <span></span><span></span><span></span>
        </summary>
        <div className="main-menu-panel">
          <p className="main-menu-heading"><LanguageText sw="MENYU KUU" en="MAIN MENU" /></p>
          <nav aria-label="Main menu">
            <Link href="/#vitabu"><LanguageText sw="Vitabu" en="Books" /></Link>
            <Link href="/mafunzo"><LanguageText sw="Muongozo" en="Guide" /></Link>
            {user ? (
              <>
                {profile?.role === "buyer" && <Link href="/dashboard/jihudumie"><LanguageText sw="Jihudumie" en="My account" /></Link>}
                {profile?.role !== "buyer" && <Link href={sellerApproved ? "/dashboard/kitabu" : "/wauzaji"}>{sellerApproved ? <LanguageText sw="Pakia kitabu" en="Upload a book" /> : <LanguageText sw="Uza vitabu" en="Sell books" />}</Link>}
                {profile?.role === "admin" ? (
                  <Link href="/admin"><LanguageText sw="Admin" en="Admin" /></Link>
                ) : (
                  <>
                    <Link href="/dashboard"><LanguageText sw="Dashibodi" en="Dashboard" /></Link>
                    {profile?.role === "buyer" && <Link href="/dashboard/jihudumie"><LanguageText sw="Jihudumie" en="Self-service" /></Link>}
                    {sellerApproved && <Link href="/dashboard/kitabu"><LanguageText sw="Pakia kitabu" en="Upload a book" /></Link>}
                    <form action={signOut}><button type="submit"><LanguageText sw="Toka" en="Sign out" /></button></form>
                  </>
                )}
              </>
            ) : (
              <>
                <Link href="/ingia?next=%2Fdashboard%2Fjihudumie"><LanguageText sw="Jihudumie" en="Self-service" /></Link>
                <Link className="main-menu-signup" href="/ingia#jisajili"><LanguageText sw="Jisajili" en="Sign up" /></Link>
              </>
            )}
          </nav>
        </div>
      </details>
      </div>
    </header>
  );
}
