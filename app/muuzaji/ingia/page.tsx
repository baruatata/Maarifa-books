import Link from "next/link";
import { signIn } from "@/app/auth/actions";
import { PasswordField } from "@/components/password-field";

export default async function SellerLoginPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const params = await searchParams;
  return <main className="page">
    <p className="eyebrow">MAARIFABOOKS / WAUZAJI</p>
    <h1>Ingia kwenye akaunti ya muuzaji</h1>
    <p className="lead">Tumia barua pepe na nenosiri ulilosajili. Dashibodi ya muuzaji hufunguliwa baada ya ombi lako kuidhinishwa na Admin.</p>
    {params.error && <p className="message">{params.error}</p>}
    {params.success && <p className="notice">{params.success}</p>}
    <form className="panel form seller-login-form" action={signIn}>
      <h2>Login ya muuzaji</h2>
      <div className="field"><label htmlFor="seller-login-email">Barua pepe</label><input id="seller-login-email" name="email" type="email" autoComplete="email" required /></div>
      <PasswordField name="password" label="Nenosiri" />
      <p className="muted" style={{ margin: "0 0 12px" }}><Link href="/auth/sahau-nenosiri">Umesahau nenosiri?</Link> · <Link href="/auth/thibitisha-barua-pepe">Tuma tena kiungo cha uthibitisho</Link></p>
      <button className="btn">Ingia kama muuzaji</button>
      <p className="muted">Bado hujafungua akaunti? <a href="/muuzaji/jiunge"><u>jisajili hapa</u></a>, kisha tuma ombi la kuwa muuzaji.</p>
    </form>
  </main>;
}
