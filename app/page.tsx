import { createClient } from "@/lib/supabase/server";
import { ReferenceStorefront } from "@/components/reference-storefront";

type Book = {
  id: string;
  title: string;
  author_name: string | null;
  format: string;
  price_tzs: number;
  cover_path: string | null;
  category: string | null;
};

export default async function Home() {
  const supabase = await createClient();
  const [{ data, count }, { count: freeCount }] = await Promise.all([
    supabase
      .from("books")
      .select("id,title,author_name,format,price_tzs,cover_path,category", { count: "exact" })
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(60),
    supabase
      .from("books")
      .select("id", { count: "exact", head: true })
      .eq("status", "approved")
      .lte("price_tzs", 0),
  ]);

  const books = (data ?? []) as Book[];
  const coverPaths = books.flatMap((book) => book.cover_path ? [book.cover_path] : []);
  const { data: signedCovers } = coverPaths.length
    ? await supabase.storage.from("book-files").createSignedUrls(coverPaths, 86400)
    : { data: [] };
  const covers = new Map(
    (signedCovers ?? []).flatMap((item) => item.path && item.signedUrl ? [[item.path, item.signedUrl] as const] : [])
  );

  return (
    <ReferenceStorefront
      books={books.map((book) => ({
        id: book.id,
        title: book.title,
        author_name: book.author_name,
        format: book.format,
        price_tzs: book.price_tzs,
        category: book.category,
        cover_url: book.cover_path ? covers.get(book.cover_path) ?? null : null,
      }))}
      totalCount={count ?? books.length}
      freeCount={freeCount ?? 0}
    />
  );
}
