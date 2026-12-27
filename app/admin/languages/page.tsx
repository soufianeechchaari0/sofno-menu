"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAdmin } from "@/components/admin/ctx";
import { card, H1, pill, pillOn, input } from "@/components/admin/ui";
import { LANGS, CURRENCIES } from "@/lib/languages";

export default function Languages() {
  const { r, setR, refresh } = useAdmin();
  const ready = r.menu_language !== undefined;
  const base = r.menu_language ?? "da";
  const [targets, setTargets] = useState<string[]>(((r.languages ?? []) as string[]).filter((l) => l !== base));
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const toggle = (c: string) => setTargets((t) => (t.includes(c) ? t.filter((x) => x !== c) : [...t, c]));

  async function saveLangs() {
    const { error } = await createClient().from("restaurants").update({ languages: targets }).eq("id", r.id);
    if (error) { setMsg("Enregistrement refusé."); return false; }
    setR({ ...r, languages: targets }); return true;
  }
  async function translate() {
    setBusy(true); setMsg("");
    if (await saveLangs()) {
      try {
        const res = await fetch("/api/translate-menu", { method: "POST" });
        const j = await res.json();
        setMsg(!res.ok ? (j.error ?? "Traduction impossible.") : j.failed?.length ? `Traduction partielle (échec : ${j.failed.join(", ")}). Réessayez.` : targets.length ? "✓ Menu traduit." : "Langues enregistrées.");
        refresh();
      } catch { setMsg("Connexion perdue, réessayez."); }
    }
    setBusy(false);
  }
  async function currency(c: string) {
    const { error } = await createClient().from("restaurants").update({ currency: c }).eq("id", r.id);
    if (!error) { setR({ ...r, currency: c }); refresh(); setMsg("Devise enregistrée."); }
  }

  if (!ready) return (<div className="space-y-4"><H1>Langues du menu</H1><p className={card}>Les langues ne sont pas encore activées sur ce site : exécutez la migration <b>010_languages.sql</b> dans Supabase (SQL Editor), puis rechargez la page.</p></div>);
  return (
    <div className="space-y-4">
      <H1>Langues du menu</H1>
      {msg && <p role="status" className="text-sm text-[var(--pri)]">{msg}</p>}
      <div className={card}>
        <b>Langue d’écriture</b>
        <p className="mt-1">{LANGS.find((l) => l.code === base)?.label} <span className="text-sm text-[var(--mut)]">· vos plats sont écrits dans cette langue.</span></p>
      </div>
      <div className={card}>
        <b>Traduction automatique vers…</b>
        <div className="mt-3 flex flex-wrap gap-2">
          {LANGS.filter((l) => l.code !== base).map((l) => <button key={l.code} className={targets.includes(l.code) ? pillOn : pill} onClick={() => toggle(l.code)}>{targets.includes(l.code) ? "✓ " : ""}{l.label}</button>)}
        </div>
        <button className={pillOn + " mt-4 disabled:opacity-60"} disabled={busy} onClick={translate}>{busy ? "Traduction en cours…" : "Enregistrer et traduire"}</button>
        <p className="mt-2 text-xs text-[var(--mut)]">Relancez la traduction après avoir modifié des plats.</p>
      </div>
      <div className={card}>
        <label className="text-sm font-semibold">Devise du menu
          <select className={input + " mt-1 max-w-xs font-normal"} value={r.currency ?? "MAD"} onChange={(e) => currency(e.target.value)}>{CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}</select>
        </label>
      </div>
    </div>
  );
}
