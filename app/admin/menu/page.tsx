"use client";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAdmin } from "@/components/admin/ctx";
import { card, input, pill, pillOn, H1 } from "@/components/admin/ui";
import { LANGS, currencyShort } from "@/lib/languages";

type Item = { id: string; category_id: string; name: string; description: string; price: number; available: boolean; position: number };
type Cat = { id: string; name: string; position: number; items: Item[] };

export default function MenuEditor() {
  const { r, version, refresh } = useAdmin();
  const sb = createClient();
  const [cats, setCats] = useState<Cat[]>([]);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(true);
  const has010 = r.menu_language !== undefined;
  const cur = currencyShort(r.currency);
  const lbl = (c: string) => LANGS.find((l) => l.code === c)?.label ?? c;

  const load = useCallback(async () => {
    const { data } = await createClient().from("categories").select("*, items(*)").eq("restaurant_id", r.id).order("position");
    setCats(((data ?? []) as any[]).map((c) => ({ ...c, items: [...(c.items ?? [])].sort((a: Item, b: Item) => a.position - b.position) })));
    setLoading(false);
  }, [r.id]);
  useEffect(() => { load(); }, [load, version]);

  const done = async (p: PromiseLike<{ error: any }>, ok = "") => {
    const { error } = await p;
    setMsg(error ? "Modification refusée." : ok);
    await load(); if (!error) refresh();
  };
  const stale = has010 ? { translations: {} } : {};

  const addCat = () => {
    const name = prompt("Nom de la catégorie ?")?.trim();
    if (!name) return;
    done(sb.from("categories").insert({ restaurant_id: r.id, name, position: Math.max(-1, ...cats.map((c) => c.position)) + 1 }));
  };
  const addItem = (c: Cat) => {
    const name = prompt(`Nom du produit (catégorie « ${c.name} ») ?`)?.trim();
    if (!name) return;
    const price = Number(prompt("Prix ?") ?? "0");
    setOpen({ ...open, [c.id]: true });
    done(sb.from("items").insert({ restaurant_id: r.id, category_id: c.id, name, price: Number.isFinite(price) ? Math.max(0, price) : 0, description: "", position: Math.max(-1, ...c.items.map((i) => i.position)) + 1 }));
  };
  const rename = (c: Cat) => {
    const name = prompt("Nouveau nom ?", c.name)?.trim();
    if (name && name !== c.name) done(sb.from("categories").update({ name, ...stale }).eq("id", c.id));
  };
  const delCat = (c: Cat) => confirm(`Supprimer « ${c.name} » et ses ${c.items.length} produit(s) ?`) && done(sb.from("categories").delete().eq("id", c.id));
  const patch = (i: Item, p: Partial<Item>, clear = false) => done(sb.from("items").update({ ...p, ...(clear ? stale : {}) }).eq("id", i.id));
  const delItem = (i: Item) => confirm(`Supprimer « ${i.name} » ?`) && done(sb.from("items").delete().eq("id", i.id));
  const moveItem = async (c: Cat, idx: number, d: -1 | 1) => {
    const a = c.items[idx], b = c.items[idx + d];
    if (!a || !b) return;
    await sb.from("items").update({ position: b.position }).eq("id", a.id);
    await sb.from("items").update({ position: a.position }).eq("id", b.id);
    await load(); refresh();
  };
  const moveCat = async (idx: number, d: -1 | 1) => {
    const a = cats[idx], b = cats[idx + d];
    if (!a || !b) return;
    await sb.from("categories").update({ position: b.position }).eq("id", a.id);
    await sb.from("categories").update({ position: a.position }).eq("id", b.id);
    await load(); refresh();
  };

  const base = r.menu_language ?? "da";
  const targets = ((r.languages ?? []) as string[]).filter((l) => l !== base);
  return (
    <div className="space-y-4">
      <H1>Éditeur du menu</H1>
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--line)] bg-[#eaf6f0] px-4 py-2 text-sm">
        Vous éditez en <b>{lbl(base)}</b>
        <span className="text-[var(--mut)]">· Traduction automatique →</span>
        {targets.length ? targets.map((t) => <span key={t} className="rounded-full bg-white px-2 py-0.5">{lbl(t)}</span>) : <span className="text-[var(--mut)]">aucune</span>}
        <a href="/admin/languages" className="ms-auto rounded-full bg-white px-2 py-0.5 font-bold" style={{ textDecoration: "none" }}>＋</a>
      </div>
      <div className="flex flex-wrap gap-2">
        <button className={pillOn} onClick={addCat}>＋ Catégorie</button>
        <button className={pill} onClick={() => cats[0] ? addItem(cats[0]) : addCat()}>＋ Produit</button>
        {msg && <span role="status" className="self-center text-sm text-red-700">{msg}</span>}
      </div>
      {loading && <p className="text-[var(--mut)]">Chargement…</p>}
      {cats.map((c, ci) => {
        const on = open[c.id] ?? true;
        return (
          <section key={c.id} className={card}>
            <div className="flex flex-wrap items-center gap-2">
              <button aria-label="Déplier" className="text-lg" onClick={() => setOpen({ ...open, [c.id]: !on })}>{on ? "▾" : "▸"}</button>
              <div className="min-w-0 flex-1"><b className="block truncate">{c.name}</b><span className="text-xs text-[var(--mut)]">Catégorie · {c.items.length} produit(s)</span></div>
              <button className={pill} onClick={() => moveCat(ci, -1)} aria-label="Monter" disabled={ci === 0}>↑</button>
              <button className={pill} onClick={() => moveCat(ci, 1)} aria-label="Descendre" disabled={ci === cats.length - 1}>↓</button>
              <button className={pill} onClick={() => addItem(c)}>＋ Produit</button>
              <button className={pill} onClick={() => rename(c)} aria-label="Renommer">✏️</button>
              <button className={pill} onClick={() => delCat(c)} aria-label="Supprimer">🗑️</button>
            </div>
            {on && (
              <div className="mt-3 space-y-2 border-t border-[var(--line)] pt-3">
                {c.items.length === 0 && <p className="text-sm text-[var(--mut)]">Aucun produit.</p>}
                {c.items.map((i, ii) => (
                  <div key={i.id} className={`grid gap-2 rounded-xl border border-[var(--line)] p-2 md:grid-cols-[1fr_110px_auto] ${i.available ? "" : "opacity-50"}`}>
                    <div className="space-y-1">
                      <input className={input} defaultValue={i.name} aria-label="Nom" onBlur={(e) => e.target.value.trim() && e.target.value !== i.name && patch(i, { name: e.target.value.trim() }, true)} />
                      <input className={input + " text-sm"} defaultValue={i.description} placeholder="Description (facultatif)" aria-label="Description" onBlur={(e) => e.target.value !== i.description && patch(i, { description: e.target.value.slice(0, 300) }, true)} />
                    </div>
                    <label className="flex items-center gap-1 text-sm"><input type="number" min={0} step="0.5" className={input} defaultValue={i.price} aria-label="Prix" onBlur={(e) => Number(e.target.value) !== Number(i.price) && patch(i, { price: Math.max(0, Number(e.target.value) || 0) })} />{cur}</label>
                    <div className="flex items-center gap-1">
                      <button className={pill} onClick={() => moveItem(c, ii, -1)} disabled={ii === 0} aria-label="Monter">↑</button>
                      <button className={pill} onClick={() => moveItem(c, ii, 1)} disabled={ii === c.items.length - 1} aria-label="Descendre">↓</button>
                      <button className={pill} onClick={() => patch(i, { available: !i.available })} aria-label={i.available ? "Masquer" : "Afficher"} title={i.available ? "Disponible" : "Indisponible"}>{i.available ? "👁️" : "🚫"}</button>
                      <button className={pill} onClick={() => delItem(i)} aria-label="Supprimer">🗑️</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })}
      {!loading && cats.length === 0 && <p className={card}>Votre menu est vide. Ajoutez une catégorie, ou demandez à l’assistant IA.</p>}
      <p className="text-xs text-[var(--mut)]">Modifier un nom ou une description efface ses traductions : relancez la traduction depuis « Langues du menu ».</p>
    </div>
  );
}
