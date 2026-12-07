"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

function authRedirect(path: string, message: string, kind: "error" | "success" = "error") {
  const params = new URLSearchParams({ [kind]: message });
  if (path.startsWith("/") && !path.startsWith("//")) params.set("next", path);
  redirect("/ingia?" + params.toString());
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
  if (!full_name || !email || password.length < 8) authRedirect(safeNext, "Jaza taarifa. Nenosiri liwe herufi 8 au zaidi");
  const { error } = await supabase.auth.signUp({ email, password, options: { data: { full_name, phone, preferred_language } } });
  if (error) authRedirect(safeNext, error.message);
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
        : error.message;
    authRedirect(safeNext, message);
  }
  redirect(safeNext);
}
export async function requestPasswordReset(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email) redirect("/auth/sahau-nenosiri?error=" + encodeURIComponent("Weka barua pepe uliyotumia kujisajili."));
  const requestHeaders = await headers();
  // Never use VERCEL_BRANCH_URL on Production: it can point to a Preview deployment.
  // Password-reset emails sent from Production must return to the canonical MaarifaBooks domain.
  const isProduction = process.env.VERCEL_ENV === "production";
  const branchHost = !isProduction ? process.env.VERCEL_BRANCH_URL : undefined;
  const host = isProduction
    ? "maarifabooks.vercel.app"
    : branchHost || requestHeaders.get("x-forwarded-host") || requestHeaders.get("host");
  const protocol = requestHeaders.get("x-forwarded-proto") || "https";
  const origin = host ? (host.includes("://") ? host : `${protocol}://${host}`) : "https://maarifabooks.vercel.app";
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
