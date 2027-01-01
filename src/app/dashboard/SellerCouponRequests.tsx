"use client";

import { useEffect, useState } from "react";

type CouponRequest = {
  id: string;
  customer_name: string;
  customer_phone: string;
  payment_reference: string | null;
  status: string;
  created_at: string;
  book_id: string;
  title: string;
};

export default function SellerCouponRequests() {
  const [requests, setRequests] = useState<CouponRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [codes, setCodes] = useState<Record<string,string>>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/seller/coupon-requests");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Maombi hayajapatikana.");
      setRequests(data.requests || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Imeshindikana kupakia maombi.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function confirmPayment(requestId: string) {
    setBusy(requestId);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/seller/coupon-requests/${requestId}/confirm`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Coupon haijatengenezwa.");
      setCodes(current => ({ ...current, [requestId]: data.couponCode }));
      setNotice(data.message || (data.smsSent ? "SMS imetumwa." : "Coupon imetengenezwa."));
      setRequests(current => current.map(item => item.id === requestId ? { ...item, status: "confirmed" } : item));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Imeshindikana kuthibitisha malipo.");
    } finally {
      setBusy("");
    }
  }

  return <section className="seller-coupon-requests">
    <div className="seller-coupon-heading"><div><p className="admin-eyebrow">MAOMBI YA WATEJA</p><h2>Maombi ya coupon</h2></div><button type="button" onClick={load} disabled={loading}>Onyesha upya</button></div>
    {loading && <p className="seller-book-empty">Inapakia maombi...</p>}
    {error && <p className="seller-book-error" role="alert">{error}</p>}
    {notice && <p className="seller-book-success" role="status">{notice}</p>}
    {!loading && !error && requests.length === 0 && <p className="seller-book-empty">Bado hakuna ombi la coupon.</p>}
    <div className="seller-coupon-list">
      {requests.map(item => <article key={item.id}>
        <div className="seller-coupon-info"><strong>{item.title}</strong><span>{item.customer_name} · {item.customer_phone}</span><small>Kumbukumbu ya muamala: <strong>{item.payment_reference || "Haijawekwa"}</strong></small><small>{new Date(item.created_at).toLocaleString("sw-TZ")}</small></div>
        <span className={`seller-book-status status-${item.status}`}>{item.status === "pending" ? "Inasubiri malipo" : "Imethibitishwa"}</span>
        {item.status === "pending" && <button type="button" disabled={!!busy} onClick={() => confirmPayment(item.id)}>{busy === item.id ? "Inathibitisha..." : "Nimethibitisha malipo — toa coupon"}</button>}
        {codes[item.id] && <div className="seller-coupon-code"><span>Coupon ya mteja (ionekane mara hii tu)</span><strong>{codes[item.id]}</strong><button type="button" onClick={() => navigator.clipboard.writeText(codes[item.id])}>Nakili coupon</button><small>Mtumie mteja kwa SMS au WhatsApp.</small></div>}
      </article>)}
    </div>
  </section>;
}
