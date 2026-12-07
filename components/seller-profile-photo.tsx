"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function SellerProfilePhoto({ initialUrl, currentPath }: { initialUrl: string | null; currentPath: string | null }) {
  const [imageUrl, setImageUrl] = useState(initialUrl);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  async function uploadPhoto(file?: File) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setMessage("Tumia picha ya JPG, PNG au WebP.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setMessage("Picha isizidi MB 5.");
      return;
    }

    setBusy(true);
    setMessage("");
    const supabase = createClient();
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      setBusy(false);
      setMessage("Tafadhali ingia tena kwenye akaunti yako.");
      return;
    }

    const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `${user.id}/avatars/${Date.now()}.${extension}`;
    const { error: uploadError } = await supabase.storage.from("book-files").upload(path, file, {
      contentType: file.type,
      cacheControl: "3600",
      upsert: false,
    });
    if (uploadError) {
      setBusy(false);
      setMessage("Picha haikupakiwa. Hakikisha akaunti yako ya muuzaji imeidhinishwa kisha jaribu tena.");
      return;
    }

    const { error: metadataError } = await supabase.auth.updateUser({ data: { avatar_path: path } });
    if (metadataError) {
      await supabase.storage.from("book-files").remove([path]);
      setBusy(false);
      setMessage("Picha imepakiwa lakini haikuweza kuhifadhiwa kwenye wasifu. Jaribu tena.");
      return;
    }

    const { data: signed } = await supabase.storage.from("book-files").createSignedUrl(path, 3600);
    setImageUrl(signed?.signedUrl ?? null);
    if (currentPath && currentPath.startsWith(`${user.id}/avatars/`)) {
      await supabase.storage.from("book-files").remove([currentPath]);
    }
    setBusy(false);
    setMessage("Picha ya wasifu imehifadhiwa.");
    router.refresh();
  }

  async function removePhoto() {
    setBusy(true);
    setMessage("");
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setBusy(false);
      setMessage("Tafadhali ingia tena kwenye akaunti yako.");
      return;
    }
    const { error } = await supabase.auth.updateUser({ data: { avatar_path: null } });
    if (error) {
      setBusy(false);
      setMessage("Imeshindikana kuondoa picha. Jaribu tena.");
      return;
    }
    if (currentPath && currentPath.startsWith(`${user.id}/avatars/`)) {
      await supabase.storage.from("book-files").remove([currentPath]);
    }
    setImageUrl(null);
    setBusy(false);
    setMessage("Picha ya wasifu imeondolewa.");
    router.refresh();
  }

  return <section className="panel form" style={{ padding: 22 }}>
    <div style={{ display: "flex", alignItems: "center", gap: 18, flexWrap: "wrap" }}>
      {imageUrl ? <img src={imageUrl} alt="Picha ya wasifu" width={112} height={112} style={{ width: 112, height: 112, objectFit: "cover", borderRadius: "50%", border: "3px solid #d6b45d" }} /> : <div aria-label="Hakuna picha ya wasifu" style={{ width: 112, height: 112, borderRadius: "50%", background: "#eef1f5", display: "grid", placeItems: "center", color: "#101d36", fontSize: 38 }}>👤</div>}
      <div style={{ flex: "1 1 220px" }}>
        <h2 style={{ marginTop: 0 }}>Picha ya wasifu</h2>
        <p className="muted">Pakia picha inayoonekana vizuri. Aina zinazokubalika ni JPG, PNG au WebP; kiwango cha juu ni MB 5.</p>
        <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(event) => uploadPhoto(event.target.files?.[0])} />
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button className="btn" type="button" disabled={busy} onClick={() => inputRef.current?.click()}>{busy ? "Subiri..." : imageUrl ? "Badili picha" : "Pakia picha"}</button>
          {imageUrl && <button className="btn btn-outline" type="button" disabled={busy} onClick={removePhoto}>Ondoa picha</button>}
        </div>
      </div>
    </div>
    {message && <p className="notice" role="status">{message}</p>}
  </section>;
}
