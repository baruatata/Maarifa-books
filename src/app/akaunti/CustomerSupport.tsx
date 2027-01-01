"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

type Message = { id:string; sender_role:"customer"|"admin"; message:string; created_at:string };
type Thread = { id:string; subject:string; category:string; status:string; updated_at:string; messages:Message[] };

export default function CustomerSupport() {
  const [threads,setThreads] = useState<Thread[]>([]);
  const [subject,setSubject] = useState("");
  const [category,setCategory] = useState("msaada");
  const [message,setMessage] = useState("");
  const [reply,setReply] = useState<Record<string,string>>({});
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState("");
  const [error,setError] = useState("");
  const load = useCallback(async () => {
    try { const r=await fetch("/api/support",{cache:"no-store"}); const d=await r.json(); if(r.ok) setThreads(d.threads||[]); else setError(d.error||"Imeshindikana kupakia ujumbe."); }
    catch { setError("Mtandao haupatikani."); }
  },[]);
  useEffect(()=>{void load();},[load]);
  async function send(event:FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const r=await fetch("/api/support",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({subject,category,message})});
      const d=await r.json(); if(!r.ok) throw new Error(d.error||"Ujumbe haukutumwa.");
      setSubject("");setMessage("");setNotice(d.message);await load();
    } catch(e) {setError(e instanceof Error?e.message:"Ujumbe haukutumwa.");}
    finally {setBusy(false);}
  }
  async function sendReply(id:string) {
    const value=(reply[id]||"").trim(); if(!value) return;
    setBusy(true);setError("");setNotice("");
    try {const r=await fetch("/api/support",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({threadId:id,message:value})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Jibu halikutumwa.");setReply(v=>({...v,[id]:""}));setNotice(d.message);await load();}
    catch(e){setError(e instanceof Error?e.message:"Jibu halikutumwa.");}finally{setBusy(false);}
  }
  const status=(value:string)=>value==="closed"?"Limefungwa":value==="waiting_customer"?"Jibu limetumwa":"Linasubiri majibu";
  return <section className="seller-status-card customer-support">
    <p className="admin-eyebrow">MAWASILIANO</p><h2>Msaada na maoni</h2>
    <p>Tuma swali, maoni au tatizo. Majibu ya timu ya MaarifaBooks yataonekana hapa.</p>
    <form className="support-form" onSubmit={send}>
      <label>Aina ya ujumbe<select value={category} onChange={e=>setCategory(e.target.value)}><option value="msaada">Naomba msaada</option><option value="tatizo">Kuripoti tatizo</option><option value="maoni">Maoni / Pendekezo</option><option value="malalamiko">Malalamiko</option><option value="akaunti">Tatizo la akaunti</option><option value="malipo">Malipo / Coupon</option></select></label>
      <label>Mada<input value={subject} onChange={e=>setSubject(e.target.value)} required minLength={2} maxLength={140} placeholder="Mfano: Kitabu hakifunguki" /></label>
      <label>Ujumbe wako<textarea value={message} onChange={e=>setMessage(e.target.value)} required minLength={5} maxLength={3000} rows={4} placeholder="Eleza tatizo au maoni yako..." /></label>
      <button type="submit" disabled={busy}>{busy?"Inatuma...":"Tuma ujumbe"}</button>
    </form>
    {notice&&<p className="seller-book-success" role="status">{notice}</p>}{error&&<p className="seller-book-error" role="alert">{error}</p>}
    <h3>Ujumbe na majibu yako</h3>
    {threads.length===0?<p>Hujatuma ujumbe wowote bado.</p>:threads.map(t=><article className="support-thread" key={t.id}>
      <div className="support-thread-heading"><strong>{t.subject}</strong><small>{status(t.status)}</small></div>
      {t.messages.map(m=><div className={m.sender_role==="admin"?"support-message support-admin":"support-message support-customer"} key={m.id}><b>{m.sender_role==="admin"?"MaarifaBooks":"Wewe"}</b><p>{m.message}</p><time>{new Date(m.created_at).toLocaleString("sw-TZ")}</time></div>)}
      {t.status!=="closed"&&<div className="support-reply"><textarea value={reply[t.id]||""} onChange={e=>setReply(v=>({...v,[t.id]:e.target.value}))} rows={2} placeholder="Andika ujumbe wa kufuatilia..."/><button type="button" disabled={busy||!(reply[t.id]||"").trim()} onClick={()=>void sendReply(t.id)}>Tuma</button></div>}
    </article>)}
  </section>;
}
