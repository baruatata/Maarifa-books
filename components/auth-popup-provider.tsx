"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { CustomerPhoneAuth } from "@/components/customer-phone-auth";
import { useLanguage } from "@/components/language-provider";

type AuthMode = "signup" | "login";
type PopupContextValue = { openAuth: (mode: AuthMode, title?: "jihudumie" | "signup" | "login") => void };
const AuthPopupContext = createContext<PopupContextValue | null>(null);

export function useAuthPopup() {
  const value = useContext(AuthPopupContext);
  if (!value) throw new Error("useAuthPopup must be used inside AuthPopupProvider");
  return value;
}

export function AuthPopupButton({ mode, title, children, className, style }: {
  mode: AuthMode; title?: "jihudumie" | "signup" | "login"; children: ReactNode;
  className?: string; style?: React.CSSProperties;
}) {
  const { openAuth } = useAuthPopup();
  return <button type="button" className={className} style={style} onClick={() => openAuth(mode, title)}>{children}</button>;
}

export function AuthPopupProvider({ children }: { children: ReactNode }) {
  const { en } = useLanguage();
  const [mode, setMode] = useState<AuthMode>("signup");
  const [title, setTitle] = useState<"jihudumie" | "signup" | "login">("jihudumie");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  function openAuth(nextMode: AuthMode, nextTitle: "jihudumie" | "signup" | "login" = nextMode) {
    setMode(nextMode);
    setTitle(nextTitle);
    setOpen(true);
  }

  const heading = title === "jihudumie"
    ? (en ? "Customer self-service" : "Jihudumie")
    : mode === "signup" ? (en ? "Create your account" : "Jisajili") : (en ? "Log in" : "Login");

  return <AuthPopupContext.Provider value={{ openAuth }}>
    {children}
    {open && <div className="mb-auth-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
      <section className="mb-auth-dialog" role="dialog" aria-modal="true" aria-labelledby="mb-auth-title">
        <button type="button" className="mb-auth-close" onClick={() => setOpen(false)} aria-label={en ? "Close" : "Funga"}>×</button>
        <p className="mb-auth-eyebrow">MAARIFABOOKS</p>
        <h2 id="mb-auth-title">{heading}</h2>
        <p className="mb-auth-description">{en ? "Continue securely with your Tanzanian phone number." : "Endelea kwa usalama ukitumia namba yako ya simu ya Tanzania."}</p>
        <div className="mb-auth-switch" role="group" aria-label={en ? "Choose account action" : "Chagua huduma"}>
          <button type="button" aria-pressed={mode === "signup"} className={mode === "signup" ? "active" : ""} onClick={() => { setMode("signup"); setTitle("signup"); }}>{en ? "Sign up" : "Jisajili"}</button>
          <button type="button" aria-pressed={mode === "login"} className={mode === "login" ? "active" : ""} onClick={() => { setMode("login"); setTitle("login"); }}>{en ? "Log in" : "Login"}</button>
        </div>
        <CustomerPhoneAuth key={mode} next="/dashboard/jihudumie" initialMode={mode} hideModeSelect />
      </section>
    </div>}
  </AuthPopupContext.Provider>;
}
