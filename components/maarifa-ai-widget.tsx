"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import "./maarifa-ai-widget.css";

type AgentBook = {
  id: string;
  title: string;
  author_name: string | null;
  price_tzs: number;
  format: string;
  url: string;
};

type AgentMessage = {
  role: "user" | "model";
  text: string;
  books?: AgentBook[];
};

const greeting: AgentMessage = {
  role: "model",
  text: "Karibu MaarifaBooks! Mimi ni Maarifa AI, msaidizi rasmi wa jukwaa. Naweza kukusaidia kuchagua vitabu, kununua na kutumia coupon, kujiunga kama muuzaji, kusikiliza audiobook, kutumia akaunti, au kuwasilisha maoni na malalamiko kwa timu yetu. Nikusaidie nini?",
};

export function MaarifaAiWidget({ userId }: { userId: string | null }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedbackDraft, setFeedbackDraft] = useState("");
  const [feedbackBusy, setFeedbackBusy] = useState(false);
  const [feedbackSent, setFeedbackSent] = useState(false);
  const [feedbackHref, setFeedbackHref] = useState("/dashboard/jihudumie");
  const [ready, setReady] = useState(false);
  const [messages, setMessages] = useState<AgentMessage[]>([greeting]);
  const bottomRef = useRef<HTMLDivElement>(null);
  const storageKey = `maarifabooks-ai-chat:v1:${userId || "guest"}`;

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey) || (userId ? window.localStorage.getItem("maarifabooks-ai-chat:v1:guest") : null);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.messages) && parsed.messages.length) setMessages(parsed.messages.slice(-60));
        setFeedbackSent(parsed.feedbackSent === true);
        if (typeof parsed.feedbackHref === "string") setFeedbackHref(parsed.feedbackHref);
        if (userId && !window.localStorage.getItem(storageKey)) {
          window.localStorage.setItem(storageKey, saved);
          window.localStorage.removeItem("maarifabooks-ai-chat:v1:guest");
        }
      }
    } catch {
      // Keep the greeting if browser storage is unavailable or invalid.
    }
    setReady(true);
  }, [storageKey]);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify({
        messages: messages.slice(-60),
        feedbackSent,
        feedbackHref,
      }));
    } catch {
      // Chat remains usable when local storage is unavailable.
    }
  }, [messages, feedbackSent, feedbackHref, ready, storageKey]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, open, busy, feedbackBusy]);

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || busy) return;

    const nextMessages = [...messages, { role: "user" as const, text }];
    setMessages(nextMessages);
    setDraft("");
    setFeedbackSent(false);
    setBusy(true);

    try {
      const response = await fetch("/api/maarifa-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextMessages.slice(-10).map(({ role, text: messageText }) => ({ role, text: messageText })),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error || "Imeshindikana kupata jibu. Jaribu tena.");
      setMessages((current) => [...current, {
        role: "model",
        text: typeof data.answer === "string" ? data.answer : "Samahani, sijapata jibu kwa sasa.",
        books: Array.isArray(data.books) ? data.books : undefined,
      }]);
    } catch (error) {
      setMessages((current) => [...current, {
        role: "model",
        text: error instanceof Error ? error.message : "Muunganisho umekatika. Tafadhali jaribu tena.",
      }]);
    } finally {
      setBusy(false);
    }
  }

  async function sendToAdmin() {
    const customerFeedback = feedbackDraft.trim();
    if (!customerFeedback || feedbackBusy || feedbackSent) return;
    setFeedbackBusy(true);
    try {
      const response = await fetch("/api/maarifa-ai/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: customerFeedback }),
      });
      const data = await response.json();
      if (response.status === 401) {
        setMessages((current) => [...current, {
          role: "model",
          text: "Ili timu ya MaarifaBooks ipokee maoni yako na uweze kufuatilia jibu la Admin, tafadhali ingia kwenye akaunti yako kwanza.",
        }]);
        return;
      }
      if (!response.ok) throw new Error(data?.error || "Imeshindikana kutuma maoni. Jaribu tena.");
      setFeedbackSent(true);
      setFeedbackDraft("");
      setFeedbackHref(data.kind === "seller" ? "/dashboard/mawasiliano" : "/dashboard/jihudumie");
      setMessages((current) => [...current, {
        role: "model",
        text: data.kind === "seller"
          ? "Asante! Ujumbe wako umehifadhiwa na kutumwa kwa timu ya MaarifaBooks. Utaweza kuona majibu kupitia sehemu ya Mawasiliano kwenye dashibodi yako ya muuzaji."
          : `Asante! Ujumbe wako umepokelewa. Namba ya kumbukumbu ni ${data.reference_code}. Admin anaweza kujibu kupitia mfumo; ingia Jihudumie kufuatilia jibu.`,
      }]);
    } catch (error) {
      setMessages((current) => [...current, {
        role: "model",
        text: error instanceof Error ? error.message : "Imeshindikana kutuma maoni.",
      }]);
    } finally {
      setFeedbackBusy(false);
    }
  }

  const hasCustomerMessage = messages.some((message) => message.role === "user");

  return (
    <aside className="maarifa-ai-widget" aria-label="Maarifa AI msaidizi">
      {open && (
        <section className="maarifa-ai-panel" aria-label="Mazungumzo na Maarifa AI">
          <header className="maarifa-ai-panel-head">
            <span className="maarifa-ai-avatar" aria-hidden="true">M</span>
            <span className="maarifa-ai-head-copy"><strong>Maarifa AI</strong><small>Msaidizi rasmi wa MaarifaBooks</small></span>
            <button type="button" className="maarifa-ai-close" onClick={() => setOpen(false)} aria-label="Funga mazungumzo">×</button>
          </header>
          <div className="maarifa-ai-messages" aria-live="polite">
            {messages.map((message, index) => (
              <div className={message.role === "user" ? "maarifa-ai-message user" : "maarifa-ai-message assistant"} key={index}>
                <p>{message.text}</p>
                {message.books?.length ? (
                  <div className="maarifa-ai-books">
                    {message.books.map((book) => (
                      <Link href={book.url || `/kitabu/${book.id}`} key={book.id} onClick={() => setOpen(false)}>
                        <strong>{book.title}</strong>
                        <small>{book.author_name || "Mwandishi"} · {book.price_tzs > 0 ? `TSh ${new Intl.NumberFormat("sw-TZ").format(book.price_tzs)}` : "BURE"} · {book.format}</small>
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
            {busy && <div className="maarifa-ai-typing">Maarifa AI anaandika…</div>}
            {feedbackSent && <p className="maarifa-ai-support-link"><Link href={feedbackHref} onClick={() => setOpen(false)}>Fuatilia jibu la timu kwenye akaunti yako</Link></p>}
            <div ref={bottomRef} />
          </div>
          <div className="maarifa-ai-feedback">
            <label htmlFor="maarifa-ai-customer-feedback">Maoni yako kwa Admin</label>
            <textarea
              id="maarifa-ai-customer-feedback"
              value={feedbackDraft}
              onChange={(event) => setFeedbackDraft(event.target.value)}
              placeholder="Andika maoni au malalamiko yako hapa…"
              maxLength={4900}
              rows={3}
              disabled={feedbackBusy || feedbackSent}
            />
            <button type="button" onClick={sendToAdmin} disabled={!feedbackDraft.trim() || feedbackBusy || feedbackSent}>
              {feedbackBusy ? "Inatumwa…" : feedbackSent ? "Maoni yako yametumwa ✓" : "Tuma maoni yangu kwa Admin"}
            </button>
            {!userId && <small>Ingia ili kuhifadhi maoni na kufuatilia jibu. <Link href="/ingia?next=%2F">Ingia hapa</Link>.</small>}
            <small>Maoni yatakayotumwa ni yale uliyoandika kwenye kisanduku hiki, si majibu ya Maarifa AI.</small>
          </div>
          <form className="maarifa-ai-form" onSubmit={sendMessage}>
            <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Andika swali lako…" aria-label="Andika swali lako" maxLength={1200} disabled={busy} />
            <button type="submit" disabled={!draft.trim() || busy} aria-label="Tuma ujumbe">Tuma</button>
          </form>
        </section>
      )}
      <button type="button" className={open ? "maarifa-ai-launcher active" : "maarifa-ai-launcher"} onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        <span className="maarifa-ai-launcher-icon" aria-hidden="true">✦</span>
        <span><strong>Maarifa AI</strong><small>{open ? "Funga mazungumzo" : "Uliza swali hapa"}</small></span>
        <span className="maarifa-ai-launcher-state" aria-hidden="true">{open ? "−" : "●"}</span>
      </button>
    </aside>
  );
}
