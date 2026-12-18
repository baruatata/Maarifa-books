"use client";

import Link from "next/link";
import { CustomerPhoneAuth } from "@/components/customer-phone-auth";
import { useLanguage } from "@/components/language-provider";

export function AuthModal({ error, success, next }: {
  error?: string;
  success?: string;
  next?: string;
}) {
  const { en } = useLanguage();

  return (
    <main className="auth-screen">
      <div className="auth-backdrop" aria-hidden="true" />
      <section className="auth-modal" role="region" aria-labelledby="auth-title">
        <Link className="auth-close" href="/" aria-label={en ? "Close" : "Funga"}>×</Link>
        <p className="auth-eyebrow">MAARIFABOOKS</p>
        <h1 id="auth-title">{en ? "Customer account" : "Akaunti ya mteja"}</h1>
        <p className="auth-description">
          {en
            ? "Create an account or sign in with your Tanzanian phone number. No email or password is required."
            : "Fungua akaunti au ingia kwa namba yako ya simu. Huhitaji barua pepe wala nenosiri."}
        </p>
        {error && <p className="message" role="alert">{error}</p>}
        {success && <p className="notice" role="status">{success}</p>}
        <CustomerPhoneAuth next={next || "/dashboard/jihudumie"} />
        <div className="panel" style={{ marginTop: 16, padding: 16 }}>
          <h2 style={{ marginTop: 0 }}>{en ? "Are you a seller?" : "Wewe ni muuzaji?"}</h2>
          <p className="muted">{en ? "Sellers use a separate email and password account." : "Wauzaji wana akaunti tofauti ya email na nenosiri."}</p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Link className="btn" href="/muuzaji/ingia">{en ? "Seller login" : "Ingia kama muuzaji"}</Link>
            <Link className="btn btn-outline" href="/muuzaji/jiunge">{en ? "Seller registration" : "Jisajili kama muuzaji"}</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
