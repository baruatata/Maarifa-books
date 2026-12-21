"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, Menu, ShoppingBag, UserRound, ChevronDown, ArrowRight, BookOpen, Star, Heart, X, Globe2, Headphones, ShieldCheck, Truck, BookMarked } from "lucide-react";

const books = [
  {id:1,title:"Nguvu ya Nidhamu",author:"A. M. Mwakalinga",category:"Maendeleo binafsi",price:"TSh 8,000",old:"TSh 12,000",rating:"4.9",cover:"linear-gradient(145deg,#172b4d,#41658b)",mark:"NIDHAMU",tag:"INAYOSOMWA SANA"},
  {id:2,title:"Sanaa ya Uongozi",author:"Neema Mushi",category:"Uongozi",price:"TSh 10,000",old:"",rating:"4.8",cover:"linear-gradient(145deg,#7a3428,#d58b56)",mark:"UONGOZI",tag:"MPYA"},
  {id:3,title:"Safari ya Mafanikio",author:"J. K. Mrema",category:"Biashara",price:"TSh 7,500",old:"TSh 9,000",rating:"4.7",cover:"linear-gradient(145deg,#244b43,#83a58b)",mark:"MAFANIKIO",tag:""},
  {id:4,title:"Akili ya Fedha",author:"Rehema Ally",category:"Fedha",price:"TSh 9,000",old:"",rating:"5.0",cover:"linear-gradient(145deg,#40305e,#9274b2)",mark:"AKILI YA FEDHA",tag:"CHAGUO LA WAHARIRI"},
  {id:5,title:"Kiswahili kwa Vitendo",author:"Dkt. Saidi Juma",category:"Elimu",price:"Bure",old:"",rating:"4.9",cover:"linear-gradient(145deg,#9b642b,#e7bd77)",mark:"KISWAHILI",tag:"BURE"},
  {id:6,title:"Fikra za Ubunifu",author:"L. P. Mushi",category:"Ubunifu",price:"TSh 6,000",old:"",rating:"4.6",cover:"linear-gradient(145deg,#203a52,#6a9caa)",mark:"UBUNIFU",tag:""}
];
const categories = ["Zote","Maendeleo binafsi","Biashara","Elimu","Uongozi","Fedha","Riwaya"];

function BookCover({book}:{book:{cover:string;mark:string;author:string;coverUrl?:string|null}}) {
  return <div className="book-scene"><div className="book" style={{background:book.cover}}>{book.coverUrl ? <img className="book-cover-image" src={book.coverUrl} alt={book.mark}/> : <><div className="book-shine"/><div className="book-brand">MAARIFA<span>BOOKS</span></div><div className="book-title">{book.mark}</div><div className="book-rule"/><div className="book-author">{book.author}</div><div className="book-bottom">SOMA · JIFUNZE · ENDELEA</div></>}</div></div>;
}

