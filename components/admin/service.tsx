"use client";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAdmin } from "./ctx";
import { card, input, pill, pillOn } from "./ui";

export type Row = { id: string; [k: string]: any };

/** Supabase + Realtime ; localStorage si la table n'existe pas encore. */
export function useRows(table: string, seed: Row[] = [], cols = "*") {
  const { r } = useAdmin();
  const key = `sofno:${r.id}:${table}`;
  const [rows, setRows] = useState<Row[]>([]);
  const [local, setLocal] = useState(false);
  const [error, setError] = useState("");
  const read = (): Row[] => { try { return JSON.parse(localStorage.getItem(key) ?? "null") ?? seed; } catch { return seed; } };
  const write = (v: Row[]) => { setRows(v); try { localStorage.setItem(key, JSON.stringify(v)); } catch {} };
  const load = useCallback(async () => {
    const { data, error } = await createClient().from(table).select(cols).eq("restaurant_id", r.id).order(table === "restaurant_tables" ? "label" : "created_at", { ascending: table === "restaurant_tables" }).limit(500);
    if (!error) { setRows(data as unknown as Row[]); setLocal(false); }
    else if (["42P01", "PGRST205"].includes(error.code)) { setRows(read()); setLocal(true); }
    else setError("Chargement impossible : " + error.message);
  }, [table, r.id]);
  useEffect(() => {
    load();
    const sb = createClient();
    const ch = sb.channel(`${table}-${Math.random()}`).on("postgres_changes", { event: "*", schema: "public", table, filter: `restaurant_id=eq.${r.id}` }, load).subscribe();
    const id = setInterval(load, 15000);
    return () => { clearInterval(id); sb.removeChannel(ch); };
  }, [load]);
  async function run(q: PromiseLike<{ error: any }>) {
    const { error } = await q;
    setError(error ? "Enregistrement refusé : " + error.message : "");
    await load();
    return !error;
  }
  return {
    rows, local, error, load,
    add: async (v: object) => local ? (write([...read(), { id: crypto.randomUUID(), created_at: new Date().toISOString(), ...v } as Row]), true) : run(createClient().from(table).insert({ ...v, restaurant_id: r.id })),
    update: async (id: string, v: object) => local ? (write(read().map((x) => x.id === id ? { ...x, ...v } : x)), true) : run(createClient().from(table).update(v).eq("id", id)),
    remove: async (id: string) => local ? (write(read().filter((x) => x.id !== id)), true) : run(createClient().from(table).delete().eq("id", id)),
  };
}

export const Status = ({ s }: { s: { local: boolean; error: string } }) => (<>
  {s.local && <p className="text-sm text-amber-700">Mode local : données gardées sur cet appareil (migration 011 non appliquée).</p>}
  {s.error && <p role="alert" className="text-sm text-red-700">{s.error}</p>}
</>);

export const Tabs = ({ items, value, onChange }: { items: string[]; value: string; onChange: (v: string) => void }) => (
  <div className="flex flex-wrap gap-2">{items.map((t) => <button key={t} className={value === t ? pillOn : pill} onClick={() => onChange(t)}>{t}</button>)}</div>
);

export type F = { k: string; label: string; type?: string; opts?: [string, string][]; req?: boolean };
export function Modal({ title, fields, init = {}, onSave, onClose }: { title: string; fields: F[]; init?: Record<string, string>; onSave: (v: Record<string, string>) => Promise<boolean>; onClose: () => void }) {
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((f) => [f.k, init[f.k] ?? f.opts?.[0]?.[0] ?? ""])));
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState(false);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-3 sm:items-center">
      <form role="dialog" aria-label={title} className={`${card} max-h-[90vh] w-full max-w-md space-y-3 overflow-y-auto`} onSubmit={async (e) => { e.preventDefault(); setBusy(true); const ok = await onSave(v); setBusy(false); ok ? onClose() : setBad(true); }}>
        <b>{title}</b>
        {fields.map((f) => <label key={f.k} className="block text-sm">{f.label}
          {f.opts ? <select className={input} value={v[f.k]} onChange={(e) => setV({ ...v, [f.k]: e.target.value })}>{f.opts.map(([o, l]) => <option key={o} value={o}>{l}</option>)}</select>
            : <input className={input} type={f.type ?? "text"} min={f.type === "number" ? 1 : undefined} step="any" required={f.req} value={v[f.k]} onChange={(e) => setV({ ...v, [f.k]: e.target.value })} />}
        </label>)}
        {bad && <p role="alert" className="text-sm text-red-700">Enregistrement impossible. Vérifiez les champs.</p>}
        <div className="flex justify-end gap-2"><button type="button" className={pill} onClick={onClose}>Annuler</button><button className={pillOn} disabled={busy}>Enregistrer</button></div>
      </form>
    </div>
  );
}

export const BottomNav = ({ items }: { items: [string, string][] }) => (
  <nav className="flex justify-around border-t border-[var(--line)] bg-white py-2 text-sm">{items.map(([l, h]) => <a key={l} href={h} className="px-2 py-1">{l}</a>)}</nav>
);

/** Saisie manuelle : un article libre ; adresse remplie = livraison. */
export function NewOrder({ table = "", onClose, orders }: { table?: string; onClose: () => void; orders: ReturnType<typeof useRows> }) {
  const { r } = useAdmin();
  return <Modal title="Nouvelle commande" onClose={onClose} init={{ table_no: table, q: "1" }} fields={[{ k: "n", label: "Article", req: true }, { k: "q", label: "Quantité", type: "number", req: true }, { k: "p", label: "Prix unitaire", type: "number", req: true }, { k: "table_no", label: "Table" }, { k: "address", label: "Adresse (livraison)" }, { k: "phone", label: "Téléphone", type: "tel" }]}
    onSave={async (v) => {
      const row = { table_no: v.table_no || null, lines: [{ n: v.n, q: +v.q, p: +v.p }], total: +v.q * +v.p };
      if (orders.local) return orders.add({ ...row, status: "new" });
      const sb = createClient();
      const { data, error } = await sb.from("orders").insert({ ...row, restaurant_id: r.id }).select("id").single();
      if (error) return false;
      if (v.address) { const d = await sb.from("deliveries").insert({ restaurant_id: r.id, order_id: data.id, address: v.address, phone: v.phone }); if (d.error) alert("Commande créée, mais la livraison n’a pas pu être ajoutée."); }
      await orders.load();
      return true;
    }} />;
}
