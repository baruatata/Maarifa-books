"use client";

import { useState } from "react";
import { betterAuthClient } from "@/lib/better-auth/client";
import { useLanguage } from "@/components/language-provider";

export function SellerPhoneOtp({ phone, verified }: { phone: string; verified: boolean }) {
  const { en } = useLanguage();
  const [code, setCode] = useState("");
  const [isVerified, setIsVerified] = useState(verified);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function call(action: "send" | "verify") {
    setBusy(true);
    setMessage("");
    try {
      const digits = phone.replace(/\D/g, "");
      const normalizedPhone = digits.startsWith("0") && digits.length === 10
        ? "+255" + digits.slice(1)
        : digits.startsWith("255") && digits.length === 12
          ? "+" + digits
          : digits.length === 9 && /^[67]/.test(digits)
            ? "+255" + digits
            : phone.startsWith("+") ? phone : "";
      if (!/^\+255[67]\d{8}$/.test(normalizedPhone)) {
        throw new Error(en ? "The registered phone number is invalid." : "Namba ya simu iliyosajiliwa si sahihi.");
      }
      const { data: sessionData } = await betterAuthClient.getSession();
      if (!sessionData?.user?.id) throw new Error(en ? "Your session has expired. Please sign in again." : "Kikao kimeisha. Ingia tena kwenye akaunti yako.");

      if (action === "send") {
        const { error } = await betterAuthClient.phoneNumber.sendOtp({ phoneNumber: normalizedPhone });
        if (error) throw new Error(error.message || (en ? "Unable to send OTP." : "Imeshindikana kutuma OTP."));
        setMessage(en ? "OTP request accepted. Check your phone." : "Ombi la OTP limepokelewa. Angalia simu yako.");
      } else {
        const { error } = await betterAuthClient.phoneNumber.verify({
          phoneNumber: normalizedPhone,
          code,
          updatePhoneNumber: true,
        });
        if (error) throw new Error(error.message || (en ? "OTP verification failed." : "OTP haijathibitishwa."));
        setIsVerified(true);
        setCode("");
        setMessage(en ? "Phone number verified." : "Namba imethibitishwa.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : (en ? "An error occurred." : "Hitilafu imetokea."));
    } finally {
      setBusy(false);
    }
  }

  return <div className="field">
    <label htmlFor="account-seller-phone">{en ? "Registered phone number" : "Namba iliyosajiliwa"}</label>
    <input id="account-seller-phone" type="tel" value={phone ? "+" + phone.replace(/^\+/, "") : (en ? "No registered number" : "Hakuna namba iliyosajiliwa")} readOnly disabled />
    {isVerified ? (
      <p className="notice" role="status">{en ? "Phone number verified. Your account is protected." : "Namba imethibitishwa. Akaunti yako imelindwa."}</p>
    ) : (
      <>
        <p className="muted">{en ? "A 6-digit code will be sent to this number by SMS. The OTP expires after 5 minutes." : "Msimbo wa tarakimu 6 utatumwa kwa SMS kwenye namba hii. OTP itaisha baada ya dakika 5."}</p>
        <button type="button" className="btn" disabled={busy || !phone} onClick={() => call("send")}>
          {busy ? (en ? "Sending..." : "Inatuma...") : (en ? "Send OTP" : "Tuma OTP")}
        </button>
        <div style={{ display: "flex", gap: 8, marginTop: 12, alignItems: "center" }}>
          <input
            aria-label={en ? "OTP code" : "Namba ya OTP"}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={e => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder={en ? "Enter the 6-digit OTP" : "Ingiza OTP ya tarakimu 6"}
            disabled={busy}
          />
          <button type="button" className="btn" disabled={busy || code.length !== 6} onClick={() => call("verify")}>
            {busy ? "..." : (en ? "Verify" : "Thibitisha")}
          </button>
        </div>
      </>
    )}
    {message && <p className="message" role="status">{message}</p>}
  </div>;
}
