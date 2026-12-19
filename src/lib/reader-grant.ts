import { SignJWT, jwtVerify } from "jose";

function signingKey() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET_NOT_CONFIGURED");
  return new TextEncoder().encode(secret);
}

export async function createReaderGrant(bookId: string, phone: string) {
  return new SignJWT({ bookId })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(phone)
    .setIssuedAt()
    .setExpirationTime("30m")
    .sign(signingKey());
}

export async function verifyReaderGrant(token: string, bookId: string) {
  try {
    const { payload } = await jwtVerify(token, signingKey());
    return payload.bookId === bookId && typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}
