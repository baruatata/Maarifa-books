"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { invokeNeonSmsClient } from "@/lib/neon-functions-client";

type Seller = { user_id: string; name: string; store_name: string; phone_number: string };

export default function AdminSellerSms({ sellers }: { sellers: Seller[] }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ sent: number; failed: number; details?: { name: string; phone: string; sent: boolean; error?: string }[] } | null>(null);
  const allSelected = sellers.length > 0 && selected.length === sellers.length;
  const selectedSellers = useMemo(() => sellers.filter((seller) => selected.includes(seller.user_id)), [sellers, selected]);

  function toggleAll() {
    setSelected(allSelected ? [] : sellers.map((seller) => seller.user_id));
    setResult(null);
  }

  function toggleOne(id: string) {
    setSelected((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
    setResult(null);
  }

  async function sendSms(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected.length || !message.trim() || sending) return;
    if (!window.confirm("Unakaribia kutuma SMS kwa wauzaji " + selected.length + ". Endelea?")) return;
    setSending(true);
    setResult(null);
    try {
      const supabase = createClient();
      const { data, error } = await invokeNeonSmsClient(
        supabase,
        process.env.NEXT_PUBLIC_NEON_FUNCTION_ADMIN_SEND_SELLER_SMS_URL,
        { user_ids: selected, message: message.trim() },
      );
      if (error) throw new Error(data?.error || error.message);
      if (!data?.success && !data?.results) throw new Error(data?.error || "Imeshindikana kutuma SMS.");
      setResult({ sent: data.sent ?? 0, failed: data.failed ?? 0, details: data.results ?? [] });
    } catch (error) {
      setResult({ sent: 0, failed: selected.length, details: [{ name: "Hitilafu", phone: "", sent: false, error: error instanceof Error ? error.message : "SMS haikutumwa." }] });
    } finally {
      setSending(false);
    }
  }

  return <div className="admin-sms-layout">
    <section className="admin-panel admin-sms-compose">
      <div className="admin-panel-heading"><div><span className="admin-gold-kicker">UJUMBE WA MOJA KWA MOJA</span><h2>Tuma SMS kwa wauzaji</h2></div><span className="admin-count">{selected.length} wamechaguliwa</span></div>
      <p className="admin-description">Ujumbe utatumwa kwenye namba ya simu ya muuzaji kupitia eHub SMS. Chagua muuzaji mmoja au wauzaji wengi.</p>
      <form onSubmit={sendSms}>
        <label className="admin-sms-label" htmlFor="seller-sms-message">Ujumbe wa SMS</label>
        <textarea id="seller-sms-message" value={message} onChange={(event) => { setMessage(event.target.value); setResult(null); }} maxLength={300} rows={5} placeholder="Andika ujumbe wako kwa wauzaji..." required />
        <div className="admin-sms-compose-footer"><small>{message.length}/300 herufi</small><button className="btn" type="submit" disabled={!selected.length || !message.trim() || sending}>{sending ? "Inatuma SMS..." : "Tuma SMS sasa"}</button></div>
      </form>
      {result && <div className={result.failed ? "admin-sms-result has-errors" : "admin-sms-result"} role="status">
        <strong>Matokeo ya utumaji</strong>
        <p>{result.sent} zimekubaliwa kutumwa · {result.failed} zimeshindwa</p>
        <small>Kukubaliwa na eHub hakumaanishi uthibitisho wa mwisho wa kufikishwa; angalia ripoti ya mtoa huduma ikiwa inahitajika.</small>
        {!!result.details?.length && <ul>{result.details.map((item, index) => <li key={item.phone + index}>{item.name} {item.phone && "· " + item.phone}: {item.sent ? "Imekubaliwa" : item.error || "Imeshindwa"}</li>)}</ul>}
      </div>}
    </section>
    <section className="admin-panel admin-sms-recipients">
      <div className="admin-panel-heading"><div><span className="admin-gold-kicker">WAPOKEAJI</span><h2>Wauzaji walioidhinishwa</h2></div><span className="admin-count">{sellers.length} jumla</span></div>
      <label className="admin-sms-select-all"><input type="checkbox" checked={allSelected} onChange={toggleAll} /> Chagua wote</label>
      {sellers.length === 0 ? <div className="admin-empty">Hakuna muuzaji aliyeidhinishwa mwenye taarifa kwa sasa.</div> : <div className="admin-sms-seller-list">{sellers.map((seller) => <label className="admin-sms-seller" key={seller.user_id}>
        <input type="checkbox" checked={selected.includes(seller.user_id)} onChange={() => toggleOne(seller.user_id)} />
        <span><strong>{seller.name}</strong><small>{seller.store_name}</small><small>{seller.phone_number}</small></span>
      </label>)}</div>}
      <p className="admin-sms-selection-note">{selectedSellers.length} kati ya {sellers.length} wamechaguliwa</p>
    </section>
  </div>;
}
