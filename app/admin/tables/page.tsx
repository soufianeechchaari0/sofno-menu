"use client";
import { useState } from "react";
import { useAdmin } from "@/components/admin/ctx";
import { card, pill, pillOn } from "@/components/admin/ui";
import { BottomNav, Modal, NewOrder, Status, useRows, type Row } from "@/components/admin/service";

const ST: [string, string][] = [["free", "Libre"], ["occupied", "Occupée"], ["reserved", "Réservée"]];

export default function Tables() {
  const { r } = useAdmin();
  const tables = useRows("restaurant_tables"), orders = useRows("orders");
  const [sel, setSel] = useState<Row | null>(null);
  const [order, setOrder] = useState<string | null>(null);
  const [add, setAdd] = useState(false);
  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[#f6f8f7]">
      <header className="flex items-center gap-3 border-b border-[var(--line)] bg-white p-3">
        <a href="/admin">Retour au tableau de bord</a><b className="truncate">{r.name}</b>
        <button className={`${pill} ms-auto`} aria-label="Actualiser" onClick={() => { tables.load(); orders.load(); }}>⟳</button>
        <a href="/admin" className={pill} aria-label="Compte">👤</a>
      </header>
      <main className="flex-1 overflow-y-auto p-4">
        <Status s={tables} />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {tables.rows.map((t) => { const n = orders.rows.filter((o) => o.table_no === t.label && ["new", "preparing", "ready"].includes(o.status)).length;
            return <button key={t.id} className={`${card} text-start ${t.status === "occupied" ? "!bg-orange-50" : t.status === "reserved" ? "!bg-sky-50" : ""}`} onClick={() => setSel(t)}>
              <b>{t.label}</b><br />{t.capacity} places · {ST.find((s) => s[0] === t.status)?.[1]}{n > 0 && <><br /><span className="rounded-full bg-[#ff8a1f] px-2 text-xs text-white">{n} commande(s)</span></>}</button>; })}
          <button className={`${card} border-dashed`} onClick={() => setAdd(true)}>+ Ajouter une table</button>
        </div>
      </main>
      {sel && <div className="flex flex-wrap gap-2 border-t bg-white p-3"><b>{sel.label}</b>
        {ST.map(([s, l]) => <button key={s} className={pill} onClick={() => { tables.update(sel.id, { status: s }); setSel(null); }}>{l}</button>)}
        <button className={pillOn} onClick={() => { setOrder(sel.label); tables.update(sel.id, { status: "occupied" }); setSel(null); }}>Commander</button></div>}
      <div className="p-3"><button className={`${pillOn} w-full`} onClick={() => setOrder("")}>+ Nouvelle commande</button></div>
      <BottomNav items={[["Tables", "/admin/tables"], ["Commandes", "/admin/orders"], ["Réservations", "/admin/reservations"], ["Carte", "/admin/menu"], ["QR", "/admin/share"]]} />
      {order !== null && <NewOrder table={order} orders={orders} onClose={() => setOrder(null)} />}
      {add && <Modal title="Nouvelle table" init={{ label: `Table ${tables.rows.length + 1}`, capacity: "4" }} fields={[{ k: "label", label: "Nom (10 caractères max)", req: true }, { k: "capacity", label: "Capacité", type: "number", req: true }]} onClose={() => setAdd(false)} onSave={(v) => tables.add({ label: v.label, capacity: +v.capacity, status: "free" })} />}
    </div>
  );
}
