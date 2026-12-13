"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const TEST_FUNCTION_URL = "https://br-mute-mud-bdzr4gnx-maariwelcome.compute.c-8.us-east-2.aws.neon.tech/";

export async function runMaariwelcomeTest() {
  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) redirect("/ingia");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profileError || profile?.role !== "admin") {
    redirect("/dashboard?error=" + encodeURIComponent("Ruhusa ya Admin inahitajika."));
  }

  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !session?.access_token) {
    redirect("/admin/maariwelcome-test?result=error&details=" + encodeURIComponent("Session haijapatikana. Ingia tena kwenye Preview."));
  }

  try {
    const response = await fetch(TEST_FUNCTION_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ user_id: user.id, test_mode: true }),
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
    const result = await response.json().catch(() => null);

    if (!response.ok || result?.ok !== true || result?.test_mode !== true || result?.sms_sent !== false || result?.database_write !== false) {
      const message = typeof result?.error === "string" ? result.error : `Jaribio halijathibitishwa (HTTP ${response.status}).`;
      redirect("/admin/maariwelcome-test?result=error&details=" + encodeURIComponent(message));
    }

    redirect("/admin/maariwelcome-test?result=success");
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    redirect("/admin/maariwelcome-test?result=error&details=" + encodeURIComponent("Imeshindikana kuwasiliana na Neon Development Function."));
  }
}

export default async function MaariwelcomeTestPage({
  searchParams,
}: {
  searchParams: Promise<{ result?: string; details?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/ingia");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "admin") redirect("/dashboard?error=" + encodeURIComponent("Ruhusa ya Admin inahitajika."));

  return (
    <main style={{ minHeight: "70vh", maxWidth: 680, margin: "0 auto", padding: "32px 20px", color: "var(--foreground, #172033)" }}>
      <a href="/admin" style={{ color: "inherit", textDecoration: "underline" }}>← Rudi Admin</a>
      <section style={{ marginTop: 24, padding: 24, border: "1px solid #d8dee8", borderRadius: 16, background: "var(--card, #fff)" }}>
        <p style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: 1.2, color: "#a16207" }}>MAARIFABOOKS · DEVELOPMENT</p>
        <h1 style={{ margin: "10px 0", fontSize: 28 }}>Jaribio salama la maariwelcome</h1>
        <p style={{ lineHeight: 1.6 }}>Kitufe hiki kinathibitisha session, ridhaa ya SMS, namba ya simu iliyothibitishwa na wasifu wa akaunti yako kwenye Neon Development.</p>
        <p style={{ lineHeight: 1.6, fontWeight: 700 }}>Hakitatuma SMS, hakitaandika chochote kwenye database, na hakitagusa Production.</p>
        {params.result === "success" && (
          <div role="status" style={{ margin: "18px 0", padding: 14, borderRadius: 10, background: "#e8f7ed", color: "#14532d" }}>
            Jaribio limefanikiwa. Session, ridhaa, simu na wasifu vimethibitishwa. SMS haikutumwa; database haikuandikwa.
          </div>
        )}
        {params.result === "error" && (
          <div role="alert" style={{ margin: "18px 0", padding: 14, borderRadius: 10, background: "#fff1f2", color: "#9f1239" }}>
            Jaribio halijafanikiwa: {params.details || "Hitilafu isiyojulikana."}
          </div>
        )}
        <form action={runMaariwelcomeTest}>
          <button type="submit" style={{ minHeight: 48, width: "100%", border: 0, borderRadius: 10, padding: "12px 18px", background: "#b91c1c", color: "#fff", fontSize: 16, fontWeight: 700 }}>
            Anza POST TEST MODE
          </button>
        </form>
      </section>
    </main>
  );
}
