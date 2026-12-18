import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/better-auth/current-user";
import { SellerProfilePhoto } from "@/components/seller-profile-photo";
import { createNeonDownloadUrl } from "@/lib/neon-storage";

export default async function SellerProfilePage() {
  const supabase = await createClient();
  const user = await getCurrentUser();
  if (!user) redirect("/muuzaji/ingia");

  const [{ data: application }, { data: profile }] = await Promise.all([
    supabase
      .from("seller_applications")
      .select("store_name,status")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("avatar_path")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  if (application?.status !== "approved") redirect("/dashboard");

  const currentPath = typeof profile?.avatar_path === "string" ? profile.avatar_path : null;
  const signedUrl = currentPath ? await createNeonDownloadUrl(currentPath, 3600) : null;

  return <main className="page" style={{ maxWidth: 820 }}>
    <p className="eyebrow">MAARIFABOOKS / WASIFU WA MUUZAJI</p>
    <h1>Wasifu wangu</h1>
    <p className="lead">Dhibiti picha inayoonekana kwenye dashibodi yako ya muuzaji.</p>
    <SellerProfilePhoto initialUrl={signedUrl} currentPath={currentPath} />
    <p style={{ marginTop: 24 }}><Link href="/dashboard">Rudi kwenye dashibodi ya muuzaji</Link></p>
  </main>;
}
