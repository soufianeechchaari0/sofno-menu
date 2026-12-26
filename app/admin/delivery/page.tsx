"use client";
import { useState } from "react";
import { useAdmin } from "@/components/admin/ctx";
import { card, H1, input, pill } from "@/components/admin/ui";
import { Status, Tabs, useRows } from "@/components/admin/service";
import { currencyShort } from "@/lib/languages";

const NEXT: Record<string, [string, string]> = { to_pickup: ["en_route", "Récupérée, en route"], en_route: ["delivered", "Livrée"], delivered: ["collected", "Argent encaissé"], collected: ["settled", "Remis à la caisse"] };
const VIEW: Record<string, string[]> = { Livraison: ["to_pickup", "en_route"], Historique: ["delivered", "collected", "settled"], Encaissements: ["delivered", "collected"], "Décomptes": ["collected", "settled"] };

export default function Delivery() {
  const { r } = useAdmin();
  const del = useRows("deliveries"), orders = useRows("orders");
  const [tab, setTab] = useState("Livraison");
  const [q, setQ] = useState("");
  const order = (id: string) => orders.rows.find((o) => o.id === id);
  const active = del.rows.filter((d) => d.status === "to_pickup");
  const list = del.rows.filter((d) => VIEW[tab].includes(d.status) && `${d.address} ${d.phone ?? ""} ${order(d.order_id)?.num ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="space-y-3">
      <H1>Livraison</H1>
      <Status s={del} />
      <div className="grid grid-cols-3 gap-2">{([["À récupérer", active.length], ["En route", del.rows.filter((d) => d.status === "en_route").length], ["Préparation", active.filter((d) => order(d.order_id)?.status === "preparing").length]] as const).map(([l, n]) => <div key={l} className={card}><p className="fd text-3xl">{n}</p>{l}</div>)}</div>
      <input className={input} aria-label="Rechercher" placeholder="Adresse, téléphone ou n°" value={q} onChange={(e) => setQ(e.target.value)} />
      {list.length === 0 && <p className={card}>{tab === "Livraison" ? "Aucune livraison ne vous est attribuée." : "Rien à afficher."}</p>}
      {list.map((d) => <div key={d.id} className={card}><b>N°{order(d.order_id)?.num} · {d.address}</b><p>{d.phone} · {order(d.order_id)?.total} {currencyShort(r.currency)}</p>
        {NEXT[d.status] && <button className={pill} onClick={() => del.update(d.id, { status: NEXT[d.status][0] })}>{NEXT[d.status][1]}</button>}</div>)}
      <div className="sticky bottom-0 flex flex-wrap items-center gap-2 border-t border-[var(--line)] bg-white py-2"><Tabs items={Object.keys(VIEW)} value={tab} onChange={setTab} /><a className={pill} href="/admin/share">QR</a></div>
    </div>
  );
}
