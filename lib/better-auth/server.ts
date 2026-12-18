import "server-only";

import { betterAuth } from "better-auth";
import { phoneNumber, jwt, anonymous, emailOTP } from "better-auth/plugins";
import { Pool } from "pg";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";

let authInstance: any;
let databasePool: Pool | undefined;

function escapeEmailHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char] ?? char);
}

async function deliverAuthEmail(input: {
  email: string;
  name: string;
  url: string;
  kind: "signup" | "recovery";
}) {
  const webhook = process.env.MAARIFABOOKS_EMAIL_WEBHOOK_URL;
  if (!webhook) throw new Error("Huduma ya barua pepe haijasanidiwa.");
  const target = new URL(input.url);
  const base = new URL(getBaseUrl());
  if (target.origin !== base.origin) throw new Error("Kiungo cha uthibitisho hakijaruhusiwa.");

  const isRecovery = input.kind === "recovery";
  const subject = isRecovery
    ? "Badilisha nenosiri lako la MaarifaBooks"
    : "Thibitisha barua pepe yako ya MaarifaBooks";
  const heading = isRecovery ? "Umeomba kubadilisha nenosiri" : "Karibu MaarifaBooks!";
  const message = isRecovery
    ? "Bonyeza kitufe hapa chini kuweka nenosiri jipya. Ikiwa hukuomba mabadiliko haya, puuza ujumbe huu."
    : "Bonyeza kitufe hapa chini kuthibitisha barua pepe yako na kukamilisha usajili.";
  const button = isRecovery ? "Badilisha nenosiri" : "Thibitisha barua pepe";
  const safeName = escapeEmailHtml(input.name || "Mteja wa MaarifaBooks");
  const safeUrl = escapeEmailHtml(input.url);
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;background:#f5f7fb;padding:24px;font-family:Arial,sans-serif;color:#17243a;line-height:1.6"><div style="max-width:560px;margin:auto;background:#fff;padding:28px;border:1px solid #e5eaf2;border-radius:12px"><h2 style="color:#142b52">MaarifaBooks</h2><h3>${heading}</h3><p>Habari ${safeName},</p><p>${message}</p><p style="margin:28px 0"><a href="${safeUrl}" style="display:inline-block;background:#c91f2c;color:#fff;padding:12px 22px;border-radius:6px;text-decoration:none">${button}</a></p><p style="font-size:13px;color:#596579">Ikiwa kitufe hakifunguki, nakili kiungo hiki kwenye kivinjari chako:<br><a href="${safeUrl}">${safeUrl}</a></p><p style="font-size:13px;color:#596579">Kiungo hiki ni cha matumizi mara moja tu. Usimshirikishe mtu mwingine.</p><p>Timu ya MaarifaBooks</p></div></body></html>`;

  try {
    const response = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user: { email: input.email },
        email_data: { email_action_type: input.kind },
        email_content: { subject, html },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      // Never log the address, reset token, message body, or webhook URL.
      console.error("[MaarifaBooks auth email] webhook rejected delivery", {
        kind: input.kind,
        status: response.status,
      });
      throw new Error("Huduma ya kutuma barua pepe haikupokea ombi.");
    }
    console.info("[MaarifaBooks auth email] webhook accepted delivery", {
      kind: input.kind,
      status: response.status,
    });
  } catch (error) {
    console.error("[MaarifaBooks auth email] delivery failed", {
      kind: input.kind,
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    throw error;
  }
}

async function deliverAuthOtp(input: { email: string; otp: string; type: "email-verification" | "forget-password" | "sign-in" }) {
  if (!databasePool) throw new Error("Hifadhidata ya uthibitishaji haipatikani.");

  // Read only the Better Auth identity record. The auth DB role must never
  // query public.profiles directly; profile lookups are handled by SECURITY DEFINER
  // bridge functions so the OTP path works with least-privilege DB access.
  const result = await databasePool.query(
    `select coalesce(nullif(u."phoneNumber", ''), nullif(u."phone", '')) as phone
       from better_auth."user" u
      where lower(u."email") = lower($1)
      limit 1`,
    [input.email.trim()],
  );
  const rawPhone = result.rows[0]?.phone;
  const digits = String(rawPhone ?? "").replace(/\\D/g, "");
  const phone = digits.startsWith("0") && digits.length === 10
    ? "+255" + digits.slice(1)
    : digits.startsWith("255") && digits.length === 12
      ? "+" + digits
      : digits.length === 9 && /^[67]/.test(digits)
        ? "+255" + digits
        : "";

  const labels = {
    "email-verification": "thibitisha akaunti yako",
    "forget-password": "weka upya nenosiri lako",
    "sign-in": "ingia kwenye akaunti yako",
  };
  const message = "MaarifaBooks: Msimbo wako wa kuthibitisha akaunti na " +
    labels[input.type] + " ni " + input.otp +
    ". Unaisha muda baada ya dakika 5. Usiushirikishe mtu yeyote.";

  const endpoint = process.env.NEON_BETTER_AUTH_OTP_URL;
  const token = process.env.NEON_BETTER_AUTH_OTP_TOKEN;
  const smsEnabled = process.env.NEON_BETTER_AUTH_SMS_ENABLED === "true";

  if (/^\\+255[67]\\d{8}$/.test(phone) && smsEnabled && endpoint && token) {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "X-Maarifa-Better-Auth-OTP": "1",
      },
      body: JSON.stringify({ phoneNumber: phone, code: input.otp, eventId: randomUUID() }),
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) {
      console.error("[MaarifaBooks SMS OTP] provider rejected delivery", {
        type: input.type,
        status: response.status,
      });
      throw new Error("Imeshindikana kutuma OTP kwa SMS. Jaribu tena baadaye.");
    }
    console.info("[MaarifaBooks SMS OTP] provider accepted delivery", { type: input.type, status: response.status });
    return;
  }

  // Legacy accounts without a verified phone can still recover or verify
  // through the registered email. This avoids blocking Admin/seller accounts.
  if (process.env.NEON_BETTER_AUTH_EMAIL_ENABLED !== "true") {
    throw new Error("Uthibitisho kwa barua pepe umezimwa kwenye mazingira haya. Omba msaada wa huduma kwa wateja.");
  }
  const webhook = process.env.MAARIFABOOKS_EMAIL_WEBHOOK_URL;
  if (!webhook) throw new Error("Hakuna njia ya kutuma OTP iliyosanidiwa kwa akaunti hii.");
  const safeOtp = escapeEmailHtml(input.otp);
  const subject = input.type === "forget-password"
    ? "Msimbo wa kubadilisha nenosiri la MaarifaBooks"
    : "Msimbo wa uthibitisho wa MaarifaBooks";
  const heading = input.type === "forget-password" ? "Umeomba kubadilisha nenosiri" : "Thibitisha akaunti yako";
  const emailHtml = `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;background:#f5f7fb;padding:24px;font-family:Arial,sans-serif;color:#17243a;line-height:1.6"><div style="max-width:560px;margin:auto;background:#fff;padding:28px;border:1px solid #e5eaf2;border-radius:12px"><h2 style="color:#142b52">MaarifaBooks</h2><h3>${heading}</h3><p>Msimbo wako wa uthibitisho ni:</p><p style="font-size:30px;font-weight:700;letter-spacing:8px">${safeOtp}</p><p>Msimbo unaisha muda baada ya dakika 5. Usimshirikishe mtu yeyote.</p><p>Timu ya MaarifaBooks</p></div></body></html>`;
  const response = await fetch(webhook, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      user: { email: input.email },
      email_data: { email_action_type: "reauthentication", token: input.otp },
      email_content: { subject, html: emailHtml },
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    console.error("[MaarifaBooks auth OTP email] webhook rejected delivery", {
      type: input.type,
      status: response.status,
    });
    throw new Error("Imeshindikana kutuma msimbo kwa barua pepe.");
  }
  console.info("[MaarifaBooks auth OTP email] webhook accepted delivery", { type: input.type, status: response.status });
}

