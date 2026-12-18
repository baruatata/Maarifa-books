"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getBetterAuth, getBetterAuthProfileRole, linkAnonymousUserHistory, syncBetterAuthProfileFullName } from "@/lib/better-auth/server";
import { getCurrentUser } from "@/lib/better-auth/current-user";

function authRedirect(path: string, message: string, kind: "error" | "success" = "error") {
  const params = new URLSearchParams({ [kind]: message });
  if (path.startsWith("/") && !path.startsWith("//")) params.set("next", path);
  redirect("/ingia?" + params.toString());
}

function appOrigin() {
  if (process.env.BETTER_AUTH_URL) return process.env.BETTER_AUTH_URL;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "https://maarifabooks.vercel.app";
}

function safeNext(value: string) {
  return value.startsWith("/") && !value.startsWith("//") ? value : "/dashboard";
}

function errorMessage(payload: any) {
  return typeof payload?.message === "string" ? payload.message :
    typeof payload?.error === "string" ? payload.error : "Ombi halijafanikiwa. Jaribu tena.";
}

async function applyAuthCookies(response: Response) {
  const cookieStore = await cookies();
  const headerBag = response.headers as Headers & { getSetCookie?: () => string[] };
  const lines = headerBag.getSetCookie?.() ?? [response.headers.get("set-cookie") ?? ""];
  for (const line of lines) {
    if (!line) continue;
    const parts = line.split(";").map((part) => part.trim());
    const separator = parts[0].indexOf("=");
    if (separator < 1) continue;
    const name = parts[0].slice(0, separator);
    const value = parts[0].slice(separator + 1);
    const options: Record<string, unknown> = {};
    for (const attr of parts.slice(1)) {
      const [rawKey, ...rawValue] = attr.split("=");
      const key = rawKey.toLowerCase();
      const val = rawValue.join("=");
      if (key === "path") options.path = val;
      else if (key === "domain") options.domain = val;
      else if (key === "max-age" && Number.isFinite(Number(val))) options.maxAge = Number(val);
      else if (key === "expires") {
        const date = new Date(val);
        if (!Number.isNaN(date.getTime())) options.expires = date;
      } else if (key === "httponly") options.httpOnly = true;
      else if (key === "secure") options.secure = true;
      else if (key === "samesite" && ["lax", "strict", "none"].includes(val.toLowerCase())) options.sameSite = val.toLowerCase();
    }
    cookieStore.set(name, value, options as any);
  }
}

async function responseError(response: Response) {
  try { return errorMessage(await response.clone().json()); }
  catch { return "Barua pepe au nenosiri si sahihi. Jaribu tena."; }
}

