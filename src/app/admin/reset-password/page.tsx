"use client";
import {FormEvent,Suspense,useState} from "react";
import {useSearchParams} from "next/navigation";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";

function ResetPasswordForm(){
 const params=useSearchParams();const token=params.get("token")||"";
 const [password,setPassword]=useState("");const [confirm,setConfirm]=useState("");
 const [message,setMessage]=useState("");const [error,setError]=useState("");const [busy,setBusy]=useState(false);const [showPassword,setShowPassword]=useState(false);const [showConfirm,setShowConfirm]=useState(false);
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();setMessage("");setError("");
  if(password!==confirm){setError("Nenosiri mbili hazifanani.");return;}
  setBusy(true);
  try{const r=await fetch("/api/admin/reset-password",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({token,password})});const d=await r.json();if(!r.ok)setError(d.error||"Imeshindikana kubadilisha nenosiri.");else setMessage(d.message||"Nenosiri limebadilishwa.");}
  catch{setError("Huduma haipatikani. Jaribu tena.");}finally{setBusy(false);}
 }
 return <main className="admin-login-page"><section className="admin-login-card"><div className="admin-login-brand"><span>Maarifa<strong>Books</strong></span></div><h1>Nenosiri jipya</h1><p>Nenosiri lazima liwe na angalau herufi 8.</p>{!token?<div className="auth-message" role="alert">Kiungo hakipo au si sahihi. Omba kiungo kipya.</div>:<form onSubmit={submit} className="admin-login-form"><label>Nenosiri jipya<div className="password-field"><input type={showPassword?"text":"password"} value={password} onChange={e=>setPassword(e.target.value)} minLength={8} maxLength={128} required autoComplete="new-password"/><button className="password-visibility-toggle" type="button" onClick={()=>setShowPassword(v=>!v)} aria-label={showPassword?"Ficha nenosiri":"Onyesha nenosiri"}>{showPassword?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label><label>Rudia nenosiri<div className="password-field"><input type={showConfirm?"text":"password"} value={confirm} onChange={e=>setConfirm(e.target.value)} minLength={8} maxLength={128} required autoComplete="new-password"/><button className="password-visibility-toggle" type="button" onClick={()=>setShowConfirm(v=>!v)} aria-label={showConfirm?"Ficha nenosiri":"Onyesha nenosiri"}>{showConfirm?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label>{message&&<div className="auth-message" role="status">{message}</div>}{error&&<div className="auth-message" role="alert">{error}</div>}<button type="submit" disabled={busy}>{busy?"Inahifadhi...":"Badilisha nenosiri"}</button></form>}<Link href="/admin/ingia">Rudi kwenye kuingia</Link></section></main>;
}

export default function AdminResetPasswordPage(){
 return <Suspense fallback={<main className="admin-login-page"><section className="admin-login-card"><p>Inafungua ukurasa wa nenosiri...</p></section></main>}><ResetPasswordForm/></Suspense>;
}
