"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/better-auth/current-user";


export async function saveMaariwelcomeContact(formData: FormData) {
  const supabase = await createClient();
  const user = await getCurrentUser();
  if (!user) redirect("/ingia");

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "admin") redirect("/dashboard?error=" + encodeURIComponent("Ruhusa ya Admin inahitajika."));

  const phone = String(formData.get("phone") || "").trim();
  const consent = formData.get("sms_consent") === "yes";
  const digits = phone.replace(/\D/g, "");
  if (!consent || digits.length < 9 || digits.length > 15) {
    redirect("/admin/maariwelcome-test?result=error&details=" + encodeURIComponent("Weka namba sahihi na ukubali ridhaa ya SMS."));
  }

  const { error: phoneError } = await supabase.from("profiles").update({ phone }).eq("id", user.id);
  if (phoneError) redirect("/admin/maariwelcome-test?result=error&details=" + encodeURIComponent("Namba haijahifadhiwa. " + phoneError.message));

  // The database has a unique constraint on (user_id, channel).
  // Upsert refreshes the existing SMS consent instead of inserting a duplicate row.
  const { error: consentError } = await supabase.from("marketing_consents").upsert({
    user_id: user.id,
    channel: "sms",
    consented: true,
    consent_text_version: "maariwelcome-admin-v1",
    consented_at: new Date().toISOString(),
    withdrawn_at: null,
  }, { onConflict: "user_id,channel" });
  if (consentError) redirect("/admin/maariwelcome-test?result=error&details=" + encodeURIComponent("Namba imehifadhiwa lakini ridhaa haijahifadhiwa. " + consentError.message));

  redirect("/admin/maariwelcome-test?result=saved");
}

export async function runMaariwelcomeTest() {
  const supabase = await createClient();
  const user = await getCurrentUser();
  if (!user) redirect("/ingia");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profileError || profile?.role !== "admin") {
    redirect("/dashboard?error=" + encodeURIComponent("Ruhusa ya Admin inahitajika."));
  }

  const { data: profileWithPhone } = await supabase.from("profiles").select("phone,phone_verified_at").eq("id", user.id).single();
  const { data: consent } = await supabase.from("marketing_consents").select("consented,withdrawn_at")
    .eq("user_id", user.id).eq("channel", "sms").maybeSingle();
  if (!profileWithPhone?.phone_verified_at || consent?.consented !== true || consent?.withdrawn_at) {
    redirect("/admin/maariwelcome-test?result=error&details=" + encodeURIComponent("Namba lazima ithibitishwe na ridhaa ya SMS iwe hai."));
  }
  if (process.env.NEON_BETTER_AUTH_SMS_ENABLED !== "true") {
    redirect("/admin/maariwelcome-test?result=locked");
  }
  redirect("/admin/maariwelcome-test?result=ready");
}
