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

export function MaarifaAiWidget() {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<AgentMessage[]>([
    { role: "model", text: "Karibu MaarifaBooks! Mimi ni Maarifa AI. Naweza kukusaidia kupata vitabu, kuelewa malipo na coupon, au kujiunga kama muuzaji. Nikusaidie nini?" },
  ]);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, open, busy]);

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || busy) return;

    const nextMessages = [...messages, { role: "user" as const, text }];
    setMessages(nextMessages);
    setDraft("");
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

  return (
    <aside className="maarifa-ai-widget" aria-label="Maarifa AI msaidizi">
      {open && (
        <section className="maarifa-ai-panel" aria-label="Mazungumzo na Maarifa AI">
          <header className="maarifa-ai-panel-head">
            <span className="maarifa-ai-avatar" aria-hidden="true">M</span>
            <span className="maarifa-ai-head-copy"><strong>Maarifa AI</strong><small>Msaidizi wa MaarifaBooks</small></span>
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
                        <small>{book.author_name || "Mwandishi"} · {book.price_tzs > 0 ? `TSh ${new Intl.NumberFormat("sw-TZ").format(book.price_tzs)}` : "BURE"}</small>
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
            {busy && <div className="maarifa-ai-typing">Maarifa AI anaandika…</div>}
            <div ref={bottomRef} />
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
