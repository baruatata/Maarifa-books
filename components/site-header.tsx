import Link from "next/link";
import { signOut } from "@/app/auth/actions";
import { createClient } from "@/lib/supabase/server";
import { LanguageText } from "@/components/language-provider";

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
  const { data: notifications } = user
    ? await supabase.from("account_notifications").select("id,title,message,link_url,read_at,created_at")
        .eq("user_id", user.id).order("created_at", { ascending: false }).limit(5)
    : { data: [] };
  const unreadCount = (notifications ?? []).filter((item) => !item.read_at).length;

  return (
    <>
      <header className="site-header ref-bar">
        <div className="ref-wrap ref-top">
          <Link className="ref-logo" href="/" aria-label="MaarifaBooks mwanzo">MaarifaBooks<span>.</span></Link>
          <form className="ref-search" action="/" method="get" role="search">
            <input type="search" name="q" placeholder="Tafuta kitabu au mwandishi" aria-label="Tafuta kitabu au mwandishi" />
            <button type="submit" aria-label="Tafuta"><LanguageText sw="Tafuta" en="Search" /></button>
          </form>
          {user && <details className="notification-menu">
            <summary className="notification-bell" aria-label={"Arifa " + unreadCount}>
              <span aria-hidden="true">♧</span>{unreadCount > 0 && <b>{unreadCount > 9 ? "9+" : unreadCount}</b>}
            </summary>
            <div className="notification-panel">
              <strong>Arifa zako</strong>
              {(notifications ?? []).length === 0 ? <p>Huna arifa mpya.</p> : (notifications ?? []).map((item) => (
                <Link href={item.link_url || "/dashboard"} key={item.id} className={item.read_at ? "notification-item" : "notification-item unread"}>
                  <b>{item.title}</b><span>{item.message}</span>
                </Link>
              ))}
              <Link className="notification-all" href="/dashboard">Fungua dashibodi</Link>
            </div>
          </details>}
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
        </div>
      </header>
    </>
  );
}
