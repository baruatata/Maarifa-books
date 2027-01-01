"use client";

import { useState } from "react";

export default function BookActions({ bookId, accessType, priceTzs, sellerPhone, hasSample }: {
  bookId: string;
  accessType: "free" | "paid";
  priceTzs: number;
  sellerPhone: string | null;
  hasSample: boolean;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [coupon, setCoupon] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function requestCoupon() {
    setBusy(true); setMessage(""); setError("");
    try {
      const response = await fetch(`/api/books/${bookId}/coupon-requests`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ customerName: name, customerPhone: phone, paymentReference })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Ombi halijatumwa.");
      setMessage(data.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Imeshindikana kutuma ombi.");
    } finally { setBusy(false); }
  }

  async function verifyCoupon() {
    setBusy(true); setMessage(""); setError("");
    try {
      const response = await fetch(`/api/books/${bookId}/coupon/verify`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ customerPhone: phone, couponCode: coupon })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Coupon haijathibitishwa.");
      window.location.assign(`/soma/${bookId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Imeshindikana kuthibitisha coupon.");
    } finally { setBusy(false); }
  }

  async function openFreeBook() {
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/books/${bookId}/free-access`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Kitabu hakijafunguka.");
      window.location.assign(`/soma/${bookId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Imeshindikana kufungua kitabu.");
    } finally { setBusy(false); }
  }

  const waNumber = sellerPhone ? sellerPhone.replace(/\D/g, "").replace(/^0/, "255") : "";
  const whatsappUrl = waNumber ? `https://wa.me/${waNumber}?text=${encodeURIComponent("Habari, nahitaji kununua kitabu kupitia MaarifaBooks. Naomba maelekezo ya malipo na namba ya kutuma pesa.")}` : "";

  if (accessType === "free") return <div className="book-action-panel">
    <p>Kitabu hiki ni bure. Huhitaji kufungua akaunti wala kuomba coupon.</p>
    <button type="button" disabled={busy} onClick={openFreeBook}>{busy ? "Inafunguliwa..." : "Soma kitabu bure"}</button>
    {error && <p className="seller-book-error" role="alert">{error}</p>}
  </div>;

  return <div className="book-action-panel">
    {hasSample && <div className="book-action-form"><h3>Soma kabla ya kununua</h3><p>Soma sampuli ya sura ya kwanza bure kabla ya kufanya malipo.</p><a className="primary-btn" href={`/soma/${bookId}/sampuli`}>Soma sura ya kwanza bure</a></div>}
    <div className="book-direct-payment"><span>Bei ya kitabu</span><strong>TSh {Number(priceTzs).toLocaleString("en-US")}</strong>
      {whatsappUrl ? <a href={whatsappUrl} target="_blank" rel="noreferrer">Wasiliana na muuzaji WhatsApp</a> : <small>Wasiliana na muuzaji kupitia maelekezo utakayopokea.</small>}
    </div>
    <div className="book-action-form">
      <h3>1. Lipa kwa muuzaji</h3>
      <p>Bonyeza WhatsApp upate namba na maelekezo ya malipo kutoka kwa muuzaji. Tuma pesa moja kwa moja kwake, kisha hifadhi namba ya muamala uliopokea kwenye SMS ya huduma ya pesa.</p>
      <label>Jina lako<input value={name} onChange={event => setName(event.target.value)} minLength={2} placeholder="Jina kamili" /></label>
      <label>Namba ya simu<input value={phone} onChange={event => setPhone(event.target.value)} inputMode="tel" placeholder="+255..." /></label>
      <label>Namba ya muamala / Transaction ID<input value={paymentReference} onChange={event => setPaymentReference(event.target.value)} minLength={5} maxLength={80} placeholder="Mfano: QH72ABCD90" /></label>
      <button type="button" disabled={busy || name.trim().length < 2 || phone.trim().length < 9 || paymentReference.trim().length < 5} onClick={requestCoupon}>{busy ? "Tafadhali subiri..." : "Tuma uthibitisho wa malipo"}</button>
    </div>
    <div className="book-action-form">
      <h3>2. Subiri uthibitisho, kisha ingiza coupon</h3>
      <p>Muuzaji ataangalia kumbukumbu ya muamala kwenye taarifa zake za malipo. Akithibitisha amepokea pesa, atakutumia coupon ya tarakimu sita kwa SMS.</p>
      <label>Namba ya simu uliyotumia<input value={phone} onChange={event => setPhone(event.target.value)} inputMode="tel" placeholder="+255..." /></label>
      <label>Coupon ya tarakimu 6<input value={coupon} onChange={event => setCoupon(event.target.value.replace(/\D/g, "").slice(0,6))} inputMode="numeric" maxLength={6} placeholder="000000" /></label>
      <button type="button" disabled={busy || coupon.length !== 6 || phone.trim().length < 9} onClick={verifyCoupon}>{busy ? "Inathibitisha..." : "Thibitisha na soma"}</button>
    </div>
    {message && <p className="seller-book-success" role="status">{message}</p>}
    {error && <p className="seller-book-error" role="alert">{error}</p>}
  </div>;
}
