import { Webhook } from "https://esm.sh/standardwebhooks@1.0.0";

const hookSecret = Deno.env.get("SEND_EMAIL_HOOK_SECRET")?.replace("v1,whsec_", "");
const supabaseProjectUrl = "https://qsbyvztxrlnpujjakrfh.supabase.co";
const makeWebhookUrl = "https://hook.eu1.make.com/g1x75qarrc2xo8s9mxl7unql5c90xe2l";
const productionOrigin = "https://maarifabooks.vercel.app";

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char] ?? char);
}

function normalizePhone(value: string) {
  const digits = value.replace(/\D/g, "");
  if (digits.startsWith("0") && digits.length === 10) return "255" + digits.slice(1);
  if (digits.startsWith("255") && digits.length === 12) return digits;
  if (/^[6-9]\d{8}$/.test(digits)) return "255" + digits;
  throw new Error("Namba ya simu si sahihi.");
}

async function hmacHex(secret: string, payload: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return [...new Uint8Array(signature)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Welcome SMS is best-effort: a temporary eHub issue must never block the verification email.
async function sendSignupWelcomeSms(user: any) {
  const rawPhone = String(user?.user_metadata?.phone ?? user?.phone ?? "").trim();
  if (!rawPhone) {
    console.warn("Signup welcome SMS skipped: no phone number in signup metadata.");
    return;
  }
  const apiId = Deno.env.get("EHUB_API_ID");
  const apiSecret = Deno.env.get("EHUB_SECRET_KEY");
  const senderUuid = Deno.env.get("EHUB_OTP_SENDER_UUID");
  if (!apiId || !apiSecret || !senderUuid) {
    console.error("Signup welcome SMS skipped: eHub credentials are not configured.");
    return;
  }

  try {
    const phone = normalizePhone(rawPhone);
    const language = user?.user_metadata?.preferred_language === "en" ? "en" : "sw";
    const name = String(user?.user_metadata?.full_name ?? "").trim().replace(/[\r\n]/g, " ").slice(0, 45);
    const greeting = name ? (language === "en" ? "Hello " + name : "Habari " + name) : (language === "en" ? "Hello" : "Habari");
    const message = language === "en"
      ? greeting + "! Welcome to MaarifaBooks. Your account has been created. Please confirm your email to finish registration. https://maarifabooks.vercel.app"
      : greeting + "! Karibu MaarifaBooks. Akaunti yako imepokelewa. Tafadhali thibitisha barua pepe yako kukamilisha usajili. https://maarifabooks.vercel.app";
    const path = "/api/v1/sms/send";
    const body = JSON.stringify({ to: phone, message, sender_id: senderUuid });
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = await hmacHex(apiSecret, [timestamp, "POST", path, body].join("\n"));
    const response = await fetch("https://sms.ehub.co.tz" + path, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + apiId,
        "X-Timestamp": timestamp,
        "X-Signature": signature,
        "Content-Type": "application/json",
        "User-Agent": "MaarifaBooks/1.0",
        Accept: "application/json",
      },
      body,
      signal: AbortSignal.timeout(8000),
    });
    const result = await response.json().catch(() => ({}));
    const messageId = result?.data?.message_id;
    if (!response.ok || result?.success !== true || !messageId) {
      console.error("Signup welcome SMS was not accepted by eHub.", response.status, result?.message ?? "No provider message");
      return;
    }
    console.log("Signup welcome SMS accepted by eHub.", messageId);
  } catch (error) {
    console.error("Signup welcome SMS failed:", error instanceof Error ? error.message : "Unknown error");
  }
}

