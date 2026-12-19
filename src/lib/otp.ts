import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

function secret() {
  const value = process.env.OTP_SECRET || process.env.SESSION_SECRET;
  if (!value || value.length < 32) throw new Error("OTP_SECRET_NOT_CONFIGURED");
  return value;
}

export function createOtp(phone: string) {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const digest = createHmac("sha256", secret()).update(phone + ":" + code).digest("hex");
  return { code, digest };
}

export function verifyOtp(phone: string, code: string, digest: string) {
  const candidate = createHmac("sha256", secret()).update(phone + ":" + code).digest();
  const stored = Buffer.from(digest, "hex");
  return stored.length === candidate.length && timingSafeEqual(stored, candidate);
}
