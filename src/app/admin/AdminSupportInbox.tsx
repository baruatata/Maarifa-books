"use client";

import { useCallback, useEffect, useState } from "react";

type Message={id:string;sender_role:"customer"|"admin";message:string;created_at:string};
type Thread={id:string;subject:string;category:string;status:string;customer_name:string;customer_phone:string|null;customer_email:string|null;updated_at:string;messages:Message[]};

export default function AdminSupportInbox(){
 const [threads,setThreads]=useState<Thread[]>([]);const [selected,setSelected]=useState("");const [reply,setReply]=useState("");const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [notice,setNotice]=useState("");
 const load=useCallback(async()=>{try{const r=await fetch("/api/admin/support",{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Imeshindikana kupakia ujumbe.");setThreads(d.threads||[]);setSelected(v=>v||d.threads?.[0]?.id||"");}catch(e){setError(e instanceof Error?e.message:"Imeshindikana kupakia ujumbe.");}},[]);
 useEffect(()=>{void load();},[load]);
 const current=threads.find(t=>t.id===selected);
 async function send(){if(!current||!reply.trim())return;setBusy(true);setError("");setNotice("");try{const r=await fetch("/api/admin/support",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({threadId:current.id,message:reply.trim()})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Jibu halikutumwa.");setReply("");setNotice("Jibu limetumwa kwa mteja.");await load();}catch(e){setError(e instanceof Error?e.message:"Jibu halikutumwa.");}finally{setBusy(false);}}
 async function setStatus(status:string){if(!current)return;setBusy(true);setError("");try{const r=await fetch("/api/admin/support",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({threadId:current.id,status})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Hali haikubadilishwa.");setNotice("Hali ya ombi imebadilishwa.");await load();}catch(e){setError(e instanceof Error?e.message:"Imeshindikana.");}finally{setBusy(false);}}
 const pending=threads.filter(t=>t.status==="waiting_admin").length;
 return <section className="admin-support-inbox">
  <div className="admin-section-heading"><div><p className="admin-eyebrow">KIKASHA CHA UJUMBE</p><h2>Ujumbe wa wateja</h2><p>Jibu maoni, malalamiko na maombi ya msaada yaliyotumwa kupitia akaunti za wateja.</p></div><strong>{pending} mpya</strong></div>
  {error&&<p className="seller-book-error" role="alert">{error}</p>}{notice&&<p className="seller-book-success" role="status">{notice}</p>}
  <div className="support-admin-layout">
   <div className="support-thread-list">{threads.map(t=><button type="button" key={t.id} className={selected===t.id?"active":""} onClick={()=>setSelected(t.id)}><strong>{t.subject}</strong><span>{t.customer_name} · {t.category}</span><small>{t.status==="waiting_admin"?"Inasubiri jibu":t.status==="waiting_customer"?"Jibu limetumwa":"Limefungwa"}</small></button>)}{!threads.length&&<p>Hakuna ujumbe wa wateja kwa sasa.</p>}</div>
   {current?<div className="support-admin-conversation"><div className="support-admin-title"><div><strong>{current.subject}</strong><span>{current.customer_name} · {current.customer_phone||current.customer_email||"Mteja"}</span></div><select value={current.status} disabled={busy} onChange={e=>void setStatus(e.target.value)}><option value="waiting_admin">Inasubiri jibu</option><option value="waiting_customer">Jibu limetumwa</option><option value="closed">Funga ombi</option></select></div>
    <div className="support-admin-messages">{current.messages.map(m=><article key={m.id} className={m.sender_role==="admin"?"support-message support-admin":"support-message support-customer"}><b>{m.sender_role==="admin"?"Admin":"Mteja"}</b><p>{m.message}</p><time>{new Date(m.created_at).toLocaleString("sw-TZ")}</time></article>)}</div>
    {current.status!=="closed"&&<div className="support-admin-reply"><textarea value={reply} onChange={e=>setReply(e.target.value)} rows={3} placeholder="Andika jibu kwa mteja..."/><button type="button" disabled={busy||!reply.trim()} onClick={()=>void send()}>{busy?"Inatuma...":"Tuma jibu"}</button></div>}
   </div>:<div className="support-admin-empty">Chagua ujumbe upande wa kushoto ili kuona mazungumzo.</div>}
  </div>
 </section>;
}
