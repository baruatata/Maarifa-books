import Link from "next/link";
import { resendSignupEmailOtp, verifySignupEmailOtp } from "@/app/auth/actions";

export default async function VerifySignupEmailPage({ searchParams }: { searchParams: Promise<{ error?: string; sent?: string; email?: string; next?: string }> }) {
  const params = await searchParams;
  const email = params.email ?? "";
  const next = params.next ?? "";
  return <main className="page" style={{ maxWidth: 620 }}>
    <p className="eyebrow">MAARIFABOOKS / UTHIBITISHO</p>
    <h1>Thibitisha barua pepe</h1>
    <p className="lead">Tumeandaa kutuma msimbo wa tarakimu 6 kwenye barua pepe uliyotumia kujisajili. Ingiza msimbo ili kukamilisha akaunti yako.</p>
    {params.error && <p className="message" role="alert">{params.error}</p>}
    {params.sent && <p className="notice" role="status">Msimbo mpya umetumwa ikiwa akaunti inasubiri uthibitisho. Angalia Inbox na Spam/Junk.</p>}
    <form className="panel form" action={verifySignupEmailOtp}>
      <input type="hidden" name="email" value={email} />
      <input type="hidden" name="next" value={next} />
      <div className="field"><label htmlFor="signup-otp">Msimbo wa tarakimu 6</label><input id="signup-otp" name="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required /></div>
      <button className="btn" type="submit">Thibitisha barua pepe</button>
    </form>
    <form action={resendSignupEmailOtp} style={{ marginTop: 14 }}>
      <input type="hidden" name="email" value={email} />
      <input type="hidden" name="next" value={next} />
      <button className="btn btn-secondary" type="submit">Tuma msimbo tena</button>
    </form>
    <p style={{ marginTop: 20 }}><Link href="/ingia">Rudi kwenye kuingia</Link></p>
  </main>;
}
