import Link from "next/link";
import { requestPasswordReset } from "@/app/auth/actions";

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ error?: string; sent?: string; email?: string }> }) {
  const params = await searchParams;
  const email = params.email ?? "";
  return <main className="page" style={{ maxWidth: 620 }}>
    <p className="eyebrow">MAARIFABOOKS / AKAUNTI</p>
    <h1>Umesahau nenosiri?</h1>
    <p className="lead">Weka barua pepe iliyosajiliwa. Tutakutumia kiungo salama cha kuweka nenosiri jipya. Kagua pia sehemu ya Spam/Junk.</p>
    {params.error && <p className="message" role="alert">{params.error}</p>}
    {params.sent && <p className="notice" role="status">Ikiwa akaunti hiyo imesajiliwa, kiungo cha kubadilisha nenosiri kimetumwa. Angalia Inbox na Spam/Junk.</p>}
    <form className="panel form" action={requestPasswordReset}>
      <div className="field"><label htmlFor="recovery-email">Barua pepe iliyosajiliwa</label><input id="recovery-email" name="email" type="email" autoComplete="email" defaultValue={email} required /></div>
      <button className="btn" type="submit">Tuma kiungo cha kubadilisha nenosiri</button>
    </form>
    <p style={{ marginTop: 20 }}><Link href="/muuzaji/ingia">Rudi kwenye kuingia kwa muuzaji</Link></p>
    <p><Link href="/ingia">Rudi kwenye kuingia</Link></p>
  </main>;
}
