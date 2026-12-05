"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type Book = { id:string; title:string; author_name:string|null; format:string; price_tzs:number; cover_url:string|null; category:string|null };
type Props = { books:Book[]; totalCount:number; freeCount:number };
const money=(price:number)=>price>0?"TSh "+new Intl.NumberFormat("sw-TZ").format(price):"BURE";
const faqs=[
 {q:"Mfumo wa kulipia vitabu na Coupon unafanyaje kazi?",a:"Soma sampuli ya bure. Ukipenda kuendelea, wasiliana na muuzaji kupitia WhatsApp, lipa moja kwa moja kwake, kisha atakutumia coupon ya kufungua kitabu kizima."},
 {q:"Sehemu ya Jihudumie inafanya kazi gani?",a:"Jihudumie ni sehemu ya wateja wa MaarifaBooks. Unatumia namba yako ya simu na OTP ya SMS kuthibitisha akaunti yako ili kusimamia vitabu na kupata msaada."},
 {q:"Je, muuzaji anapata kiasi gani kwa mauzo yake?",a:"Kwa mfumo wa sasa, mteja hulipa moja kwa moja kwa muuzaji kupitia WhatsApp. Muuzaji anawajibika kuthibitisha malipo na kumtumia mteja coupon."}
];
export function ReferenceStorefront({books,totalCount,freeCount}:Props){
 const [search,setSearch]=useState(""); const [category,setCategory]=useState("all"); const [priceFilter,setPriceFilter]=useState("all"); const [sortBy,setSortBy]=useState("newest"); const [savedIds,setSavedIds]=useState<string[]>([]); const [savedOpen,setSavedOpen]=useState(false); const [openFaq,setOpenFaq]=useState<number|null>(null);
 useEffect(()=>{try{const saved=localStorage.getItem("maarifabooks-saved");if(saved)setSavedIds(JSON.parse(saved));}catch{setSavedIds([])}},[]);
 const categories=useMemo(()=>Array.from(new Set(books.map(b=>b.category).filter((x):x is string=>Boolean(x)))),[books]);
 const authors=useMemo(()=>Array.from(new Set(books.map(b=>b.author_name).filter((x):x is string=>Boolean(x)))).slice(0,5),[books]);
 const filtered=useMemo(()=>{const q=search.trim().toLocaleLowerCase();const arr=books.filter(b=>(!q||b.title.toLocaleLowerCase().includes(q)||(b.author_name??"").toLocaleLowerCase().includes(q))&&(category==="all"||b.category===category)&&(priceFilter==="all"||(priceFilter==="free"?b.price_tzs<=0:b.price_tzs>0)));if(sortBy==="price-asc")arr.sort((a,b)=>a.price_tzs-b.price_tzs);if(sortBy==="title-asc")arr.sort((a,b)=>a.title.localeCompare(b.title,"sw"));return arr},[books,search,category,priceFilter,sortBy]);
 const saved=books.filter(b=>savedIds.includes(b.id));
 function toggleSaved(id:string){setSavedIds(curr=>{const next=curr.includes(id)?curr.filter(x=>x!==id):[...curr,id];try{localStorage.setItem("maarifabooks-saved",JSON.stringify(next))}catch{}return next})}
 const featured=books.slice(0,3);
 return <main className="kindle-home">
  <aside className="kindle-sidebar">
   <Link href="/" className="kindle-brand"><strong>Maarifa<span>Books</span></strong><small>Soma · Jifunze · Endelea</small></Link>
   <div className="kindle-profile"><div className="kindle-avatar">MB</div><small>Karibu kwenye</small><strong>Maktaba Yako</strong><span>MaarifaBooks</span></div>
   <nav className="kindle-side-nav"><a className="active" href="#mwanzo">▦ <span>My Kindle Board</span></a><a href="#maktaba">▤ <span>Collections</span></a><button onClick={()=>setSavedOpen(true)}>♡ <span>Saved ({savedIds.length})</span></button><Link href="/dashboard/jihudumie">♙ <span>Profile</span></Link><Link href="/ingia">↪ <span>Ingia / Jisajili</span></Link></nav>
   <div className="kindle-side-foot">MAKTABA YA KIDIJITALI<br/><b>MaarifaBooks</b></div>
  </aside>
  <div className="kindle-main">
   <header className="kindle-topbar"><div><small>MAARIFABOOKS</small><h1>Karibu tena.</h1></div><form className="kindle-search" onSubmit={e=>{e.preventDefault();document.getElementById("maktaba")?.scrollIntoView({behavior:"smooth"})}}><span>⌕</span><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Tafuta vitabu au waandishi..."/><button>↵</button></form><nav><a href="#maktaba">Vitabu</a><a href="#waandishi">Waandishi</a><Link href="/mafunzo">Muongozo</Link><button onClick={()=>setSavedOpen(true)} aria-label="Vitabu ulivyohifadhi">♡</button></nav>
   </header>
   <section id="mwanzo" className="kindle-recent"><div className="kindle-section-title"><div><small>ENDELEA KUJIFUNZA</small><h2>Vitabu vilivyochaguliwa</h2></div><a href="#maktaba">Tazama vyote →</a></div>
    <div className="kindle-feature-row">{featured.length?featured.map((b,i)=><Link href={`/kitabu/${b.id}`} className={`kindle-feature feature-${i}`} key={b.id}><div className="kindle-feature-cover">{b.cover_url?<img src={b.cover_url} alt={b.title}/>:<strong>{b.title}</strong>}</div><div><small>{b.category||"MAKTABA"}</small><strong>{b.title}</strong><span>{b.author_name||"Mwandishi hajatajwa"}</span><em>{money(b.price_tzs)} · Soma sasa →</em></div></Link>):<div className="kindle-no-books">Vitabu vitaonekana hapa baada ya kuidhinishwa na msimamizi.</div>}</div>
   </section>
   <section id="maktaba" className="kindle-library"><div className="kindle-section-title"><div><small>GUNDUA MAARIFA MAPYA</small><h2>Vitabu vipya</h2></div><span>{filtered.length} / {totalCount} vitabu</span></div>
    <div className="kindle-tools"><div className="kindle-categories"><button className={category==="all"?"active":""} onClick={()=>setCategory("all")}>Vyote</button>{categories.map(c=><button key={c} className={category===c?"active":""} onClick={()=>setCategory(c)}>{c}</button>)}</div><div className="kindle-filters"><button className={priceFilter==="all"?"active":""} onClick={()=>setPriceFilter("all")}>Zote</button><button className={priceFilter==="free"?"active":""} onClick={()=>setPriceFilter("free")}>Bure</button><button className={priceFilter==="paid"?"active":""} onClick={()=>setPriceFilter("paid")}>Bei</button><select value={sortBy} onChange={e=>setSortBy(e.target.value)}><option value="newest">Vipya kwanza</option><option value="price-asc">Bei: chini kwanza</option><option value="title-asc">Jina A–Z</option></select></div></div>
    {filtered.length?<div className="kindle-book-grid">{filtered.map(b=><article className="kindle-book" key={b.id}><Link href={`/kitabu/${b.id}`} className="kindle-book-link"><div className="kindle-cover">{b.cover_url?<img src={b.cover_url} alt={b.title} loading="lazy"/>:<strong>{b.title}</strong>}</div><h3>{b.title}</h3><p>{b.author_name||"Mwandishi hajatajwa"}</p><div><span>{b.category||b.format}</span><strong>{money(b.price_tzs)}</strong></div></Link><button className={savedIds.includes(b.id)?"kindle-heart saved":"kindle-heart"} onClick={()=>toggleSaved(b.id)} aria-label="Hifadhi kitabu">{savedIds.includes(b.id)?"♥":"♡"}</button></article>)}</div>:<div className="kindle-no-books">Hakuna kitabu kilichopatikana. Jaribu kubadilisha utafutaji au vichujio.</div>}
   </section>
   <section className="kindle-stats"><div><strong>{totalCount}</strong><span>Vitabu maktabani</span></div><div><strong>{freeCount}</strong><span>Vitabu vya bure</span></div><div><strong>100%</strong><span>Mapato ya muuzaji</span></div></section>
   <section id="waandishi" className="kindle-authors"><div className="kindle-section-title"><div><small>WATU WA MAARIFA</small><h2>Waandishi</h2></div><Link href="/wauzaji">Kuwa mwandishi →</Link></div><div className="kindle-author-list">{authors.length?authors.map((a,i)=><div key={a}><span>{a.slice(0,1).toUpperCase()}</span><strong>{a}</strong><small>{books.filter(b=>b.author_name===a).length} vitabu</small></div>):<p>Waandishi wataonekana vitabu vitakapopatikana.</p>}</div></section>
   <section className="kindle-seller"><div><small>KWA WAANDISHI NA WACHAPISHAJI</small><h2>Shiriki maarifa yako na wasomaji wengi zaidi.</h2><p>Omba kujiunga kama muuzaji. Weka kitabu bure au kwa bei yako; mteja hulipa moja kwa moja kwako kupitia WhatsApp.</p></div><Link href="/wauzaji">Anza kuuza vitabu →</Link></section>
   <section className="kindle-faq"><h2>Maswali yanayoulizwa mara kwa mara</h2>{faqs.map((f,i)=><article key={f.q}><button onClick={()=>setOpenFaq(openFaq===i?null:i)}>{f.q}<b>{openFaq===i?"−":"+"}</b></button>{openFaq===i&&<p>{f.a}</p>}</article>)}</section>
   <footer className="kindle-footer">MaarifaBooks by <a href="https://lumbwadigital.vercel.app" target="_blank" rel="noreferrer">lumbwadigital</a></footer>
  </div>
  {savedOpen&&<div className="kindle-drawer-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setSavedOpen(false)}}><section className="kindle-drawer"><button className="kindle-drawer-close" onClick={()=>setSavedOpen(false)}>×</button><h2>Vitabu ulivyohifadhi</h2>{saved.length?saved.map(b=><Link key={b.id} href={`/kitabu/${b.id}`}>{b.title} — {money(b.price_tzs)}</Link>):<p>Bado hujahifadhi kitabu.</p>}</section></div>}
 </main>
}
