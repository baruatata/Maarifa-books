import type { MetadataRoute } from "next";
import { createClient } from "@/lib/supabase/server";

export const revalidate = 3600;

const siteUrl = "https://maarifabooks.vercel.app";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = [
    { url: siteUrl, changeFrequency: "daily", priority: 1 },
    { url: `${siteUrl}/vitabu`, changeFrequency: "daily", priority: 0.9 },
    { url: `${siteUrl}/wauzaji`, changeFrequency: "weekly", priority: 0.7 },
  ];

  // The Preview build must remain buildable before runtime Neon variables are
  // configured. If the database is unavailable during sitemap generation,
  // keep the public static URLs and let runtime requests use Neon normally.
  try {
    const supabase = await createClient();
    const { data: books, error } = await supabase
      .from("books")
      .select("id, created_at")
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(5000);

    if (!error) {
      for (const book of books ?? []) {
        pages.push({
          url: `${siteUrl}/kitabu/${book.id}`,
          lastModified: book.created_at ? new Date(book.created_at) : undefined,
          changeFrequency: "weekly",
          priority: 0.8,
        });
      }
    }
  } catch {
    // Database-backed URLs will be included once Neon is available at runtime.
  }

  return pages;
}
