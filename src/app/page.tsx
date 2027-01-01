"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, Menu, ShoppingBag, UserRound, ChevronDown, ArrowRight, BookOpen, Star, Heart, X, Globe2, Headphones, ShieldCheck, Truck, BookMarked, Eye, EyeOff, BriefcaseBusiness, Cpu, GraduationCap, Palette } from "lucide-react";

const books: never[] = [];
const defaultCategories = ["Zote"];

function BookCover({book,priority=false}:{book:{cover:string;mark:string;author:string;coverUrl?:string|null};priority?:boolean}) {
  return <div className="book-scene"><div className="book" style={{background:book.coverUrl?"transparent":book.cover}}>{book.coverUrl ? <img className="book-cover-image" src={book.coverUrl} alt={book.mark} loading={priority?"eager":"lazy"} decoding="async" fetchPriority={priority?"high":"auto"} onLoad={event=>event.currentTarget.classList.add("loaded")} onError={event=>event.currentTarget.classList.add("loaded")}/> : <><div className="book-shine"/><div className="book-brand">MAARIFA<span>BOOKS</span></div><div className="book-title">{book.mark}</div><div className="book-rule"/><div className="book-author">{book.author}</div><div className="book-bottom">SOMA · JIFUNZE · ENDELEA</div></>}</div></div>;
}