function buildEmail(user: any, emailData: any) {
  const action = String(emailData?.email_action_type ?? "");
  const language = user?.user_metadata?.preferred_language === "en" ? "en" : "sw";
  const tokenHash = String(emailData?.token_hash ?? "");
  const token = String(emailData?.token ?? "");
  const next = action === "recovery" ? "/auth/reset-password" : "/dashboard";
  const redirectTo = `${productionOrigin}/auth/callback?next=${encodeURIComponent(next)}`;

  if (action === "reauthentication") {
    return {
      subject: language === "en" ? "Your MaarifaBooks verification code" : "Msimbo wako wa uthibitisho wa MaarifaBooks",
      html: language === "en"
        ? `<!doctype html><html><head><link href="https://fonts.googleapis.com/css2?family=Ubuntu:wght@400;500;700&display=swap" rel="stylesheet"></head><body style="font-family:Ubuntu,Arial,sans-serif;color:#17243a;line-height:1.6"><p>Your verification code is <strong>${escapeHtml(token)}</strong>.</p><p>Do not share this code with anyone.</p><p>MaarifaBooks</p></body></html>`
        : `<!doctype html><html><head><link href="https://fonts.googleapis.com/css2?family=Ubuntu:wght@400;500;700&display=swap" rel="stylesheet"></head><body style="font-family:Ubuntu,Arial,sans-serif;color:#17243a;line-height:1.6"><p>Msimbo wako wa uthibitisho ni <strong>${escapeHtml(token)}</strong>.</p><p>Usimshirikishe mtu yeyote msimbo huu.</p><p>MaarifaBooks</p></body></html>`,
    };
  }

  const allowed = ["signup", "recovery", "invite", "magiclink"];
  if (!allowed.includes(action) || !tokenHash) throw new Error("Unsupported email action or missing token hash");

  const verifyUrl = new URL("/auth/v1/verify", supabaseProjectUrl);
  verifyUrl.searchParams.set("token", tokenHash);
  verifyUrl.searchParams.set("type", action);
  verifyUrl.searchParams.set("redirect_to", redirectTo);
  const link = escapeHtml(verifyUrl.toString());

  const copy = {
    sw: {
      signup: ["Thibitisha barua pepe yako ya MaarifaBooks", "Karibu MaarifaBooks!", "Bonyeza kitufe hapa chini kuthibitisha barua pepe yako na kukamilisha usajili.", "Thibitisha barua pepe"],
      recovery: ["Badilisha nenosiri lako la MaarifaBooks", "Umeomba kubadilisha nenosiri", "Bonyeza kitufe hapa chini kuweka nenosiri jipya. Ikiwa hukuomba mabadiliko haya, puuza ujumbe huu.", "Badilisha nenosiri"],
      invite: ["Mwaliko wa MaarifaBooks", "Umealikwa kujiunga na MaarifaBooks", "Bonyeza hapa chini kukubali mwaliko na kuendelea.", "Kubali mwaliko"],
      magiclink: ["Kiungo cha kuingia MaarifaBooks", "Ingia MaarifaBooks", "Bonyeza kitufe hapa chini kuingia kwenye akaunti yako.", "Ingia kwenye akaunti"],
    },
    en: {
      signup: ["Confirm your MaarifaBooks email", "Welcome to MaarifaBooks!", "Select the button below to confirm your email address and complete registration.", "Confirm email"],
      recovery: ["Reset your MaarifaBooks password", "Password reset requested", "Select the button below to choose a new password. If you did not request this, ignore this email.", "Reset password"],
      invite: ["MaarifaBooks invitation", "You are invited to MaarifaBooks", "Select the button below to accept your invitation and continue.", "Accept invitation"],
      magiclink: ["Your MaarifaBooks sign-in link", "Sign in to MaarifaBooks", "Select the button below to sign in to your account.", "Sign in"],
    },
  } as const;
  const [subject, heading, message, button] = copy[language][action as keyof typeof copy.sw];
  return {
    subject,
    html: `<!doctype html><html><head><meta charset="utf-8"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Ubuntu:wght@400;500;700&display=swap" rel="stylesheet"></head><body style="margin:0;background:#f5f7fb;padding:24px;font-family:Ubuntu,Arial,sans-serif;color:#17243a;line-height:1.6"><div style="max-width:560px;margin:auto;background:#fff;padding:28px;border:1px solid #e5eaf2;border-radius:12px"><h2 style="color:#142b52">MaarifaBooks</h2><h3>${heading}</h3><p>${message}</p><p style="margin:28px 0"><a href="${link}" style="display:inline-block;background:#142b52;color:#fff;padding:12px 22px;border-radius:6px;text-decoration:none">${button}</a></p><p style="font-size:13px;color:#596579">Ikiwa kitufe hakifunguki, nakili kiungo hiki kwenye kivinjari chako:<br><a href="${link}">${link}</a></p><p style="font-size:13px;color:#596579">Kiungo hiki ni cha matumizi mara moja tu. Usimshirikishe mtu mwingine.</p><p>Timu ya MaarifaBooks</p></div></body></html>`,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (!hookSecret) return Response.json({ error: "Hook secret is not configured" }, { status: 500 });

  const rawBody = await req.text();
  let event: any;
  try {
    event = new Webhook(hookSecret).verify(rawBody, Object.fromEntries(req.headers));
  } catch (error) {
    console.error("Invalid Send Email Hook signature", error);
    return Response.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  if (!event?.user?.email || !event?.email_data) {
    return Response.json({ error: "Missing user email or email_data" }, { status: 400 });
  }

  let emailContent;
  try {
    emailContent = buildEmail(event.user, event.email_data);
  } catch (error) {
    console.error("Unsupported auth email payload", error);
    return Response.json({ error: "Unsupported email action" }, { status: 400 });
  }

  try {
    const response = await fetch(makeWebhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user: { email: event.user.email },
        email_data: event.email_data,
        email_content: emailContent,
      }),
    });
    if (!response.ok) {
      console.error("Make handoff failed", response.status, await response.text());
      return Response.json({ error: "Email delivery handoff failed" }, { status: 502 });
    }
  } catch (error) {
    console.error("Make handoff error", error);
    return Response.json({ error: "Email delivery handoff failed" }, { status: 502 });
  }

  if (String(event.email_data.email_action_type ?? "") === "signup") {
    await sendSignupWelcomeSms(event.user);
  }

  return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
});
