"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAdmin } from "@/components/admin/ctx";
import { card, H1, input, pill, pillOn } from "@/components/admin/ui";
import { askStyle, toBase64 } from "@/lib/shrink64";

type Item = { name: string; description: string; price: number };
type Cat = { name: string; items: Item[] };

/** Réduit les photos avant envoi (limite Vercel d'environ 4,5 Mo par requête). */
async function shrink(f: File): Promise<Blob> {
  if (!f.type.startsWith("image/")) return f;
  const img = await createImageBitmap(f);
  const k = Math.min(1, 1800 / Math.max(img.width, img.height));
  const c = Object.assign(document.createElement("canvas"), { width: img.width * k, height: img.height * k });
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko()), "image/jpeg", 0.85));
}

export default function ImportMenu() {
  const { r, setR, refresh } = useAdmin();
  const [files, setFiles] = useState<File[]>([]);
  const [cats, setCats] = useState<Cat[]>([]);
  const [copy, setCopy] = useState(true);
  const [done, setDone] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function analyze() {
    setBusy(true); setCats([]); setDone(false);
    const all: Cat[] = [], failed: string[] = [];
    for (const [n, f] of files.entries()) {
      setMsg(`Lecture du fichier ${n + 1} sur ${files.length}…`);
      try {
        const body = new FormData();
        body.append("menu", await shrink(f), f.name);
        const res = await fetch("/api/extract-menu", { method: "POST", body });
        const data = await res.json();
        if (!res.ok) { failed.push(`${f.name} : ${data.error}`); continue; }
        for (const c of data.categories as Cat[]) {
          const same = all.find((k) => k.name.toLowerCase() === c.name.toLowerCase());
          if (same) same.items.push(...c.items); else all.push(c);
        }
      } catch { failed.push(`${f.name} : envoi impossible`); }
    }
    setCats(all); setBusy(false); setMsg(failed.join(" · "));
  }

  const edit = (c: number, i: number, patch: Partial<Item>) => setCats(cats.map((x, a) => a !== c ? x : { ...x, items: x.items.map((y, b) => b !== i ? y : { ...y, ...patch }) }));
  const drop = (c: number, i: number) => setCats(cats.map((x, a) => a !== c ? x : { ...x, items: x.items.filter((_, b) => b !== i) }).filter((x) => x.items.length));

  async function save() {
    if (!confirm("Ajouter ces catégories à votre menu ? Rien ne sera supprimé.")) return;
    setBusy(true);
    const sb = createClient();
    const { count } = await sb.from("categories").select("id", { count: "exact", head: true }).eq("restaurant_id", r.id);
    const left = [...cats];
    let position = count ?? 0;
    while (left.length) {
      const c = left[0];
      const { data, error } = await sb.from("categories").insert({ restaurant_id: r.id, name: c.name.slice(0, 80), position: position++ }).select("id").single();
      if (error) break;
      const res = await sb.from("items").insert(c.items.filter((i) => i.name.trim()).map((i, p) => ({ ...i, category_id: data.id, restaurant_id: r.id, position: p })));
      if (res.error) { await sb.from("categories").delete().eq("id", data.id); break; }
      left.shift();
    }
    let note = left.length ? "Enregistrement incomplet : les catégories restantes sont encore ci-dessous." : "Menu ajouté.";
    const photo = files.find((f) => f.type.startsWith("image/"));
    if (!left.length && copy && photo) {
      setMsg("Menu ajouté. L’IA copie le style…");
      const out = await askStyle({ image: await toBase64(photo) }).catch(() => null);
      const theme = { ...(r.theme ?? {}), ...out?.theme };
      const ok = out?.theme && !out.mock && !(await sb.from("restaurants").update({ theme }).eq("id", r.id)).error;
      if (ok) { setR({ ...r, theme }); note = "Menu et style ajoutés."; } else note += " Style non copié : réessayez depuis Personnaliser.";
    }
    if (!left.length) setDone(true);
    setCats(left); setBusy(false); setMsg(note); refresh();
  }

  return (
    <div className="space-y-3">
      <H1>Importer un menu</H1>
      <div className={`${card} space-y-2`}>
        <p className="text-sm">1 à 8 photos (JPG, PNG, WebP) ou PDF. Le texte est recopié tel quel : vérifiez chaque prix avant d’ajouter.</p>
        <input type="file" multiple aria-label="Fichiers du menu" accept="image/png,image/jpeg,image/webp,application/pdf" onChange={(e) => setFiles([...(e.target.files ?? [])].slice(0, 8))} />
        <button className={pillOn} disabled={busy || !files.length} onClick={analyze}>Analyser {files.length || ""} fichier(s)</button>
      </div>
      {msg && <p role="status" className="text-sm font-semibold">{msg}</p>}
      {done && <a className={`${pillOn} inline-block`} href="/admin/customize">Voir et ajuster mon menu →</a>}
      {cats.map((c, a) => <section key={a} className={`${card} space-y-2`}><b>{c.name}</b>
        {c.items.map((i, b) => <div key={b} className="flex flex-wrap gap-2">
          <input className={`${input} !w-auto flex-1`} aria-label="Nom" value={i.name} onChange={(e) => edit(a, b, { name: e.target.value })} />
          <input className={`${input} !w-24 ${i.price === 0 ? "!border-amber-500 !bg-amber-50" : ""}`} aria-label="Prix" type="number" min={0} step="any" value={i.price} onChange={(e) => edit(a, b, { price: Math.max(0, Number(e.target.value)) })} />
          <button className={pill} aria-label={`Retirer ${i.name}`} onClick={() => drop(a, b)}>✕</button>
          {i.price === 0 && <small className="w-full text-amber-700">Prix illisible ou absent : à vérifier.</small>}
        </div>)}
      </section>)}
      {cats.length > 0 && <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={copy} onChange={(e) => setCopy(e.target.checked)} />Copier aussi les couleurs et le style de la première photo</label>
        <button className={pillOn} disabled={busy} onClick={save}>Confirmer et ajouter au menu</button></div>}
    </div>
  );
}
