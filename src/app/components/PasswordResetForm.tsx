"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";

export default function PasswordResetForm({ role, backHref, heading }: { role: "admin" | "seller"; backHref: string; heading: string }) {
  const [phone,setPhone]=useState("");
  const [code,setCode]=useState("");
  const [password,setPassword]=useState("");
  const [confirm,setConfirm]=useState("");
  const [step,setStep]=useState<"phone"|"verify">("phone");
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(""); setError("");
    try {
      const endpoint = step==="phone" ? "/api/auth/password-reset/request" : "/api/auth/password-reset/complete";
      if(step==="verify" && password!==confirm){setError("Nenosiri mbili hazifanani.");return;}
      const payload = step==="phone" ? {role,phone} : {role,phone,code,password};
      const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
      const data=await response.json();
      if(!response.ok){setError(data.error||"Imeshindikana. Jaribu tena.");return;}
      if(step==="phone"){setStep("verify");setMessage(data.message||"OTP imetumwa kwa SMS.");}
      else {setMessage(data.message||"Nenosiri limebadilishwa.");setStep("phone");setCode("");setPassword("");setConfirm("");}
    } catch {setError("Mtandao haupatikani. Jaribu tena.");}
    finally {setBusy(false);}
  }
  return <main className="admin-login-page"><section className="admin-login-card reset-sms-card">
    <div className="admin-login-brand"><span>Maarifa<strong>Books</strong></span></div>
    <h1>{heading}</h1>
    <p>{step==="phone"?"Weka namba ya simu iliyosajiliwa. Tutakutumia OTP kwa SMS.":"Ingiza OTP uliyopokea, kisha tengeneza nenosiri jipya."}</p>
    <form onSubmit={submit} className="admin-login-form">
      <label>Namba ya simu<input value={phone} onChange={e=>setPhone(e.target.value)} required inputMode="tel" autoComplete="tel" placeholder="0712345678 au +255712345678" disabled={step==="verify"}/></label>
      {step==="verify"&&<>
        <label>OTP ya SMS<input value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,"").slice(0,6))} required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="Ingiza tarakimu 6"/></label>
        <label>Nenosiri jipya<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required minLength={8} maxLength={128} autoComplete="new-password" placeholder="Angalau herufi 8"/></label>
        <label>Rudia nenosiri<input type="password" value={confirm} onChange={e=>setConfirm(e.target.value)} required minLength={8} maxLength={128} autoComplete="new-password"/></label>
      </>}
      {message&&<div className="auth-message" role="status">{message}</div>}
      {error&&<div className="auth-message" role="alert">{error}</div>}
      <button type="submit" disabled={busy}>{busy?"Tafadhali subiri...":step==="phone"?"Tuma OTP kwa SMS":"Thibitisha OTP na badilisha nenosiri"}</button>
      {step==="verify"&&<button type="button" className="reset-change-phone" onClick={()=>{setStep("phone");setMessage("");setError("");setCode("");}}>Badili namba / tuma OTP upya</button>}
    </form>
    <Link href={backHref}>Rudi kwenye kuingia</Link>
  </section></main>;
}
