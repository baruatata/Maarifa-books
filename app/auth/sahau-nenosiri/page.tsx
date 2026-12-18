import Link from "next/link";
import { requestPasswordReset, resetPasswordWithEmailOtp } from "@/app/auth/actions";
import { PasswordField } from "@/components/password-field";

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ error?: string; sent?: string; email?: string }> }) {
  const params = await searchParams;
  const email = params.email ?? "";
  return <main className="page" style={{ maxWidth: 620 }}>
    <p className="eyebrow">MAARIFABOOKS / AKAUNTI</p>
    <h1>Umesahau nenosiri?</h1>
    <p className="lead">Tutakutumia msimbo wa tarakimu 6 kwa SMS kwenye namba ya simu iliyosajiliwa kwenye akaunti yako.</p>
    {params.error && <p className="message" role="alert">{params.error}</p>}
    {params.sent ? <>
      <p className="notice" role="status">Ikiwa akaunti hiyo imesajiliwa, msimbo wa uthibitishaji umetumwa kwenye simu iliyounganishwa nayo.</p>
      <form className="panel form" action={resetPasswordWithEmailOtp}>
        <input type="hidden" name="email" value={email} />
        <div className="field"><label htmlFor="recovery-otp">Msimbo wa tarakimu 6</label><input id="recovery-otp" name="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required /></div>
        <PasswordField name="password" label="Nenosiri jipya (angalau herufi 8)" minLength={8} />
        <PasswordField name="confirm_password" label="Rudia nenosiri jipya" minLength={8} />
        <button className="btn" type="submit">Thibitisha msimbo na badilisha nenosiri</button>
      </form>
      <form action={requestPasswordReset} style={{ marginTop: 14 }}>
        <input type="hidden" name="email" value={email} />
        <button className="btn btn-secondary" type="submit">Tuma msimbo mwingine</button>
      </form>
    </> : <form className="panel form" action={requestPasswordReset}>
      <div className="field"><label htmlFor="recovery-email">Barua pepe iliyosajiliwa</label><input id="recovery-email" name="email" type="email" autoComplete="email" defaultValue={email} required /></div>
      <button className="btn" type="submit">Tuma msimbo wa uthibitishaji</button>
    </form>}
    <p style={{ marginTop: 20 }}><Link href="/muuzaji/ingia">Rudi kwenye kuingia kwa muuzaji</Link></p>
    <p><Link href="/ingia">Rudi kwenye kuingia</Link></p>
  </main>;
}