export default function Home() {
  const [query,setQuery] = useState("");
  const [authorSearch,setAuthorSearch] = useState("");
  const [titleSearch,setTitleSearch] = useState("");
  const [keywordSearch,setKeywordSearch] = useState("");
  const [category,setCategory] = useState("Zote");
  const [categories,setCategories] = useState<string[]>(defaultCategories);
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
    fetch("/api/books/categories").then(response => response.ok ? response.json() : Promise.reject()).then(data => {
      if (active && Array.isArray(data.categories)) setCategories(["Zote", ...data.categories.filter((item:string) => item && item !== "Zote")]);
    }).catch(() => {});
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
  useEffect(() => {
    if (orderedBooks.length < 2 || login) return;
    const timer = window.setInterval(() => setActiveIndex(index => (index + 1) % orderedBooks.length), 6500);
    return () => window.clearInterval(timer);
  }, [orderedBooks.length, login]);
  const activeBook = orderedBooks[activeIndex] || orderedBooks[0];
  const previousBook = orderedBooks.length > 1 ? orderedBooks[(activeIndex - 1 + orderedBooks.length) % orderedBooks.length] : null;
  const nextBook = orderedBooks.length > 1 ? orderedBooks[(activeIndex + 1) % orderedBooks.length] : null;
  return <main className="mb3d-store ubuy-home">
    <div className="ub-promo"><span>Vitabu vya Kiswahili • Maarifa ya kukuza maisha</span><a href="#ub-popular">Vitabu vipya <ArrowRight size={14}/></a></div>
    <header className="ub-header">
      <button className="ub-menu-button" type="button" onClick={()=>setMenu(v=>!v)} aria-label="Fungua menyu"><Menu size={25}/></button>
      <a href="/" className="ub-brand" aria-label="MaarifaBooks nyumbani"><span className="ub-brand-symbol"><BookOpen size={25}/></span><span>Maarifa<span>Books</span></span></a>
      <nav className="ub-desktop-nav"><a href="#ub-popular">Vitabu</a><a href="/akaunti">Maktaba Yangu</a><a href="#ub-books">Katalogi</a><a href="/dashboard">Uza Kitabu</a></nav>
      <div className="ub-header-actions">
        <span className="ub-delivery"><Truck size={21}/> <b>TZ</b></span>
        <span className="ub-language"><Globe2 size={22}/> SW</span>
        <button type="button" className="ub-icon-button" onClick={openAccount} aria-label="Akaunti"><UserRound size={22}/></button>
        <button type="button" className="ub-icon-button ub-cart" onClick={openAccount} aria-label="Akaunti na vitabu"><ShoppingBag size={22}/></button>
      </div>
    </header>
    {menu&&<div className="ub-menu-panel"><a href="#ub-popular" onClick={()=>setMenu(false)}>Vitabu vyote</a><a href="/akaunti">Maktaba yangu</a><a href="/dashboard">Uza kitabu</a><button onClick={()=>{setMenu(false);openAccount();}}>Ingia / Jisajili</button></div>}
    <div className="ub-search-wrap">
      <label className="ub-search"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tafuta vitabu, waandishi au mada..." aria-label="Tafuta vitabu"/><select aria-label="Kategoria" value={category} onChange={e=>{setCategory(e.target.value);setActiveIndex(0);}}>{categories.map(item=><option key={item} value={item}>{item==="Zote"?"Kategoria zote":item}</option>)}</select><button type="button" aria-label="Tafuta"><Search size={22}/></button></label>
    </div>
    <section className="ub-hero">
      <div className="ub-hero-books">
        {booksLoading?<div className="ub-loading">Inaandaa vitabu...</div>:!activeBook?<div className="ub-empty">Vitabu vitaonekana hapa baada ya kuchapishwa.</div>:<>
          {previousBook&&<button type="button" className="ub-hero-book ub-left-book" onClick={()=>setActiveIndex(i=>(i-1+orderedBooks.length)%orderedBooks.length)} aria-label="Kitabu kilichotangulia"><BookCover book={previousBook}/></button>}
          <a href={activeBook.url} className="ub-hero-book ub-main-book" aria-label={"Tazama "+activeBook.title}><BookCover book={activeBook} priority/></a>
          {nextBook&&<button type="button" className="ub-hero-book ub-right-book" onClick={()=>setActiveIndex(i=>(i+1)%orderedBooks.length)} aria-label="Kitabu kinachofuata"><BookCover book={nextBook}/></button>}
          <div className="ub-carousel-dots">{orderedBooks.slice(0,7).map((book,i)=><button key={book.id} className={i===activeIndex?"active":""} onClick={()=>setActiveIndex(i)} aria-label={"Chagua "+book.title}/>)}</div>
        </>}
      </div>
      <div className="ub-hero-copy"><h1>Kitabu kizuri, maarifa mapya.</h1><p>Pata vitabu vizuri vya kusoma, jifunze na kuongeza maarifa kila siku.</p><strong>Soma · Jifunze · Endelea</strong><a href="#ub-popular" className="ub-hero-cta">Fungua Maktaba</a></div>
    </section>
    <section className="ub-content" id="ub-popular">
      <h2>Nunua Vitabu Mtandaoni Tanzania</h2>
      <section className="ub-popular"><div className="ub-section-title"><h3>Vitabu vipya na vinavyopendwa</h3><a href="#ub-books">Tazama vyote <ArrowRight size={15}/></a></div>
        <div className="ub-category-list">{categories.filter(x=>x!=="Zote").map(item=><button key={item} className={category===item?"active":""} onClick={()=>{setCategory(item);setActiveIndex(0);}}>{item}</button>)}</div>
      </section>
      <section className="ub-books-section" id="ub-books"><div className="ub-section-title"><h3>{category==="Zote"?"Vitabu vinavyopendekezwa":category}</h3><label>Panga <select value={sortMode} onChange={e=>setSortMode(e.target.value)}><option value="featured">Vilivyochaguliwa</option><option value="newest">Vipya kwanza</option><option value="price-asc">Bei chini–juu</option><option value="title">Jina A–Z</option></select></label></div>
        {booksLoading?<div className="ub-loading-grid"><i/><i/><i/><i/></div>:orderedBooks.length===0?<div className="ub-no-books">Hakuna vitabu vilivyopatikana. Badili utafutaji au kategoria.</div>:<div className="ub-book-grid">{orderedBooks.map((book,index)=><a href={book.url} className="ub-book-product" key={book.id}><div className="ub-product-cover"><BookCover book={book} priority={index<4}/><span className={book.price==="Bure"?"ub-free":"ub-paid"}>{book.price==="Bure"?"BURE":book.price}</span></div><small>{book.category}</small><strong>{book.title}</strong><span>{book.author}</span><b>{book.price==="Bure"?"Soma bure":book.price}</b></a>)}</div>}
      </section>
      <section className="ub-seller"><div><span>UNA KITABU CHA KUSHIRIKI?</span><h2>Wafikie wasomaji kupitia MaarifaBooks.</h2><p>Jiunge kama muuzaji na weka kitabu chako kwenye rafu ya kidijitali.</p></div><button onClick={openAccount}>Uza Kitabu <ArrowRight size={17}/></button></section>
    </section>
    <footer className="ub-footer"><a href="/">MaarifaBooks</a><span>Soma · Jifunze · Endelea</span><small>Sehemu ya Lumbwa Digital</small></footer>
    {login&&<div className="modal-backdrop" onClick={()=>setLogin(false)}><div className="modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setLogin(false)}><X/></button><div className="modal-icon"><UserRound/></div><h2>{authMode==="choice"?"Karibu MaarifaBooks":authMode==="customer"?"Jihudumie":authMode==="customer-verify"?"Thibitisha namba yako":authMode==="seller-register"?"Usajili wa muuzaji":"Ingia kama muuzaji"}</h2><p>{authMode==="choice"?"Chagua huduma unayotaka kuendelea nayo.":authMode==="customer"?"Ingiza namba yako ya simu upokee OTP.":authMode==="customer-verify"?"Ingiza msimbo wa tarakimu sita uliotumwa kwa SMS.":authMode==="seller-register"?"Fungua akaunti ya muuzaji. Akaunti itakaguliwa kabla ya kuanza kuuza.":"Tumia barua pepe na nenosiri la akaunti yako."}</p>{authMode==="choice"?<><button className="modal-choice" onClick={()=>{setAuthMode("customer");setAuthMessage("");setAuthPhone("");setAuthCode("");}}>Jihudumie kwa simu <ArrowRight size={16}/></button><button className="modal-choice" onClick={()=>{setAuthMode("seller-login");setAuthMessage("");}}>Ingia kama muuzaji <ArrowRight size={16}/></button><button className="modal-choice secondary-choice" onClick={()=>{setAuthMode("seller-register");setAuthMessage("");setAuthPhone("");setAuthName("");setAuthEmail("");setAuthPassword("");setShowAuthPassword(false);}}>Jisajili kama muuzaji <ArrowRight size={16}/></button><small>Wasimamizi wanaingia kupitia ukurasa maalum wa usimamizi.</small></>:<form className="auth-form" onSubmit={submitAuth}>{(authMode==="customer-verify"||authMode==="seller-register")&&<label>Jina kamili<input value={authName} onChange={e=>setAuthName(e.target.value)} required minLength={2} autoComplete="name"/></label>}{(authMode==="customer"||authMode==="customer-verify"||authMode==="seller-register")&&<label>Namba ya simu<input value={authPhone} onChange={e=>setAuthPhone(e.target.value)} required inputMode="tel" placeholder="0712345678 au +255712345678" maxLength={20} autoComplete="tel"/></label>}{(authMode==="seller-login"||authMode==="seller-register")&&<label>Barua pepe<input type="email" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} required autoComplete="email"/></label>}{(authMode==="seller-login"||authMode==="seller-register")&&<label>Nenosiri<div className="password-field"><input type={showAuthPassword?"text":"password"} value={authPassword} onChange={e=>setAuthPassword(e.target.value)} required minLength={authMode==="seller-register"?8:1} autoComplete={authMode==="seller-login"?"current-password":"new-password"}/><button className="password-visibility-toggle" type="button" onClick={()=>setShowAuthPassword(v=>!v)} aria-label={showAuthPassword?"Ficha nenosiri":"Onyesha nenosiri"}>{showAuthPassword?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label>}{authMode==="seller-login"&&<a className="seller-forgot-password" href="/muuzaji/forgot-password">Umesahau nenosiri?</a>}{authMode==="customer-verify"&&<label>Msimbo wa OTP<input value={authCode} onChange={e=>setAuthCode(e.target.value)} required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="000000"/></label>}{authMessage&&<p className="auth-message" role="status">{authMessage}</p>}<button className="modal-choice auth-submit" type="submit" disabled={authBusy}>{authBusy?"Tafadhali subiri...":authMode==="customer"?"Tuma OTP":authMode==="customer-verify"?"Thibitisha na uingie":authMode==="seller-register"?"Tuma ombi la usajili":"Ingia"} <ArrowRight size={16}/></button><button className="auth-back" type="button" onClick={()=>{setAuthMode("choice");setAuthMessage("");setAuthCode("");}}>Rudi nyuma</button></form>}</div></div>}
  </main>;
}