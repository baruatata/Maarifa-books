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
 * Configure NEON_AUTH_READONLY_DATABASE_URL with a server-only, read-only
 * database credential. This helper exposes no arbitrary SQL or user lookup.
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
    SELECT
      p.id::text AS id,
      p.full_name,
      p.role::text AS role,
      m.migration_status
    FROM public.auth_migration_map AS m
    INNER JOIN public.profiles AS p
      ON p.id = m.legacy_user_id
    WHERE m.neon_auth_user_id = ${neonUserId}
    LIMIT 1
  `;

  return (rows[0] as NeonAuthProfile | undefined) ?? null;
}
