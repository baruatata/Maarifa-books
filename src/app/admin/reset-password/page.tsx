"use client";
import {FormEvent,Suspense,useState} from "react";
import {useSearchParams} from "next/navigation";
import Link from "next/link";

function ResetPasswordForm(){
 const params=useSearchParams();const token=params.get("token")||"";
 const [password,setPassword]=useState("");const [confirm,setConfirm]=useState("");
 const [message,setMessage]=useState("");const [error,setError]=useState("");const [busy,setBusy]=useState(false);
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();setMessage("");setError("");
  if(password!==confirm){setError("Nenosiri mbili hazifanani.");return;}
  setBusy(true);
  try{const r=await fetch("/api/admin/reset-password",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({token,password})});const d=await r.json();if(!r.ok)setError(d.error||"Imeshindikana kubadilisha nenosiri.");else setMessage(d.message||"Nenosiri limebadilishwa.");}
  catch{setError("Huduma haipatikani. Jaribu tena.");}finally{setBusy(false);}
 }
 return <main className="admin-login-page"><section className="admin-login-card"><div className="admin-login-brand"><span>Maarifa<strong>Books</strong></span></div><h1>Nenosiri jipya</h1><p>Nenosiri lazima liwe na angalau herufi 16.</p>{!token?<div className="auth-message" role="alert">Kiungo hakipo au si sahihi. Omba kiungo kipya.</div>:<form onSubmit={submit} className="admin-login-form"><label>Nenosiri jipya<input type="password" value={password} onChange={e=>setPassword(e.target.value)} minLength={16} maxLength={128} required autoComplete="new-password"/></label><label>Rudia nenosiri<input type="password" value={confirm} onChange={e=>setConfirm(e.target.value)} minLength={16} maxLength={128} required autoComplete="new-password"/></label>{message&&<div className="auth-message" role="status">{message}</div>}{error&&<div className="auth-message" role="alert">{error}</div>}<button type="submit" disabled={busy}>{busy?"Inahifadhi...":"Badilisha nenosiri"}</button></form>}<Link href="/admin/ingia">Rudi kwenye kuingia</Link></section></main>;
}

export default function AdminResetPasswordPage(){
 return <Suspense fallback={<main className="admin-login-page"><section className="admin-login-card"><p>Inafungua ukurasa wa nenosiri...</p></section></main>}><ResetPasswordForm/></Suspense>;
}
