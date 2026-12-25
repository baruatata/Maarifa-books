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
  return <main className="mb-home">
    <header className="mb-topbar">
      <a className="mb-brand" href="/"><span className="mb-brand-icon"><BookOpen size={23}/></span><span>Maarifa<span>Books</span><small>Soma · Jifunze · Endelea</small></span></a>
      <nav className={menu ? "mb-nav mb-nav-open" : "mb-nav"}>
        <a className="mb-nav-active" href="/">Maktaba</a><a href="#mb-shelves">Vitabu</a><a href="#mb-categories">Makundi</a><a href="#mb-seller">Kwa wauzaji</a>
      </nav>
      <div className="mb-top-actions"><button className="mb-account" onClick={openAccount}><UserRound size={17}/><span>Akaunti</span></button><button className="mb-menu-toggle" onClick={()=>setMenu(v=>!v)} aria-label="Fungua menyu">{menu?<X/>:<Menu/>}</button></div>
    </header>

    <section className="mb-welcome">
      <div className="mb-welcome-copy"><span className="mb-overline">MAKTABA YA KIDIJITALI</span><h1>Maarifa mapya,<br/><em>ukurasa mpya.</em></h1><p>Gundua vitabu vya kukuelimisha, kukupa mawazo mapya na kukupeleka mbele.</p>
        <a href="#mb-shelves" className="mb-primary-link">Gundua vitabu <ArrowRight size={17}/></a>
      </div>
      <div className="mb-feature-stage">
        {featuredBook ? <div className="mb-feature-card">
          <div className="mb-feature-cover"><BookCover book={featuredBook} priority/></div>
          <div className="mb-feature-info"><span className="mb-overline">KITABU KILICHOCHAGULIWA</span><h2>{featuredBook.title}</h2><p>{featuredBook.author}</p><div className="mb-feature-meta"><span>{featuredBook.category}</span><b>{featuredBook.price}</b></div><a href={featuredBook.url} className="mb-feature-open">Angalia kitabu <ArrowRight size={16}/></a></div>
          {displayBooks.length>1&&<div className="mb-feature-switch"><button onClick={()=>setHeroIndex(i=>(i-1+displayBooks.length)%displayBooks.length)} aria-label="Kitabu kilichotangulia">‹</button><span>{(heroIndex%displayBooks.length)+1} / {displayBooks.length}</span><button onClick={()=>setHeroIndex(i=>(i+1)%displayBooks.length)} aria-label="Kitabu kinachofuata">›</button></div>}
        </div> : <div className="mb-feature-empty"><BookOpen size={46}/><b>Maktaba yako inasubiri vitabu</b><span>Vitabu vipya vitaonekana hapa pindi vitakapowekwa.</span></div>}
      </div>
    </section>

    <section className="mb-library" id="mb-shelves">
      <div className="mb-library-heading"><div><span className="mb-overline">CHAGUA CHA KUSOMA</span><h2>Maktaba yako</h2><p>Tafuta kitabu au chagua kundi linalokuvutia.</p></div><span className="mb-book-count">{liveBooks.length} vitabu</span></div>
      <div className="mb-search-line"><div className="mb-search"><Search size={19}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tafuta kitabu, mwandishi au mada..."/>{query&&<button onClick={()=>setQuery("")} aria-label="Futa utafutaji"><X size={16}/></button>}</div><button className="mb-filter" onClick={()=>setCategory("Zote")}><ChevronDown size={16}/> Makundi</button></div>
      <div className="mb-category-list" id="mb-categories">{categories.map(c=><button key={c} onClick={()=>setCategory(c)} className={category===c?"mb-category mb-category-selected":"mb-category"}>{c}</button>)}</div>
      <div className="mb-results-heading"><h3>{category==="Zote"?"Vitabu vyote":category}</h3><span>{filtered.length} matokeo</span></div>
      {booksLoading ? <div className="mb-book-grid">{Array.from({length:8}).map((_,i)=><div className="mb-book-placeholder" key={i}><div/><i/><i/></div>)}</div> : <div className="mb-book-grid">{filtered.map(book=><article className="mb-book-item" key={book.id}>
        <a href={book.url} className="mb-book-art"><BookCover book={book}/><span className={book.price==="Bure"?"mb-price-tag mb-free":"mb-price-tag"}>{book.price}</span></a>
        <div className="mb-book-details"><span>{book.category}</span><h4><a href={book.url}>{book.title}</a></h4><p>{book.author}</p><div className="mb-book-actions"><b>{book.price}</b><button onClick={()=>window.location.assign(book.url)} aria-label={"Fungua "+book.title}><ArrowRight size={17}/></button></div></div>
      </article>)}</div>}
      {!booksLoading&&filtered.length===0&&<div className="mb-no-results"><Search size={28}/><b>Hakuna kitabu kilichopatikana</b><span>Jaribu neno jingine au chagua kundi tofauti.</span></div>}
    </section>

    <section className="mb-seller-callout" id="mb-seller"><div><span className="mb-overline">KWA WAANDISHI NA WAUZAJI</span><h2>Kitabu chako kinaweza<br/>kufika kwa wasomaji wengi.</h2><p>Jiunge na MaarifaBooks na ushirikishe watu maarifa yako.</p></div><button onClick={openAccount}>Anza kuuza <ArrowRight size={17}/></button></section>
    <footer className="mb-footer"><div className="mb-footer-main"><a className="mb-brand" href="/"><span className="mb-brand-icon"><BookOpen size={22}/></span><span>Maarifa<span>Books</span><small>Soma · Jifunze · Endelea</small></span></a><p>Jukwaa la vitabu vya kidijitali linalokuunganisha na maarifa mapya kila siku.</p></div><div className="mb-footer-bottom"><span>© {new Date().getFullYear()} MaarifaBooks. Haki zote zimehifadhiwa.</span><span>MaarifaBooks by <a href="https://lumbwadigital.vercel.app" target="_blank" rel="noreferrer">lumbwadigital</a></span></div></footer>

    {login&&<div className="modal-backdrop" onClick={()=>setLogin(false)}><div className="modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setLogin(false)}><X/></button><div className="modal-icon"><UserRound/></div><h2>{authMode==="choice"?"Karibu MaarifaBooks":authMode==="customer"?"Jihudumie":authMode==="customer-verify"?"Thibitisha namba yako":authMode==="seller-register"?"Usajili wa muuzaji":"Ingia kama muuzaji"}</h2><p>{authMode==="choice"?"Chagua huduma unayotaka kuendelea nayo.":authMode==="customer"?"Ingiza namba yako ya simu upokee OTP.":authMode==="customer-verify"?"Ingiza msimbo wa tarakimu sita uliotumwa kwa SMS.":authMode==="seller-register"?"Fungua akaunti ya muuzaji. Akaunti itakaguliwa kabla ya kuanza kuuza.":"Tumia barua pepe na nenosiri la akaunti yako."}</p>{authMode==="choice"?<><button className="modal-choice" onClick={()=>{setAuthMode("customer");setAuthMessage("");setAuthPhone("");setAuthCode("");}}>Jihudumie kwa simu <ArrowRight size={16}/></button><button className="modal-choice" onClick={()=>{setAuthMode("seller-login");setAuthMessage("");}}>Ingia kama muuzaji <ArrowRight size={16}/></button><button className="modal-choice secondary-choice" onClick={()=>{setAuthMode("seller-register");setAuthMessage("");setAuthPhone("");setAuthName("");setAuthEmail("");setAuthPassword("");setShowAuthPassword(false);}}>Jisajili kama muuzaji <ArrowRight size={16}/></button><small>Wasimamizi wanaingia kupitia ukurasa maalum wa usimamizi.</small></>:<form className="auth-form" onSubmit={submitAuth}>{(authMode==="customer-verify"||authMode==="seller-register")&&<label>Jina kamili<input value={authName} onChange={e=>setAuthName(e.target.value)} required minLength={2} autoComplete="name"/></label>}{(authMode==="customer"||authMode==="customer-verify"||authMode==="seller-register")&&<label>Namba ya simu<input value={authPhone} onChange={e=>setAuthPhone(e.target.value)} required inputMode="tel" placeholder="0712345678 au +255712345678" maxLength={20} autoComplete="tel"/></label>}{(authMode==="seller-login"||authMode==="seller-register")&&<label>Barua pepe<input type="email" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} required autoComplete="email"/></label>}{(authMode==="seller-login"||authMode==="seller-register")&&<label>Nenosiri<div className="password-field"><input type={showAuthPassword?"text":"password"} value={authPassword} onChange={e=>setAuthPassword(e.target.value)} required minLength={authMode==="seller-register"?8:1} autoComplete={authMode==="seller-login"?"current-password":"new-password"}/><button className="password-visibility-toggle" type="button" onClick={()=>setShowAuthPassword(v=>!v)} aria-label={showAuthPassword?"Ficha nenosiri":"Onyesha nenosiri"}>{showAuthPassword?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label>}{authMode==="customer-verify"&&<label>Msimbo wa OTP<input value={authCode} onChange={e=>setAuthCode(e.target.value)} required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="000000"/></label>}{authMessage&&<p className="auth-message" role="status">{authMessage}</p>}<button className="modal-choice auth-submit" type="submit" disabled={authBusy}>{authBusy?"Tafadhali subiri...":authMode==="customer"?"Tuma OTP":authMode==="customer-verify"?"Thibitisha na uingie":authMode==="seller-register"?"Tuma ombi la usajili":"Ingia"} <ArrowRight size={16}/></button><button className="auth-back" type="button" onClick={()=>{setAuthMode("choice");setAuthMessage("");setAuthCode("");}}>Rudi nyuma</button></form>}</div></div>}
  </main>;
}