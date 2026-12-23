"use client";

import { FormEvent, useState } from "react";
import { BookOpen, ShieldCheck, Eye, EyeOff } from "lucide-react";

export default function AdminSetupPage() {
  const [email, setEmail] = useState("maarifabooks55@gmail.com");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setSuccess(false);
    try {
      const response = await fetch("/api/admin/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      const data = await response.json();
      setMessage(data.message || data.error || "Ombi halijakamilika.");
      setSuccess(response.ok);
      if (response.ok) setPassword("");
    } catch {
      setMessage("Huduma haipatikani. Jaribu tena.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="admin-login-page">
    <section className="admin-login-card">
      <div className="admin-login-brand"><BookOpen size={27}/><span>Maarifa<strong>Books</strong></span></div>
      <div className="admin-login-icon"><ShieldCheck size={22}/></div>
      <h1>Unda akaunti ya Admin</h1>
      <p>Hatua hii inaruhusiwa mara moja tu kwenye Preview. Tumia nenosiri uliloweka kwenye Vercel Environment Variables.</p>
      <form onSubmit={submit} className="admin-login-form">
        <label>Barua pepe<input type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="username" required/></label>
        <label>Nenosiri la Admin<div className="password-field"><input type={showPassword?"text":"password"} value={password} onChange={e=>setPassword(e.target.value)} autoComplete="new-password" minLength={8} maxLength={128} required/><button className="password-visibility-toggle" type="button" onClick={()=>setShowPassword(v=>!v)} aria-label={showPassword?"Ficha nenosiri":"Onyesha nenosiri"}>{showPassword?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label>
        {message&&<div className="auth-message" role="alert">{message}</div>}
        <button type="submit" disabled={busy}>{busy?"Inaunda akaunti...":"Unda akaunti ya Admin"}</button>
      </form>
      {success&&<a href="/admin/ingia">Nenda kwenye ukurasa wa kuingia Admin</a>}
      <a href="/">Rudi MaarifaBooks</a>
    </section>
  </main>;
}
