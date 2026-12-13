import "server-only";
import { neon } from "@neondatabase/serverless";

export type NeonAuthProfile = {
  id: string;
  full_name: string | null;
  role: string;
  migration_status: string;
};

/**
 * Resolves only the profile belonging to the currently authenticated Neon
 * user. The caller must obtain neonUserId from a verified Neon Auth session;
 * never pass a browser-supplied user ID into this helper.
 *
 * The database credential is restricted to the auth_bridge schema and can
 * execute one SECURITY DEFINER function. It cannot read public tables.
 */
export async function getNeonAuthProfileForSession(
  neonUserId: string,
): Promise<NeonAuthProfile | null> {
  if (!neonUserId || neonUserId.length > 128) {
    throw new Error("Invalid Neon Auth session identity.");
  }

  const databaseUrl = process.env.NEON_AUTH_READONLY_DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("Neon Auth read-only database connection is not configured.");
  }

  const sql = neon(databaseUrl);
  const rows = await sql`
    SELECT id, full_name, role, migration_status
    FROM auth_bridge.get_profile_for_neon_auth(${neonUserId})
    LIMIT 1
  `;

  return (rows[0] as NeonAuthProfile | undefined) ?? null;
}
