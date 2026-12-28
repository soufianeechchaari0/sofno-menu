"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAdmin } from "@/components/admin/ctx";
import { card, H1, input, pill, pillOn } from "@/components/admin/ui";
import { TEMPLATES, templateById } from "@/lib/templates";
import { decor, PRESETS } from "@/lib/theme";

const COLORS = [["bg", "Fond"], ["card", "Cartes"], ["ink", "Texte"], ["mut", "Texte secondaire"], ["pri", "Boutons & navigation"], ["pi", "Texte des boutons"], ["line", "Bordures"]] as const;
const hsl = (h: number, s: number, l: number) => "#" + [0, 8, 4].map((n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0"); }).join("");

/** Réduit la photo pour respecter la limite de 1 Mo du stockage. */
async function shrink(f: File) {
  const img = await createImageBitmap(f);
  const k = Math.min(1, 1400 / img.width);
  const c = Object.assign(document.createElement("canvas"), { width: img.width * k, height: img.height * k });
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return new Promise<Blob>((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko()), "image/jpeg", 0.8));
}

export default function Customize() {
  const { r, setR, refresh } = useAdmin();
  const start = () => ({ name: r.name as string, template_id: r.template_id, is_open: r.is_open, logo_url: r.logo_url, theme: (r.theme ?? {}) as Record<string, string> });
  const [d, setD] = useState(start);
  const [saved, setSaved] = useState(start);
  const [tab, setTab] = useState("Design");
  const [desktop, setDesktop] = useState(false);
  const [msg, setMsg] = useState("");
  const [ai, setAi] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (p: Record<string, string>) => setD((x) => ({ ...x, theme: { ...x.theme, ...p } }));
  const random = () => { const h = Math.random() * 360; set({ bg: hsl(h, 0.4, 0.97), card: "#ffffff", ink: hsl(h, 0.4, 0.12), mut: hsl(h, 0.15, 0.4), pri: hsl(h, 0.65, 0.33), pi: "#ffffff", line: hsl(h, 0.3, 0.87) }); };
  async function generate() {
    setBusy(true); setMsg("");
    const res = await fetch("/api/ai/style", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt: ai }) }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok || !data?.theme) return setMsg(data?.error ?? "Connexion impossible.");
    set(data.theme); setAi(null);
    if (data.mock) setMsg("Mode démo : clé Gemini absente, preset appliqué.");
  }
  async function cover(file?: File) {
    if (!file) return;
    try {
      const sb = createClient();
      const path = `${r.owner_id}/${crypto.randomUUID()}`;
      const { error } = await sb.storage.from("logos").upload(path, await shrink(file), { contentType: "image/jpeg" });
      if (error) throw error;
      set({ cover_url: sb.storage.from("logos").getPublicUrl(path).data.publicUrl, cover_off: "" });
    } catch { setMsg("Photo refusée."); }
  }
  const frame = useRef<HTMLIFrameElement>(null);
  const dirty = JSON.stringify(d) !== JSON.stringify(saved);
  const colors = { ...templateById(d.template_id).colors, ...d.theme } as Record<string, string>;

  // Aperçu instantané : on écrit les couleurs dans l'iframe (même origine), sans enregistrer.
  const paint = useCallback(() => {
    const doc = frame.current?.contentDocument;
    const el = doc?.querySelector<HTMLElement>("main.mn");
    if (!el) return;
    COLORS.forEach(([k]) => el.style.setProperty(`--${k}`, colors[k]));
    el.style.fontFamily = `'${d.theme.font ?? templateById(d.template_id).bodyFont}', sans-serif`;
    const look = decor(d.theme);
    ["macroy", "crispy", "mipasta"].forEach((s) => el.classList.toggle(`skin-${s}`, d.theme.skin === s));
    const logoEl = el.querySelector<HTMLElement>("img.logo"), hero = el.querySelector<HTMLElement>(".hero");
    if (logoEl) Object.assign(logoEl.style, look.logo);
    if (hero) Object.assign(hero.style, look.hero);
    el.style.background = colors.bg; el.style.color = colors.ink;
    doc!.querySelectorAll(".nm, .hero h1").forEach((n) => { n.textContent = d.name; });
  }, [JSON.stringify(colors), JSON.stringify(d.theme), d.name]);
  useEffect(paint, [paint]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function save(exit?: boolean) {
    if (!d.name.trim()) return setMsg("Le nom est obligatoire.");
    const patch: Record<string, unknown> = Object.fromEntries(Object.entries(d).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(saved[k as keyof typeof saved])));
    const { error } = await createClient().from("restaurants").update(patch).eq("id", r.id);
    if (error) return setMsg("Enregistrement refusé : " + error.message);
    setSaved(d); setR({ ...r, ...d }); setMsg("Enregistré."); refresh();
    if (exit) location.href = "/admin";
  }
  async function logo(f?: File) {
    if (!f) return;
    const sb = createClient();
    const path = `${r.owner_id}/${crypto.randomUUID()}`;
    const { error } = await sb.storage.from("logos").upload(path, f, { contentType: f.type });
    if (error) return setMsg("Logo refusé (PNG, JPG ou WebP, 1 Mo maximum).");
    setD((x) => ({ ...x, logo_url: sb.storage.from("logos").getPublicUrl(path).data.publicUrl }));
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2"><div className="me-auto"><H1>Personnaliser la carte</H1></div>
        <button className={pill} onClick={() => navigator.clipboard.writeText(`${location.origin}/${r.slug}`).then(() => setMsg("Lien copié."))}>Copier le lien</button>
        <a className={pill} href={`/${r.slug}`} target="_blank" rel="noreferrer">Ouvrir ↗</a>
        <a className={pill} href="/admin" aria-label="Fermer">✕</a></div>
      {ai !== null && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3"><div role="dialog" aria-label="Créer un style avec IA" className={`${card} w-full max-w-lg space-y-3`}>
        <b>✨ Créer un style avec IA</b>
        <textarea className={input} rows={3} maxLength={300} aria-label="Décrivez votre style" placeholder="Pizzeria familiale des années 60, couleurs du drapeau italien" value={ai} onChange={(e) => setAi(e.target.value)} />
        {msg && <p role="alert" className="text-sm text-red-700">{msg}</p>}
        <div className="flex justify-end gap-2"><button className={pill} onClick={() => setAi(null)}>Fermer</button><button className={pillOn} disabled={busy || !ai.trim()} onClick={generate}>{busy ? "Génération…" : "Générer le style"}</button></div>
      </div></div>}
      <div className="flex flex-col gap-4 lg:flex-row">
        <div className="space-y-3 lg:w-80 lg:shrink-0">
          <div className="flex flex-wrap gap-2">{["Design", "Couverture", "Informations"].map((t) => <button key={t} className={tab === t ? pillOn : pill} onClick={() => setTab(t)}>{t}</button>)}</div>
          {tab === "Design" && <>
            <div className={card}><button className={`${pillOn} mb-2 w-full`} onClick={() => setAi("")}>✨ Créer un style avec IA</button>
              <div className="grid grid-cols-2 gap-2">{PRESETS.map((p) => <button key={p.name} className={pill} style={{ background: p.theme.bg, color: p.theme.ink, borderColor: p.theme.pri }} onClick={() => set(p.theme)}>{p.icon} {p.name}{d.theme.pri === p.theme.pri && " ✓"}</button>)}</div>
              <button className={`${pill} mt-2 w-full`} onClick={random}>Essayer des couleurs aléatoires</button></div>
            <div className={`${card} grid grid-cols-2 gap-3`}>{COLORS.map(([k, l]) => <label key={k} className="text-xs font-semibold">{l}<input type="color" className="mt-1 block h-9 w-full" value={colors[k]} onChange={(e) => setD({ ...d, theme: { ...d.theme, [k]: e.target.value } })} /><span className="font-mono font-normal">{colors[k]}</span></label>)}</div>
            <label className={`${card} block text-sm font-semibold`}>Modèle<select className={input} value={d.template_id} onChange={(e) => setD({ ...d, template_id: e.target.value })}>{TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.name.fr}</option>)}</select><span className="text-xs font-normal">La mise en page du modèle s’applique après enregistrement.</span></label>
          </>}
          {tab === "Couverture" && <div className={`${card} space-y-3 text-sm`}>
            <label className="flex gap-2 font-semibold"><input type="checkbox" checked={d.theme.logo_off !== "1"} onChange={(e) => set({ logo_off: e.target.checked ? "" : "1" })} />Logo sur le menu</label>
            {d.logo_url && <><div className="flex justify-center p-3" style={{ background: "repeating-conic-gradient(#ddd 0 25%,#fff 0 50%) 0 0/16px 16px" }}><img src={d.logo_url} alt="Logo" width={120} /></div>
              <button className="text-red-700 underline" onClick={() => setD({ ...d, logo_url: null })}>Supprimer le logo</button></>}
            <input type="file" aria-label="Logo" accept="image/png,image/jpeg,image/webp" onChange={(e) => logo(e.target.files?.[0])} />
            <label className="block font-semibold">Taille du logo : {d.theme.logo_size || "auto"}{d.theme.logo_size && "px"}<input type="range" min={40} max={200} className="w-full" value={d.theme.logo_size || 100} onChange={(e) => set({ logo_size: e.target.value })} /></label>
            <div className="flex gap-2">{([["left", "À gauche"], ["center", "Au centre"], ["right", "À droite"]] as const).map(([v, l]) => <button key={v} className={(d.theme.logo_pos || "left") === v ? pillOn : pill} onClick={() => set({ logo_pos: v })}>{l}</button>)}</div>
            <hr />
            <label className="flex gap-2 font-semibold"><input type="checkbox" checked={d.theme.cover_off !== "1"} onChange={(e) => set({ cover_off: e.target.checked ? "" : "1" })} />Photo de couverture</label>
            {d.theme.cover_url && <><img src={d.theme.cover_url} alt="Couverture" className="rounded-xl" /><button className="text-red-700 underline" onClick={() => set({ cover_url: "" })}>Supprimer la photo</button></>}
            <input type="file" aria-label="Photo de couverture" accept="image/png,image/jpeg,image/webp" onChange={(e) => cover(e.target.files?.[0])} />
          </div>}
          {tab === "Informations" && <div className={`${card} space-y-3`}><label className="block text-sm font-semibold">Nom du restaurant<input className={input} maxLength={80} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} /></label>
            <label className="flex gap-2 text-sm font-semibold"><input type="checkbox" checked={d.is_open} onChange={(e) => setD({ ...d, is_open: e.target.checked })} />Restaurant ouvert</label></div>}
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex justify-center gap-2"><button className={desktop ? pill : pillOn} onClick={() => setDesktop(false)}>📱 Mobile</button><button className={desktop ? pillOn : pill} onClick={() => setDesktop(true)}>🖥 Desktop</button></div>
          <div className="overflow-auto">
            <div className={`mx-auto overflow-hidden border-[#12241d] bg-white ${desktop ? "rounded-xl border-4" : "rounded-[36px] border-[8px]"}`} style={desktop ? { width: 608, height: 438 } : { width: 316, height: 616 }}>
              <iframe ref={frame} onLoad={paint} title="Aperçu du menu" src={`/${r.slug}`} style={{ width: desktop ? 1200 : 375, height: desktop ? 860 : 750, transform: `scale(${desktop ? 0.5 : 0.8})`, transformOrigin: "top left", border: 0 }} />
            </div>
          </div>
        </div>
      </div>
      <div className="sticky bottom-0 flex flex-wrap items-center gap-2 border-t border-[var(--line)] bg-white p-3 pe-24">
        <span role="status" className="me-auto text-sm">{dirty ? "● Modifications non enregistrées" : msg || "✓ Tout enregistré"}{dirty && msg && ` · ${msg}`}</span>
        <button className={pill} disabled={!dirty} onClick={() => { setD(saved); setMsg(""); }}>Annuler les modifications</button>
        <button className={pill} disabled={!dirty} onClick={() => save()}>Enregistrer</button>
        <button className={pillOn} onClick={() => (dirty ? save(true) : (location.href = "/admin"))}>Enregistrer et quitter</button>
      </div>
    </div>
  );
}
