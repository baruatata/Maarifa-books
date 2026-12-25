"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, Menu, ShoppingBag, UserRound, ChevronDown, ArrowRight, BookOpen, Star, Heart, X, Globe2, Headphones, ShieldCheck, Truck, BookMarked, Eye, EyeOff } from "lucide-react";

const books: never[] = [];
const categories = ["Zote","Maendeleo binafsi","Biashara","Elimu","Uongozi","Fedha","Riwaya"];

function BookCover({book,priority=false}:{book:{cover:string;mark:string;author:string;coverUrl?:string|null};priority?:boolean}) {
  return <div className="book-scene"><div className="book" style={{background:book.cover}}>{book.coverUrl ? <img className="book-cover-image" src={book.coverUrl} alt={book.mark} loading={priority?"eager":"lazy"} decoding="async" fetchPriority={priority?"high":"auto"} onLoad={event=>event.currentTarget.classList.add("loaded")} onError={event=>event.currentTarget.classList.add("loaded")}/> : <><div className="book-shine"/><div className="book-brand">MAARIFA<span>BOOKS</span></div><div className="book-title">{book.mark}</div><div className="book-rule"/><div className="book-author">{book.author}</div><div className="book-bottom">SOMA · JIFUNZE · ENDELEA</div></>}</div></div>;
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
  const [showAuthPassword,setShowAuthPassword] = useState(false);
  const [authCode,setAuthCode] = useState("");
  const [authMessage,setAuthMessage] = useState("");
  const [authBusy,setAuthBusy] = useState(false);
  const [authenticatedRole,setAuthenticatedRole] = useState<"customer"|"seller"|"admin"|null>(null);
  const [saved,setSaved] = useState<Array<string|number>>([]);
  const [heroIndex,setHeroIndex] = useState(0);
  const [liveBooks,setLiveBooks] = useState<Array<{id:string;title:string;author_name:string;category:string;access_type:"free"|"paid";price_tzs:number;description:string;cover_image_url:string|null}>>([]);
  const [booksLoading,setBooksLoading] = useState(true);
  useEffect(() => {
    let active = true;
    fetch("/api/books").then(response => response.ok ? response.json() : Promise.reject()).then(data => {
      if (active && Array.isArray(data.books)) setLiveBooks(data.books);
    }).catch(() => {}).finally(() => { if (active) setBooksLoading(false); });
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
  const displayBooks = useMemo(() => liveBooks.map((book,index) => ({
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
  })), [liveBooks]);
  const filtered = useMemo(()=>displayBooks.filter(b=>(category==="Zote"||b.category===category)&&((b.title+" "+b.author+" "+b.category).toLowerCase().includes(query.toLowerCase()))),[query,category,displayBooks]);
  useEffect(() => {
    if (displayBooks.length < 2) return;
    const timer = window.setInterval(() => setHeroIndex(index => (index + 1) % displayBooks.length), 4200);
    return () => window.clearInterval(timer);
  }, [displayBooks.length]);
  const featuredBook = displayBooks.length ? displayBooks[heroIndex % displayBooks.length] : null;
  return <main className="mb-kindle">
<header className="mk-header"><a className="mk-brand" href="/"><span className="mk-brand-mark"><BookOpen size={21}/></span><span>MaarifaBooks</span></a><div className="mk-search"><Search size={18}/><input aria-label="Tafuta vitabu" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tafuta vitabu, waandishi..."/>{query&&<button onClick={()=>setQuery("")} aria-label="Futa"><X size={16}/></button>}</div><button className="mk-account" onClick={openAccount}><UserRound size={19}/><span>Akaunti</span></button></header>
<div className="mk-mobile-search"><Search size={17}/><input aria-label="Tafuta vitabu" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tafuta vitabu au mwandishi"/>{query&&<button onClick={()=>setQuery("")} aria-label="Futa"><X size={15}/></button>}</div>
<nav className="mk-primary-nav" aria-label="Menyu kuu"><a className="active" href="/">Nyumbani</a><a href="#mk-discover">Duka la vitabu</a><a href="/akaunti">Maktaba yangu</a></nav>
<section className="mk-welcome"><div><span className="mk-eyebrow">MAARIFA BOOKS STORE</span><h1>Karibu kwenye ulimwengu wa kusoma.</h1><p>Gundua kitabu chako kinachofuata. Soma popote, wakati wowote.</p></div><div className="mk-welcome-icon"><BookOpen size={54}/></div></section>
<section className="mk-category-strip" aria-label="Makundi ya vitabu">{categories.map(cat=><button key={cat} className={category===cat?"active":""} onClick={()=>{setCategory(cat);document.getElementById("mk-discover")?.scrollIntoView({behavior:"smooth"});}}>{cat}</button>)}</section>
<section className="mk-section" id="mk-discover"><div className="mk-section-heading"><div><span className="mk-eyebrow">CHAGUA KITU KIPYA</span><h2>Vitabu vya kuchunguza</h2></div><span className="mk-result-count">{filtered.length} vitabu</span></div>
{booksLoading?<div className="mk-book-rail">{Array.from({length:5}).map((_,i)=><div className="mk-book-skeleton" key={i}/>)}</div>:filtered.length?<div className="mk-book-rail">{filtered.slice(0,10).map((book,index)=><article className="mk-book-item" key={book.id}><a href={book.url} className="mk-book-cover"><BookCover book={book} priority={index<3}/><span className={book.price==="Bure"?"mk-free":""}>{book.price}</span></a><div className="mk-book-meta"><small>{book.category}</small><h3><a href={book.url}>{book.title}</a></h3><p>{book.author}</p><strong>{book.price}</strong></div></article>)}</div>:<div className="mk-empty"><BookOpen size={28}/><strong>{query?"Hakuna kitabu kilichopatikana":"Bado hakuna vitabu vilivyowekwa"}</strong><p>{query?"Jaribu maneno mengine au chagua kundi tofauti.":"Vitabu vitaonekana hapa vikishaongezwa."}</p></div>}</section>
<section className="mk-section mk-all-books"><div className="mk-section-heading"><div><span className="mk-eyebrow">MAKTABA YA MAARIFABOOKS</span><h2>{category==="Zote"?"Vitabu vyote":category}</h2></div><span className="mk-result-count">{filtered.length} vitabu</span></div>
{booksLoading?<div className="mk-grid">{Array.from({length:6}).map((_,i)=><div className="mk-grid-skeleton" key={i}/>)}</div>:filtered.length?<div className="mk-grid">{filtered.map((book,index)=><article className="mk-grid-card" key={book.id}><a href={book.url} className="mk-grid-cover"><BookCover book={book} priority={index<2}/></a><div className="mk-grid-info"><small>{book.category}</small><h3><a href={book.url}>{book.title}</a></h3><p>{book.author}</p><div><strong>{book.price}</strong><button onClick={()=>window.location.assign(book.url)} aria-label={"Fungua "+book.title}><ArrowRight size={16}/></button></div></div></article>)}</div>:null}</section>
<section className="mk-seller-callout"><div><span className="mk-eyebrow">KWA WAANDISHI NA WAUZAJI</span><h2>Uza kitabu chako MaarifaBooks.</h2><p>Wafikie wasomaji wengi zaidi kwa kushiriki maarifa yako.</p><button onClick={openAccount}>Jiunge kama muuzaji <ArrowRight size={17}/></button></div><BookOpen size={46}/></section>
<footer className="mk-footer"><a className="mk-brand" href="/"><span className="mk-brand-mark"><BookOpen size={19}/></span><span>MaarifaBooks</span></a><div><a href="/whatsapp">Jihudumie</a><a href="https://lumbwadigital.vercel.app" target="_blank" rel="noreferrer">MaarifaBooks by lumbwadigital</a></div><small>© {new Date().getFullYear()} MaarifaBooks</small></footer>
<nav className="mk-bottom-nav" aria-label="Menyu ya chini"><a className="active" href="/"><BookOpen size={20}/><span>Nyumbani</span></a><a href="#mk-discover"><Search size={20}/><span>Gundua</span></a><a href="/akaunti"><BookMarked size={20}/><span>Maktaba</span></a><button onClick={openAccount}><UserRound size={20}/><span>Akaunti</span></button></nav>
    {login&&<div className="modal-backdrop" onClick={()=>setLogin(false)}><div className="modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setLogin(false)}><X/></button><div className="modal-icon"><UserRound/></div><h2>{authMode==="choice"?"Karibu MaarifaBooks":authMode==="customer"?"Jihudumie":authMode==="customer-verify"?"Thibitisha namba yako":authMode==="seller-register"?"Usajili wa muuzaji":"Ingia kama muuzaji"}</h2><p>{authMode==="choice"?"Chagua huduma unayotaka kuendelea nayo.":authMode==="customer"?"Ingiza namba yako ya simu upokee OTP.":authMode==="customer-verify"?"Ingiza msimbo wa tarakimu sita uliotumwa kwa SMS.":authMode==="seller-register"?"Fungua akaunti ya muuzaji. Akaunti itakaguliwa kabla ya kuanza kuuza.":"Tumia barua pepe na nenosiri la akaunti yako."}</p>{authMode==="choice"?<><button className="modal-choice" onClick={()=>{setAuthMode("customer");setAuthMessage("");setAuthPhone("");setAuthCode("");}}>Jihudumie kwa simu <ArrowRight size={16}/></button><button className="modal-choice" onClick={()=>{setAuthMode("seller-login");setAuthMessage("");}}>Ingia kama muuzaji <ArrowRight size={16}/></button><button className="modal-choice secondary-choice" onClick={()=>{setAuthMode("seller-register");setAuthMessage("");setAuthPhone("");setAuthName("");setAuthEmail("");setAuthPassword("");setShowAuthPassword(false);}}>Jisajili kama muuzaji <ArrowRight size={16}/></button><small>Wasimamizi wanaingia kupitia ukurasa maalum wa usimamizi.</small></>:<form className="auth-form" onSubmit={submitAuth}>{(authMode==="customer-verify"||authMode==="seller-register")&&<label>Jina kamili<input value={authName} onChange={e=>setAuthName(e.target.value)} required minLength={2} autoComplete="name"/></label>}{(authMode==="customer"||authMode==="customer-verify"||authMode==="seller-register")&&<label>Namba ya simu<input value={authPhone} onChange={e=>setAuthPhone(e.target.value)} required inputMode="tel" placeholder="0712345678 au +255712345678" maxLength={20} autoComplete="tel"/></label>}{(authMode==="seller-login"||authMode==="seller-register")&&<label>Barua pepe<input type="email" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} required autoComplete="email"/></label>}{(authMode==="seller-login"||authMode==="seller-register")&&<label>Nenosiri<div className="password-field"><input type={showAuthPassword?"text":"password"} value={authPassword} onChange={e=>setAuthPassword(e.target.value)} required minLength={authMode==="seller-register"?8:1} autoComplete={authMode==="seller-login"?"current-password":"new-password"}/><button className="password-visibility-toggle" type="button" onClick={()=>setShowAuthPassword(v=>!v)} aria-label={showAuthPassword?"Ficha nenosiri":"Onyesha nenosiri"}>{showAuthPassword?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label>}{authMode==="customer-verify"&&<label>Msimbo wa OTP<input value={authCode} onChange={e=>setAuthCode(e.target.value)} required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="000000"/></label>}{authMessage&&<p className="auth-message" role="status">{authMessage}</p>}<button className="modal-choice auth-submit" type="submit" disabled={authBusy}>{authBusy?"Tafadhali subiri...":authMode==="customer"?"Tuma OTP":authMode==="customer-verify"?"Thibitisha na uingie":authMode==="seller-register"?"Tuma ombi la usajili":"Ingia"} <ArrowRight size={16}/></button><button className="auth-back" type="button" onClick={()=>{setAuthMode("choice");setAuthMessage("");setAuthCode("");}}>Rudi nyuma</button></form>}</div></div>}
  </main>;
}