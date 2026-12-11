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
  description?: string | null;
  language?: string | null;
  seller_id?: string;
  preview_path?: string | null;
  seller_phone?: string | null;
};

function getCatalogClient() {
  const databaseUrl = process.env.NEON_CATALOG_DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("Missing read-only Neon catalogue connection");
  }
  return neon(databaseUrl);
}

export async function getApprovedBooks(): Promise<ApprovedBook[]> {
  const sql = getCatalogClient();
  const rows = await sql`
    SELECT id, title, author_name, format, price_tzs, cover_path, category
    FROM catalog.approved_books
    ORDER BY created_at DESC
    LIMIT 1000
  `;
  return rows as ApprovedBook[];
}

export async function getApprovedBookById(id: string): Promise<ApprovedBook | null> {
  const sql = getCatalogClient();
  const rows = await sql`
    SELECT id, title, author_name, description, language, category, format,
           price_tzs, cover_path, seller_id, preview_path, seller_phone
    FROM catalog.approved_books
    WHERE id = ${id}
    LIMIT 1
  `;
  return (rows[0] as ApprovedBook | undefined) ?? null;
}
