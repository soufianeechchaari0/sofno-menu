"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

const L: Record<string, string[]> = {
  fr: ["Réserver une table", "Nom", "Téléphone", "Personnes", "Date et heure", "Envoyer", "Demande envoyée. Le restaurant vous confirmera.", "Envoi impossible."],
  da: ["حجز طابلة", "السمية", "التيليفون", "شحال ديال الناس", "النهار والساعة", "صيفط", "تصيفط الطلب. المطعم غادي يأكد ليك.", "ما تصيفطش الطلب."],
  ar: ["احجز طاولة", "الاسم", "الهاتف", "عدد الأشخاص", "التاريخ والوقت", "إرسال", "تم إرسال الطلب وسيؤكده المطعم.", "تعذر الإرسال."],
  en: ["Book a table", "Name", "Phone", "Guests", "Date and time", "Send", "Request sent. The restaurant will confirm.", "Could not send."],
};
const field: React.CSSProperties = { width: "100%", padding: 10, borderRadius: 10, border: "1px solid var(--line)", background: "var(--card)", color: "var(--ink)" };

export default function Reserve({ rid, lang }: { rid: string; lang: string }) {
  const t = L[lang] ?? L.fr;
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    const { error } = await createClient().rpc("book_table", { p_rid: rid, p_name: f.get("n"), p_phone: f.get("p"), p_party: Number(f.get("q")), p_at: new Date(String(f.get("d"))).toISOString() });
    setBusy(false); setMsg(error ? t[7] : t[6]);
  }
  return (
    <details style={{ maxWidth: 420, margin: "20px auto 0", padding: "0 12px" }}>
      <summary style={{ cursor: "pointer", textAlign: "center", padding: 12, borderRadius: 99, background: "var(--pri)", color: "var(--pi)", fontWeight: 700 }}>📅 {t[0]}</summary>
      <form onSubmit={send} style={{ display: "grid", gap: 8, paddingTop: 10 }}>
        <input name="n" required maxLength={80} placeholder={t[1]} aria-label={t[1]} style={field} />
        <input name="p" required type="tel" pattern="[0-9+ ]{8,20}" placeholder={t[2]} aria-label={t[2]} style={field} />
        <input name="q" required type="number" min={1} max={30} defaultValue={2} aria-label={t[3]} style={field} />
        <input name="d" required type="datetime-local" aria-label={t[4]} style={field} />
        <button disabled={busy} style={{ ...field, fontWeight: 700 }}>{t[5]}</button>
        {msg && <p role="status">{msg}</p>}
      </form>
    </details>
  );
}
