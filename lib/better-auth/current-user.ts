import "server-only";

import { headers } from "next/headers";
import { getBetterAuth, getBetterAuthProfileId } from "@/lib/better-auth/server";

/**
 * Resolve Better Auth identity to the profile ID used by existing MaarifaBooks
 * records. Existing account IDs and ownership remain linked through Neon.
 */
export async function getCurrentUser() {
  try {
    const session = await getBetterAuth().api.getSession({ headers: await headers() });
    if (!session?.user?.id) return null;

    const authUserId = session.user.id;
    const profileId = await getBetterAuthProfileId(authUserId);
    return {
      ...session.user,
      id: profileId,
      authUserId,
      user_metadata: {},
    };
  } catch {
    return null;
  }
}
