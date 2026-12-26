"use client";
import { useEffect, useState } from "react";
import { useAdmin } from "@/components/admin/ctx";
import { card, H1, pill, pillOn } from "@/components/admin/ui";
import { NewOrder, Status, useRows } from "@/components/admin/service";
import { currencyShort } from "@/lib/languages";
import { ding } from "@/lib/sound";

const COLS: [string, string, string, string][] = [["new", "Reçus", "preparing", "Accepter"], ["preparing", "Préparation", "ready", "Marquer prête"], ["ready", "Prêts", "paid", "Paiement reçu"]];
const LBL: Record<string, string> = { new: "Nouvelle", preparing: "En préparation", ready: "Prête", paid: "Payée", refused: "Refusée" };

export default function Orders() {
  const { r, link } = useAdmin();
  const orders = useRows("orders", [], "*, order_events(status, at)");
  const [history, setHistory] = useState(false);
  const [config, setConfig] = useState(false);
  const [add, setAdd] = useState(false);
  const [sound, setSound] = useState(true);
  const [delay, setDelay] = useState(15);
  useEffect(() => { try { setSound(localStorage.getItem("sofno-mute") !== "1"); } catch {} }, []);
  const cur = currencyShort(r.currency);
  const shown = history ? orders.rows.filter((o) => ["paid", "refused"].includes(o.status)) : [];
  const Card = ({ o, next, label }: { o: any; next?: string; label?: string }) => (
    <section className={card}>
      <b>N°{o.num ?? "local"}{o.table_no && ` · ${o.table_no}`}</b>
      <p>{o.lines.map((l: any) => `${l.q} × ${l.n}`).join(", ")} : {o.total} {cur}</p>
      <div className="mt-2 flex gap-2">{next && <button className={pill} onClick={() => orders.update(o.id, { status: next })}>{label}</button>}
        {o.status === "new" && <button className={pill} onClick={() => orders.update(o.id, { status: "refused" })}>Refuser</button>}</div>
      {o.rating && <p>{"★".repeat(o.rating)} {o.comment}</p>}
      <details className="text-sm"><summary>Traçabilité</summary>{[...(o.order_events ?? [])].sort((a: any, b: any) => a.at.localeCompare(b.at)).map((e: any) => <div key={e.at}>{new Date(e.at).toLocaleString("fr-FR")} · {LBL[e.status]}</div>)}</details>
    </section>
  );
  return (
    <div className="space-y-3">
      <H1>Commandes</H1>
      <Status s={orders} />
      <div className="flex flex-wrap items-center gap-2">
        <b className="me-auto">{orders.rows.filter((o) => COLS.some((c) => c[0] === o.status)).length} en cours</b>
        <button className={history ? pillOn : pill} onClick={() => setHistory(!history)}>Historique</button>
        <button className={config ? pillOn : pill} onClick={() => setConfig(!config)}>Réglages</button>
        <button className={pill} aria-pressed={sound} onClick={() => { try { localStorage.setItem("sofno-mute", sound ? "1" : "0"); } catch {} setSound(!sound); if (!sound) setTimeout(ding); }}>{sound ? "🔔 Son activé" : "🔕 Son coupé"}</button>
        <button className={pillOn} aria-label="Nouvelle commande" onClick={() => setAdd(true)}>+</button>
      </div>
      {config && <div className={`${card} flex flex-wrap items-center gap-2`}><b>Cuisine débordée</b>
        {[15, 30, 60].map((m) => <button key={m} className={delay === m ? pillOn : pill} onClick={() => setDelay(m)}>{m} min</button>)}
        <a className={pill} target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`${r.name} : forte affluence, comptez environ ${delay} min d’attente. ${link}`)}`}>Informer les clients</a></div>}
      {history ? shown.map((o) => <Card key={o.id} o={o} />) : <>
        {!orders.rows.some((o) => COLS.some((c) => c[0] === o.status)) && <div className="flex flex-wrap gap-2">
          <button className={pill} onClick={() => setAdd(true)}>Prendre une commande</button><a className={pill} href={link} target="_blank" rel="noreferrer">Voir carte client</a>
          <a className={pill} href="/admin/share">QR par table</a><a className={pill} href="/admin/team">Connexion serveur par PIN</a></div>}
        <div className="grid gap-3 md:grid-cols-3">{COLS.map(([s, title, next, label]) => <div key={s} className="space-y-2"><h2 className="font-bold">{title} ({orders.rows.filter((o) => o.status === s).length})</h2>
          {orders.rows.filter((o) => o.status === s).map((o) => <Card key={o.id} o={o} next={next} label={label} />)}</div>)}</div>
      </>}
      {add && <NewOrder orders={orders} onClose={() => setAdd(false)} />}
    </div>
  );
}
