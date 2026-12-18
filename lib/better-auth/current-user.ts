import "server-only";

import { headers } from "next/headers";
import { getBetterAuth, getBetterAuthProfileId } from "@/lib/better-auth/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Resolve Better Auth identity to the profile ID used by existing MaarifaBooks
 * records. Newly-created users keep the same UUID; migrated users map back to
 * their original profile UUID so ownership, admin checks and RLS stay aligned.
 * authUserId preserves the Better Auth identity for auth-only operations.
 */
export async function getCurrentUser(): Promise<any | null> {
  try {
    const session = await getBetterAuth().api.getSession({ headers: await headers() });
    if (session?.user?.id) {
      const authUserId = session.user.id;
      const profileId = await getBetterAuthProfileId(authUserId);
      return { ...session.user, id: profileId, authUserId };
    }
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