function getBaseUrl() {
  if (process.env.BETTER_AUTH_URL) return process.env.BETTER_AUTH_URL;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}

/**
 * Self-hosted Better Auth, with its own schema on the Neon candidate branch.
 * This is intentionally separate from the live Supabase session until the
 * account migration, SMS delivery, JWT/RLS and Preview acceptance tests pass.
 */
export function getBetterAuth() {
  if (authInstance) return authInstance;

  const databaseUrl = process.env.NEON_BETTER_AUTH_DATABASE_URL;
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!databaseUrl || !secret || secret.length < 32) {
    throw new Error("Neon Better Auth is not configured for this deployment.");
  }

  const secureDatabaseUrl = new URL(databaseUrl);
  // Preserve strict TLS verification semantics across pg versions.
  secureDatabaseUrl.searchParams.set("sslmode", "verify-full");

  databasePool = new Pool({
    connectionString: secureDatabaseUrl.toString(),
    max: 5,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 8_000,
    // Neon poolers reject startup options such as search_path. pg 8.20+
    // awaits onConnect before a client is made available to Better Auth.
    // Set the schema on each newly-created pooled session instead.
    onConnect: async (client) => {
      await client.query("SET search_path TO better_auth");
    },
  });

  const baseURL = getBaseUrl();
  authInstance = betterAuth({
    appName: "MaarifaBooks",
    baseURL,
    basePath: "/api/better-auth",
    secret,
    trustedOrigins: [
      baseURL,
      "https://maarifabooks.vercel.app",
      "https://*.vercel.app",
    ],
    // Pass the actual pg Pool to Better Auth; each pooled session is
    // initialized with the isolated better_auth schema.
    database: databasePool,
    advanced: {
      database: { generateId: "uuid" },
      useSecureCookies: process.env.NODE_ENV === "production",
    },
    user: {
      additionalFields: {
        phone: { type: "string", required: false, input: true },
        preferredLanguage: { type: "string", required: false, input: true },
        smsWelcomeConsent: { type: "boolean", required: false, input: true },
      },
    },
    verification: {
      // Hash identifiers such as phone numbers before persisting verification rows.
      // The phone-number plugin does not expose a separate OTP-value storage option.
      storeIdentifier: "hashed",
    },
    emailAndPassword: {
      enabled: true,
      // Account verification and password-reset OTPs are delivered to the account's saved phone through eHub SMS.
      requireEmailVerification: true,
      sendResetPassword: async ({ user, url }) => {
        await deliverAuthEmail({ email: user.email, name: user.name, url, kind: "recovery" });
      },
      password: {
        hash: (password) => bcrypt.hash(password, 12),
        verify: ({ hash, password }) => bcrypt.compare(password, hash),
      },
    },
    emailVerification: {
      sendOnSignUp: false,
      autoSignInAfterVerification: true,
      expiresIn: 3600,
    },
    plugins: [
      emailOTP({
        overrideDefaultEmailVerification: true,
        sendVerificationOnSignUp: true,
        otpLength: 6,
        expiresIn: 300,
        allowedAttempts: 3,
        storeOTP: "hashed",
        async sendVerificationOTP({ email, otp, type }) {
          // Better Auth's callback type also includes change-email, while
          // the emailOTP delivery helper supports the three configured flows.
          const deliveryType = type === "change-email" ? "email-verification" : type;
          await deliverAuthOtp({ email, otp, type: deliveryType });
        },
      }),
      anonymous({
        emailDomainName: "anonymous.maarifabooks.invalid",
        generateName: () => "Mteja wa muda",
        disableDeleteAnonymousUser: true,
        onLinkAccount: async ({ anonymousUser, newUser }) => {
          if (!databasePool) throw new Error("Better Auth database is unavailable.");
          await databasePool.query(
            "select auth_bridge.link_anonymous_user($1::uuid, $2::uuid)",
            [anonymousUser.user.id, newUser.user.id],
          );
        },
      }),
      phoneNumber({
        otpLength: 6,
        expiresIn: 300,
        allowedAttempts: 3,
        signUpOnVerification: {
          getTempEmail: (phone) =>
            `${phone.replace(/[^0-9]/g, "")}@phone.maarifabooks.invalid`,
          getTempName: (phone) => phone,
        },
        sendOTP: async ({ phoneNumber: phone, code }) => {
          const endpoint = process.env.NEON_BETTER_AUTH_OTP_URL;
          const token = process.env.NEON_BETTER_AUTH_OTP_TOKEN;
          if (process.env.NEON_BETTER_AUTH_SMS_ENABLED !== "true" || !endpoint || !token) {
            throw new Error("Huduma ya kutuma OTP haijawezeshwa kwenye mazingira ya majaribio.");
          }
          const response = await fetch(endpoint, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
              "X-Maarifa-Better-Auth-OTP": "1",
            },
            body: JSON.stringify({ phoneNumber: phone, code, eventId: randomUUID() }),
            cache: "no-store",
            signal: AbortSignal.timeout(8_000),
          });
          if (!response.ok) {
            throw new Error("Imeshindikana kutuma OTP. Jaribu tena baadaye.");
          }
        },
        callbackOnVerification: async ({ phoneNumber, user }) => {
          if (!databasePool) throw new Error("Better Auth database is unavailable.");
          if (!/^[0-9a-f-]{36}$/i.test(user.id)) throw new Error("Utambulisho wa akaunti si sahihi.");
          await databasePool.query(
            "select auth_bridge.mark_profile_phone_verified($1::uuid, $2)",
            [user.id, phoneNumber],
          );
        },
      }),
      jwt({
        jwt: {
          issuer: baseURL,
          audience: "authenticated",
          definePayload: ({ user }) => ({
            id: user.id,
            role: "authenticated",
          }),
        },
      }),
    ],
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            if (!databasePool) throw new Error("Better Auth database is unavailable.");
            if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(user.id)) {
              throw new Error("Akaunti haijapata kitambulisho salama cha UUID.");
            }
            const phone = typeof user.phoneNumber === "string" ? user.phoneNumber : typeof user.phone === "string" ? user.phone : null;
            const email =
              typeof user.email === "string" &&
              !user.email.endsWith("@phone.maarifabooks.invalid") &&
              !user.email.endsWith("@anonymous.maarifabooks.invalid")
                ? user.email
                : null;
            await databasePool.query(
              "select auth_bridge.create_profile_for_better_auth($1::uuid, $2, $3, $4, $5, $6)",
              [
                user.id,
                user.name || null,
                phone,
                email,
                user.preferredLanguage === "en" ? "en" : "sw",
                user.smsWelcomeConsent === true,
              ],
            );
          },
        },
      },
    },
  });

  return authInstance;
}

