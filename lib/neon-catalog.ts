import "server-only";
import { neon } from "@neondatabase/serverless";

export type ApprovedBook = {
  id: string;
  title: string;
  author_name: string | null;
  format: string;
  price_tzs: number;
  cover_path: string | null;
  category: string | null;
};

export async function getApprovedBooks(): Promise<ApprovedBook[]> {
  const databaseUrl = process.env.NEON_CATALOG_DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("Missing read-only Neon catalogue connection");
  }

  const sql = neon(databaseUrl);
  const rows = await sql`
    SELECT id, title, author_name, format, price_tzs, cover_path, category
    FROM catalog.approved_books
    ORDER BY created_at DESC
    LIMIT 1000
  `;

  return rows as ApprovedBook[];
}
