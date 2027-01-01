"use client";

import { useState } from "react";
import SellerActions from "./SellerActions";
import AdminBookReview from "./AdminBookReview";
import AdminSupportInbox from "./AdminSupportInbox";

type Seller = { id: string; full_name: string; email: string; phone: string; seller_status: string; created_at: string };
type Customer = { id: string; full_name: string; email: string; phone: string; created_at: string };
type SelfServiceRequest = { id: string; customer_name: string; customer_phone: string; title: string; status: string; seller_note: string | null; created_at: string };

const tabs = [
  { id: "customers", label: "Wateja" },
  { id: "approvals", label: "Maombi ya idhini" },
  { id: "selfservice", label: "Jihudumie" }
] as const;

export default function AdminTabs({ sellers, customers, requests, error }: {
  sellers: Seller[]; customers: Customer[]; requests: SelfServiceRequest[]; error: string;
}) {
  const [active, setActive] = useState<(typeof tabs)[number]["id"]>("customers");

  return <div className="admin-workspace">
    <nav className="admin-tabs" aria-label="Sehemu za usimamizi">
      {tabs.map(tab => <button key={tab.id} type="button" className={active === tab.id ? "active" : ""} aria-current={active === tab.id ? "page" : undefined} onClick={() => setActive(tab.id)}>
        {tab.label}
        {tab.id === "approvals" && <span>{sellers.filter(s => s.seller_status === "pending").length}</span>}
        {tab.id === "selfservice" && <span>{requests.filter(r => r.status === "pending").length}</span>}
      </button>)}
    </nav>

    {error && <div className="auth-message">{error}</div>}

    {active === "customers" && <section className="admin-tab-panel">
      <div className="admin-section-heading"><div><p className="admin-eyebrow">WATEJA</p><h2>Orodha ya wateja</h2><p>Simamia na angalia akaunti za wasomaji waliojisajili.</p></div><strong>{customers.length} wateja</strong></div>
      <div className="admin-seller-list">
        {customers.map(customer => <article key={customer.id}>
          <div><strong>{customer.full_name}</strong><span>{customer.email || "Hakuna barua pepe"} · {customer.phone || "Hakuna simu"}</span><small>Mteja</small></div>
          <time>{new Date(customer.created_at).toLocaleDateString("sw-TZ")}</time>
        </article>)}
        {!customers.length && <p className="admin-tab-empty">Hakuna akaunti za wateja kwa sasa.</p>}
      </div>
    </section>}

    {active === "approvals" && <section className="admin-tab-panel">
      <div className="admin-section-heading"><div><p className="admin-eyebrow">UTHIBITISHO</p><h2>Maombi ya kuidhinisha</h2><p>Idhinisha wauzaji na kagua vitabu kabla havijaonekana kwenye maktaba.</p></div></div>
      <h3 className="admin-subheading">Maombi ya wauzaji</h3>
      <div className="admin-seller-list">
        {sellers.map(seller => <article key={seller.id}>
          <div><strong>{seller.full_name}</strong><span>{seller.email} · {seller.phone}</span><small>{seller.seller_status}</small></div>
          <time>{new Date(seller.created_at).toLocaleDateString("sw-TZ")}</time><SellerActions id={seller.id} status={seller.seller_status}/>
        </article>)}
        {!sellers.length && <p className="admin-tab-empty">Hakuna maombi ya wauzaji kwa sasa.</p>}
      </div>
      <AdminBookReview />
    </section>}

    {active === "selfservice" && <section className="admin-tab-panel">
      <div className="admin-section-heading"><div><p className="admin-eyebrow">HUDUMA KWA WATEJA</p><h2>Maombi ya Jihudumie</h2><p>Orodha ya maombi ya coupon yaliyotumwa na wateja kupitia mfumo wa Jihudumie.</p></div><strong>{requests.length} maombi</strong></div>
      <div className="admin-seller-list">
        {requests.map(request => <article key={request.id}>
          <div><strong>{request.customer_name} · {request.title}</strong><span>{request.customer_phone}</span><small>Hali: {request.status === "confirmed" ? "Imethibitishwa" : request.status === "cancelled" ? "Imefutwa" : "Inasubiri"}{request.seller_note ? " · " + request.seller_note : ""}</small></div>
          <time>{new Date(request.created_at).toLocaleDateString("sw-TZ")}</time>
        </article>)}
        {!requests.length && <p className="admin-tab-empty">Hakuna maombi ya Jihudumie kwa sasa.</p>}
      </div>
      <AdminSupportInbox />
    </section>}
  </div>;
}
