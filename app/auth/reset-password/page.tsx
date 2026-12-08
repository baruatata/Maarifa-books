import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ResetPasswordForm } from "@/components/reset-password-form";

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/sahau-nenosiri?error=Fungua%20kiungo%20ulichotumiwa%20kwenye%20barua%20pepe%20kwanza.");

  return <main className="page" style={{ maxWidth: 620 }}>
    <p className="eyebrow">MAARIFABOOKS / AKAUNTI</p>
    <h1>Weka nenosiri jipya</h1>
    <p className="lead">Chagua nenosiri jipya lenye angalau herufi 8. Usitumie nenosiri lako la zamani.</p>
    {params.error && <p className="message" role="alert">{params.error}</p>}
    <ResetPasswordForm />
    <p style={{ marginTop: 20 }}><Link href="/muuzaji/ingia">Rudi kwenye kuingia</Link></p>
  </main>;
}
