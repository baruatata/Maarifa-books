"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, Menu, ShoppingBag, UserRound, ChevronDown, ArrowRight, BookOpen, Star, Heart, X, Globe2, Headphones, ShieldCheck, Truck, BookMarked, Eye, EyeOff, BriefcaseBusiness, Cpu, GraduationCap, Palette } from "lucide-react";

const books: never[] = [];
const categories = ["Zote","Maisha","Biashara & Ujasiriamali","Teknolojia & AI","Maendeleo Binafsi","Ubunifu & Sanaa"];

function BookCover({book,priority=false}:{book:{cover:string;mark:string;author:string;coverUrl?:string|null};priority?:boolean}) {
  return <div className="book-scene"><div className="book" style={{background:book.coverUrl?"transparent":book.cover}}>{book.coverUrl ? <img className="book-cover-image" src={book.coverUrl} alt={book.mark} loading={priority?"eager":"lazy"} decoding="async" fetchPriority={priority?"high":"auto"} onLoad={event=>event.currentTarget.classList.add("loaded")} onError={event=>event.currentTarget.classList.add("loaded")}/> : <><div className="book-shine"/><div className="book-brand">MAARIFA<span>BOOKS</span></div><div className="book-title">{book.mark}</div><div className="book-rule"/><div className="book-author">{book.author}</div><div className="book-bottom">SOMA · JIFUNZE · ENDELEA</div></>}</div></div>;
}

