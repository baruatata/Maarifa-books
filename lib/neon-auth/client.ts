import { createAuthClient } from "@neon/auth/next";

/**
 * Browser client for the isolated Neon Auth migration branch.
 * Do not replace Supabase Auth UI until the email and phone recovery cohorts
 * have a verified migration path and the owner approves the cutover.
 */
export const neonAuthClient = createAuthClient();
