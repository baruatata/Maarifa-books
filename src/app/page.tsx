"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, Menu, ShoppingBag, UserRound, ChevronDown, ArrowRight, BookOpen, Star, Heart, X, Globe2, Headphones, ShieldCheck, Truck, BookMarked, Eye, EyeOff, BriefcaseBusiness, Cpu, GraduationCap, Palette } from "lucide-react";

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
    <header className="mk-header mb-reference-header">
      <a className="mk-brand" href="/" aria-label="MaarifaBooks nyumbani"><span className="mb-brand-icon"><BookOpen size={25}/></span><span className="mk-brand-word">Maarifa<span>books</span></span></a>
      <label className="mk-search"><Search size={18}/><input aria-label="Tafuta vitabu" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tafuta kitabu, kozi, au mwandishi..."/>{query&&<button onClick={()=>setQuery("")} aria-label="Futa"><X size={16}/></button>}</label>
      <nav className="mb-reference-nav" aria-label="Menyu kuu"><a href="#mk-discover">Vitabu</a><a href="#mb-categories">Kozi</a><a href="/akaunti">Maktaba</a><a href="#mb-membership">Bei</a></nav>
      <button className="mb-signin" onClick={openAccount}>{authenticatedRole?"Akaunti":"Ingia / Jisajili"}</button>
    </header>
    <section className="mb-reference-home">
      <section className="mb-reference-feature">
        <div className="mb-feature-main">
          <div className="mb-feature-copy"><span className="mb-feature-eyebrow">Kozi &amp; Vitabu Vipya 2026</span><h1>Jifunze, Kua, na<br/>Fikia Malengo Yako</h1><p>Katalogi kubwa zaidi ya vitabu vya Kiswahili na kozi za video Tanzania.</p><a href="#mk-discover" className="mb-feature-button">Gundua Sasa</a></div>
          <div className="mb-feature-art" aria-hidden="true"><svg viewBox="0 0 520 390"><defs><linearGradient id="mb-blue" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#4f9bea"/><stop offset="1" stopColor="#1753c9"/></linearGradient><linearGradient id="mb-gold" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#ffe18b"/><stop offset="1" stopColor="#f5a52e"/></linearGradient></defs><path d="M55 292 L270 210 L492 286 L272 380Z" fill="url(#mb-gold)"/><path d="M55 292 L272 380 L272 390 L55 305Z" fill="#d98b26"/><path d="M272 380 L492 286 L492 306 L272 390Z" fill="#ee9a2d"/><g transform="translate(150 84) rotate(-8)"><rect x="0" y="22" width="108" height="142" rx="7" fill="#4b3b8e"/><rect x="9" y="29" width="91" height="127" rx="3" fill="#7664b5"/><path d="M19 52h67M19 65h60M19 78h72" stroke="#e7ddff" strokeWidth="4"/><rect x="118" y="0" width="108" height="164" rx="7" fill="#d9a14e"/><rect x="126" y="8" width="92" height="148" rx="3" fill="#f3c96d"/><path d="M139 35h64M139 48h64M139 61h52" stroke="#fff3cb" strokeWidth="4"/></g><g transform="translate(105 204) rotate(-13)"><rect x="0" y="28" width="174" height="46" rx="7" fill="#0c766c"/><rect x="0" y="18" width="174" height="13" rx="4" fill="#1aa08b"/><rect x="14" y="75" width="162" height="39" rx="6" fill="#c65b3d"/><rect x="14" y="67" width="162" height="11" rx="4" fill="#e28a55"/><rect x="23" y="116" width="151" height="34" rx="6" fill="#e4b84f"/></g><g transform="translate(300 175) rotate(12)"><path d="M0 0h135l-13 105H-12Z" fill="#303c52"/><path d="M10 10h115l-10 80H0Z" fill="#d5efff"/><path d="M-25 106h170l27 15H-42Z" fill="#aebbc9"/><path d="M-42 121h214l-14 12H-28Z" fill="#6e7f91"/><path d="M45 25h48v44H45Z" fill="#fff"/><path d="M51 31h36v32H51Z" fill="#d9e8f7"/><path d="M69 31v32M51 47h36" stroke="#4d79ad" strokeWidth="2"/></g></svg></div>
        </div>
        <aside className="mb-feature-side">
          <section className="mb-membership-card" id="mb-membership"><span>Kifurushi cha Mwezi</span><strong>TSh 15,000<small> / mwezi</small></strong><p>Soma vitabu vyote na kozi bila kikomo</p><button onClick={openAccount}>Jiunge Sasa</button></section>
          <section className="mb-payment-card"><h2>Lipa Haraka kwa Simu</h2><div className="mb-payment-options"><div><b className="mpesa">M</b><span>M-Pesa</span></div><div><b className="mixx">Yas</b><span>Mixx by Yas</span></div><div><b className="airtel">A</b><span>Airtel Money</span></div><div><b className="tigo">tigo</b><span>Tigo Pesa</span></div></div><p>Lipia kwa namba yako ya simu ndani ya sekunde 5</p></section>
        </aside>
      </section>
      <section className="mb-category-section" id="mb-categories"><h2>Makundi Maarufu</h2><div className="mb-category-grid">
        {[{name:"Biashara & Ujasiriamali",icon:<BriefcaseBusiness size={20}/>,color:"violet",fallback:"Biashara"},{name:"Teknolojia & AI",icon:<Cpu size={20}/>,color:"blue",fallback:"Teknolojia"},{name:"Maendeleo Binafsi",icon:<GraduationCap size={20}/>,color:"orange",fallback:"Maendeleo binafsi"},{name:"Ubunifu & Sanaa",icon:<Palette size={20}/>,color:"teal",fallback:"Sanaa"}].map((item,index)=>{const match=displayBooks.find(book=>(book.category+" "+book.title).toLowerCase().includes(item.fallback.toLowerCase()))||displayBooks[index];return <button className="mb-category-card" key={item.name} onClick={()=>{setCategory("Zote");setQuery(item.fallback);document.getElementById("mk-discover")?.scrollIntoView({behavior:"smooth"});}}><span className={"mb-category-head "+item.color}><i>{item.icon}</i>{item.name}</span><span className="mb-category-book">{match?.coverUrl?<img src={match.coverUrl} alt="" loading="lazy"/>:<span className={"mb-mini-cover "+item.color}><BookOpen size={22}/></span>}<span><strong>{match?.title||item.name}</strong><small>{match?match.price:"Gundua vitabu"}</small><em>Nunua</em></span></span></button>;})}
      </div></section>
    </section>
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