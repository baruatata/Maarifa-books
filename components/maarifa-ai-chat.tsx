"use client";

import { FormEvent, ReactNode, useMemo, useRef, useState } from "react";
import { MaarifaAISellerUpload } from "@/components/maarifa-ai-seller-upload";

type BookResult = { id: string; title: string; author_name: string | null; description: string | null; language: string; format: string; price_tzs: number; category: string | null; cover_url: string | null; url: string };
type ChatMessage = { role: "user" | "model"; text: string; books?: BookResult[] };

const suggestions = [
  { sw: "Ninawezaje kununua kitabu?", en: "How do I buy a book?" },
  { sw: "Ninaombaje coupon?", en: "How do I request a coupon?" },
  { sw: "Ninawezaje kuwa muuzaji?", en: "How can I become a seller?" },
];

function renderInline(text: string, keyPrefix: string) {
  return text.split(/(\*\*[^*]+\*\*|<https?:\/\/[^>]+>|https?:\/\/[^\s<>]+)/g).filter(Boolean).map((part, index) => {
    const cleanUrl = part.startsWith("<") && part.endsWith(">") ? part.slice(1, -1) : part;
    if (/^https?:\/\//.test(cleanUrl)) {
      return <a key={keyPrefix + "-" + index} href={cleanUrl} target="_blank" rel="noopener noreferrer">{cleanUrl}</a>;
    }
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={keyPrefix + "-" + index}>{part.slice(2, -2)}</strong>;
    }
    return <span key={keyPrefix + "-" + index}>{part}</span>;
  });
}

function renderAssistantText(text: string) {
  const lines = text.replace(/\r/g, "").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) { i++; continue; }
    if (/^---+$/.test(line) || /^\*\*\*+$/.test(line)) {
      blocks.push(<hr key={"hr-" + i} />);
      i++;
      continue;
    }
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      blocks.push(<strong className="mai-response-heading" key={"h-" + i}>{renderInline(heading[2], "h-" + i)}</strong>);
      i++;
      continue;
    }
    if (/^\|/.test(line) && i + 1 < lines.length && /^\|?\s*:?-{2,}/.test(lines[i + 1].trim())) {
      const rows: string[][] = [];
      while (i < lines.length && /^\|/.test(lines[i].trim())) {
        const cells = lines[i].trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map(cell => cell.trim());
        if (!cells.every(cell => /^:?-{2,}:?$/.test(cell))) rows.push(cells);
        i++;
      }
      blocks.push(<div className="mai-response-table" key={"table-" + i}>{rows.map((row, ri) => <div className="mai-response-table-row" key={ri}>{row.map((cell, ci) => <span key={ci}>{renderInline(cell, "t-" + ri + "-" + ci)}</span>)}</div>)}</div>);
      continue;
    }
    if (/^[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*]\s+/, ""));
      blocks.push(<ul key={"ul-" + i}>{items.map((item, index) => <li key={index}>{renderInline(item, "ul-" + i + "-" + index)}</li>)}</ul>);
      continue;
    }
    if (/^\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+[.)]\s+/, ""));
      blocks.push(<ol key={"ol-" + i}>{items.map((item, index) => <li key={index}>{renderInline(item, "ol-" + i + "-" + index)}</li>)}</ol>);
      continue;
    }
    const paragraph = [lines[i++]];
    while (i < lines.length && lines[i].trim() && !/^(#{1,3}\s+|---+$|\*\*\*+$|[-*]\s+|\d+[.)]\s+|\|)/.test(lines[i].trim())) paragraph.push(lines[i++]);
    blocks.push(<p key={"p-" + i}>{paragraph.map((part, index) => <span key={index}>{renderInline(part, "p-" + i + "-" + index)}{index < paragraph.length - 1 ? " " : ""}</span>)}</p>);
  }
  return <div className="mai-response">{blocks}</div>;
}

