import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/better-auth/current-user";
import { runMaariwelcomeTest, saveMaariwelcomeContact } from "./actions";

export default async function MaariwelcomeTestPage({ searchParams }: { searchParams: Promise<{ result?: string; details?: string }> }) {
  const params = await searchParams;
  const supabase = await createClient();
  const user = await getCurrentUser();
  if (!user) redirect("/ingia");

  const { data: profile } = await supabase.from("profiles").select("role,phone,phone_verified_at").eq("id", user.id).single();
  if (profile?.role !== "admin") redirect("/dashboard?error=" + encodeURIComponent("Ruhusa ya Admin inahitajika."));

  const { data: consent } = await supabase.from("marketing_consents").select("consented,withdrawn_at")
    .eq("user_id", user.id).eq("channel", "sms").order("created_at", { ascending: false }).limit(1).maybeSingle();
  const consentActive = consent?.consented === true && !consent?.withdrawn_at;

  return <main style={{ minHeight: "70vh", maxWidth: 680, margin: "0 auto", padding: "32px 20px", color: "var(--foreground, #172033)" }}>
    <a href="/admin" style={{ color: "inherit", textDecoration: "underline" }}>← Rudi Admin</a>
    <section style={{ marginTop: 24, padding: 24, border: "1px solid #d8dee8", borderRadius: 16, background: "var(--card, #fff)" }}>
      <p style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: 1.2, color: "#a16207" }}>MAARIFABOOKS · DEVELOPMENT</p>
      <h1 style={{ margin: "10px 0", fontSize: 28 }}>Taarifa za SMS za Admin</h1>
      <p style={{ lineHeight: 1.6 }}>Weka namba yako ya simu na ukubali kupokea SMS za huduma za MaarifaBooks. Ridhaa ni ya hiari.</p>
      {params.result === "saved" && <div role="status" style={{ margin: "18px 0", padding: 14, borderRadius: 10, background: "#e8f7ed", color: "#14532d" }}>Taarifa zimehifadhiwa kwenye Development. Namba bado haijathibitishwa kwa OTP.</div>}
      {params.result === "locked" && <div role="status" style={{ margin: "18px 0", padding: 14, borderRadius: 10, background: "#fff7ed", color: "#9a3412" }}>SMS zimefungwa kwa sasa kwenye mazingira ya uhamisho. Hakuna SMS iliyotumwa.</div>}
      {params.result === "error" && <div role="alert" style={{ margin: "18px 0", padding: 14, borderRadius: 10, background: "#fff1f2", color: "#9f1239" }}>Haikuwezekana kuhifadhi: {params.details || "Tafadhali jaribu tena."}</div>}
      <form action={saveMaariwelcomeContact} style={{ display: "grid", gap: 14, marginTop: 20 }}>
        <label style={{ display: "grid", gap: 8, fontWeight: 700 }}>Namba ya simu
          <input name="phone" type="tel" required defaultValue={profile?.phone || ""} placeholder="+255 7XX XXX XXX" autoComplete="tel" style={{ width: "100%", boxSizing: "border-box", padding: 14, border: "1px solid #cbd5e1", borderRadius: 10, fontSize: 16 }} />
        </label>
        <label style={{ display: "flex", alignItems: "flex-start", gap: 10, lineHeight: 1.5, fontWeight: 600 }}>
          <input type="checkbox" name="sms_consent" value="yes" defaultChecked={consentActive} required style={{ marginTop: 5 }} />
          Nakubali MaarifaBooks unitumie SMS za huduma kwenye namba hii. Naweza kuondoa ridhaa wakati wowote.
        </label>
        <button type="submit" style={{ minHeight: 48, border: 0, borderRadius: 10, padding: "12px 18px", background: "#b91c1c", color: "#fff", fontSize: 16, fontWeight: 700 }}>Hifadhi taarifa za SMS</button>
      </form>
      <div style={{ marginTop: 18, padding: 14, borderRadius: 10, background: "#f1f5f9", lineHeight: 1.6 }}>
        <strong>Hali ya uthibitisho:</strong> {profile?.phone_verified_at ? "Namba imethibitishwa." : "Namba bado haijathibitishwa."}
        <p style={{ margin: "6px 0 0" }}>Kuhifadhi taarifa hakutumi OTP wala SMS. Uthibitisho wa OTP utakuwa hatua tofauti.</p>
      </div>
    </section>
    <section style={{ marginTop: 20, padding: 24, border: "1px solid #d8dee8", borderRadius: 16, background: "var(--card, #fff)" }}>
      <h2 style={{ marginTop: 0, fontSize: 22 }}>Jaribio salama la maariwelcome</h2>
      <p style={{ lineHeight: 1.6 }}>Jaribio linahitaji session ya Better Auth, ridhaa ya SMS na namba iliyothibitishwa kwenye Neon candidate.</p>
      <p style={{ lineHeight: 1.6, fontWeight: 700 }}>Halitumi SMS wala kuandika chochote kwenye database.</p>
      {params.result === "success" && <div role="status" style={{ margin: "18px 0", padding: 14, borderRadius: 10, background: "#e8f7ed", color: "#14532d" }}>Jaribio limefanikiwa. SMS haikutumwa; database haikuandikwa.</div>}
      <form action={runMaariwelcomeTest}><button type="submit" style={{ minHeight: 48, width: "100%", border: 0, borderRadius: 10, padding: "12px 18px", background: "#475569", color: "#fff", fontSize: 16, fontWeight: 700 }}>Anza POST TEST MODE</button></form>
    </section>
  </main>;
}
