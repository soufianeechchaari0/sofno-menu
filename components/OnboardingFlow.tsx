"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Item = { name: string; description: string; price: number };
type Cat = { name: string; items: Item[] };

import { TEMPLATES } from "@/lib/templates";

const FIELDS = [
  ["name", "Nom du restaurant ou snack"],
  ["whatsapp", "WhatsApp (avec indicatif, ex. 212600000000)"],
  ["maps_url", "Lien Google Maps (https://…)"],
  ["instagram_url", "Lien Instagram (https://…)"],
  ["facebook_url", "Lien Facebook (https://…)"],
  ["tiktok_url", "Lien TikTok (https://…)"],
] as const;
type Info = Record<(typeof FIELDS)[number][0], string>;

const field = "w-full rounded-lg border border-[var(--line)] bg-[var(--card)] px-3 py-2";
const primary = "rounded-lg bg-[var(--pri)] px-4 py-2 font-semibold text-[var(--pi)] disabled:opacity-50";
const ghost = "rounded-lg border border-[var(--line)] px-3 py-2 text-sm";

export default function OnboardingFlow({ userId }: { userId: string }) {
  const [info, setInfo] = useState<Info>({ name: "", whatsapp: "", maps_url: "", instagram_url: "", facebook_url: "", tiktok_url: "" });
  const [logo, setLogo] = useState<File | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [cats, setCats] = useState<Cat[] | null>(null);
  const [color, setColor] = useState("#0f7a55");
  const [tpl, setTpl] = useState("t6");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [slug, setSlug] = useState("");

  async function analyze() {
    setError("");
    if (!info.name.trim()) return setError("Ajoutez le nom de votre établissement.");
    if (!photo) return setError("Ajoutez la photo de votre menu.");
    setBusy(true);
    try {
      const body = new FormData();
      body.append("menu", photo);
      const res = await fetch("/api/extract-menu", { method: "POST", body });
      const data = await res.json();
      if (!res.ok) return setError(data.error ?? "L'analyse a échoué.");
      setCats(data.categories);
      if (data.brand_color) setColor(data.brand_color);
    } catch {
      setError("Connexion impossible. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  async function publish() {
    if (!cats) return;
    setError("");
    const clean = cats
      .map((c) => ({ ...c, name: c.name.trim(), items: c.items.filter((i) => i.name.trim()) }))
      .filter((c) => c.name && c.items.length);
    if (!clean.length) return setError("Ajoutez au moins un plat.");
    setBusy(true);
    try {
      let logo_url: string | null = null;
      if (logo) {
        const sb = createClient();
        const ext = logo.type === "image/png" ? "png" : logo.type === "image/webp" ? "webp" : "jpg";
        const path = `${userId}/${crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await sb.storage.from("logos").upload(path, logo, { contentType: logo.type });
        if (upErr) return setError("Logo refusé (PNG, JPG ou WebP, 1 Mo maximum).");
        logo_url = sb.storage.from("logos").getPublicUrl(path).data.publicUrl;
      }
      const res = await fetch("/api/menus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...info, whatsapp: info.whatsapp.replace(/\D/g, ""), logo_url, primary_color: color, template_id: tpl, categories: clean }),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.error ?? "Publication impossible.");
      setSlug(data.slug);
    } catch {
      setError("Connexion impossible. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  const setCat = (ci: number, f: (c: Cat) => Cat) => setCats((cs) => cs!.map((c, i) => (i === ci ? f(c) : c)));

  if (slug) {
    return (
      <div className="rounded-xl border border-[var(--line)] bg-[var(--card)] p-4">
        <h2 className="text-xl font-bold">Votre menu est publié</h2>
        <p className="mt-2">Votre lien : <b dir="ltr">{location.origin}/{slug}</b></p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="rounded-lg border px-3 py-2" onClick={() => navigator.clipboard.writeText(`${location.origin}/${slug}`)}>Copier le lien</button>
          <a className="rounded-lg border px-3 py-2" href={`https://wa.me/?text=${encodeURIComponent(`${location.origin}/${slug}`)}`} target="_blank" rel="noreferrer">Partager sur WhatsApp</a>
          <a className="rounded-lg bg-[var(--pri)] px-3 py-2 text-[var(--pi)]" href="/admin">QR code et commandes</a>
        </div>
        <p className="mt-1 text-sm text-[var(--mut)]">La page publique arrive à la phase 2.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="rounded-lg bg-red-100 p-3 text-sm text-red-800">{error}</p>}

      {!cats ? (
        <div className="space-y-3">
          {FIELDS.map(([k, label]) => (
            <label key={k} className="block text-sm">
              {label}
              <input className={field} value={info[k]} onChange={(e) => setInfo({ ...info, [k]: e.target.value })} />
            </label>
          ))}
          <label className="block text-sm">
            Logo (PNG, JPG ou WebP, facultatif)
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setLogo(e.target.files?.[0] ?? null)} />
          </label>
          <label className="block text-sm">
            Photo de votre menu (PNG, JPG ou WebP, 5 Mo maximum)
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
          </label>
          <button className={primary + " w-full"} disabled={busy} onClick={analyze}>
            {busy ? "Analyse en cours…" : "Analyser mon menu"}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-[var(--mut)]">Vérifiez les plats avant de publier. Les prix à 0 sont à compléter.</p>
          <label className="flex items-center gap-3 text-sm">
            Couleur du menu
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
          </label>
          <label className="block text-sm">
            Modèle du menu ({TEMPLATES.length})
            <select className={field} value={tpl} onChange={(e) => setTpl(e.target.value)}>
              {TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.name.fr} ({t.layout})</option>)}
            </select>
          </label>
          {cats.map((c, ci) => (
            <section key={ci} className="space-y-2 rounded-xl border border-[var(--line)] bg-[var(--card)] p-3">
              <div className="flex gap-2">
                <input className={field + " font-semibold"} value={c.name} aria-label="Catégorie"
                  onChange={(e) => setCat(ci, (x) => ({ ...x, name: e.target.value }))} />
                <button className={ghost} onClick={() => setCats(cats.filter((_, i) => i !== ci))}>Supprimer</button>
              </div>
              {c.items.map((it, ii) => (
                <div key={ii} className="flex gap-2">
                  <input className={field} value={it.name} aria-label="Plat"
                    onChange={(e) => setCat(ci, (x) => ({ ...x, items: x.items.map((y, j) => (j === ii ? { ...y, name: e.target.value } : y)) }))} />
                  <input type="number" min={0} step="0.5" aria-label="Prix"
                    className={field + " max-w-24 " + (it.price === 0 ? "border-red-500" : "")} value={it.price}
                    onChange={(e) => setCat(ci, (x) => ({ ...x, items: x.items.map((y, j) => (j === ii ? { ...y, price: Math.max(0, Number(e.target.value) || 0) } : y)) }))} />
                  <button className={ghost} aria-label="Retirer le plat"
                    onClick={() => setCat(ci, (x) => ({ ...x, items: x.items.filter((_, j) => j !== ii) }))}>×</button>
                </div>
              ))}
              <button className={ghost} onClick={() => setCat(ci, (x) => ({ ...x, items: [...x.items, { name: "", description: "", price: 0 }] }))}>
                Ajouter un plat
              </button>
            </section>
          ))}
          <button className={ghost} onClick={() => setCats([...cats, { name: "Nouvelle catégorie", items: [{ name: "", description: "", price: 0 }] }])}>
            Ajouter une catégorie
          </button>
          <div className="flex gap-2">
            <button className={ghost} onClick={() => setCats(null)}>Retour</button>
            <button className={primary + " flex-1"} disabled={busy} onClick={publish}>
              {busy ? "Publication…" : "Publier mon menu"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
