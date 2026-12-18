import Link from "next/link";
import { signIn } from "@/app/auth/actions";
import { PasswordField } from "@/components/password-field";

export default async function AdminLoginPage({ searchParams }: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const params = await searchParams;
  return <main className="page" style={{ maxWidth: 620 }}>
    <p className="eyebrow">MAARIFABOOKS / ADMIN</p>
    <h1>Ingia kama Admin</h1>
    <p className="lead">Tumia barua pepe na nenosiri la akaunti yako ya Admin. Dashibodi ya Admin itafunguka tu ikiwa akaunti yako imepewa ruhusa ya Admin.</p>
    {params.error && <p className="message" role="alert">{params.error}</p>}
    {params.success && <p className="notice" role="status">{params.success}</p>}
    <form className="panel form" action={signIn}>
      <input type="hidden" name="next" value="/admin" />
      <div className="field">
        <label htmlFor="admin-email">Barua pepe ya Admin</label>
        <input id="admin-email" name="email" type="email" autoComplete="username" required />
      </div>
      <PasswordField name="password" label="Nenosiri" />
      <p className="muted"><Link href="/auth/sahau-nenosiri">Umesahau nenosiri?</Link> · <Link href="/auth/thibitisha-barua-pepe">Tuma tena kiungo cha uthibitisho</Link></p>
      <button className="btn" type="submit">Ingia kwenye Admin</button>
    </form>
    <p style={{ marginTop: 18 }}><Link href="/muuzaji/ingia">Ingia kama muuzaji</Link></p>
    <p><Link href="/ingia">Ingia kama mteja</Link></p>
  </main>;
}