export default function Home() {
  const [query,setQuery] = useState("");
  const [authorSearch,setAuthorSearch] = useState("");
  const [titleSearch,setTitleSearch] = useState("");
  const [keywordSearch,setKeywordSearch] = useState("");
  const [category,setCategory] = useState("Zote");
  const [sortMode,setSortMode] = useState("featured");
  const [activeIndex,setActiveIndex] = useState(0);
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
    priceValue: Number(book.price_tzs)||0,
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
  const orderedBooks = useMemo(() => {
    const items = [...filtered];
    if (sortMode === "price-asc") items.sort((a,b) => (a.priceValue ?? 0) - (b.priceValue ?? 0));
    if (sortMode === "price-desc") items.sort((a,b) => (b.priceValue ?? 0) - (a.priceValue ?? 0));
    if (sortMode === "title") items.sort((a,b) => a.title.localeCompare(b.title,"sw"));
    return items;
  },[filtered,sortMode]);
  useEffect(() => {
    if (!orderedBooks.length) { setActiveIndex(0); return; }
    setActiveIndex(index => Math.min(index, orderedBooks.length - 1));
  }, [orderedBooks.length]);
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (login) return;
      if (event.key === "ArrowRight") setActiveIndex(index => orderedBooks.length ? (index + 1) % orderedBooks.length : 0);
      if (event.key === "ArrowLeft") setActiveIndex(index => orderedBooks.length ? (index - 1 + orderedBooks.length) % orderedBooks.length : 0);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [orderedBooks.length, login]);
  const activeBook = orderedBooks[activeIndex] || orderedBooks[0];
  const previousBook = orderedBooks.length > 1 ? orderedBooks[(activeIndex - 1 + orderedBooks.length) % orderedBooks.length] : null;
  const nextBook = orderedBooks.length > 1 ? orderedBooks[(activeIndex + 1) % orderedBooks.length] : null;
  return <main className="mb3d-store">
    <header className="mb3d-header">
      <a href="/" className="mb3d-brand" aria-label="MaarifaBooks nyumbani">
        <span className="mb3d-brand-mark"><BookOpen size={24}/></span>
        <span>Maarifa<span>Books</span><small>SOMA · JIFUNZE · ENDELEA</small></span>
      </a>
      <label className="mb3d-search"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tafuta kitabu, mwandishi au muuzaji..." aria-label="Tafuta vitabu"/>{query&&<button type="button" onClick={()=>setQuery("")} aria-label="Futa utafutaji"><X size={16}/></button>}</label>
      <nav className="mb3d-nav" aria-label="Menyu kuu"><a href="#mb3d-shelf">Katalogi</a><a href="/akaunti">Maktaba yangu</a><a href="/dashboard">Uza kitabu</a></nav>
      <button className="mb3d-account" onClick={openAccount}><UserRound size={17}/><span>{authenticatedRole?"Akaunti":"Ingia / Jisajili"}</span></button>
    </header>

    <section className="mb3d-bookish-home">
      <div className="mb3d-bookish-stage">
        <div className="mb3d-bookish-topline">
          <span>MAKTABA YA KIDIJITALI</span>
          <span>{liveBooks.length.toString().padStart(2,"0")} VITABU · LUMBWA DIGITAL</span>
        </div>
        {booksLoading ? <div className="mb3d-bookish-loading">Inaandaa rafu ya vitabu...</div> : !activeBook ? <div className="mb3d-bookish-empty"><BookOpen size={34}/><strong>Bado hakuna vitabu vilivyochapishwa</strong><span>Vitabu vitaonekana hapa baada ya kuidhinishwa.</span></div> : <>
          <div className="mb3d-bookish-carousel" aria-label="Rafu ya vitabu">
            {previousBook && <button type="button" className="mb3d-bookish-side mb3d-bookish-left" onClick={() => setActiveIndex(index => (index - 1 + orderedBooks.length) % orderedBooks.length)} aria-label={"Kitabu kilichotangulia: " + previousBook.title}>
              <BookCover book={previousBook}/>
            </button>}
            <a className="mb3d-bookish-center" href={activeBook.url} aria-label={"Fungua " + activeBook.title}>
              <BookCover book={activeBook} priority/>
            </a>
            {nextBook && <button type="button" className="mb3d-bookish-side mb3d-bookish-right" onClick={() => setActiveIndex(index => (index + 1) % orderedBooks.length)} aria-label={"Kitabu kinachofuata: " + nextBook.title}>
              <BookCover book={nextBook}/>
            </button>}
          </div>
          <div className="mb3d-bookish-plank"><span/></div>
          <div className="mb3d-bookish-focus">
            <div className="mb3d-bookish-focus-copy">
              <div className="mb3d-bookish-meta"><span>{activeBook.category}</span><i>•</i><span>{activeBook.author}</span></div>
              <h1>{activeBook.title}</h1>
              <p>{activeBook.author}</p>
            </div>
            <div className="mb3d-bookish-action">
              <strong className={activeBook.price === "Bure" ? "is-free" : ""}>{activeBook.price}</strong>
              <a href={activeBook.url}>Tazama <ArrowRight size={16}/></a>
            </div>
          </div>
          <div className="mb3d-bookish-bottom">
            <span>VITABU {String(activeIndex + 1).padStart(2,"0")} / {String(orderedBooks.length).padStart(2,"0")}</span>
            <div className="mb3d-bookish-arrows">
              <button type="button" onClick={() => setActiveIndex(index => (index - 1 + orderedBooks.length) % orderedBooks.length)} aria-label="Kitabu kilichotangulia">←</button>
              <button type="button" onClick={() => setActiveIndex(index => (index + 1) % orderedBooks.length)} aria-label="Kitabu kinachofuata">→</button>
            </div>
          </div>
        </>}
      </div>

      <section className="mb3d-bookish-catalog" id="mb3d-shelf">
        <div className="mb3d-bookish-catalog-head"><div><span>GUNDUA VITABU</span><h2>Katalogi ya MaarifaBooks</h2></div><span>{orderedBooks.length} vitabu</span></div>
        <div className="mb3d-bookish-tools">
          <label className="mb3d-search"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tafuta kitabu, mwandishi au muuzaji..." aria-label="Tafuta vitabu"/>{query&&<button type="button" onClick={()=>setQuery("")} aria-label="Futa utafutaji"><X size={16}/></button>}</label>
          <label className="mb3d-sort">Panga:
            <select value={sortMode} onChange={e=>setSortMode(e.target.value)}>
              <option value="featured">Chaguo</option><option value="newest">Vipya</option><option value="price-asc">Bei chini–juu</option><option value="title">A–Z</option>
            </select>
          </label>
        </div>
        <div className="mb3d-categories">{categories.map(item=><button key={item} className={category===item?"active":""} onClick={()=>{setCategory(item);setActiveIndex(0);}}>{item}</button>)}</div>
        <div className="mb3d-bookish-grid">
          {orderedBooks.map((book,index)=><button type="button" className="mb3d-bookish-grid-card" key={book.id} onClick={()=>{setActiveIndex(index);window.scrollTo({top:0,behavior:"smooth"});}}>
            <div className="mb3d-bookish-grid-cover"><BookCover book={book} priority={index<4}/></div>
            <span>{book.category}</span><strong>{book.title}</strong><small>{book.author}</small><b className={book.price==="Bure"?"is-free":""}>{book.price}</b>
          </button>)}
        </div>
      </section>
      <section className="mb3d-seller-callout"><div><span>UNA KITABU CHA KUSHIRIKI?</span><h2>Weka kitabu chako kwenye rafu.</h2><p>Jiunge kama muuzaji, pakia kitabu chako na uanze kuwafikia wasomaji.</p></div><button onClick={openAccount}>Anza kuuza <ArrowRight size={17}/></button></section>
    </section>
    <footer className="mb3d-footer"><a href="/" className="mb3d-footer-brand">Maarifa<span>Books</span></a><span>Soma · Jifunze · Endelea</span><small>MaarifaBooks by <a href="https://lumbwadigital.vercel.app" target="_blank" rel="noreferrer">Lumbwa Digital</a></small></footer>
    {login&&<div className="modal-backdrop" onClick={()=>setLogin(false)}><div className="modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setLogin(false)}><X/></button><div className="modal-icon"><UserRound/></div><h2>{authMode==="choice"?"Karibu MaarifaBooks":authMode==="customer"?"Jihudumie":authMode==="customer-verify"?"Thibitisha namba yako":authMode==="seller-register"?"Usajili wa muuzaji":"Ingia kama muuzaji"}</h2><p>{authMode==="choice"?"Chagua huduma unayotaka kuendelea nayo.":authMode==="customer"?"Ingiza namba yako ya simu upokee OTP.":authMode==="customer-verify"?"Ingiza msimbo wa tarakimu sita uliotumwa kwa SMS.":authMode==="seller-register"?"Fungua akaunti ya muuzaji. Akaunti itakaguliwa kabla ya kuanza kuuza.":"Tumia barua pepe na nenosiri la akaunti yako."}</p>{authMode==="choice"?<><button className="modal-choice" onClick={()=>{setAuthMode("customer");setAuthMessage("");setAuthPhone("");setAuthCode("");}}>Jihudumie kwa simu <ArrowRight size={16}/></button><button className="modal-choice" onClick={()=>{setAuthMode("seller-login");setAuthMessage("");}}>Ingia kama muuzaji <ArrowRight size={16}/></button><button className="modal-choice secondary-choice" onClick={()=>{setAuthMode("seller-register");setAuthMessage("");setAuthPhone("");setAuthName("");setAuthEmail("");setAuthPassword("");setShowAuthPassword(false);}}>Jisajili kama muuzaji <ArrowRight size={16}/></button><small>Wasimamizi wanaingia kupitia ukurasa maalum wa usimamizi.</small></>:<form className="auth-form" onSubmit={submitAuth}>{(authMode==="customer-verify"||authMode==="seller-register")&&<label>Jina kamili<input value={authName} onChange={e=>setAuthName(e.target.value)} required minLength={2} autoComplete="name"/></label>}{(authMode==="customer"||authMode==="customer-verify"||authMode==="seller-register")&&<label>Namba ya simu<input value={authPhone} onChange={e=>setAuthPhone(e.target.value)} required inputMode="tel" placeholder="0712345678 au +255712345678" maxLength={20} autoComplete="tel"/></label>}{(authMode==="seller-login"||authMode==="seller-register")&&<label>Barua pepe<input type="email" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} required autoComplete="email"/></label>}{(authMode==="seller-login"||authMode==="seller-register")&&<label>Nenosiri<div className="password-field"><input type={showAuthPassword?"text":"password"} value={authPassword} onChange={e=>setAuthPassword(e.target.value)} required minLength={authMode==="seller-register"?8:1} autoComplete={authMode==="seller-login"?"current-password":"new-password"}/><button className="password-visibility-toggle" type="button" onClick={()=>setShowAuthPassword(v=>!v)} aria-label={showAuthPassword?"Ficha nenosiri":"Onyesha nenosiri"}>{showAuthPassword?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label>}{authMode==="customer-verify"&&<label>Msimbo wa OTP<input value={authCode} onChange={e=>setAuthCode(e.target.value)} required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="000000"/></label>}{authMessage&&<p className="auth-message" role="status">{authMessage}</p>}<button className="modal-choice auth-submit" type="submit" disabled={authBusy}>{authBusy?"Tafadhali subiri...":authMode==="customer"?"Tuma OTP":authMode==="customer-verify"?"Thibitisha na uingie":authMode==="seller-register"?"Tuma ombi la usajili":"Ingia"} <ArrowRight size={16}/></button><button className="auth-back" type="button" onClick={()=>{setAuthMode("choice");setAuthMessage("");setAuthCode("");}}>Rudi nyuma</button></form>}</div></div>}
  </main>;
}