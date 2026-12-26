"use client";
import { useState } from "react";
import { useAdmin } from "@/components/admin/ctx";
import { card, H1, pill, pillOn } from "@/components/admin/ui";
import { Modal, Status, Tabs, useRows, type Row } from "@/components/admin/service";

const ST: [string, string][] = [["pending", "En attente"], ["confirmed", "Confirmée"], ["cancelled", "Annulée"]];
const local = (d: string) => new Date(new Date(d).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);

export default function Reservations() {
  const { link } = useAdmin();
  const res = useRows("reservations"), tables = useRows("restaurant_tables");
  const [tab, setTab] = useState("Réservations");
  const [filter, setFilter] = useState("Tous");
  const [edit, setEdit] = useState<Row | "new" | null>(null);
  const [addT, setAddT] = useState(false);
  const day = new Date().toDateString();
  const list = res.rows.filter((x) => filter === "Tous" || (filter === "Aujourd’hui" && new Date(x.starts_at).toDateString() === day) || (filter === "À venir" && new Date(x.starts_at) > new Date()) || (filter === "En attente" && x.status === "pending") || (filter === "Confirmées" && x.status === "confirmed")).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const old = edit && edit !== "new" ? edit : null;
  return (
    <div className="space-y-3">
      <H1>Réservations</H1>
      <Status s={res} />
      <div className="flex flex-wrap justify-between gap-2"><Tabs items={["Réservations", "Tables", "Configuration"]} value={tab} onChange={setTab} /><button className={pillOn} onClick={() => setEdit("new")}>+ Nouvelle réservation</button></div>
      {tab === "Réservations" && <>
        <Tabs items={["Tous", "Aujourd’hui", "À venir", "En attente", "Confirmées"]} value={filter} onChange={setFilter} />
        {res.rows.length === 0 ? <>
          <div className="grid gap-3 md:grid-cols-3">
            <button className={`${card} text-start font-semibold`} onClick={() => setEdit("new")}>📅 Ajouter une réservation</button>
            <a className={`${card} font-semibold`} href={link} target="_blank" rel="noreferrer">🍽️ Voir ma carte</a>
            <a className={`${card} font-semibold`} href="/admin/share">📱 QR code & lien</a>
          </div>
          <div className="rounded-2xl border-2 border-dashed border-[var(--line)] p-4 text-[var(--mut)]">Exemple : Confirmée · María López · 4 personnes</div>
        </> : list.map((x) => <button key={x.id} className={`${card} block w-full text-start`} onClick={() => setEdit(x)}>
          <b>{x.guest_name}</b> · {x.party_size} pers. · {new Date(x.starts_at).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}<br />
          <span className="text-sm">{ST.find((s) => s[0] === x.status)?.[1]} {x.phone} {tables.rows.find((t) => t.id === x.table_id)?.label}</span></button>)}
        <p className="text-sm text-[var(--mut)]">{list.length} réservation(s)</p>
      </>}
      {tab === "Tables" && <>{tables.rows.map((t) => <div key={t.id} className={card}>{t.label} · {t.capacity} places</div>)}<button className={pill} onClick={() => setAddT(true)}>+ Ajouter une table</button></>}
      {tab === "Configuration" && <p className={card}>Les réservations sont saisies par votre équipe. La réservation en ligne par les clients n’est pas encore activée.</p>}
      {addT && <Modal title="Nouvelle table" fields={[{ k: "label", label: "Nom", req: true }, { k: "capacity", label: "Capacité", type: "number", req: true }]} onClose={() => setAddT(false)} onSave={(v) => tables.add({ label: v.label, capacity: +v.capacity, status: "free" })} />}
      {edit && <Modal title={old ? "Modifier la réservation" : "Nouvelle réservation"} onClose={() => setEdit(null)}
        init={old ? { ...(old as any), party_size: String(old.party_size), starts_at: local(old.starts_at), table_id: old.table_id ?? "" } : { party_size: "2" }}
        fields={[{ k: "guest_name", label: "Nom du client", req: true }, { k: "phone", label: "Téléphone / WhatsApp", type: "tel" }, { k: "party_size", label: "Personnes", type: "number", req: true }, { k: "starts_at", label: "Date et heure", type: "datetime-local", req: true }, { k: "table_id", label: "Table", opts: [["", "Aucune"], ...tables.rows.map((t): [string, string] => [t.id, t.label])] }, { k: "status", label: "Statut", opts: ST }]}
        onSave={(v) => { const row = { guest_name: v.guest_name, phone: v.phone, party_size: +v.party_size, starts_at: new Date(v.starts_at).toISOString(), table_id: v.table_id || null, status: v.status }; return old ? res.update(old.id, row) : res.add(row); }} />}
    </div>
  );
}
