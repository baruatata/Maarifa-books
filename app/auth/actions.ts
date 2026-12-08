"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { sendEhubSms } from "@/lib/ehub-sms";

function authRedirect(path: string, message: string, kind: "error" | "success" = "error") {
  const params = new URLSearchParams({ [kind]: message });
  if (path.startsWith("/") && !path.startsWith("//")) params.set("next", path);
  redirect("/ingia?" + params.toString());
}

function friendlyAuthError(message: string, language: "sw" | "en" = "sw") {
  const normalized = message.toLowerCase();
  if (normalized.includes("for security purposes") && normalized.includes("only request this after")) {
    return language === "en"
      ? "We recently received a request for this account. Please check your email first; you do not need to register again. If needed, wait a moment before trying again."
      : "Tumepokea ombi la akaunti hii hivi karibuni. Kwanza angalia barua pepe yako; huhitaji kujisajili tena. Ikiwa bado unahitaji kujaribu, subiri kidogo kisha endelea.";
  }
  return message;
}

export async function signUp(formData: FormData) {
  const supabase = await createClient();
  const full_name = String(formData.get("full_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const phone = String(formData.get("phone") ?? "").trim();
  const preferred_language = String(formData.get("preferred_language") ?? "sw") === "en" ? "en" : "sw";
  const next = String(formData.get("next") ?? "");
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  if (!full_name || !email || !phone || password.length < 8) authRedirect(safeNext, "Jaza jina, namba ya simu na barua pepe. Nenosiri liwe herufi 8 au zaidi");
  const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: "https://maarifabooks.vercel.app/auth/callback?next=%2Fdashboard", data: { full_name, phone, preferred_language } } });
  if (error) authRedirect(safeNext, friendlyAuthError(error.message, preferred_language));

  // Send a one-time welcome SMS only for a newly created account. SMS failure must not block signup.
  if (data.user && (data.user.identities?.length ?? 0) > 0) {
    const welcomeMessage = preferred_language === "en"
      ? "Welcome to MaarifaBooks! Thank you for joining us. You can now explore books and grow your knowledge. Visit https://maarifabooks.vercel.app"
      : "Karibu MaarifaBooks! Asante kwa kujisajili. Sasa unaweza kuchunguza vitabu, kusoma na kuongeza maarifa yako. Tembelea https://maarifabooks.vercel.app";
    const smsResult = await sendEhubSms(phone, welcomeMessage);
    if (!smsResult.sent) console.warn("MaarifaBooks welcome SMS was not sent:", smsResult.reason);
  }

  authRedirect(safeNext, "Angalia barua pepe uthibitishe akaunti", "success");
}
export async function signIn(formData: FormData) {
  const supabase = await createClient();
  const next = String(formData.get("next") ?? "");
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  const { error } = await supabase.auth.signInWithPassword({ email: String(formData.get("email") ?? "").trim().toLowerCase(), password: String(formData.get("password") ?? "") });
  if (error) {
    const message = error.message.toLowerCase().includes("invalid login credentials")
      ? "Barua pepe au nenosiri si sahihi. Hakikisha unatumia akaunti iliyosajiliwa kwenye MaarifaBooks."
      : error.message.toLowerCase().includes("email not confirmed")
        ? "Thibitisha barua pepe yako kupitia ujumbe tuliokutumia kabla ya kuingia."
        : friendlyAuthError(error.message);
    authRedirect(safeNext, message);
  }
  redirect(safeNext);
}
export async function requestPasswordReset(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email) redirect("/auth/sahau-nenosiri?error=" + encodeURIComponent("Weka barua pepe uliyotumia kujisajili."));
  // Always send password-reset links back to the official MaarifaBooks production domain.
  // This prevents Preview branch URLs from leaking into customer recovery emails.
  const origin = "https://maarifabooks.vercel.app";
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=%2Fauth%2Freset-password`,
  });
  if (error) redirect("/auth/sahau-nenosiri?error=" + encodeURIComponent("Imeshindikana kutuma kiungo kwa sasa. Jaribu tena baadaye."));
  redirect("/auth/sahau-nenosiri?sent=1");
}
export async function updatePassword(formData: FormData) {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm_password") ?? "");
  if (password.length < 8) redirect("/auth/reset-password?error=" + encodeURIComponent("Nenosiri liwe na angalau herufi 8."));
  if (password !== confirm) redirect("/auth/reset-password?error=" + encodeURIComponent("Nenosiri mbili hazifanani."));
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/sahau-nenosiri?error=" + encodeURIComponent("Kiungo kimeisha muda au si sahihi. Omba kiungo kipya."));
  const { error } = await supabase.auth.updateUser({ password });
  if (error) redirect("/auth/reset-password?error=" + encodeURIComponent("Imeshindikana kubadilisha nenosiri. Jaribu tena."));
  await supabase.auth.signOut();
  redirect("/ingia?success=" + encodeURIComponent("Nenosiri limebadilishwa. Sasa ingia kwa nenosiri lako jipya."));
}
export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
