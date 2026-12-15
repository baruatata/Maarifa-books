"use client";

import { FormEvent, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { betterAuthClient } from "@/lib/better-auth/client";

export function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!token) {
      setError("Kiungo cha kubadilisha nenosiri hakipo au kimeisha muda. Omba kiungo kipya.");
      return;
    }
    if (password.length < 8) {
      setError("Nenosiri liwe na angalau herufi 8.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Nenosiri mbili hazifanani.");
      return;
    }
    setBusy(true);
    try {
      const { error: resetError } = await betterAuthClient.resetPassword({
        newPassword: password,
        token,
      });
      if (resetError) throw new Error(resetError.message || "Password reset failed.");
      router.replace("/ingia?success=" + encodeURIComponent("Nenosiri limebadilishwa. Sasa ingia kwa nenosiri lako jipya."));
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      setError("Imeshindikana kubadilisha nenosiri. " + (message || "Omba kiungo kipya kisha ujaribu tena."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="panel form" onSubmit={handleSubmit}>
      <div>
        <label htmlFor="password">Nenosiri jipya</label>
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} required />
      </div>
      <div>
        <label htmlFor="confirm-password">Rudia nenosiri jipya</label>
        <input id="confirm-password" name="confirm_password" type="password" autoComplete="new-password" minLength={8} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required />
      </div>
      {error && <p className="message" role="alert">{error}</p>}
      <button className="btn" type="submit" disabled={busy || !token}>
        {busy ? "Inahifadhi..." : "Hifadhi nenosiri jipya"}
      </button>
    </form>
  );
}
