"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function SellerActions({ id, status }: { id: string; status: string }) {
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const router = useRouter();

  async function change(nextStatus: "approved"|"rejected"|"suspended") {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/admin/sellers/${id}/status`, {
        method:"PATCH",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({status:nextStatus})
      });
      const data = await response.json();
      if (!response.ok) setMessage(data.error || "Imeshindikana.");
      else router.refresh();
    } catch {
      setMessage("Mtandao haupatikani.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="seller-actions">
    {status!=="approved"&&<button disabled={busy} onClick={()=>change("approved")}>Idhinisha</button>}
    {status!=="rejected"&&<button className="reject" disabled={busy} onClick={()=>change("rejected")}>Kataa</button>}
    {status==="approved"&&<button className="reject" disabled={busy} onClick={()=>change("suspended")}>Simamisha</button>}
    {message&&<small role="status">{message}</small>}
  </div>;
}
