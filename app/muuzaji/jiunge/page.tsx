import Link from "next/link";
import { signUpSeller } from "./actions";
import { PasswordField } from "@/components/password-field";

export default async function SellerSignupPage({ searchParams }: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  return <main className="page" style={{ maxWidth: 680 }}>
    <p className="eyebrow">MAARIFABOOKS / WAUZAJI</p>
    <h1>Fungua akaunti ya muuzaji</h1>
    <p className="lead">Tumia email na nenosiri kufungua akaunti ya muuzaji. Tutakutumia kiungo kwenye email yako ili kuthibitisha akaunti; namba ya simu itatumika kwa mawasiliano ya akaunti.</p>
    {params.error && <p className="message" role="alert">{params.error}</p>}
    <form className="panel form" action={signUpSeller}>
      <div className="field"><label htmlFor="seller-full-name">Jina kamili</label><input id="seller-full-name" name="full_name" autoComplete="name" required minLength={2} maxLength={120}/></div>
      <div className="field"><label htmlFor="seller-signup-email">Barua pepe</label><input id="seller-signup-email" name="email" type="email" autoComplete="email" required/></div>
      <div className="field"><label htmlFor="seller-signup-phone">Namba ya simu / WhatsApp</label><input id="seller-signup-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="07XXXXXXXX" required/><small className="muted">Namba hii itatumika kwa mawasiliano na taarifa za akaunti.</small></div>
      <PasswordField name="password" label="Nenosiri (angalau herufi 8)" minLength={8}/>
      <PasswordField name="confirm_password" label="Rudia nenosiri" minLength={8}/>
      <button className="btn" type="submit">Fungua akaunti na tuma kiungo cha uthibitisho</button>
    </form>
    <p style={{ marginTop: 18 }}>Tayari una akaunti? <Link href="/muuzaji/ingia">Ingia kama muuzaji</Link></p>
    <p><Link href="/ingia">Rudi kwenye akaunti ya mteja</Link></p>
  </main>;
}