export function MaarifaAIChat() {
  const [selectedLanguage, setSelectedLanguage] = useState<"sw" | "en" | null>(null);
  const en = selectedLanguage === "en";
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sellerUploadOpen, setSellerUploadOpen] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const greeting = useMemo(
    () => en
      ? "Welcome to MaarifaBooks! I’m your customer-care assistant. I can help you find books, check real prices and samples, understand purchases and coupons, or apply to sell your books. How may I help you today?"
      : "Karibu MaarifaBooks! Mimi ni msaidizi wako wa huduma kwa wateja. Naweza kukusaidia kutafuta vitabu, kuona bei na sampuli halisi, kuelewa ununuzi na coupon, au kujiunga kama muuzaji. Nikusaidie nini leo?",
    [en]
  );

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || loading) return;
    const uploadIntent = /(?:nataka|ningependa|naomba)\\s+(?:kuweka|kupakia|kuwasilisha)\\s+(?:kitabu|kitabu\\s+kipya)|(?:upload|submit)\\s+(?:a\\s+)?book/i.test(text);
    if (uploadIntent) {
      setMessages((current) => [...current, { role: "user", text }, { role: "model", text: "Sawa. Nitakuongoza kuwasilisha kitabu. Hakikisha umeingia kwa akaunti ya muuzaji iliyoidhinishwa." }]);
      setSellerUploadOpen(true);
      setInput(""); setError("");
      return;
    }
    const nextMessages: ChatMessage[] = [...messages, { role: "user", text }];
    setMessages(nextMessages);
    setInput("");
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/maarifa-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages.slice(-10), language: en ? "en" : "sw" }),
      });
      const data = await response.json();
      if (!response.ok || typeof data.answer !== "string") {
        throw new Error(data.error || (en ? "The assistant is temporarily unavailable." : "Msaidizi hapatikani kwa sasa."));
      }
      setMessages((current) => [...current, { role: "model", text: data.answer, books: Array.isArray(data.books) ? data.books : undefined }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : (en ? "Please try again." : "Tafadhali jaribu tena."));
    } finally {
      setLoading(false);
      window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }), 50);
    }
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedLanguage) {
      const choice = input.trim();
      if (choice === "1") {
        setSelectedLanguage("sw");
        setMessages([{ role: "user", text: "1" }, { role: "model", text: "Karibu! Umechagua Kiswahili. " + "Mimi ni Maarifa AI, msaidizi wa huduma kwa wateja wa MaarifaBooks. Naweza kukusaidia nini leo?" }]);
        setInput("");
      } else if (choice === "2") {
        setSelectedLanguage("en");
        setMessages([{ role: "user", text: "2" }, { role: "model", text: "Welcome! You selected English. I’m Maarifa AI, the MaarifaBooks customer-care assistant. How can I help you today?" }]);
        setInput("");
      } else {
        setError("Tafadhali chagua 1 kwa Kiswahili au 2 kwa English.");
      }
      return;
    }
    void sendMessage(input);
  };

  const whatsappText = en
    ? "Hello MaarifaBooks, I need help from customer support."
    : "Habari MaarifaBooks, nahitaji msaada kutoka kwa huduma kwa wateja.";

  return (
    <div className="mai-root">
      {open && (
        <section className="mai-panel" aria-label={en ? "Maarifa AI chat" : "Mazungumzo na Maarifa AI"}>
          <header className="mai-header">
            <div className="mai-avatar" aria-hidden="true">📚</div>
            <div className="mai-heading">
              <strong>Maarifa AI</strong>
              <span><i /> {en ? "Digital assistant" : "Msaidizi wa kidijitali"}</span>
            </div>
            <button className="mai-close" type="button" onClick={() => setOpen(false)} aria-label={en ? "Close chat" : "Funga mazungumzo"}>×</button>
          </header>

          <div className="mai-messages" aria-live="polite">
            {!selectedLanguage ? (
              <div className="mai-bubble mai-bot">Karibu MaarifaBooks! Tafadhali chagua lugha unayotaka kutumia:\n1. Kiswahili\n2. English\nAndika 1 au 2 kisha tutaendelea na mazungumzo.</div>
            ) : messages.length === 0 ? (
              <div className="mai-bubble mai-bot">{greeting}</div>
            ) : null}
            {messages.map((message, index) => (
              <div key={index} className={message.role === "user" ? "mai-bubble mai-user" : "mai-bubble mai-bot"}>
                {message.role === "model" ? renderAssistantText(message.text) : message.text}
                {message.books && message.books.length > 0 && (
                  <div className="mai-book-list">
                    {message.books.map((book) => (
                      <a className="mai-book-card" href={book.url} key={book.id}>
                        {book.cover_url ? (
                          <img src={book.cover_url} alt={`Jalada la ${book.title}`} loading="lazy" />
                        ) : (
                          <div className="mai-book-placeholder">📚</div>
                        )}
                        <span className="mai-book-details">
                          <strong>{book.title}</strong>
                          <small>{book.author_name || (en ? "Author not specified" : "Mwandishi hajatajwa")}</small>\n                          {book.category && <small>{book.category} · {book.format.toUpperCase()}</small>}\n                          {book.description && <small>{book.description.length > 105 ? book.description.slice(0, 102) + "…" : book.description}</small>}
                          <b>{book.price_tzs > 0 ? "TSh " + new Intl.NumberFormat("sw-TZ").format(book.price_tzs) : (en ? "FREE" : "BURE")}</b>
                          <small>{en ? "Open book" : "Fungua kitabu"} ↗</small>
                        </span>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {loading && <div className="mai-bubble mai-bot mai-typing">{en ? "Thinking…" : "Nafikiri…"}</div>}
            {error && <div className="mai-error" role="alert">{error}</div>}
            {selectedLanguage && messages.length === 0 && (
              <div className="mai-suggestions">
                {suggestions.map((item) => (
                  <button key={item.sw} type="button" onClick={() => void sendMessage(en ? item.en : item.sw)}>
                    {en ? item.en : item.sw}
                  </button>
                ))}
              </div>
            )}
            {sellerUploadOpen && <MaarifaAISellerUpload onClose={() => setSellerUploadOpen(false)} onDone={() => { setMessages((current) => [...current, { role: "model", text: "Nimepokea taarifa zako. Kitabu kimewasilishwa kwa Admin kwa ukaguzi na hakitaonekana sokoni mpaka kiidhinishwe." }]); setSellerUploadOpen(false); }} />}
            <div ref={endRef} />
          </div>

          <form className="mai-form" onSubmit={submit}>
            <label className="mai-sr-only" htmlFor="maarifa-ai-message">{en ? "Your message" : "Ujumbe wako"}</label>
            <input
              id="maarifa-ai-message"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={!selectedLanguage ? "Andika 1 au 2 kuchagua lugha…" : en ? "Write your question…" : "Andika swali lako…"}
              maxLength={1200}
              disabled={loading}
              autoComplete="off"
              autoCorrect="on"
              enterKeyHint="send"
            />
            <button type="submit" disabled={loading || !input.trim()} aria-label={!selectedLanguage ? "Chagua lugha" : en ? "Send message" : "Tuma ujumbe"}>➤</button>
          </form>
          <a className="mai-whatsapp" href={`https://wa.me/255717001506?text=${encodeURIComponent(whatsappText)}`} target="_blank" rel="noopener noreferrer">
            {en ? "Need a person? Chat on WhatsApp" : "Unahitaji mhudumu? Tuandikie WhatsApp"} ↗
          </a>
          <p className="mai-disclaimer">
            {en ? "AI can make mistakes. Do not share passwords or OTPs." : "AI inaweza kukosea. Usitume nenosiri au OTP."}
          </p>
        </section>
      )}

      <button
        type="button"
        className="mai-launcher"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={open ? (en ? "Close Maarifa AI" : "Funga Maarifa AI") : (en ? "Ask Maarifa AI" : "Muulize Maarifa AI")}
      >
        {open ? <span aria-hidden="true">×</span> : <><span aria-hidden="true">✦</span><span>{en ? "Ask Maarifa AI" : "Muulize Maarifa AI"}</span></>}
      </button>

      <style jsx>{`
        .mai-root{position:fixed;right:18px;bottom:calc(86px + env(safe-area-inset-bottom));z-index:90;font-family:Ubuntu,Arial,sans-serif;color:#14213a}
        .mai-launcher{display:flex;align-items:center;justify-content:center;gap:9px;min-height:52px;padding:0 18px;border:1px solid #e3c27d;border-radius:999px;background:#12213b;color:#fff;font-size:14px;font-weight:800;box-shadow:0 8px 26px #0b152844;cursor:pointer}
        .mai-launcher span:first-child{color:#e7c783;font-size:19px}
        .mai-launcher[aria-expanded="true"]{visibility:hidden;pointer-events:none}
        .mai-panel{position:absolute;right:0;bottom:64px;display:flex;flex-direction:column;width:min(370px,calc(100vw - 28px));height:min(570px,calc(100dvh - 175px));min-height:360px;overflow:hidden;border:1px solid #dce1e9;border-radius:18px;background:#fff;box-shadow:0 18px 60px #09152d35}
        .mai-header{display:flex;align-items:center;gap:11px;padding:15px;background:#12213b;color:#fff}
        .mai-avatar{display:grid;place-items:center;width:42px;height:42px;border:1px solid #d7ad5a88;border-radius:50%;background:#ffffff12;font-size:21px}
        .mai-heading{display:grid;gap:4px;flex:1}
        .mai-heading strong{font-size:15px}
        .mai-heading span{display:flex;align-items:center;gap:6px;color:#d8dfeb;font-size:11px}
        .mai-heading i{width:7px;height:7px;border-radius:50%;background:#75d6a0}
        .mai-close{width:42px;height:42px;border:0;border-radius:50%;background:#ffffff14;color:#fff;font-size:27px;cursor:pointer}
        .mai-messages{display:flex;flex:1;flex-direction:column;gap:10px;overflow-y:auto;padding:15px;background:#f6f7fa}
        .mai-bubble{max-width:88%;padding:11px 13px;border-radius:14px;font-size:13px;line-height:1.55;white-space:normal;overflow-wrap:anywhere}.mai-response p{margin:0 0 8px}.mai-response p:last-child{margin-bottom:0}.mai-response-heading{display:block;margin:5px 0 7px;font-size:14px}.mai-response ul,.mai-response ol{margin:4px 0 9px;padding-left:20px}.mai-response li{margin:3px 0}.mai-response hr{border:0;border-top:1px solid #e5e8ef;margin:8px 0}.mai-response-table{max-width:100%;overflow-x:auto;margin:8px 0}.mai-response-table-row{display:flex;border-bottom:1px solid #e5e8ef}.mai-response-table-row:first-child{font-weight:800;background:#f6f7fa}.mai-response-table-row span{flex:1;min-width:72px;padding:6px;font-size:11px}
        .mai-bot{align-self:flex-start;border:1px solid #e5e8ef;border-bottom-left-radius:4px;background:#fff;color:#25324a}
        .mai-user{align-self:flex-end;border-bottom-right-radius:4px;background:#12213b;color:#fff}
        .mai-typing{color:#7b8494;font-style:italic}
        .mai-book-list{display:grid;gap:9px;margin-top:10px;width:100%}
        .mai-book-card{display:flex;gap:10px;align-items:stretch;padding:8px;border:1px solid #e3e7ee;border-radius:11px;background:#fff;color:#1b2940!important;text-decoration:none!important}
        .mai-book-card img,.mai-book-placeholder{width:66px;height:88px;flex:0 0 66px;object-fit:cover;border-radius:6px;background:#edf0f5}
        .mai-book-placeholder{display:grid;place-items:center;font-size:25px}
        .mai-book-details{display:flex;min-width:0;flex:1;flex-direction:column;gap:4px;justify-content:center}
        .mai-book-details strong{font-size:12px;line-height:1.35}
        .mai-book-details small{font-size:10px;color:#687386}
        .mai-book-details b{font-size:11px;color:#8a641e}
        .mai-upload{width:100%;padding:12px;border:1px solid #d9c18f;border-radius:12px;background:#fff;color:#25324a;font-size:12px}.mai-upload-head{display:flex;align-items:center;justify-content:space-between;gap:8px}.mai-upload-head button{border:0;background:transparent;color:#76551d;font-weight:800}.mai-upload>p{line-height:1.5}.mai-upload form{display:grid;gap:9px}.mai-upload label{display:grid;gap:5px;font-weight:700}.mai-upload input,.mai-upload select,.mai-upload textarea{width:100%;min-width:0;box-sizing:border-box;padding:9px;border:1px solid #dce1e9;border-radius:8px;background:#fff;color:#172033;font:inherit}.mai-upload input[type=file]{font-size:11px}.mai-upload-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}.mai-upload-hint{color:#687386;font-size:11px}.mai-upload-status{padding:8px;border-radius:8px;background:#eef8f1;color:#17613b}.mai-upload-error{padding:8px;border-radius:8px;background:#fff1f1;color:#9a3030}.mai-upload-submit{min-height:42px;padding:9px;border:0;border-radius:9px;background:#12213b;color:#fff;font-weight:800}.mai-upload-submit:disabled{opacity:.55}
        .mai-error{padding:9px 11px;border:1px solid #f1caca;border-radius:10px;background:#fff3f3;color:#9a3030;font-size:12px;line-height:1.5}
        .mai-suggestions{display:flex;flex-direction:column;align-items:flex-start;gap:7px;margin-top:2px}
        .mai-suggestions button{min-height:38px;padding:7px 11px;border:1px solid #d9c18f;border-radius:20px;background:#fff;color:#76551d;font-size:12px;text-align:left;cursor:pointer}
        .mai-form{display:flex;gap:8px;padding:11px;border-top:1px solid #e7e9ee;background:#fff}
        .mai-form input{flex:1;min-width:0;min-height:44px;padding:0 12px;border:1px solid #dce1e9;border-radius:10px;background:#fff;color:#172033;font-family:inherit;font-size:16px;line-height:1.3;appearance:none;-webkit-appearance:none}
        .mai-form input:focus{outline:2px solid #d7ad5a;outline-offset:1px}
        .mai-form button{width:46px;min-width:46px;min-height:44px;border:0;border-radius:10px;background:#d7ad5a;color:#12213b;font-size:20px;font-weight:900;cursor:pointer}
        .mai-form button:disabled{opacity:.45;cursor:not-allowed}
        .mai-whatsapp{display:block;padding:10px 12px;background:#fff;color:#16734b!important;font-size:12px;font-weight:800;text-align:center}
        .mai-disclaimer{margin:0;padding:0 10px 10px;background:#fff;color:#8790a0;font-size:10px;text-align:center}
        .mai-sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
        @media(max-width:480px){.mai-root{right:12px;bottom:calc(78px + env(safe-area-inset-bottom))}.mai-panel{right:0;bottom:62px;width:calc(100vw - 24px);height:min(570px,calc(100dvh - 145px))}.mai-launcher{min-height:50px;padding:0 15px};transform:translateX(-76px)}
        @media(prefers-reduced-motion:reduce){.mai-launcher,.mai-panel{scroll-behavior:auto}}
      `}</style>
    </div>
  );
}
