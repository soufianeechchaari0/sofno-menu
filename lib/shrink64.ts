/** Photo réduite, en base64 JPEG, pour l'envoyer à l'IA. */
export async function toBase64(f: File) {
  const img = await createImageBitmap(f);
  const k = Math.min(1, 1200 / Math.max(img.width, img.height));
  const c = Object.assign(document.createElement("canvas"), { width: img.width * k, height: img.height * k });
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.8).split(",")[1];
}

export async function askStyle(payload: { prompt?: string; image?: string; current?: object }) {
  const res = await fetch("/api/ai/style", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }).catch(() => null);
  const data = await res?.json().catch(() => null);
  return res?.ok && data?.theme ? { theme: data.theme as Record<string, string>, mock: !!data.mock, error: "" } : { theme: null, mock: false, error: (data?.error as string) ?? "Connexion impossible." };
}
