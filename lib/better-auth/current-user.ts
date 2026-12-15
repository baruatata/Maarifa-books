import "server-only";

import { headers } from "next/headers";
import { getBetterAuth } from "@/lib/better-auth/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Resolve the authenticated identity from Better Auth first. Supabase is
 * retained only as a temporary rollback path while legacy routes are moved.
 */
export async function getCurrentUser(): Promise<any | null> {
  try {
    const session = await getBetterAuth().api.getSession({ headers: await headers() });
    if (session?.user?.id) return session.user;
  } catch {
    // Fall through to the legacy session during the staged migration.
  }

  try {
    const legacy = await createClient();
    const { data: { user } } = await legacy.auth.getUser();
    return user ?? null;
  } catch {
    return null;
  }
}
