"use client";

import { useState } from "react";
import Link from "next/link";
import { AuthForms } from "@/components/auth-forms";
import { CustomerPhoneAuth } from "@/components/customer-phone-auth";
import { useLanguage } from "@/components/language-provider";

type AuthTab = "otp" | "signup" | "login";

export function AuthModal({ error, success, next, initialTab = "signup" }: {
  error?: string;
  success?: string;
  next?: string;
  initialTab?: AuthTab;
}) {
  const { en } = useLanguage();
  const [tab, setTab] = useState<AuthTab>(initialTab);

  const tabs: { id: AuthTab; sw: string; en: string }[] = [
    { id: "otp", sw: "Jihudumie (OTP)", en: "Self-service (OTP)" },
    { id: "signup", sw: "Sina akaunti", en: "I don't have an account" },
    { id: "login", sw: "Nina akaunti", en: "I have an account" },
  ];

  return (
    <main className="auth-screen">
      <div className="auth-backdrop" aria-hidden="true" />
      <section className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <Link className="auth-close" href="/" aria-label={en ? "Close" : "Funga"}>×</Link>
        <p className="auth-eyebrow">{en ? "WELCOME TO MAARIFABOOKS" : "KARIBU MAARIFABOOKS"}</p>
        <h1 id="auth-title">{tab === "login" ? (en ? "Welcome back" : "Karibu tena") : tab === "otp" ? (en ? "Customer self-service" : "Jihudumie") : (en ? "Create a new account" : "Fungua akaunti mpya")}</h1>
        <p className="auth-description">
          {tab === "login"
            ? (en ? "Already have an account? Enter your email and password to continue." : "Tayari una akaunti? Weka barua pepe na nenosiri lako ili kuendelea.")
            : tab === "otp"
              ? (en ? "Access your customer services using your phone number." : "Fikia huduma za mteja kwa kutumia namba yako ya simu.")
              : (en ? "Are you a seller? Sign in or register first to request a seller store." : "Wewe ni muuzaji? Ingia au jisajili kwanza ili kuomba duka la muuzaji.")}
        </p>

        <div className="auth-tabs" role="tablist" aria-label={en ? "Account options" : "Chaguo za akaunti"}>
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={tab === item.id ? "auth-tab active" : "auth-tab"}
              onClick={() => setTab(item.id)}
            >
              {en ? item.en : item.sw}
            </button>
          ))}
        </div>

        <div className="auth-tab-content">
          {tab === "otp" ? (
            <CustomerPhoneAuth next={next || "/dashboard/jihudumie"} hideModeSelect />
          ) : (
            <AuthForms
              key={tab}
              error={error}
              success={success}
              next={next}
              initialMode={tab}
              showModeToggle={false}
            />
          )}
        </div>
      </section>
    </main>
  );
}
