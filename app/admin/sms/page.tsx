import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/better-auth/current-user";
import AdminSellerSms from "@/components/admin-seller-sms";

export default async function AdminSmsPage() {
  const supabase = await createClient();
  const user = await getCurrentUser();
  if (!user) redirect("/ingia");
  const { data: me } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (me?.role !== "admin") redirect("/dashboard?error=Huna+ruhusa+ya+admin");

  const { data: applications, error } = await supabase.from("seller_applications")
    .select("user_id,store_name,phone_number").eq("status", "approved").order("created_at", { ascending: false });
  const ids = [...new Set((applications ?? []).map((item) => item.user_id))];
  const { data: profiles } = ids.length
    ? await supabase.from("profiles").select("id,full_name,phone").in("id", ids)
    : { data: [] as { id: string; full_name: string | null; phone: string | null }[] };
  const profileMap = new Map((profiles ?? []).map((profile) => [profile.id, { name: profile.full_name, phone: profile.phone }]));
  const sellers = (applications ?? []).filter((item) => profileMap.get(item.user_id)?.phone || item.phone_number).map((item) => ({
    user_id: item.user_id,
    name: profileMap.get(item.user_id)?.name || item.store_name || "Muuzaji",
    store_name: item.store_name,
    phone_number: item.phone_number || profileMap.get(item.user_id)?.phone || "",
  }));

  return <main className="page admin-sms-page">
    <Link href="/admin" className="muted">← Rudi kwenye Admin Panel</Link>
    <header className="admin-sms-page-header"><span className="admin-toolbar-kicker">MAARIFABOOKS / ADMINISTRATION</span><h1>Kituo cha SMS kwa Wauzaji</h1><p>Wasiliana na wauzaji kupitia SMS zinazofika moja kwa moja kwenye simu zao.</p></header>
    {error && <p className="message">Imeshindikana kupakia orodha ya wauzaji. Jaribu tena.</p>}
    <AdminSellerSms sellers={sellers} />
    <p className="admin-sms-footnote">Tumia SMS kwa taarifa muhimu za biashara. Hakikisha ujumbe na wapokeaji ni sahihi kabla ya kutuma.</p>
  </main>;
}
