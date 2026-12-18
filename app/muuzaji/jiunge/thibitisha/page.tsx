import Link from "next/link";
import { resendSellerSignupEmailLink } from "../actions";

export default async function VerifySellerSignupPage({ searchParams }: {
  searchParams: Promise<{ email?: string; error?: string; sent?: string }>;
}) {
  const params = await searchParams;
  const email = params.email ?? "";
  return <main className="page" style={{ maxWidth: 620 }}>
    <p className="eyebrow">MAARIFABOOKS / UTHIBITISHO WA MUUZAJI</p>
    <h1>Thibitisha barua pepe yako</h1>
    <p className="lead">Tumetuma kiungo cha uthibitisho kwenye email uliyotumia kujisajili. Fungua ujumbe na bonyeza kitufe cha kuthibitisha. Kagua pia Spam/Junk.</p>
    {email && <p className="notice" role="status">Barua pepe: <strong>{email}</strong></p>}
    {params.error && <p className="message" role="alert">{params.error}</p>}
    {params.sent && <p className="notice" role="status">Kiungo kipya kimetumwa. Angalia Inbox na Spam/Junk.</p>}
    <form action={resendSellerSignupEmailLink} className="panel form">
      <div className="field"><label htmlFor="seller-verify-email">Barua pepe ya akaunti</label><input id="seller-verify-email" name="email" type="email" autoComplete="email" defaultValue={email} required /></div>
      <button className="btn" type="submit">Tuma kiungo kipya</button>
    </form>
    <p style={{ marginTop: 20 }}><Link href="/muuzaji/ingia">Rudi kwenye login ya muuzaji</Link></p>
  </main>;
}
