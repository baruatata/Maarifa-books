import Link from "next/link";
import { resendSellerSignupOtp, verifySellerSignupOtp } from "../actions";

export default async function VerifySellerSignupPage({ searchParams }: {
  searchParams: Promise<{ email?: string; error?: string; sent?: string }>;
}) {
  const params = await searchParams;
  const email = params.email ?? "";
  return <main className="page" style={{ maxWidth: 620 }}>
    <p className="eyebrow">MAARIFABOOKS / UTHIBITISHO WA MUUZAJI</p>
    <h1>Thibitisha namba yako ya simu</h1>
    <p className="lead">Msimbo wa tarakimu 6 umetumwa kwa SMS kwenye namba uliyoweka wakati wa kufungua akaunti. Ingiza msimbo ili kuthibitisha akaunti.</p>
    {params.error && <p className="message" role="alert">{params.error}</p>}
    {params.sent && <p className="notice" role="status">Ombi la kutuma OTP limepokelewa. Angalia SMS zako.</p>}
    <form className="panel form" action={verifySellerSignupOtp}>
      <input type="hidden" name="email" value={email}/>
      <div className="field"><label htmlFor="seller-signup-otp">OTP ya tarakimu 6</label><input id="seller-signup-otp" name="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required/></div>
      <button className="btn" type="submit">Thibitisha akaunti</button>
    </form>
    <form action={resendSellerSignupOtp} style={{ marginTop: 14 }}>
      <input type="hidden" name="email" value={email}/>
      <button className="btn btn-secondary" type="submit">Tuma OTP tena</button>
    </form>
    <p style={{ marginTop: 20 }}><Link href="/muuzaji/ingia">Rudi kwenye login ya muuzaji</Link></p>
  </main>;
}
