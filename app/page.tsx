import Link from "next/link";
import { HomeSelfServiceButton } from "@/components/home-self-service-button";

const categories = [
  { name: "Biashara", icon: "▥", tone: "green" },
  { name: "Elimu", icon: "▤", tone: "blue" },
  { name: "Maendeleo binafsi", icon: "✦", tone: "pink" },
  { name: "Dini na falsafa", icon: "◈", tone: "gold" },
  { name: "Fasihi", icon: "❝", tone: "lavender" },
  { name: "Teknolojia", icon: "⌘", tone: "mint" },
];

function BookStack() {
  return (
    <div className="bw-hero-art" aria-label="Vitabu vya MaarifaBooks">
      <div className="bw-book bw-book-back"><span>MAARIFA</span><strong>Fikra<br/>Mpya</strong><small>SOMA · JIFUNZE</small></div>
      <div className="bw-book bw-book-mid"><span>MAKTABA YA KIDIJITALI</span><strong>Safari ya<br/>Maarifa</strong><small>MAARIFABOOKS</small></div>
      <div className="bw-book bw-book-front"><span>MAARIFABOOKS</span><strong>Jifunze.<br/>Kua.</strong><small>SOMA · JIFUNZE · ENDELEA</small></div>
      <div className="bw-hero-stamp">MAARIFA<br/><b>YANA NGUVU</b></div>
    </div>
  );
}

export default function Home() {
  return (
    <main className="bw-home">
      <section className="bw-hero">
        <div className="bw-hero-copy">
          <span className="bw-eyebrow">KARIBU MAARIFABOOKS</span>
          <h1>Hadithi nzuri.<br/><em>Maarifa makubwa.</em></h1>
          <p>Gundua vitabu vinavyokupa mawazo mapya, kukuza ujuzi na kukusogeza karibu na malengo yako.</p>
          <div className="bw-hero-actions">
            <Link className="bw-primary" href="/vitabu">Chunguza vitabu <span>→</span></Link>
            <Link className="bw-secondary" href="/wauzaji">Uza kitabu chako</Link>
          </div>
          <div className="bw-trust-line"><span>✓</span> Maktaba ya kidijitali inayokua kila siku</div>
        </div>
        <BookStack />
      </section>

      <section className="bw-benefits" aria-label="Faida za MaarifaBooks">
        <div><span>▣</span><strong>Vitabu vya kidijitali</strong><small>Soma popote ulipo</small></div>
        <div><span>⌕</span><strong>Tafuta kwa urahisi</strong><small>Pata unachohitaji</small></div>
        <div><span>♡</span><strong>Jukwaa la waandishi</strong><small>Wauze kazi zako</small></div>
        <div><span>◉</span><strong>Msaada wa karibu</strong><small>Jihudumie muda wowote</small></div>
      </section>

      <section className="bw-section bw-category-section">
        <div className="bw-section-head"><div><span className="bw-overline">VINYWAJI VYA MAARIFA</span><h2>Chagua eneo lako</h2><p>Vitabu kulingana na mambo yanayokuvutia.</p></div><Link href="/vitabu">Makundi yote <span>→</span></Link></div>
        <div className="bw-categories">
          {categories.map((category) => <Link className={`bw-category bw-${category.tone}`} href={`/vitabu?category=${encodeURIComponent(category.name)}`} key={category.name}><span className="bw-category-icon">{category.icon}</span><strong>{category.name}</strong><small>Chunguza vitabu <span>↗</span></small></Link>)}
        </div>
      </section>

      <section className="bw-section bw-books-section">
        <div className="bw-section-head"><div><span className="bw-overline">MAKTABA YETU</span><h2>Vitabu vinavyopatikana</h2><p>Chunguza mkusanyiko wa MaarifaBooks.</p></div><Link href="/vitabu">Tazama maktaba <span>→</span></Link></div>
        <div className="bw-empty-books"><div className="bw-empty-icon">▤</div><div><h3>Maktaba inaandaliwa</h3><p>Vitabu vitaonekana hapa pindi vitakapothibitishwa na kuwekwa kwenye maktaba. Tembelea ukurasa wa maktaba kuona vilivyopo sasa.</p><Link href="/vitabu">Fungua maktaba <span>→</span></Link></div></div>
      </section>

      <section className="bw-promo">
        <div><span className="bw-overline">JIUNGE NA JAMII YA WASOMAJI</span><h2>Kitabu kimoja kinaweza kufungua ulimwengu mpya.</h2><p>Anza safari yako ya kujifunza kupitia MaarifaBooks.</p></div>
        <Link href="/vitabu">Anza kuchunguza <span>→</span></Link>
      </section>

      <section className="bw-seller">
        <div><span className="bw-overline">KWA WAANDISHI NA WACHAPISHAJI</span><h2>Una kitabu? Wafikie wasomaji wengi zaidi.</h2><p>Jisajili kama muuzaji, wasilisha kitabu chako na usimamie mauzo yako kupitia dashibodi ya MaarifaBooks.</p></div>
        <Link href="/wauzaji">Anza kuuza vitabu <span>→</span></Link>
      </section>

      <section className="bw-help"><div><span className="bw-overline">TUKO HAPA KUKUSAIDIA</span><h2>Unahitaji msaada?</h2><p>Tumia Jihudumie kupata maelekezo kuhusu akaunti, vitabu na huduma za MaarifaBooks.</p></div><HomeSelfServiceButton /></section>
    </main>
  );
}
