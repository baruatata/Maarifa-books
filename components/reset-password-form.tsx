"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function ResetPasswordForm() {
  const router = useRouter();
  const [factorId, setFactorId] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const checkFactors = async () => {
      try {
        const supabase = createClient();
        const { data, error: factorsError } = await supabase.auth.mfa.listFactors();
        if (factorsError) throw factorsError;
        const verifiedTotp = data.totp.find((factor) => factor.status === "verified");
        if (active) setFactorId(verifiedTotp?.id ?? null);
      } catch {
        if (active) setError("Imeshindikana kukagua uthibitishaji wa akaunti. Tafadhali fungua kiungo tena.");
      } finally {
        if (active) setChecking(false);
      }
    };
    void checkFactors();
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Nenosiri liwe na angalau herufi 8.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Nenosiri mbili hazifanani.");
      return;
    }
    if (factorId && !/^\d{6}$/.test(code)) {
      setError("Weka namba 6 za uthibitishaji kutoka kwenye programu yako ya Authenticator.");
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();

      if (factorId) {
        const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId });
        if (challengeError) throw challengeError;

        const { error: verifyError } = await supabase.auth.mfa.verify({
          factorId,
          challengeId: challenge.id,
          code,
        });
        if (verifyError) throw verifyError;
      }

      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;

      await supabase.auth.signOut();
      router.replace("/ingia?success=" + encodeURIComponent("Nenosiri limebadilishwa. Sasa ingia kwa nenosiri lako jipya."));
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      if (message.toLowerCase().includes("invalid") || message.toLowerCase().includes("verification")) {
        setError("Namba ya uthibitishaji si sahihi au imeisha muda. Pata namba mpya kwenye programu yako ya Authenticator.");
      } else if (message.toLowerCase().includes("insufficient_aal")) {
        setError("Uthibitishaji wa ziada haujakamilika. Thibitisha namba ya Authenticator kisha ujaribu tena.");
      } else {
        setError("Imeshindikana kubadilisha nenosiri. " + (message || "Jaribu tena."));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="panel form" onSubmit={handleSubmit}>
      {factorId && (
        <div>
          <label htmlFor="mfa-code">Namba ya uthibitishaji (Authenticator)</label>
          <input
            id="mfa-code"
            name="mfa-code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            required
          />
          <p className="lead">Fungua programu ya Authenticator uweke namba 6 zinazoonekana sasa.</p>
        </div>
      )}
      <div>
        <label htmlFor="password">Nenosiri jipya</label>
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} required />
      </div>
      <div>
        <label htmlFor="confirm-password">Rudia nenosiri jipya</label>
        <input id="confirm-password" name="confirm_password" type="password" autoComplete="new-password" minLength={8} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required />
      </div>
      {error && <p className="message" role="alert">{error}</p>}
      <button className="btn" type="submit" disabled={busy || checking}>
        {checking ? "Inakagua akaunti..." : busy ? "Inahifadhi..." : "Hifadhi nenosiri jipya"}
      </button>
    </form>
  );
}
