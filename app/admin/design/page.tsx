"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAdmin } from "@/components/admin/ctx";
import { card, H1, input, pill, pillOn } from "@/components/admin/ui";
import { TEMPLATES, templateById } from "@/lib/templates";

const COLORS = [["bg", "Fond"], ["card", "Cartes"], ["ink", "Texte"], ["mut", "Texte secondaire"], ["pri", "Boutons & navigation"], ["pi", "Texte des boutons"], ["line", "Bordures"]] as const;
const PALETTES: [string, Record<string, string>][] = [
  ["Terracotta", { bg: "#fbf3ea", card: "#fffbf3", ink: "#43291a", mut: "#7a5c46", pri: "#b5602a", pi: "#fffbf3", line: "#eadbc8" }],
  ["Zellige", { bg: "#f1f8f5", card: "#ffffff", ink: "#12241d", mut: "#5d746a", pri: "#0c6b4f", pi: "#ffffff", line: "#d5e6dd" }],
  ["Nuit dorée", { bg: "#0e0c0a", card: "#1a1612", ink: "#f6ecd9", mut: "#a99a80", pri: "#e0a94a", pi: "#14100c", line: "#342b1f" }],
  ["Océan", { bg: "#f2f7fb", card: "#ffffff", ink: "#10263a", mut: "#5b7288", pri: "#0f6fb3", pi: "#ffffff", line: "#d6e4ef" }],
];

export default function Customize() {
  const { r, setR, refresh } = useAdmin();
  const start = () => ({ name: r.name as string, template_id: r.template_id, is_open: r.is_open, logo_url: r.logo_url, theme: (r.theme ?? {}) as Record<string, string> });
  const [d, setD] = useState(start);
  const [saved, setSaved] = useState(start);
  const [tab, setTab] = useState("Design");
  const [desktop, setDesktop] = useState(false);
  const [msg, setMsg] = useState("");
  const frame = useRef<HTMLIFrameElement>(null);
  const dirty = JSON.stringify(d) !== JSON.stringify(saved);
  const colors = { ...templateById(d.template_id).colors, ...d.theme } as Record<string, string>;

  // Aperçu instantané : on écrit les couleurs dans l'iframe (même origine), sans enregistrer.
  const paint = useCallback(() => {
    const doc = frame.current?.contentDocument;
    const el = doc?.querySelector<HTMLElement>("main.mn");
    if (!el) return;
    Object.entries(colors).forEach(([k, v]) => el.style.setProperty(`--${k}`, v));
    el.style.background = colors.bg; el.style.color = colors.ink;
    doc!.querySelectorAll(".nm, .hero h1").forEach((n) => { n.textContent = d.name; });
  }, [JSON.stringify(colors), d.name]);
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
      <H1>Personnaliser le menu</H1>
      <div className="flex flex-col gap-4 lg:flex-row">
        <div className="space-y-3 lg:w-80 lg:shrink-0">
          <div className="flex flex-wrap gap-2">{["Design", "Couverture", "Informations"].map((t) => <button key={t} className={tab === t ? pillOn : pill} onClick={() => setTab(t)}>{t}</button>)}</div>
          {tab === "Design" && <>
            <div className={card}><b>Palettes</b><div className="mt-2 grid grid-cols-2 gap-2">{PALETTES.map(([n, p]) => <button key={n} className={pill} onClick={() => setD({ ...d, theme: p })}><span className="me-1 inline-block h-3 w-3 rounded-full" style={{ background: p.pri }} />{n}</button>)}</div>
              <button className="mt-2 text-sm underline" onClick={() => setD({ ...d, theme: {} })}>Couleurs du modèle</button></div>
            <div className={`${card} grid grid-cols-2 gap-3`}>{COLORS.map(([k, l]) => <label key={k} className="text-xs font-semibold">{l}<input type="color" className="mt-1 block h-9 w-full" value={colors[k]} onChange={(e) => setD({ ...d, theme: { ...d.theme, [k]: e.target.value } })} /><span className="font-mono font-normal">{colors[k]}</span></label>)}</div>
            <label className={`${card} block text-sm font-semibold`}>Modèle<select className={input} value={d.template_id} onChange={(e) => setD({ ...d, template_id: e.target.value })}>{TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.name.fr}</option>)}</select><span className="text-xs font-normal">La mise en page du modèle s’applique après enregistrement.</span></label>
          </>}
          {tab === "Couverture" && <div className={card}>{d.logo_url && <img src={d.logo_url} alt="" width={80} className="mb-2 rounded-xl" />}<label className="text-sm font-semibold">Logo<input type="file" className="mt-1 block font-normal" accept="image/png,image/jpeg,image/webp" onChange={(e) => logo(e.target.files?.[0])} /></label></div>}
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
