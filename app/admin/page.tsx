"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAdmin } from "@/components/admin/ctx";
import { card, H1, pill } from "@/components/admin/ui";
import { Tabs } from "@/components/admin/service";
import Orders from "./orders/page";
import Reservations from "./reservations/page";

const hm = (d: string) => new Date(d).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export default function AdminHome() {
  const [tab, setTab] = useState("Accueil");
  return (
    <div className="space-y-4">
      <Tabs items={["Accueil", "Commandes", "Réservations"]} value={tab} onChange={setTab} />
      {tab === "Commandes" ? <Orders /> : tab === "Réservations" ? <Reservations /> : <Home />}
    </div>
  );
}

function Home() {
  const { r, version, newOrders, link } = useAdmin();
  const [s, setS] = useState({ cats: 0, items: 0, today: 0 });
  const [audit, setAudit] = useState<any[]>([]);
  useEffect(() => {
    const sb = createClient();
    const start = new Date(); start.setHours(0, 0, 0, 0);
    Promise.all([
      sb.from("categories").select("id", { count: "exact", head: true }).eq("restaurant_id", r.id),
      sb.from("items").select("id", { count: "exact", head: true }).eq("restaurant_id", r.id),
      sb.from("orders").select("id", { count: "exact", head: true }).eq("restaurant_id", r.id).gte("created_at", start.toISOString()),
    ]).then(([c, i, o]) => setS({ cats: c.count ?? 0, items: i.count ?? 0, today: o.count ?? 0 }));
    sb.from("audit_log").select("at, action, detail").eq("restaurant_id", r.id).order("at", { ascending: false }).limit(10).then(({ data }) => data && setAudit(data));
  }, [r.id, version]);

  const stats: [string, number, string][] = [["Commandes nouvelles", newOrders, "🔔"], ["Commandes aujourd’hui", s.today, "🧾"], ["Catégories", s.cats, "📂"], ["Plats", s.items, "🍽️"]];
  return (
    <div className="space-y-5">
      <H1>Bonjour 👋 {r.name}</H1>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map(([l, n, i]) => (<div key={l} className={card}><p className="text-2xl">{i}</p><p className="fd text-3xl">{n}</p><p className="text-sm text-[var(--mut)]">{l}</p></div>))}
      </div>
      <div className={card}>
        <b>Actions rapides</b>
        <div className="mt-3 flex flex-wrap gap-2">
          <a className={pill} href="/admin/menu" style={{ textDecoration: "none" }}>✏️ Modifier le menu</a>
          <a className={pill} href="/admin/share" style={{ textDecoration: "none" }}>📤 QR code et lien</a>
          <a className={pill} href="/admin/languages" style={{ textDecoration: "none" }}>🌍 Langues</a>
          <a className={pill} href="/admin/design" style={{ textDecoration: "none" }}>🎨 Personnaliser</a>
          <a className={pill} href={link} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}>👁️ Voir mon menu</a>
        </div>
        <p className="mt-3 text-sm text-[var(--mut)]">Astuce : l’assistant IA (à droite sur grand écran) modifie votre menu quand vous lui écrivez : « ajoute une pizza à 45 DH ».</p>
      </div>
      <details className={card}><summary className="cursor-pointer font-semibold">Historique des modifications</summary>
        <div className="mt-2 space-y-1 text-sm">{audit.length ? audit.map((a, i) => <div key={i}>{hm(a.at)} · {a.action} · {JSON.stringify(a.detail)}</div>) : <p className="text-[var(--mut)]">Aucune modification pour le moment.</p>}</div>
      </details>
    </div>
  );
}
