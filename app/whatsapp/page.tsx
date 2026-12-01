"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/components/language-provider";

type HelpItem = {
  id: string;
  icon: string;
  titleSw: string;
  titleEn: string;
  summarySw: string;
  summaryEn: string;
  bodySw: string[];
  bodyEn: string[];
  href?: string;
  linkSw?: string;
  linkEn?: string;
};

const helpItems: HelpItem[] = [
  {
    id: "books", icon: "📚",
    titleSw: "Tafuta vitabu", titleEn: "Browse books",
    summarySw: "Tazama vitabu vinavyopatikana sokoni.",
    summaryEn: "Explore books available in the marketplace.",
    bodySw: ["Fungua ukurasa wa vitabu na utafute kwa jina la kitabu au mwandishi.", "Chagua kitabu kuona maelezo, bei na sampuli ya bure ikiwa ipo."],
    bodyEn: ["Open the books page and search by title or author.", "Choose a book to see its details, price and free preview when available."],
    href: "/#vitabu", linkSw: "Fungua vitabu", linkEn: "Browse books"
  },
  {
    id: "buy", icon: "🛍️",
    titleSw: "Jinsi ya kununua", titleEn: "How to buy",
    summarySw: "Hatua za kulipia kitabu na kupata coupon.",
    summaryEn: "Steps to pay for a book and receive a coupon.",
    bodySw: ["Chagua kitabu na bonyeza kitufe cha WhatsApp ili kuwasiliana na muuzaji.", "Lipa moja kwa moja kwa muuzaji kwa kufuata maelekezo yake. Hakikisha fedha zimepokelewa.", "Rudi kwenye ukurasa wa kitabu, tuma ombi la coupon na subiri muuzaji akutumie msimbo."],
    bodyEn: ["Choose a book and use its WhatsApp button to contact the seller.", "Pay the seller directly using their instructions. Make sure the payment is received.", "Return to the book page, submit a coupon request and wait for the seller to send your code."],
    href: "/mafunzo", linkSw: "Soma mwongozo", linkEn: "Read the guide"
  },
  {
    id: "coupon", icon: "🎟️",
    titleSw: "Ombi la coupon", titleEn: "Coupon help",
    summarySw: "Jinsi ya kuomba au kutumia coupon yako.",
    summaryEn: "How to request or use your coupon.",
    bodySw: ["Baada ya kulipa, fungua ukurasa wa kitabu husika na uchague kutuma ombi la coupon.", "Weka namba yako ya simu na kumbukumbu ya muamala ili muuzaji aweze kuthibitisha malipo.", "Muuzaji akishathibitisha malipo atakutumia coupon. Chagua sehemu ya kuingiza coupon na ufuate maelekezo."],
    bodyEn: ["After paying, open the relevant book page and submit a coupon request.", "Enter your phone number and transaction reference so the seller can verify the payment.", "Once payment is confirmed, the seller will send your coupon. Open the coupon entry area and follow the instructions."],
    href: "/mafunzo", linkSw: "Mwongozo wa coupon", linkEn: "Coupon guide"
  },
  {
    id: "read", icon: "📖",
    titleSw: "Jinsi ya kusoma", titleEn: "How to read",
    summarySw: "Fungua kitabu chako baada ya kupata ruhusa.",
    summaryEn: "Open your book after access is granted.",
    bodySw: ["Baada ya coupon kuthibitishwa, fungua tena ukurasa wa kitabu.", "Bonyeza kitufe cha kusoma ili kufungua kitabu kwenye kisomaji cha MaarifaBooks.", "Ukipata tatizo la kufunguka au maandishi kuonekana vibaya, wasiliana na mhudumu."],
    bodyEn: ["After your coupon is verified, reopen the book page.", "Select the read button to open the book in the MaarifaBooks reader.", "If the book does not open or text looks incorrect, contact support."],
    href: "/mafunzo", linkSw: "Mwongozo wa matumizi", linkEn: "User guide"
  },
  {
    id: "seller", icon: "🏪",
    titleSw: "Kuwa muuzaji", titleEn: "Become a seller",
    summarySw: "Jifunze jinsi ya kuomba kuuza vitabu.",
    summaryEn: "Learn how to apply to sell books.",
    bodySw: ["Fungua ukurasa wa wauzaji na uingie au jisajili.", "Jaza jina la duka, namba ya WhatsApp na maelezo yanayotakiwa, kisha tuma ombi.", "Timu ya MaarifaBooks itakagua ombi lako. Ukikubaliwa utaweza kutumia dashibodi ya muuzaji."],
    bodyEn: ["Open the seller page and sign in or register.", "Enter your store name, WhatsApp number and the required details, then submit your application.", "The MaarifaBooks team will review your application. If approved, you can use the seller dashboard."],
    href: "/wauzaji", linkSw: "Omba kuwa muuzaji", linkEn: "Apply to become a seller"
  },
  {
    id: "account", icon: "👤",
    titleSw: "Msaada wa akaunti", titleEn: "Account help",
    summarySw: "Msaada wa kuingia, kujisajili au akaunti yako.",
    summaryEn: "Help with sign-in, registration or your account.",
    bodySw: ["Kwa akaunti ya mnunuzi, fungua sehemu ya Jihudumie.", "Ikiwa umesahau taarifa za kuingia au akaunti haifunguki, wasiliana na mhudumu kupitia WhatsApp.", "Usimtumie mtu yeyote nenosiri au msimbo wa uthibitisho."],
    bodyEn: ["For a buyer account, open the Self-service area.", "If you have trouble signing in or opening your account, contact support on WhatsApp.", "Never share your password or verification code with anyone."],
    href: "/ingia?next=%2Fdashboard%2Fjihudumie", linkSw: "Fungua akaunti", linkEn: "Open account"
  },
  {
    id: "support", icon: "💬",
    titleSw: "Ongea na mhudumu", titleEn: "Talk to support",
    summarySw: "Pata msaada wa moja kwa moja kupitia WhatsApp.",
    summaryEn: "Get direct help through WhatsApp.",
    bodySw: ["Bonyeza kitufe cha WhatsApp hapa chini kuanza mazungumzo na timu ya MaarifaBooks.", "Eleza tatizo lako na, inapohusika, taja jina la kitabu. Usitume nenosiri au msimbo wa uthibitisho."],
    bodyEn: ["Use the WhatsApp button below to start a conversation with the MaarifaBooks team.", "Describe your issue and, where relevant, include the book title. Do not send passwords or verification codes."]
  }
];

