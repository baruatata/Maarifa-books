"use client";

import { useState } from "react";
import Link from "next/link";
import { signIn, signUp } from "@/app/auth/actions";
import { PasswordField } from "@/components/password-field";
import { useLanguage } from "@/components/language-provider";

export function AuthForms({
  error,
  success,
  next,
  initialMode = "signup",
  showModeToggle = true,
}: {
  error?: string;
  success?: string;
  next?: string;
  initialMode?: "login" | "signup";
  showModeToggle?: boolean;
}) {
  const { language, en } = useLanguage();
  const [mode, setMode] = useState<"login" | "signup">(initialMode);

  const optionStyle = (active: boolean) => ({
    flex: 1,
    minHeight: 46,
    padding: "11px 14px",
    borderRadius: 8,
    border: active ? "1px solid #101d36" : "1px solid #d9dce2",
    background: active ? "#101d36" : "#fff",
    color: active ? "#fff" : "#101d36",
    fontWeight: 700 as const,
    cursor: "pointer",
  });

  return <section className="auth-forms">
    {error && <p className="message" role="alert">{error}</p>}
    {success && <p className="notice" role="status">{en ? "Check your email to confirm your account." : success}</p>}
    {showModeToggle && (
      <div role="group" aria-label={en ? "Choose account action" : "Chagua huduma ya akaunti"} style={{ display: "flex", gap: 10, margin: "18px 0 14px", maxWidth: 540 }}>
        <button type="button" aria-pressed={mode === "login"} onClick={() => setMode("login")} style={optionStyle(mode === "login")}>{en ? "I have an account" : "Nina akaunti"}</button>
        <button type="button" aria-pressed={mode === "signup"} onClick={() => setMode("signup")} style={optionStyle(mode === "signup")}>{en ? "I don't have an account" : "Sina akaunti"}</button>
      </div>
    )}
    {mode === "login" ? (
      <form className="panel form auth-form" action={signIn} aria-label={en ? "Login form" : "Fomu ya kuingia"}>
        <input type="hidden" name="next" value={next || ""}/>
        <h2>{en ? "Log in" : "Ingia kwenye akaunti"}</h2>
        <div className="field"><label htmlFor="login-email">{en ? "Email address" : "Barua pepe"}</label><input id="login-email" name="email" type="email" autoComplete="email" required /></div>
        <PasswordField name="password" label={en ? "Password" : "Nenosiri"} />
        <p className="muted" style={{ margin: "0 0 12px" }}><Link href="/auth/sahau-nenosiri">{en ? "Forgot password?" : "Umesahau nenosiri?"}</Link></p>
        <button className="btn" type="submit">{en ? "Log in" : "Ingia"}</button>
      </form>
    ) : (
      <form id="jisajili" className="panel form auth-form" action={signUp} aria-label={en ? "Registration form" : "Fomu ya kujisajili"}>
        <input type="hidden" name="next" value={next || ""}/>
        <h2>{en ? "Create an account" : "Fungua akaunti mpya"}</h2>
        <div className="field"><label htmlFor="full-name">{en ? "Full name" : "Jina kamili"}</label><input id="full-name" name="full_name" autoComplete="name" required /></div>
        <div className="field"><label htmlFor="phone">{en ? "Phone number (required)" : "Namba ya simu (lazima)"}</label><input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" required aria-required="true" /></div>
        <div className="field"><label htmlFor="signup-email">{en ? "Email address" : "Barua pepe"}</label><input id="signup-email" name="email" type="email" autoComplete="email" required /></div>
        <PasswordField name="password" label={en ? "Password (at least 8 characters)" : "Nenosiri (angalau herufi 8)"} minLength={8} />
        <div className="field"><label><input type="checkbox" name="sms_welcome_consent" /> {en ? "I agree to receive one welcome SMS after confirming my account. (Optional)" : "Nakubali kupokea SMS moja ya karibu baada ya kuthibitisha akaunti yangu. (Hiari)"}</label><small className="muted">{en ? "This is optional and does not affect account creation." : "Ridhaa hii ni hiari na haiathiri kufungua akaunti."}</small></div>
        <input type="hidden" name="preferred_language" value={language} />
        <button className="btn" type="submit">{en ? "Create account" : "Fungua akaunti"}</button>
        <p className="muted">{en ? "Marketing consent is optional and will be requested separately." : "Idhini ya matangazo ni hiari na itaombwa kando."}</p>
      </form>
    )}
  </section>;
}
