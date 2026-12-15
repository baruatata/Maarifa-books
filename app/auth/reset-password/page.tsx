import Link from "next/link";
import { updatePassword } from "@/app/auth/actions";
import { PasswordField } from "@/components/password-field";

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ error?: string; token?: string }> }) {
  const params = await searchParams;
  const token = params.token ?? "";
  if (!token || token.length > 512) {
    return <main className="page" style={{ maxWidth: 620 }}>
      <p className="eyebrow">MAARIFABOOKS / AKAUNTI</p>
      <h1>Kiungo hakipo au kimeisha muda</h1>
      <p className="message" role="alert">{params.error || "Fungua kiungo cha kurejesha nenosiri kutoka kwenye barua pepe yako, au omba kiungo kipya."}</p>
      <Link href="/auth/sahau-nenosiri">Omba kiungo kipya</Link>
    </main>;
  }

  return <main className="page" style={{ maxWidth: 620 }}>
    <p className="eyebrow">MAARIFABOOKS / AKAUNTI</p>
    <h1>Weka nenosiri jipya</h1>
    <p className="lead">Chagua nenosiri jipya lenye angalau herufi 8. Usitumie nenosiri lako la zamani.</p>
    {params.error && <p className="message" role="alert">{params.error}</p>}
    <form className="panel form" action={updatePassword}>
      <input type="hidden" name="token" value={token} />
      <PasswordField name="password" label="Nenosiri jipya" minLength={8} />
      <PasswordField name="confirm_password" label="Rudia nenosiri jipya" minLength={8} />
      <button className="btn" type="submit">Hifadhi nenosiri jipya</button>
    </form>
    <p style={{ marginTop: 20 }}><Link href="/muuzaji/ingia">Rudi kwenye kuingia</Link></p>
  </main>;
}
