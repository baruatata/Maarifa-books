"use client";

export async function uploadNeonObject(path: string, file: Blob, contentType?: string) {
  const type = contentType || (file instanceof File ? file.type : "") || "application/octet-stream";
  const response = await fetch("/api/storage/upload-url", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path, contentType: type, size: file.size }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.url) throw new Error(payload.error || "Imeshindikana kuandaa upakiaji wa faili.");
  const uploaded = await fetch(payload.url, { method: "PUT", headers: { "Content-Type": type }, body: file });
  if (!uploaded.ok) throw new Error("Neon Storage imeshindwa kupokea faili. Jaribu tena.");
}
export async function removeNeonObjectsClient(paths: string[]) {
  if (!paths.length) return;
  const response = await fetch("/api/storage/delete", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paths }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || "Imeshindikana kufuta faili kwenye hifadhi.");
}
export async function downloadNeonObject(path: string): Promise<Blob> {
  const response = await fetch("/api/storage/download-url", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.url) throw new Error(payload.error || "Imeshindikana kupata faili.");
  const result = await fetch(payload.url);
  if (!result.ok) throw new Error("Imeshindikana kupakua faili kutoka Neon Storage.");
  return result.blob();
}

export async function getNeonObjectUrl(path: string): Promise<string> {
  const response = await fetch("/api/storage/download-url", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.url) throw new Error(payload.error || "Imeshindikana kupata kiungo cha faili.");
  return payload.url as string;
}
