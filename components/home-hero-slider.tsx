"use client";

import { useLanguage } from "@/components/language-provider";

type HomeSearchBarProps = { q: string; category: string };

export function HomeSearchBar({ q, category }: HomeSearchBarProps) {
  const { en } = useLanguage();

  return (
    <section className="home-search-area" aria-label={en ? "Search books" : "Tafuta vitabu"}>
      <form className="book-search" action="/" method="get" role="search">
        <span aria-hidden="true">⌕</span>
        <input type="search" name="q" defaultValue={q} placeholder={en ? "Search for a book or author..." : "Tafuta kitabu au mwandishi..."} aria-label={en ? "Search books or authors" : "Tafuta kitabu au mwandishi"} />
        {category ? <input type="hidden" name="category" value={category} /> : null}
        <button type="submit">{en ? "Search" : "Tafuta"}</button>
      </form>
    </section>
  );
}