export default function WhatsAppHelpPage() {
  const { en } = useLanguage();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = useMemo(() => helpItems.find((item) => item.id === selectedId) ?? null, [selectedId]);
  const t = (sw: string, english: string) => en ? english : sw;
  const whatsappUrl = (topic?: string) => {
    const message = topic
      ? (en ? `Hello MaarifaBooks, I need help with: ${topic}.` : `Habari MaarifaBooks, nahitaji msaada kuhusu: ${topic}.`)
      : (en ? "Hello MaarifaBooks, I need customer support." : "Habari MaarifaBooks, nahitaji msaada wa huduma kwa wateja.");
    return `https://wa.me/255717001506?text=${encodeURIComponent(message)}`;
  };

  return (
    <main className="wa-help">
      <section className="wa-hero">
        <div className="wa-hero-inner">
          <p className="wa-eyebrow">MAARIFABOOKS · {t("HUDUMA KWA WATEJA", "CUSTOMER CARE")}</p>
          <h1>{t("Karibu kwenye kituo cha msaada", "Welcome to the help centre")}</h1>
          <p>{t("Chagua huduma unayohitaji. Tutakuongoza hatua kwa hatua.", "Choose the help you need. We’ll guide you step by step.")}</p>
          <a className="wa-main-cta" href={whatsappUrl()} target="_blank" rel="noopener noreferrer">
            <span aria-hidden="true">☏</span> {t("Ongea nasi WhatsApp", "Chat with us on WhatsApp")}
          </a>
        </div>
        <div className="wa-hero-mark" aria-hidden="true">📚</div>
      </section>

      <section className="wa-content">
        <div className="wa-section-heading">
          <div>
            <p className="wa-eyebrow wa-dark-eyebrow">{t("TUNAKUSAIDIA", "HOW CAN WE HELP?")}</p>
            <h2>{t("Chagua huduma", "Choose a service")}</h2>
          </div>
          <span className="wa-count">{t("HUDUMA 7", "7 SERVICES")}</span>
        </div>

        <div className="wa-grid">
          {helpItems.map((item, index) => (
            <a
              key={item.id}
              className="wa-card"
              href={whatsappUrl(t(item.titleSw, item.titleEn))}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t(`Wasiliana nasi WhatsApp kuhusu ${item.titleSw}`, `Contact us on WhatsApp about ${item.titleEn}`)}
            >
              <span className="wa-card-top"><span className="wa-icon" aria-hidden="true">{item.icon}</span><span className="wa-number">0{index + 1}</span></span>
              <strong>{t(item.titleSw, item.titleEn)}</strong>
              <span className="wa-card-summary">{t(item.summarySw, item.summaryEn)}</span>
              <span className="wa-card-more">{t("Endelea WhatsApp", "Continue to WhatsApp")} <span aria-hidden="true">↗</span></span>
            </a>
          ))}
        </div>

        {selected && (
          <section className="wa-detail" id="wa-detail" aria-live="polite">
            <div className="wa-detail-heading">
              <span className="wa-icon">{selected.icon}</span>
              <div><p className="wa-eyebrow wa-dark-eyebrow">{t("MAELEZO YA HUDUMA", "SERVICE DETAILS")}</p><h2>{t(selected.titleSw, selected.titleEn)}</h2></div>
              <button type="button" className="wa-close" onClick={() => setSelectedId(null)} aria-label={t("Funga maelezo", "Close details")}>×</button>
            </div>
            <ol>{(en ? selected.bodyEn : selected.bodySw).map((line) => <li key={line}>{line}</li>)}</ol>
            <div className="wa-detail-actions">
              {selected.href && <Link className="wa-secondary-cta" href={selected.href}>{t(selected.linkSw ?? "Endelea", selected.linkEn ?? "Continue")} <span aria-hidden="true">→</span></Link>}
              <a className="wa-whatsapp-cta" href={whatsappUrl(t(selected.titleSw, selected.titleEn))} target="_blank" rel="noopener noreferrer">WhatsApp <span aria-hidden="true">↗</span></a>
            </div>
          </section>
        )}

        <div className="wa-bottom-help">
          <div><strong>{t("Bado unahitaji msaada?", "Still need help?")}</strong><p>{t("Timu yetu ipo tayari kukusaidia kupitia WhatsApp.", "Our team is ready to help you on WhatsApp.")}</p></div>
          <a href={whatsappUrl()} target="_blank" rel="noopener noreferrer">{t("Wasiliana nasi", "Contact us")} ↗</a>
        </div>
      </section>

      <footer className="wa-footer">
        <Link href="/">MaarifaBooks</Link>
        <span>{t("Maarifa yako, hatua yako inayofuata.", "Your knowledge, your next step.")}</span>
        <Link href="/">{t("Rudi mwanzo", "Back to home")}</Link>
      </footer>

      <style jsx>{`
        .wa-help{--wa-navy:#101d36;--wa-gold:#d7ad5a;--wa-cream:#f7f5f0;min-height:70vh;background:#f8f9fc;color:#172033;font-family:Ubuntu,Arial,sans-serif}
        .wa-hero{position:relative;overflow:hidden;display:flex;align-items:center;justify-content:space-between;gap:30px;padding:54px max(7vw,22px);background:linear-gradient(115deg,#101d36 0%,#1a2c4b 68%,#263b60 100%);color:#fff}
        .wa-hero:after{content:"";position:absolute;width:360px;height:360px;border:1px solid #d7ad5a55;border-radius:50%;right:10%;top:-205px}
        .wa-hero-inner{position:relative;z-index:1;max-width:700px}
        .wa-eyebrow{margin:0 0 12px;color:#e6c47e;font-size:11px;font-weight:800;letter-spacing:2px}
        .wa-hero h1{max-width:650px;margin:0 0 13px;color:#fff;font-size:clamp(30px,5vw,48px);line-height:1.12}
        .wa-hero p:not(.wa-eyebrow){max-width:560px;margin:0 0 22px;color:#dce4f1;font-size:16px;line-height:1.7}
        .wa-main-cta,.wa-whatsapp-cta{display:inline-flex;align-items:center;justify-content:center;gap:9px;min-height:46px;padding:0 19px;border-radius:9px;background:var(--wa-gold);color:#101d36!important;font-weight:800}
        .wa-main-cta span{font-size:20px}
        .wa-hero-mark{position:relative;z-index:1;display:grid;place-items:center;width:150px;height:150px;flex:0 0 150px;border:1px solid #d7ad5a88;border-radius:50%;background:#ffffff0b;font-size:65px}
        .wa-content{max-width:1120px;margin:0 auto;padding:44px 24px 12px}
        .wa-section-heading{display:flex;align-items:end;justify-content:space-between;gap:20px;margin-bottom:20px}
        .wa-dark-eyebrow{color:#9a702c}
        .wa-section-heading h2,.wa-detail h2{margin:0;color:var(--wa-navy);font-size:28px}
        .wa-count{padding:8px 11px;border:1px solid #e6d8b8;border-radius:99px;color:#8b672d;font-size:10px;font-weight:800;letter-spacing:1px;white-space:nowrap}
        .wa-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:15px}
        .wa-card{min-height:190px;text-decoration:none;padding:19px;text-align:left;border:1px solid #e7e8ed;border-radius:13px;background:#fff;color:#172033;cursor:pointer;display:flex;flex-direction:column;align-items:flex-start;transition:border-color .18s,transform .18s,box-shadow .18s}
        .wa-card:hover,.wa-card:focus-visible{border-color:#d7ad5a;box-shadow:0 9px 25px #101d3610;transform:translateY(-2px);outline:none}
        .wa-card-top{display:flex;align-items:center;justify-content:space-between;width:100%;margin-bottom:13px}
        .wa-icon{display:grid;place-items:center;width:42px;height:42px;border-radius:11px;background:#f6f0e3;font-size:22px;flex:0 0 42px}
        .wa-number{color:#a3a9b5;font-size:11px;font-weight:800;letter-spacing:1px}
        .wa-card strong{margin-bottom:7px;color:var(--wa-navy);font-size:16px}
        .wa-card-summary{color:#697386;font-size:13px;font-weight:400;line-height:1.55}
        .wa-card-more{display:flex;align-items:center;justify-content:space-between;width:100%;margin-top:auto;padding-top:15px;color:#946c2a;font-size:12px;font-weight:800}
        .wa-detail{margin-top:22px;padding:24px;border:1px solid #e5d8ba;border-radius:14px;background:#fff;box-shadow:0 12px 30px #101d3609}
        .wa-detail-heading{display:flex;align-items:center;gap:13px}
        .wa-detail-heading .wa-eyebrow{margin-bottom:5px}
        .wa-close{margin-left:auto;width:42px;height:42px;border:1px solid #e7e8ed;border-radius:50%;background:#fff;color:#101d36;font-size:26px;cursor:pointer}
        .wa-detail ol{padding-left:23px;margin:20px 0;color:#515d70;line-height:1.8;font-size:14px}
        .wa-detail li{padding-left:5px;margin:7px 0}
        .wa-detail-actions{display:flex;flex-wrap:wrap;gap:10px}
        .wa-secondary-cta{display:inline-flex;align-items:center;justify-content:center;gap:9px;min-height:46px;padding:0 17px;border:1px solid #d7ad5a;border-radius:9px;color:#101d36!important;font-weight:800}
        .wa-bottom-help{display:flex;align-items:center;justify-content:space-between;gap:20px;margin:26px 0 15px;padding:21px 23px;border-radius:13px;background:#edf0f5}
        .wa-bottom-help strong{color:#101d36;font-size:16px}
        .wa-bottom-help p{margin:5px 0 0;color:#687184;font-size:13px}
        .wa-bottom-help>a{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 16px;border-radius:9px;background:#101d36;color:#fff!important;font-size:13px;font-weight:800;white-space:nowrap}
        .wa-footer{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:22px max(7vw,22px);margin-top:20px;background:#0b1528;color:#b8c1d0;font-size:12px}
        .wa-footer a{color:#e7c783!important;font-weight:800}
        @media(max-width:760px){.wa-hero{padding:38px 22px}.wa-hero-mark{width:95px;height:95px;flex-basis:95px;font-size:42px}.wa-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:11px}.wa-content{padding:32px 15px 8px}.wa-card{min-height:184px;padding:15px}.wa-section-heading h2,.wa-detail h2{font-size:24px}}
        @media(max-width:480px){.wa-hero{padding:34px 18px}.wa-hero-mark{display:none}.wa-hero h1{font-size:32px}.wa-hero p:not(.wa-eyebrow){font-size:14px}.wa-grid{grid-template-columns:1fr}.wa-card{min-height:0}.wa-bottom-help{align-items:flex-start;flex-direction:column}.wa-bottom-help>a{width:100%}.wa-footer{flex-wrap:wrap;padding:20px 17px}}
        @media(prefers-reduced-motion:reduce){.wa-card{transition:none}}
      `}</style>
    </main>
  );
}
