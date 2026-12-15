import "server-only";

import { betterAuth } from "better-auth";
import { phoneNumber, jwt } from "better-auth/plugins";
import { Pool } from "pg";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";

let authInstance: any;
let databasePool: Pool | undefined;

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

  databasePool = new Pool({
    connectionString: databaseUrl,
    max: 5,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 8_000,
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
    database: {
      dialect: "postgres",
      type: "postgres",
      schemaName: "better_auth",
      casing: "camel",
    },
    advanced: {
      database: { generateId: "uuid" },
      useSecureCookies: process.env.NODE_ENV === "production",
    },
    emailAndPassword: {
      enabled: true,
      // Preview-only while the Resend verification/reset delivery is wired.
      requireEmailVerification: false,
      password: {
        hash: (password) => bcrypt.hash(password, 12),
        verify: ({ hash, password }) => bcrypt.compare(password, hash),
      },
    },
    plugins: [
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
            const phone = typeof user.phoneNumber === "string" ? user.phoneNumber : null;
            const email =
              typeof user.email === "string" &&
              !user.email.endsWith("@phone.maarifabooks.invalid")
                ? user.email
                : null;
            await databasePool.query(
              "select auth_bridge.create_profile_for_better_auth($1::uuid, $2, $3, $4)",
              [user.id, user.name || null, phone, email],
            );
          },
        },
      },
    },
  });

  return authInstance;
}