export async function getBetterAuthPublicJwks(): Promise<{ keys: Record<string, unknown>[] }> {
  getBetterAuth();
  if (!databasePool) throw new Error("Better Auth database is unavailable.");
  const result = await databasePool.query(
    'select id, "publicKey", alg from better_auth.jwks where "expiresAt" is null or "expiresAt" > now() order by "createdAt" desc',
  );
  const keys = result.rows.map((row) => {
    const publicKey = JSON.parse(String(row.publicKey));
    if (!publicKey || typeof publicKey !== "object" || typeof publicKey.kty !== "string") {
      throw new Error("Invalid Better Auth public signing key.");
    }
    return { ...publicKey, alg: String(row.alg), kid: String(row.id) };
  });
  if (!keys.length) throw new Error("No active Better Auth signing keys.");
  return { keys };
}

export async function getBetterAuthProfileId(userId: string): Promise<string> {
  getBetterAuth();
  if (!databasePool || !/^[0-9a-f-]{36}$/i.test(userId)) {
    throw new Error("Utambulisho wa akaunti si sahihi.");
  }
  const result = await databasePool.query(
    "select auth_bridge.get_profile_id_for_better_auth($1::uuid) as id",
    [userId],
  );
  const id = result.rows[0]?.id;
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) {
    throw new Error("Wasifu wa mtumiaji haujapatikana.");
  }
  return id;
}

