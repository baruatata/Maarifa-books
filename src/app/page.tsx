"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, Menu, ShoppingBag, UserRound, ChevronDown, ArrowRight, BookOpen, Star, Heart, X, Globe2, Headphones, ShieldCheck, Truck, BookMarked, Eye, EyeOff } from "lucide-react";

const books: never[] = [];
const categories = ["Zote","Maendeleo binafsi","Biashara","Elimu","Uongozi","Fedha","Riwaya"];

function BookCover({book,priority=false}:{book:{cover:string;mark:string;author:string;coverUrl?:string|null};priority?:boolean}) {
  return <div className="book-scene"><div className="book" style={{background:book.coverUrl?"transparent":book.cover}}>{book.coverUrl ? <img className="book-cover-image" src={book.coverUrl} alt={book.mark} loading={priority?"eager":"lazy"} decoding="async" fetchPriority={priority?"high":"auto"} onLoad={event=>event.currentTarget.classList.add("loaded")} onError={event=>event.currentTarget.classList.add("loaded")}/> : <><div className="book-shine"/><div className="book-brand">MAARIFA<span>BOOKS</span></div><div className="book-title">{book.mark}</div><div className="book-rule"/><div className="book-author">{book.author}</div><div className="book-bottom">SOMA · JIFUNZE · ENDELEA</div></>}</div></div>;
}