export default function Home() {
  const [query,setQuery] = useState("");
  const [category,setCategory] = useState("Zote");
  const [menu,setMenu] = useState(false);
  const [login,setLogin] = useState(false);
  const [authMode,setAuthMode] = useState<"choice"|"customer"|"customer-verify"|"seller-login"|"seller-register">("choice");
  const [authName,setAuthName] = useState("");
  const [authPhone,setAuthPhone] = useState("");
  const [authEmail,setAuthEmail] = useState("");
  const [authPassword,setAuthPassword] = useState("");
  const [authCode,setAuthCode] = useState("");
  const [authMessage,setAuthMessage] = useState("");
  const [authBusy,setAuthBusy] = useState(false);
  const [authenticatedRole,setAuthenticatedRole] = useState<"customer"|"seller"|"admin"|null>(null);
  const [saved,setSaved] = useState<Array<string|number>>([]);
  const [heroIndex,setHeroIndex] = useState(0);
  const [liveBooks,setLiveBooks] = useState<Array<{id:string;title:string;author_name:string;category:string;access_type:"free"|"paid";price_tzs:number;description:string;cover_image_url:string|null}>>([]);
  useEffect(() => {
    let active = true;
    fetch("/api/books").then(response => response.ok ? response.json() : Promise.reject()).then(data => {
      if (active && Array.isArray(data.books)) setLiveBooks(data.books);
    }).catch(() => {}).finally(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session", { cache: "no-store" }).then(response => response.ok ? response.json() : null).then(data => {
      if (active) setAuthenticatedRole(data?.authenticated ? data.user.role : null);
    }).catch(() => { if (active) setAuthenticatedRole(null); });
    return () => { active = false; };
  }, []);

  function openAccount() {
    if (authenticatedRole === "customer") { window.location.assign("/akaunti"); return; }
    if (authenticatedRole === "seller") { window.location.assign("/dashboard"); return; }
    if (authenticatedRole === "admin") { window.location.assign("/admin"); return; }
    setLogin(true);
  }

  async function submitAuth(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthBusy(true);
    setAuthMessage("");
    try {
      let endpoint = "";
      let payload: Record<string,string> = {};
      if (authMode === "customer") {
        endpoint = "/api/auth/customer/request-otp";
        payload = { phone: authPhone };
      } else if (authMode === "customer-verify") {
        endpoint = "/api/auth/customer/verify-otp";
        payload = { phone: authPhone, code: authCode, fullName: authName };
      } else if (authMode === "seller-login") {
        endpoint = "/api/auth/seller/login";
        payload = { email: authEmail, password: authPassword };
      } else if (authMode === "seller-register") {
        endpoint = "/api/auth/seller/register";
        payload = { fullName: authName, email: authEmail, phone: authPhone, password: authPassword };
      }
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await response.json();
      if (!response.ok) {
        setAuthMessage(data.error || "Imeshindikana. Jaribu tena.");
      } else if (authMode === "customer") {
        setAuthMode("customer-verify");
        setAuthMessage(data.message || "Ingiza msimbo uliotumwa.");
      } else if (authMode === "seller-register") {
        setAuthMessage(data.message || "Ombi lako limepokelewa.");
        setAuthMode("seller-login");
      } else {
        window.location.href = authMode === "customer-verify" ? "/akaunti" : (data.redirectTo || "/dashboard");
      }
    } catch {
      setAuthMessage("Mtandao haupatikani. Jaribu tena.");
    } finally {
      setAuthBusy(false);
    }
  }
  const displayBooks = useMemo(() => liveBooks.length ? liveBooks.map((book,index) => ({
    id: book.id,
    title: book.title,
    author: book.author_name,
    category: book.category,
    price: book.access_type === "free" ? "Bure" : `TSh ${Number(book.price_tzs).toLocaleString("en-US")}`,
    old: "",
    rating: "—",
    cover: ["linear-gradient(145deg,#172b4d,#41658b)","linear-gradient(145deg,#7a3428,#d58b56)","linear-gradient(145deg,#244b43,#83a58b)","linear-gradient(145deg,#40305e,#9274b2)"][index % 4],
    mark: book.title.toUpperCase(),
    tag: "",
    coverUrl: book.cover_image_url,
    url: `/vitabu/${book.id}`
  })) : books.map(book => ({ ...book, url: "" })), [liveBooks]);
  const filtered = useMemo(()=>displayBooks.filter(b=>(category==="Zote"||b.category===category)&&((b.title+" "+b.author+" "+b.category).toLowerCase().includes(query.toLowerCase()))),[query,category,displayBooks]);
  useEffect(() => {
    if (displayBooks.length < 2) return;
    const timer = window.setInterval(() => setHeroIndex(index => (index + 1) % displayBooks.length), 4200);
    return () => window.clearInterval(timer);
  }, [displayBooks.length]);
  return <main>
    <div className="topline"><span>Karibu MaarifaBooks — maarifa yanakufikisha mbali.</span><span className="top-right"><Globe2 size={13}/> Kiswahili <span className="top-sep">|</span> Huduma kwa wateja</span></div>
    <header className="header">
      <button className="icon-btn mobile-menu" aria-label="Fungua menyu" onClick={()=>setMenu(!menu)}>{menu?<X/>:<Menu/>}</button>
      <a className="logo" href="#"><span className="logo-mark"><BookOpen size={23}/></span><span>Maarifa<strong>Books</strong><small>Soma · Jifunze · Endelea</small></span></a>
      <nav className={menu?"nav open":"nav"}><a className="active" href="#">Nyumbani</a><a href="#vitabu">Vitabu</a><a href="#makundi">Makundi</a><a href="#wauzaji">Kwa wauzaji</a><a href="#kuhusu">Kuhusu sisi</a></nav>
      <div className="header-actions"><button className="account-btn" onClick={openAccount}><UserRound size={17}/> <span>Akaunti</span></button><button className="bag-btn" aria-label="Kikapu"><ShoppingBag size={19}/><i>0</i></button></div>
    </header>
    <section className="hero hero-book-slider" aria-label="Vitabu vinavyoangaziwa">
      <div className="hero-slider-heading"><div className="eyebrow"><span/> CHAGUO LA WAHARIRI</div><h1>Vitabu vinavyoangaziwa <em>mwezi huu</em></h1><p>Gundua vitabu bora vya kusoma, kujifunza na kuendeleza ndoto zako.</p></div>
      <div className="hero-slider-stage" aria-live="polite">{[-2,-1,0,1,2].map(offset => { const book = displayBooks[(heroIndex + offset + displayBooks.length) % displayBooks.length]; return <a key={`${book.id}-${offset}`} href={book.url || "#vitabu"} onClick={event => { if (!book.url) { event.preventDefault(); document.getElementById("vitabu")?.scrollIntoView({behavior:"smooth"}); } }} className={`hero-slide ${offset===0?"is-active":""}`} data-position={offset} style={{"--slide-offset":offset,"--slide-scale":offset===0?1:Math.abs(offset)===1?.82:.66,"zIndex":5-Math.abs(offset),"opacity":Math.abs(offset)===2?.55:Math.abs(offset)===1?.9:1} as React.CSSProperties} aria-label={book.title}><div className="hero-slide-cover"><BookCover book={book}/></div><span className="hero-slide-title">{book.title}</span></a>; })}</div>
      <div className="hero-slider-caption"><span className="hero-slider-kicker">MAARIFABOOKS INAPENDEKEZA</span><h2>{displayBooks[heroIndex % displayBooks.length]?.title || "Vitabu bora kwa safari yako"}</h2><a href="#vitabu" className="hero-see-more">Tazama vitabu <ArrowRight size={18}/></a></div>
      <div className="hero-slider-dots" aria-label="Chagua kitabu">{displayBooks.slice(0,Math.min(displayBooks.length,7)).map((book,index)=><button key={book.id} className={index===heroIndex%Math.min(displayBooks.length,7)?"active":""} onClick={()=>setHeroIndex(index)} aria-label={`Onyesha ${book.title}`}/>)}</div>
    </section>
    <section className="benefits"><div><BookMarked/><span><b>Vitabu vilivyochaguliwa</b><small>Maudhui yenye thamani</small></span></div><div><ShieldCheck/><span><b>Usomaji salama</b><small>Ufikiaji kwa coupon</small></span></div><div><Headphones/><span><b>Msaada wa karibu</b><small>Tupo kukusaidia</small></span></div><div><Truck/><span><b>Nunua moja kwa moja</b><small>Wasiliana na muuzaji</small></span></div></section>
    <section className="catalog" id="vitabu"><div className="section-heading"><div><div className="eyebrow">MAKTABA YETU</div><h2>Vitabu vinavyokupa <em>mwanga</em></h2><p>Chagua kitabu kinacholingana na safari yako.</p></div><a href="#vitabu" className="view-all">Vitabu vyote <ArrowRight size={16}/></a></div>
      <div className="search-row"><div className="searchbox"><Search size={19}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tafuta kitabu, mwandishi au mada..."/>{query&&<button onClick={()=>setQuery("")}>Futa</button>}</div><button className="filter-btn">Makundi <ChevronDown size={16}/></button></div>
      <div className="chips" id="makundi">{categories.map(c=><button key={c} onClick={()=>setCategory(c)} className={category===c?"chip selected":"chip"}>{c}</button>)}</div>
      <div className="book-grid">{filtered.map((book,index)=><article className="book-card" key={book.id}><div className="cover-wrap"><BookCover book={book}/>{book.tag&&<span className="book-tag">{book.tag}</span>}<button className={saved.includes(book.id)?"save-btn saved":"save-btn"} aria-label="Hifadhi kitabu" onClick={()=>setSaved(s=>s.includes(book.id)?s.filter(x=>x!==book.id):[...s,book.id])}><Heart size={17} fill={saved.includes(book.id)?"currentColor":"none"}/></button></div><div className="book-info"><small>{book.category}</small><h3>{book.title}</h3><p>{book.author}</p><div className="rating"><Star size={13} fill="currentColor"/> {book.rating} <span>(Maoni ya wasomaji)</span></div><div className="price-row"><b>{book.price}</b>{book.old&&<del>{book.old}</del>}</div><button className="details-btn" onClick={()=>book.url ? window.location.assign(book.url) : setLogin(true)}>Tazama kitabu <ArrowRight size={15}/></button></div></article>)}</div>
      {filtered.length===0&&<div className="empty">Hakuna kitabu kilichopatikana. Jaribu neno jingine.</div>}
    </section>
    <section className="seller-banner" id="wauzaji"><div><div className="eyebrow">JIUNGE NA SOKO LETU</div><h2>Una kitabu cha kushirikisha dunia?</h2><p>Fikia wasomaji wengi zaidi kwa kuweka kitabu chako MaarifaBooks.</p></div><a href="#wauzaji" className="primary-btn">Anza kuuza <ArrowRight size={17}/></a></section>
    <footer id="kuhusu"><div className="footer-main"><a className="logo footer-logo" href="#"><span className="logo-mark"><BookOpen size={22}/></span><span>Maarifa<strong>Books</strong><small>Soma · Jifunze · Endelea</small></span></a><p>Jukwaa la vitabu vya kidijitali linalokuunganisha na maarifa mapya kila siku.</p></div><div className="footer-bottom"><span>© {new Date().getFullYear()} MaarifaBooks. Haki zote zimehifadhiwa.</span><span>MaarifaBooks by <a href="https://lumbwadigital.vercel.app" target="_blank" rel="noreferrer">lumbwadigital</a></span></div></footer>
    {login&&<div className="modal-backdrop" onClick={()=>setLogin(false)}><div className="modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setLogin(false)}><X/></button><div className="modal-icon"><UserRound/></div><h2>{authMode==="choice"?"Karibu MaarifaBooks":authMode==="customer"?"Jihudumie":authMode==="customer-verify"?"Thibitisha namba yako":authMode==="seller-register"?"Usajili wa muuzaji":"Ingia kama muuzaji"}</h2><p>{authMode==="choice"?"Chagua huduma unayotaka kuendelea nayo.":authMode==="customer"?"Ingiza namba yako ya simu upokee OTP.":authMode==="customer-verify"?"Ingiza msimbo wa tarakimu sita uliotumwa kwa SMS.":authMode==="seller-register"?"Fungua akaunti ya muuzaji. Akaunti itakaguliwa kabla ya kuanza kuuza.":"Tumia barua pepe na nenosiri la akaunti yako."}</p>{authMode==="choice"?<><button className="modal-choice" onClick={()=>{setAuthMode("customer");setAuthMessage("");setAuthPhone("");setAuthCode("");}}>Jihudumie kwa simu <ArrowRight size={16}/></button><button className="modal-choice" onClick={()=>{setAuthMode("seller-login");setAuthMessage("");}}>Ingia kama muuzaji <ArrowRight size={16}/></button><button className="modal-choice secondary-choice" onClick={()=>{setAuthMode("seller-register");setAuthMessage("");setAuthPhone("");setAuthName("");setAuthEmail("");setAuthPassword("");}}>Jisajili kama muuzaji <ArrowRight size={16}/></button><small>Wasimamizi wanaingia kupitia ukurasa maalum wa usimamizi.</small></>:<form className="auth-form" onSubmit={submitAuth}>{(authMode==="customer-verify"||authMode==="seller-register")&&<label>Jina kamili<input value={authName} onChange={e=>setAuthName(e.target.value)} required minLength={2} autoComplete="name"/></label>}{(authMode==="customer"||authMode==="customer-verify"||authMode==="seller-register")&&<label>Namba ya simu<input value={authPhone} onChange={e=>setAuthPhone(e.target.value)} required inputMode="tel" placeholder="0712345678 au +255712345678" maxLength={20} autoComplete="tel"/></label>}{(authMode==="seller-login"||authMode==="seller-register")&&<label>Barua pepe<input type="email" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} required autoComplete="email"/></label>}{(authMode==="seller-login"||authMode==="seller-register")&&<label>Nenosiri<input type="password" value={authPassword} onChange={e=>setAuthPassword(e.target.value)} required minLength={authMode==="seller-register"?12:1} autoComplete={authMode==="seller-login"?"current-password":"new-password"}/></label>}{authMode==="customer-verify"&&<label>Msimbo wa OTP<input value={authCode} onChange={e=>setAuthCode(e.target.value)} required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="000000"/></label>}{authMessage&&<p className="auth-message" role="status">{authMessage}</p>}<button className="modal-choice auth-submit" type="submit" disabled={authBusy}>{authBusy?"Tafadhali subiri...":authMode==="customer"?"Tuma OTP":authMode==="customer-verify"?"Thibitisha na uingie":authMode==="seller-register"?"Tuma ombi la usajili":"Ingia"} <ArrowRight size={16}/></button><button className="auth-back" type="button" onClick={()=>{setAuthMode("choice");setAuthMessage("");setAuthCode("");}}>Rudi nyuma</button></form>}</div></div>}
  </main>;
}