export async function getBetterAuthProfileRole(userId: string): Promise<string | null> {
  getBetterAuth();
  if (!databasePool || !/^[0-9a-f-]{36}$/i.test(userId)) {
    throw new Error("Wasifu wa mtumiaji haujapatikana.");
  }
  const result = await databasePool.query(
    "select auth_bridge.get_profile_role($1::uuid) as role",
    [userId],
  );
  const role = result.rows[0]?.role;
  return typeof role === "string" ? role : null;
}

export async function syncBetterAuthProfileFullName(userId: string, fullName: string): Promise<void> {
  getBetterAuth();
  if (!databasePool || !/^[0-9a-f-]{36}$/i.test(userId)) {
    throw new Error("Wasifu wa mtumiaji haujapatikana.");
  }
  await databasePool.query(
    "select auth_bridge.sync_profile_full_name($1::uuid, $2)",
    [userId, fullName],
  );
}

export async function findBetterAuthUserIdByEmail(email: string): Promise<string | null> {
  getBetterAuth();
  if (!databasePool) return null;
  const result = await databasePool.query(
    'select "id" from better_auth."user" where lower("email") = lower($1) limit 1',
    [email.trim()],
  );
  const id = result.rows[0]?.id;
  return typeof id === "string" ? id : null;
}

export async function getAdminNotificationPhones(): Promise<string[]> {
  getBetterAuth();
  if (!databasePool) return [];
  const result = await databasePool.query(
    "select phone from auth_bridge.get_admin_notification_phones()",
  );
  return result.rows
    .map((row) => row.phone)
    .filter((phone): phone is string => typeof phone === "string" && phone.length > 0);
}

export async function linkAnonymousUserHistory(anonymousUserId: string, newUserId: string): Promise<void> {
  if (!databasePool) throw new Error("Better Auth database is unavailable.");
  if (!/^[0-9a-f-]{36}$/i.test(anonymousUserId) || !/^[0-9a-f-]{36}$/i.test(newUserId) || anonymousUserId === newUserId) {
    throw new Error("Guest account link is invalid.");
  }
  const guest = await databasePool.query(
    'select "isAnonymous" from better_auth."user" where "id" = $1 limit 1',
    [anonymousUserId],
  );
  if (guest.rows[0]?.isAnonymous !== true) throw new Error("The previous account is not a guest account.");
  await databasePool.query(
    "select auth_bridge.link_anonymous_user($1::uuid, $2::uuid)",
    [anonymousUserId, newUserId],
  );
}
