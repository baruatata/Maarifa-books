"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getBetterAuth } from "@/lib/better-auth/server";

function normalizeTanzaniaPhone(value: string) {
  const digits = value.replace(/\D/g, "");
  if (digits.startsWith("0") && digits.length === 10) return "+255" + digits.slice(1);
  if (digits.startsWith("255") && digits.length === 12) return "+" + digits;
  if (digits.length === 9 && /^[67]/.test(digits)) return "+255" + digits;
  return "";
}

export async function signUpSeller(formData: FormData) {
  const name = String(formData.get("full_name") ?? "").trim().slice(0, 120);
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const phone = normalizeTanzaniaPhone(String(formData.get("phone") ?? ""));
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm_password") ?? "");

  if (name.length < 2 || !/^\+255[67]\d{8}$/.test(phone) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      password.length < 8 || password !== confirm) {
    redirect("/muuzaji/jiunge?error=" + encodeURIComponent("Hakikisha jina, email, namba ya simu na nenosiri vimejazwa kwa usahihi."));
  }

  try {
    await getBetterAuth().api.signUpEmail({
      body: {
        name,
        email,
        password,
        phone,
        preferredLanguage: "sw",
        callbackURL: new URL("/muuzaji/ingia", process.env.BETTER_AUTH_URL || "https://maarifabooks.vercel.app").toString(),
      },
      headers: await headers(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Imeshindikana kufungua akaunti.";
    redirect("/muuzaji/jiunge?error=" + encodeURIComponent(message.slice(0, 180)));
  }

  redirect("/muuzaji/jiunge/thibitisha?email=" + encodeURIComponent(email));
}

export async function verifySellerSignupOtp(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const otp = String(formData.get("otp") ?? "").trim();
  if (!email || !/^\d{6}$/.test(otp)) {
    redirect("/muuzaji/jiunge/thibitisha?email=" + encodeURIComponent(email) + "&error=" + encodeURIComponent("Weka msimbo wa tarakimu 6."));
  }
  try {
    await getBetterAuth().api.verifyEmailOTP({ body: { email, otp }, headers: await headers() });
  } catch {
    redirect("/muuzaji/jiunge/thibitisha?email=" + encodeURIComponent(email) + "&error=" + encodeURIComponent("Msimbo si sahihi au muda wake umeisha. Omba mwingine."));
  }
  redirect("/muuzaji/ingia?success=" + encodeURIComponent("Akaunti imethibitishwa. Sasa ingia kwa email na nenosiri lako."));
}

export async function resendSellerSignupOtp(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email) redirect("/muuzaji/jiunge?error=" + encodeURIComponent("Weka email yako."));
  try {
    await getBetterAuth().api.sendVerificationOTP({
      body: { email, type: "email-verification" },
      headers: await headers(),
    });
  } catch {
    redirect("/muuzaji/jiunge/thibitisha?email=" + encodeURIComponent(email) + "&error=" + encodeURIComponent("Imeshindikana kutuma OTP. Kagua namba ya simu uliyosajili."));
  }
  redirect("/muuzaji/jiunge/thibitisha?email=" + encodeURIComponent(email) + "&sent=1");
}
