"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CustomerPhoneAuth } from "@/components/customer-phone-auth";
import { useLanguage } from "@/components/language-provider";
import { signIn } from "@/app/auth/actions";
import { signUpSeller } from "@/app/muuzaji/jiunge/actions";

type AuthMode = "signup" | "login";
type AuthAudience = "customer" | "seller" | "admin";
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
  const pathname = usePathname();
  const previousPathname = useRef(pathname);
  const [mode, setMode] = useState<AuthMode>("signup");
  const [audience, setAudience] = useState<AuthAudience>("customer");
  const [title, setTitle] = useState<"jihudumie" | "signup" | "login">("jihudumie");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (previousPathname.current !== pathname) {
      previousPathname.current = pathname;
      setOpen(false);
    }
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  function openAuth(nextMode: AuthMode, nextTitle: "jihudumie" | "signup" | "login" = nextMode) {
    setMode(nextMode);
    setTitle(nextTitle);
    setAudience(nextTitle === "jihudumie" ? "customer" : "seller");
    setOpen(true);
  }

  const heading = title === "jihudumie"
    ? (en ? "Customer self-service" : "Jihudumie")
    : mode === "signup" ? (en ? "Create a seller account" : "Jisajili kama muuzaji") : (en ? "Account login" : "Ingia kwenye akaunti");

  return <AuthPopupContext.Provider value={{ openAuth }}>
    {children}
    {open && <div className="mb-auth-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
      <section className="mb-auth-dialog" role="dialog" aria-modal="true" aria-labelledby="mb-auth-title">
        <button type="button" className="mb-auth-close" onClick={() => setOpen(false)} aria-label={en ? "Close" : "Funga"}>×</button>
        <p className="mb-auth-eyebrow">MAARIFABOOKS</p>
        <h2 id="mb-auth-title">{heading}</h2>
        {title === "jihudumie" ? <>
          <p className="mb-auth-description">{en ? "Customer access uses your Tanzanian phone number and SMS OTP only." : "Jihudumie ni kwa wateja: tumia namba ya simu na OTP ya SMS pekee."}</p>
          <CustomerPhoneAuth key="customer-otp" next="/dashboard/jihudumie" initialMode="signup" hideModeSelect />
          <p className="muted" style={{textAlign:"center"}}>{en ? "Seller or admin?" : "Wewe ni muuzaji au Admin?"} <button type="button" className="mb-auth-inline-link" onClick={() => {setAudience("seller");setMode("login");setTitle("login");}}>{en ? "Use email login" : "Ingia kwa email"}</button></p>
        </> : <>
          <div className="mb-auth-switch" role="group" aria-label={en ? "Account type" : "Aina ya akaunti"}>
            <button type="button" aria-pressed={audience === "seller"} className={audience === "seller" ? "active" : ""} onClick={() => setAudience("seller")}>{en ? "Seller" : "Muuzaji"}</button>
            <button type="button" aria-pressed={audience === "admin"} className={audience === "admin" ? "active" : ""} onClick={() => {setAudience("admin");setMode("login");}}>{en ? "Admin" : "Admin"}</button>
          </div>
          {audience === "admin" && <p className="muted">{en ? "Admin access uses the authorized admin email and password." : "Admin anaingia kwa email na nenosiri la akaunti iliyoidhinishwa."}</p>}
          {mode === "signup" && audience === "seller" ? <form className="panel form" action={signUpSeller}>
            <div className="field"><label htmlFor="popup-seller-name">{en ? "Full name" : "Jina kamili"}</label><input id="popup-seller-name" name="full_name" autoComplete="name" required minLength={2}/></div>
            <div className="field"><label htmlFor="popup-seller-email">{en ? "Email address" : "Barua pepe"}</label><input id="popup-seller-email" name="email" type="email" autoComplete="email" required/></div>
            <div className="field"><label htmlFor="popup-seller-phone">{en ? "Phone / WhatsApp" : "Simu / WhatsApp"}</label><input id="popup-seller-phone" name="phone" type="tel" autoComplete="tel" placeholder="07XXXXXXXX" required/></div>
            <div className="field"><label htmlFor="popup-seller-password">{en ? "Password (8+ characters)" : "Nenosiri (angalau herufi 8)"}</label><input id="popup-seller-password" name="password" type="password" minLength={8} autoComplete="new-password" required/></div>
            <div className="field"><label htmlFor="popup-seller-confirm">{en ? "Confirm password" : "Rudia nenosiri"}</label><input id="popup-seller-confirm" name="confirm_password" type="password" minLength={8} autoComplete="new-password" required/></div>
            <button className="btn" type="submit">{en ? "Register seller account" : "Jisajili kama muuzaji"}</button>
          </form> : <form className="panel form" action={signIn}>
            <input type="hidden" name="next" value={audience === "admin" ? "/admin" : "/dashboard"}/>
            <div className="field"><label htmlFor="popup-login-email">{en ? "Email address" : "Barua pepe"}</label><input id="popup-login-email" name="email" type="email" autoComplete="username" required/></div>
            <div className="field"><label htmlFor="popup-login-password">{en ? "Password" : "Nenosiri"}</label><input id="popup-login-password" name="password" type="password" autoComplete="current-password" required/></div>
            <p className="muted"><Link href="/auth/sahau-nenosiri" onClick={() => setOpen(false)}>{en ? "Forgot password?" : "Umesahau nenosiri?"}</Link></p>
            <button className="btn" type="submit">{audience === "admin" ? (en ? "Admin login" : "Ingia kama Admin") : (en ? "Seller login" : "Ingia kama muuzaji")}</button>
          </form>}
          {audience === "seller" && <p className="muted" style={{textAlign:"center"}}>{mode === "signup" ? (en ? "Already registered?" : "Tayari una akaunti?") : (en ? "New seller?" : "Huna akaunti bado?")} <button type="button" className="mb-auth-inline-link" onClick={() => setMode(mode === "signup" ? "login" : "signup")}>{mode === "signup" ? (en ? "Log in" : "Ingia") : (en ? "Register" : "Jisajili")}</button></p>}
        </>}
      </section>
    </div>}
  </AuthPopupContext.Provider>;
}
