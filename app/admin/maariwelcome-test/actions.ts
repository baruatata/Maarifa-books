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
