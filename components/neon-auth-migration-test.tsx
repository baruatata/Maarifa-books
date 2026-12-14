"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { neonAuthClient } from "@/lib/neon-auth/client";

type Profile = {
  id: string;
  fullName: string | null;
  role: string;
  migrationStatus: string;
};

export function NeonAuthMigrationTest() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setProfile(null);

    try {
      const result = await neonAuthClient.signIn.email({
        email: email.trim().toLowerCase(),
        password,
      });

      if (result.error) {
        setMessage("Imeshindikana kuingia Neon Auth. Hakiki taarifa zako au kama akaunti imewekewa nenosiri jipya.");
        return;
      }

      const response = await fetch("/api/neon-auth/profile", {
        method: "GET",
        cache: "no-store",
        credentials: "same-origin",
      });
      const payload = await response.json().catch(() => null);

      if (!response.ok || !payload?.ok || !payload?.profile) {
        await neonAuthClient.signOut();
        setMessage(
          response.status === 403
            ? "Akaunti imeingia Neon Auth lakini bado haijaunganishwa na wasifu wa zamani."
            : "Kikao kimeanzishwa, lakini uthibitisho wa wasifu haujafaulu. Hakuna mabadiliko yaliyofanywa kwenye akaunti ya zamani.",
        );
        return;
      }

      setProfile(payload.profile as Profile);
      setPassword("");
      setMessage("Muunganisho wa Neon Auth na ramani ya wasifu umefaulu.");
    } catch {
      setMessage("Huduma ya majaribio haipatikani kwa sasa. Jaribu tena baadaye.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    try {
      await neonAuthClient.signOut();
      setProfile(null);
      setPassword("");
      setMessage("Umetoka kwenye kikao cha majaribio cha Neon Auth.");
    } catch {
      setMessage("Imeshindikana kufunga kikao cha majaribio. Jaribu tena.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main style={{ maxWidth: 520, margin: "40px auto", padding: 24 }}>
      <h1>Jaribio la Neon Auth</h1>
      <p>
        Ukurasa huu ni wa majaribio tu. Haujaunganisha akaunti yako na mfumo
        mkuu wa MaarifaBooks, na hauathiri Supabase Auth.
      </p>

      {profile ? (
        <section aria-live="polite">
          <h2>Muunganisho umefanikiwa</h2>
          <p>Jina: {profile.fullName || "Halijawekwa"}</p>
          <p>Nafasi: {profile.role}</p>
          <p>Hali ya uhamisho: {profile.migrationStatus}</p>
          <button type="button" onClick={signOut} disabled={busy}>
            {busy ? "Tafadhali subiri..." : "Toka kwenye jaribio"}
          </button>
        </section>
      ) : (
        <form onSubmit={signIn}>
          <label htmlFor="neon-test-email">Barua pepe</label>
          <input
            id="neon-test-email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            style={{ display: "block", width: "100%", margin: "8px 0 16px", padding: 12 }}
          />
          <label htmlFor="neon-test-password">Nenosiri la Neon Auth</label>
          <input
            id="neon-test-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            style={{ display: "block", width: "100%", margin: "8px 0 16px", padding: 12 }}
          />
          <button type="submit" disabled={busy}>
            {busy ? "Inathibitisha..." : "Jaribu kuingia Neon Auth"}
          </button>
        </form>
      )}

      {message ? <p role="status" aria-live="polite">{message}</p> : null}
    </main>
  );
}
