import { NextResponse, type NextRequest } from "next/server";

// Authentication and database sessions are handled by Better Auth and Neon.
// No legacy Supabase cookie refresh is performed here.
export function proxy(_request: NextRequest) {
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
