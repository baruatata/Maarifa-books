import { Webhook } from "https://esm.sh/standardwebhooks@1.0.0";

const hookSecret = Deno.env.get("SEND_EMAIL_HOOK_SECRET")?.replace("v1,whsec_", "");
const supabaseProjectUrl = "https://qsbyvztxrlnpujjakrfh.supabase.co";
// Staging Make scenario. Do not switch the live Supabase hook until explicitly approved.
const makeWebhookUrl = "https://hook.eu1.make.com/byqplwlt1setfw15b87x9cbzoelg8na1";
const productionOrigin = "https://maarifabooks.vercel.app";

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char] ?? char);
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
        ? `<p>Your verification code is <strong>${escapeHtml(token)}</strong>.</p><p>Do not share this code with anyone.</p><p>MaarifaBooks</p>`
        : `<p>Msimbo wako wa uthibitisho ni <strong>${escapeHtml(token)}</strong>.</p><p>Usimshirikishe mtu yeyote msimbo huu.</p><p>MaarifaBooks</p>`,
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
    html: `<!doctype html><html><body style="margin:0;background:#f5f7fb;padding:24px;font-family:Arial,sans-serif;color:#17243a;line-height:1.6"><div style="max-width:560px;margin:auto;background:#fff;padding:28px;border:1px solid #e5eaf2;border-radius:12px"><h2 style="color:#142b52">MaarifaBooks</h2><h3>${heading}</h3><p>${message}</p><p style="margin:28px 0"><a href="${link}" style="display:inline-block;background:#142b52;color:#fff;padding:12px 22px;border-radius:6px;text-decoration:none">${button}</a></p><p style="font-size:13px;color:#596579">Ikiwa kitufe hakifunguki, nakili kiungo hiki kwenye kivinjari chako:<br><a href="${link}">${link}</a></p><p style="font-size:13px;color:#596579">Kiungo hiki ni cha matumizi mara moja tu. Usimshirikishe mtu mwingine.</p><p>Timu ya MaarifaBooks</p></div></body></html>`,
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

  return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
});
