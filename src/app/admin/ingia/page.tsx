"use client";

import { useState, FormEvent } from "react";
import { BookOpen, LockKeyhole, ArrowRight } from "lucide-react";

export default function AdminLoginPage() {
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [message,setMessage] = useState("");
  const [busy,setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/login", {
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({email,password})
      });
      const data = await response.json();
      if (!response.ok) setMessage(data.error || "Imeshindikana kuingia.");
      else window.location.href = data.redirectTo || "/admin";
    } catch {
      setMessage("Huduma haipatikani. Jaribu tena.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="admin-login-page">
    <section className="admin-login-card">
      <div className="admin-login-brand"><BookOpen size={27}/><span>Maarifa<strong>Books</strong></span></div>
      <div className="admin-login-icon"><LockKeyhole size={22}/></div>
      <h1>Usimamizi</h1>
      <p>Ingia kwenye paneli ya msimamizi wa MaarifaBooks.</p>
      <form onSubmit={submit} className="admin-login-form">
        <label>Barua pepe<input type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="username" required/></label>
        <label>Nenosiri<input type="password" value={password} onChange={e=>setPassword(e.target.value)} autoComplete="current-password" required/></label>
        {message&&<div className="auth-message" role="alert">{message}</div>}
        <button type="submit" disabled={busy}>{busy?"Inaingia...":"Ingia kwenye paneli"} <ArrowRight size={16}/></button>
      </form>
      <a href="/">Rudi MaarifaBooks</a>
    </section>
  </main>;
}
