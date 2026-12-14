import { notFound } from "next/navigation";
import { NeonAuthMigrationTest } from "@/components/neon-auth-migration-test";

export const dynamic = "force-dynamic";

export default function NeonAuthMigrationTestPage() {
  if (process.env.NEON_AUTH_MIGRATION_TEST_ENABLED !== "true") {
    notFound();
  }

  return <NeonAuthMigrationTest />;
}
