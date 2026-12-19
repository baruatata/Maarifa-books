import Link from "next/link";
import { HomeSelfServiceButton } from "@/components/home-self-service-button";

const categories = ["Biashara", "Elimu", "Maendeleo binafsi", "Dini na falsafa", "Fasihi", "Teknolojia"];

export default function Home() {
  return (
    <main className="fresh-home">
      <section className="fresh-hero">
        <div className="fresh-container">
          <span className="fresh-eyebrow">MAKTABA YA KIDIJITALI</span>
          <h1>Maarifa yanayokufikisha <em>mbali.</em></h1>
          <p className="fresh-lead">Gundua vitabu, panua fikra na jenga maisha unayotamani — ukurasa mmoja baada ya mwingine.</p>
          <form className="fresh-search" action="/vitabu" method="get">
            <label className="fresh-sr-only" htmlFor="fresh-query">Tafuta kitabu au mwandishi</label>
            <span aria-hidden="true">⌕</span>
            <input id="fresh-query" name="q" type="search" placeholder="Tafuta kitabu au mwandishi..." />
            <button type="submit">Tafuta</button>
          </form>
          <div className="fresh-hero-links">
            <Link href="/vitabu">Chunguza maktaba <span>↗</span></Link>
            <Link href="/wauzaji">Anza kuuza vitabu <span>↗</span></Link>
          </div>
        </div>
        <div className="fresh-orbit fresh-orbit-one" aria-hidden="true" />
        <div className="fresh-orbit fresh-orbit-two" aria-hidden="true" />
      </section>

      <section className="fresh-container fresh-discover">
        <div className="fresh-section-heading">
          <div><span className="fresh-kicker">MAENEO YA MAARIFA</span><h2>Chagua unachopenda</h2></div>
          <Link href="/vitabu">Maktaba yote <span>→</span></Link>
        </div>
        <div className="fresh-categories">
          {categories.map((category, index) => (
            <Link href={`/vitabu?category=${encodeURIComponent(category)}`} key={category}>
              <span className="fresh-category-number">0{index + 1}</span>
              <strong>{category}</strong>
              <span className="fresh-category-arrow">↗</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="fresh-container fresh-library">
        <div className="fresh-section-heading">
          <div><span className="fresh-kicker">MAKTABA MPYA</span><h2>Vitabu vinavyosubiriwa</h2></div>
          <span className="fresh-soon">INAANDALIWA</span>
        </div>
        <div className="fresh-empty">
          <div className="fresh-empty-mark">MB</div>
          <h3>Maktaba mpya inaanza hapa.</h3>
          <p>Sehemu hii inajengwa upya. Vitabu vitaongezwa baada ya mfumo mpya wa wauzaji na usimamizi kukamilika.</p>
          <Link href="/wauzaji">Jifunze kuhusu kuuza vitabu <span>→</span></Link>
        </div>
      </section>

      <section className="fresh-help">
        <div className="fresh-container fresh-help-inner">
          <div><span className="fresh-kicker">TUKO PAMOJA</span><h2>Unahitaji msaada?</h2><p>Jihudumie kwa maswali kuhusu matumizi ya MaarifaBooks.</p></div>
          <HomeSelfServiceButton />
        </div>
      </section>
    </main>
  );
}
