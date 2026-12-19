import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { getPool } from "@/lib/db";

const COOKIE_NAME = "maarifa_session";

function key() {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 32) throw new Error("SESSION_SECRET_NOT_CONFIGURED");
  return new TextEncoder().encode(value);
}

export type SessionUser = { id: string; role: "customer" | "seller" | "admin" };

export async function createSession(user: SessionUser) {
  const token = await new SignJWT({ role: user.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(key());

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7
  });
}

export async function readSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    if (!payload.sub || !["customer", "seller", "admin"].includes(String(payload.role))) return null;

    // Re-check the account on every session read so deleted or suspended accounts
    // cannot keep using a previously issued seven-day cookie.
    const result = await getPool().query(
      "select role,seller_status from accounts where id=$1 limit 1",
      [payload.sub]
    );
    const account = result.rows[0];
    if (!account || account.role !== payload.role) return null;
    if (account.role === "seller" && ["suspended", "rejected"].includes(account.seller_status)) return null;

    return { id: payload.sub, role: payload.role as SessionUser["role"] };
  } catch {
    return null;
  }
}

export async function clearSession() {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, "", { httpOnly: true, path: "/", maxAge: 0 });
}
