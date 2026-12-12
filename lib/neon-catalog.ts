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
  file_path?: string | null;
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
           price_tzs, cover_path, seller_id, preview_path, file_path, seller_phone
    FROM catalog.approved_book_reader
    WHERE id = ${id}
    LIMIT 1
  `;
  return (rows[0] as ApprovedBook | undefined) ?? null;
}


export type ApprovedAudioChapter = {
  id: string;
  title: string;
  audio_path: string;
  chapter_index: number;
  is_preview: boolean;
};

export async function getApprovedAudioChapters(bookId: string): Promise<ApprovedAudioChapter[]> {
  const sql = getCatalogClient();
  const rows = await sql`
    SELECT id, title, audio_path, chapter_index, is_preview
    FROM catalog.approved_audio_chapters
    WHERE book_id = ${bookId}
    ORDER BY chapter_index ASC
  `;
  return rows as ApprovedAudioChapter[];
}

export type BookStoragePaths = {
  id: string;
  seller_id: string;
  status: string;
  file_path: string | null;
  preview_path: string | null;
  cover_path: string | null;
};

export async function getBookStoragePathsForSeller(bookId: string, sellerId: string): Promise<BookStoragePaths | null> {
  const sql = getCatalogClient();
  const rows = await sql`
    SELECT id, seller_id, status, file_path, preview_path, cover_path
    FROM catalog.book_storage_paths
    WHERE id = ${bookId} AND seller_id = ${sellerId}
    LIMIT 1
  `;
  return (rows[0] as BookStoragePaths | undefined) ?? null;
}

export async function getAdminBookStoragePaths(): Promise<BookStoragePaths[]> {
  const sql = getCatalogClient();
  const rows = await sql`
    SELECT id, seller_id, status, file_path, preview_path, cover_path
    FROM catalog.book_storage_paths
    ORDER BY id
  `;
  return rows as BookStoragePaths[];
}
