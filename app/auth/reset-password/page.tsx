import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { updatePassword } from "@/app/auth/actions";
import { PasswordField } from "@/components/password-field";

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
    <form className="panel form" action={updatePassword}>
      <PasswordField name="password" label="Nenosiri jipya" minLength={8} />
      <PasswordField name="confirm_password" label="Rudia nenosiri jipya" minLength={8} />
      <button className="btn" type="submit">Hifadhi nenosiri jipya</button>
    </form>
    <p style={{ marginTop: 20 }}><Link href="/muuzaji/ingia">Rudi kwenye kuingia</Link></p>
  </main>;
}
