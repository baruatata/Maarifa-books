import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SellerProfilePhoto } from "@/components/seller-profile-photo";

export default async function SellerProfilePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/muuzaji/ingia");

  const { data: application } = await supabase
    .from("seller_applications")
    .select("store_name,status")
    .eq("user_id", user.id)
    .maybeSingle();

  if (application?.status !== "approved") redirect("/dashboard");

  const currentPath = typeof user.user_metadata?.avatar_path === "string" ? user.user_metadata.avatar_path : null;
  const { data: signed } = currentPath
    ? await supabase.storage.from("book-files").createSignedUrl(currentPath, 3600)
    : { data: null };

  return <main className="page" style={{ maxWidth: 820 }}>
    <p className="eyebrow">MAARIFABOOKS / WASIFU WA MUUZAJI</p>
    <h1>Wasifu wangu</h1>
    <p className="lead">Dhibiti picha inayoonekana kwenye dashibodi yako ya muuzaji.</p>
    <SellerProfilePhoto initialUrl={signed?.signedUrl ?? null} currentPath={currentPath} />
    <p style={{ marginTop: 24 }}><Link href="/dashboard">Rudi kwenye dashibodi ya muuzaji</Link></p>
  </main>;
}