export async function signUp(formData: FormData) {
  const fullName = String(formData.get("full_name") ?? "").trim().slice(0, 120);
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const phone = String(formData.get("phone") ?? "").trim();
  const preferredLanguage = String(formData.get("preferred_language") ?? "sw") === "en" ? "en" : "sw";
  const next = safeNext(String(formData.get("next") ?? ""));
  if (fullName.length < 2 || !email || !phone || password.length < 8) {
    authRedirect(next, "Jaza jina, namba ya simu na barua pepe. Nenosiri liwe herufi 8 au zaidi");
  }
  try {
    await getBetterAuth().api.signUpEmail({
      body: {
        name: fullName,
        email,
        password,
        phone,
        preferredLanguage,
        smsWelcomeConsent: formData.get("sms_welcome_consent") === "on",
        callbackURL: new URL(next, appOrigin()).toString(),
      },
      headers: await headers(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Imeshindikana kufungua akaunti.";
    authRedirect(next, message);
  }
  redirect("/auth/thibitisha-barua-pepe?email=" + encodeURIComponent(email) + "&next=" + encodeURIComponent(next));
}

export async function signIn(formData: FormData) {
  const next = safeNext(String(formData.get("next") ?? ""));
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const fail = (message: string): never => {
    const path = next === "/admin" ? "/admin/ingia" : "/ingia";
    const params = new URLSearchParams({ error: message, next });
    redirect(path + "?" + params.toString());
  };
  try {
    const response = await getBetterAuth().api.signInEmail({
      body: { email, password, callbackURL: new URL(next, appOrigin()).toString() },
      headers: await headers(),
      asResponse: true,
    });
    if (!response.ok) {
      const message = await responseError(response);
      if (message.toLowerCase().includes("email not verified") || message.toLowerCase().includes("email_not_verified")) {
        redirect("/auth/thibitisha-barua-pepe?email=" + encodeURIComponent(email) + "&next=" + encodeURIComponent(next));
      }
      fail("Barua pepe au nenosiri si sahihi. Akaunti zilizohamishwa kutoka mfumo wa zamani zinahitaji kuweka nenosiri jipya kupitia sehemu ya “Umesahau nenosiri?”.");
    }
    await applyAuthCookies(response);
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    fail(error instanceof Error ? error.message : "Imeshindikana kuingia. Jaribu tena.");
  }
  redirect(next);
}

export async function requestPasswordReset(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email) redirect("/auth/sahau-nenosiri?error=" + encodeURIComponent("Weka barua pepe uliyotumia kujisajili."));
  try {
    await getBetterAuth().api.requestPasswordResetEmailOTP({
      body: { email },
      headers: await headers(),
    });
    console.info("[MaarifaBooks password reset] request processed");
  } catch (error) {
    // Keep the response generic so account existence is not disclosed.
    // Do not log the email address, reset token, or request headers.
    console.error("[MaarifaBooks password reset] request failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
  }
  redirect("/auth/sahau-nenosiri?sent=1&email=" + encodeURIComponent(email));
}

export async function verifySignupEmailOtp(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const otp = String(formData.get("otp") ?? "").trim();
  const next = safeNext(String(formData.get("next") ?? ""));
  if (!email || !/^\d{6}$/.test(otp)) {
    redirect("/auth/thibitisha-barua-pepe?error=" + encodeURIComponent("Weka msimbo sahihi wa tarakimu 6.") + "&email=" + encodeURIComponent(email) + "&next=" + encodeURIComponent(next));
  }
  try {
    await getBetterAuth().api.verifyEmailOTP({ body: { email, otp }, headers: await headers() });
  } catch {
    redirect("/auth/thibitisha-barua-pepe?error=" + encodeURIComponent("Msimbo si sahihi au muda wake umeisha. Omba msimbo mpya.") + "&email=" + encodeURIComponent(email) + "&next=" + encodeURIComponent(next));
  }
  redirect("/ingia?success=" + encodeURIComponent("Barua pepe imethibitishwa. Sasa unaweza kuingia.") + "&next=" + encodeURIComponent(next));
}

export async function resendSignupEmailOtp(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const next = safeNext(String(formData.get("next") ?? ""));
  if (!email) redirect("/auth/thibitisha-barua-pepe?error=" + encodeURIComponent("Weka barua pepe yako.") + "&next=" + encodeURIComponent(next));
  try {
    await getBetterAuth().api.sendVerificationOTP({ body: { email, type: "email-verification" }, headers: await headers() });
  } catch {
    redirect("/auth/thibitisha-barua-pepe?error=" + encodeURIComponent("Imeshindikana kutuma msimbo. Hakikisha barua pepe ni sahihi kisha jaribu tena.") + "&email=" + encodeURIComponent(email) + "&next=" + encodeURIComponent(next));
  }
  redirect("/auth/thibitisha-barua-pepe?sent=1&email=" + encodeURIComponent(email) + "&next=" + encodeURIComponent(next));
}

export async function resetPasswordWithEmailOtp(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const otp = String(formData.get("otp") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm_password") ?? "");
  if (password.length < 8 || password !== confirm || !/^\d{6}$/.test(otp)) {
    redirect("/auth/sahau-nenosiri?sent=1&email=" + encodeURIComponent(email) + "&error=" + encodeURIComponent("Hakikisha msimbo una tarakimu 6 na nenosiri zote zinafanana, angalau herufi 8."));
  }
  try {
    await getBetterAuth().api.resetPasswordEmailOTP({ body: { email, otp, password }, headers: await headers() });
  } catch {
    redirect("/auth/sahau-nenosiri?sent=1&email=" + encodeURIComponent(email) + "&error=" + encodeURIComponent("Msimbo si sahihi au umeisha muda. Omba mwingine kisha jaribu tena."));
  }
  redirect("/ingia?success=" + encodeURIComponent("Nenosiri limebadilishwa. Sasa ingia kwa nenosiri jipya."));
}

export async function updatePassword(formData: FormData) {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm_password") ?? "");
  const token = String(formData.get("token") ?? "");
  if (password.length < 8) redirect("/auth/reset-password?error=" + encodeURIComponent("Nenosiri liwe na angalau herufi 8."));
  if (password !== confirm) redirect("/auth/reset-password?error=" + encodeURIComponent("Nenosiri mbili hazifanani."));
  if (!token || token.length > 512) redirect("/auth/sahau-nenosiri?error=" + encodeURIComponent("Kiungo kimeisha muda au si sahihi. Omba kiungo kipya."));
  try {
    await getBetterAuth().api.resetPassword({ body: { newPassword: password, token } });
  } catch {
    redirect("/auth/sahau-nenosiri?error=" + encodeURIComponent("Kiungo kimeisha muda au si sahihi. Omba kiungo kipya."));
  }
  redirect("/ingia?success=" + encodeURIComponent("Nenosiri limebadilishwa. Sasa ingia kwa nenosiri lako jipya."));
}

export async function signOut() {
  try {
    const response = await getBetterAuth().api.signOut({ headers: await headers(), asResponse: true });
    await applyAuthCookies(response);
  } catch {
    // The user is redirected even if an already-expired session cannot be revoked.
  }
  redirect("/");
}

export async function linkGuestHistory(anonymousUserId: string) {
  const user = await getCurrentUser();
  if (!user?.id || user.isAnonymous === true) return { success: false };
  try {
    await linkAnonymousUserHistory(anonymousUserId, user.authUserId ?? user.id);
    return { success: true };
  } catch {
    return { success: false };
  }
}


/**
 * Finish customer phone sign-in using the Better Auth session.
 * Never use the Supabase browser session to read or update this profile:
 * the staged Neon identity has no Supabase Auth cookie.
 */
export async function completeCustomerPhoneAuth(fullName: string) {
  const session = await getBetterAuth().api.getSession({ headers: await headers() });
  const userId = session?.user?.id;
  if (!userId) throw new Error("Kikao hakijapatikana. Ingia tena.");

  const role = await getBetterAuthProfileRole(userId);
  if (!role) throw new Error("Wasifu haujapatikana. Wasiliana na huduma kwa wateja.");
  if (role !== "buyer") {
    throw new Error("Huduma ya Jihudumie ni kwa wateja pekee. Tumia ukurasa wa muuzaji.");
  }

  const safeName = String(fullName ?? "").trim().slice(0, 160);
  if (safeName.length >= 2) {
    await syncBetterAuthProfileFullName(userId, safeName);
  }
  return { success: true };
}
