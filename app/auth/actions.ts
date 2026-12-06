"use server";
import { redirect } from "next/navigation";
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
export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