export default function Home() {
  const [query,setQuery] = useState("");
  const [authorSearch,setAuthorSearch] = useState("");
  const [titleSearch,setTitleSearch] = useState("");
  const [keywordSearch,setKeywordSearch] = useState("");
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
  const filtered = useMemo(()=>displayBooks.filter(b=>{
    const haystack=(b.title+" "+b.author+" "+b.category).toLowerCase();
    return (category==="Zote"||b.category===category) && (!query || haystack.includes(query.toLowerCase())) && (!authorSearch || b.author.toLowerCase().includes(authorSearch.toLowerCase())) && (!titleSearch || b.title.toLowerCase().includes(titleSearch.toLowerCase())) && (!keywordSearch || haystack.includes(keywordSearch.toLowerCase()));
  }),[query,category,displayBooks,authorSearch,titleSearch,keywordSearch]);
  const prioritizedCovers = displayBooks.filter(book=>book.coverUrl).slice(0,6);
  return <main className="mb-kindle">
    {prioritizedCovers.map(book=><link key={book.url} rel="preload" as="image" href={book.coverUrl!} fetchPriority="high"/>)}
    <header className="mk-header">
      <a className="mk-brand" href="/" aria-label="MaarifaBooks nyumbani"><span className="mk-brand-word">MaarifaBooks</span></a>
      <div className="mk-header-tools">
        <label className="mk-search"><Search size={19}/><input aria-label="Tafuta vitabu" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tafuta katika MaarifaBooks"/>{query&&<button onClick={()=>setQuery("")} aria-label="Futa"><X size={16}/></button>}</label>
        <button className="mk-account" onClick={openAccount} aria-label="Akaunti"><UserRound size={21}/></button>
      </div>
    </header>
    <nav className="mk-primary-nav" aria-label="Menyu kuu">
      <a className="active" href="/">Nyumbani</a><a href="#mk-discover">Gundua vitabu</a><a href="/akaunti">Maktaba yangu</a>
    </nav>
    <section className="mb-bookverse-hero" aria-labelledby="mb-hero-title">
      <div className="mb-hero-topline">
        <div className="mb-hero-copy">
          <h1 id="mb-hero-title">Tafuta Kitabu Chako <span>Kizuri</span> Kinachofuata</h1>
          <a className="mb-hero-cta" href="#mk-discover">Ona Vitabu <ArrowRight size={20}/></a>
        </div>
        <p className="mb-hero-description">Gundua vitabu vya aina mbalimbali kutoka kwa waandishi na wauzaji waaminifu. Pata maarifa mapya, vitabu vinavyopendwa na hazina za kusoma — sehemu moja.</p>
      </div>
      <div className="mb-hero-art" aria-hidden="true">
        <svg viewBox="0 0 1100 520" role="img">
          <defs><linearGradient id="mb-page" x1="0" y1="0" x2="0.2" y2="1"><stop stopColor="#fffdf5"/><stop offset="1" stopColor="#e9c99f"/></linearGradient><linearGradient id="mb-cover" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#075b45"/><stop offset="1" stopColor="#063c32"/></linearGradient></defs>
          <path d="M550 420 C420 365 280 305 115 220 L120 430 C285 485 420 510 550 492Z" fill="url(#mb-cover)" stroke="#06382e" strokeWidth="10"/>
          <path d="M550 420 C680 365 820 305 985 220 L980 430 C815 485 680 510 550 492Z" fill="url(#mb-cover)" stroke="#06382e" strokeWidth="10"/>
          <path d="M550 415 C420 325 275 270 130 205 C210 125 360 180 550 390Z" fill="url(#mb-page)" stroke="#d7a56b" strokeWidth="5"/>
          <path d="M550 415 C680 325 825 270 970 205 C890 125 740 180 550 390Z" fill="url(#mb-page)" stroke="#d7a56b" strokeWidth="5"/>
          <path d="M550 390 C435 280 330 220 225 185 M550 390 C665 280 770 220 875 185" fill="none" stroke="#d49a5b" strokeWidth="4" opacity=".8"/>
          <path d="M120 380 C65 365 42 400 66 456 C88 502 190 520 260 492 L360 465 L275 402 C220 360 165 350 120 380Z" fill="#a85f42"/>
          <path d="M980 380 C1035 365 1058 400 1034 456 C1012 502 910 520 840 492 L740 465 L825 402 C880 360 935 350 980 380Z" fill="#a85f42"/>
          <path d="M88 410 C100 370 140 365 155 404 L170 456 M130 400 C145 370 183 375 194 418 L205 466 M970 410 C960 370 920 365 905 404 L890 456 M930 400 C915 370 877 375 866 418 L855 466" fill="none" stroke="#d58d6d" strokeWidth="20" strokeLinecap="round"/>
        </svg>
      </div>
      <form className="mb-book-search" onSubmit={event=>{event.preventDefault();setQuery("");document.getElementById("mk-discover")?.scrollIntoView({behavior:"smooth"});}}>
        <label><span><UserRound size={17}/> Mwandishi</span><input value={authorSearch} onChange={e=>setAuthorSearch(e.target.value)} placeholder="Ingiza mwandishi"/></label>
        <label><span><BookOpen size={17}/> Jina la kitabu</span><input value={titleSearch} onChange={e=>setTitleSearch(e.target.value)} placeholder="Ingiza jina la kitabu"/></label>
        <label><span><Search size={17}/> Neno muhimu au ISBN</span><input value={keywordSearch} onChange={e=>setKeywordSearch(e.target.value)} placeholder="Ingiza neno muhimu au ISBN"/></label>
        <button type="submit">Tafuta</button>
      </form>
    </section>
    <section className="mk-category-strip" aria-label="Makundi ya vitabu">{categories.map(cat=><button key={cat} className={category===cat?"active":""} onClick={()=>setCategory(cat)}>{cat}</button>)}</section>
    <section className="mk-section" id="mk-discover">
      <div className="mk-section-heading"><div><span className="mk-eyebrow">MAARIFABOOKS</span><h2>Gundua vitabu</h2></div><span className="mk-result-count">{filtered.length} vitabu</span></div>
      {booksLoading?<div className="mk-book-rail">{Array.from({length:5}).map((_,i)=><div className="mk-book-skeleton" key={i}/>)}</div>:filtered.length?<div className="mk-book-rail">{filtered.slice(0,12).map((book,index)=><article className="mk-book-item" key={book.id}><a href={book.url} className="mk-book-cover"><BookCover book={book} priority={index<6}/><span className={book.price==="Bure"?"mk-free":""}>{book.price}</span></a><div className="mk-book-meta"><small>{book.category}</small><h3><a href={book.url}>{book.title}</a></h3><p>{book.author}</p><strong>{book.price}</strong></div></article>)}</div>:<div className="mk-empty"><BookOpen size={30}/><strong>{query?"Hakuna kitabu kilichopatikana":"Bado hakuna vitabu vilivyowekwa"}</strong><p>{query?"Jaribu kutafuta kwa jina jingine.":"Vitabu vitaonekana hapa vikishaongezwa."}</p></div>}
    </section>
    <section className="mk-section mk-all-books">
      <div className="mk-section-heading"><div><span className="mk-eyebrow">MAKTABA</span><h2>{category==="Zote"?"Vitabu vyote":category}</h2></div><span className="mk-result-count">{filtered.length} vitabu</span></div>
      {booksLoading?<div className="mk-grid">{Array.from({length:6}).map((_,i)=><div className="mk-grid-skeleton" key={i}/>)}</div>:filtered.length?<div className="mk-grid">{filtered.map((book,index)=><article className="mk-grid-card" key={book.id}><a href={book.url} className="mk-grid-cover"><BookCover book={book} priority={index<6}/></a><div className="mk-grid-info"><small>{book.category}</small><h3><a href={book.url}>{book.title}</a></h3><p>{book.author}</p><div><strong>{book.price}</strong><button onClick={()=>window.location.assign(book.url)} aria-label={"Fungua "+book.title}><ArrowRight size={17}/></button></div></div></article>)}</div>:null}
    </section>
    <nav className="mk-mobile-tabs" aria-label="Menyu ya chini">
      <a className="active" href="/" aria-label="Nyumbani"><BookOpen size={21}/><span>Nyumbani</span></a>
      <a href="#mk-discover" aria-label="Gundua"><Search size={21}/><span>Gundua</span></a>
      <a href="/akaunti" aria-label="Maktaba yangu"><BookMarked size={21}/><span>Maktaba</span></a>
      <button onClick={openAccount} aria-label="Akaunti"><UserRound size={21}/><span>Akaunti</span></button>
    </nav>
    {login&&<div className="modal-backdrop" onClick={()=>setLogin(false)}><div className="modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setLogin(false)}><X/></button><div className="modal-icon"><UserRound/></div><h2>{authMode==="choice"?"Karibu MaarifaBooks":authMode==="customer"?"Jihudumie":authMode==="customer-verify"?"Thibitisha namba yako":authMode==="seller-register"?"Usajili wa muuzaji":"Ingia kama muuzaji"}</h2><p>{authMode==="choice"?"Chagua huduma unayotaka kuendelea nayo.":authMode==="customer"?"Ingiza namba yako ya simu upokee OTP.":authMode==="customer-verify"?"Ingiza msimbo wa tarakimu sita uliotumwa kwa SMS.":authMode==="seller-register"?"Fungua akaunti ya muuzaji. Akaunti itakaguliwa kabla ya kuanza kuuza.":"Tumia barua pepe na nenosiri la akaunti yako."}</p>{authMode==="choice"?<><button className="modal-choice" onClick={()=>{setAuthMode("customer");setAuthMessage("");setAuthPhone("");setAuthCode("");}}>Jihudumie kwa simu <ArrowRight size={16}/></button><button className="modal-choice" onClick={()=>{setAuthMode("seller-login");setAuthMessage("");}}>Ingia kama muuzaji <ArrowRight size={16}/></button><button className="modal-choice secondary-choice" onClick={()=>{setAuthMode("seller-register");setAuthMessage("");setAuthPhone("");setAuthName("");setAuthEmail("");setAuthPassword("");setShowAuthPassword(false);}}>Jisajili kama muuzaji <ArrowRight size={16}/></button><small>Wasimamizi wanaingia kupitia ukurasa maalum wa usimamizi.</small></>:<form className="auth-form" onSubmit={submitAuth}>{(authMode==="customer-verify"||authMode==="seller-register")&&<label>Jina kamili<input value={authName} onChange={e=>setAuthName(e.target.value)} required minLength={2} autoComplete="name"/></label>}{(authMode==="customer"||authMode==="customer-verify"||authMode==="seller-register")&&<label>Namba ya simu<input value={authPhone} onChange={e=>setAuthPhone(e.target.value)} required inputMode="tel" placeholder="0712345678 au +255712345678" maxLength={20} autoComplete="tel"/></label>}{(authMode==="seller-login"||authMode==="seller-register")&&<label>Barua pepe<input type="email" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} required autoComplete="email"/></label>}{(authMode==="seller-login"||authMode==="seller-register")&&<label>Nenosiri<div className="password-field"><input type={showAuthPassword?"text":"password"} value={authPassword} onChange={e=>setAuthPassword(e.target.value)} required minLength={authMode==="seller-register"?8:1} autoComplete={authMode==="seller-login"?"current-password":"new-password"}/><button className="password-visibility-toggle" type="button" onClick={()=>setShowAuthPassword(v=>!v)} aria-label={showAuthPassword?"Ficha nenosiri":"Onyesha nenosiri"}>{showAuthPassword?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label>}{authMode==="customer-verify"&&<label>Msimbo wa OTP<input value={authCode} onChange={e=>setAuthCode(e.target.value)} required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="000000"/></label>}{authMessage&&<p className="auth-message" role="status">{authMessage}</p>}<button className="modal-choice auth-submit" type="submit" disabled={authBusy}>{authBusy?"Tafadhali subiri...":authMode==="customer"?"Tuma OTP":authMode==="customer-verify"?"Thibitisha na uingie":authMode==="seller-register"?"Tuma ombi la usajili":"Ingia"} <ArrowRight size={16}/></button><button className="auth-back" type="button" onClick={()=>{setAuthMode("choice");setAuthMessage("");setAuthCode("");}}>Rudi nyuma</button></form>}</div></div>}
  </main>;
}