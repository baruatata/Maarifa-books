import Link from "next/link";
import { resendSignupEmailLink } from "@/app/auth/actions";

export default async function VerifySignupEmailPage({ searchParams }: { searchParams: Promise<{ error?: string; sent?: string; email?: string; next?: string }> }) {
  const params = await searchParams;
  const email = params.email ?? "";
  const next = params.next ?? "";
  return <main className="page" style={{ maxWidth: 620 }}>
    <p className="eyebrow">MAARIFABOOKS / UTHIBITISHO</p>
    <h1>Thibitisha barua pepe yako</h1>
    <p className="lead">Tumetuma kiungo cha uthibitisho kwenye barua pepe uliyosajili. Fungua ujumbe huo na bonyeza “Thibitisha barua pepe” ili kukamilisha usajili. Kagua pia sehemu ya Spam/Junk.</p>
    {email && <p className="notice" role="status">Barua pepe iliyotumika: <strong>{email}</strong></p>}
    {params.error && <p className="message" role="alert">{params.error}</p>}
    {params.sent && <p className="notice" role="status">Ombi la kutuma kiungo kipya limepokelewa. Angalia Inbox na Spam/Junk.</p>}
    <form action={resendSignupEmailLink} className="panel form">
      <div className="field"><label htmlFor="verify-email">Barua pepe ya akaunti</label><input id="verify-email" name="email" type="email" autoComplete="email" defaultValue={email} required /></div>
      <input type="hidden" name="next" value={next} />
      <button className="btn" type="submit">Tuma kiungo kipya cha uthibitisho</button>
    </form>
    <p style={{ marginTop: 20 }}><Link href="/ingia">Rudi kwenye kuingia</Link></p>
  </main>;
}
