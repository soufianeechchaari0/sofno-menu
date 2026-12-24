"use client";
import { useEffect, useRef, useState } from "react";
import { ding } from "@/lib/sound";
import QRCode from "qrcode";
import { createClient } from "@/lib/supabase/client";
import ChatEditor from "@/components/ChatEditor";
import { Frame } from "@/components/AuthShell";

const LBL: Record<string, string> = { new: "Nouvelle", preparing: "En préparation", ready: "Prête", paid: "Payée", refused: "Refusée" };
const NEXT: Record<string, [string, string][]> = {
  new: [["preparing", "Accepter"], ["refused", "Refuser"]], preparing: [["ready", "Marquer prête"]], ready: [["paid", "Paiement reçu"]],
};
const hm = (d: string) => new Date(d).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export default function Admin() {
  const [r, setR] = useState<any>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [msg, setMsg] = useState("Chargement…");
  const [qr, setQr] = useState("");
  const [audit, setAudit] = useState<any[]>([]);
  const link = r ? `${location.origin}/${r.slug}` : "";
  const heard = useRef(new Set<string>());

  useEffect(() => {
    (async () => {
      const sb = createClient();
      const { data: { user } } = await sb.auth.getUser();
      if (!user) { location.replace("/login"); return; }
      const { data } = await sb.from("restaurants").select("id, name, slug, owner_id, logo_url").eq("owner_id", user.id).limit(1).maybeSingle();
      if (!data) { location.replace("/onboarding"); return; }
      setR(data); setMsg("");
    })();
  }, []);

  async function load() {
    const sb = createClient();
    sb.from("audit_log").select("at, action, detail").eq("restaurant_id", r.id).order("at", { ascending: false }).limit(20).then(({ data }) => data && setAudit(data));
    const { data } = await sb.from("orders").select("*, order_events(status, at)")
      .eq("restaurant_id", r.id).order("created_at", { ascending: false }).limit(100);
    if (!data) return;
    setOrders(data);
    const fresh = data.filter((o) => o.status === "new" && !heard.current.has(o.id));
    if (fresh.length) { fresh.forEach((o) => heard.current.add(o.id)); ding(); setMsg("🔔 Nouvelle commande"); }
  }
  useEffect(() => {
    if (!r) return;
    load();
    const id = setInterval(load, 4000);
    return () => clearInterval(id);
  }, [r]);

  useEffect(() => { if (link) QRCode.toDataURL(link, { margin: 1, width: 240 }).then(setQr); }, [link]);

  async function move(id: string, status: string) {
    const { error } = await createClient().from("orders").update({ status }).eq("id", id);
    setMsg(error ? "Changement refusé." : "");
    load();
  }
  async function logo(f?: File) {
    if (!f) return;
    const sb = createClient();
    const path = `${r.owner_id}/${crypto.randomUUID()}`;
    const { error } = await sb.storage.from("logos").upload(path, f, { contentType: f.type });
    if (error) return setMsg("Logo refusé (PNG, JPG ou WebP, 1 Mo maximum).");
    const logo_url = sb.storage.from("logos").getPublicUrl(path).data.publicUrl;
    const res = await sb.from("restaurants").update({ logo_url }).eq("id", r.id);
    setMsg(res.error ? "Logo non enregistré." : "Logo enregistré.");
  }

  return (
    <Frame>
    <main className="mx-auto max-w-xl space-y-3 p-4">
      <h1 className="text-2xl font-bold">{r?.name ?? "Admin"}</h1>
      {msg && <p role="status">{msg}</p>}
      {r && (
        <section className="rounded-xl border border-[var(--line)] bg-[var(--card)] p-3">
          <b>Lien de votre menu</b>
          <p dir="ltr" className="break-all">{link}</p>
          <div className="my-2 flex flex-wrap gap-2">
            <button className="rounded-lg border px-3 py-1" onClick={() => navigator.clipboard.writeText(link).then(() => setMsg("Lien copié."))}>Copier</button>
            <a className="rounded-lg border px-3 py-1" href={`https://wa.me/?text=${encodeURIComponent(link)}`} target="_blank" rel="noreferrer">WhatsApp</a>
            {qr && <a className="rounded-lg border px-3 py-1" href={qr} download={`${r.slug}-qr.png`}>Télécharger le QR</a>}
          </div>
          {qr && <img src={qr} alt="QR code du menu" width={160} height={160} />}
        </section>
      )}
      {r && <ChatEditor />}
      {r && <label className="block text-sm">Logo du café <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => logo(e.target.files?.[0])} /></label>}
      {orders.map((o) => (
        <section key={o.id} className="rounded-xl border border-[var(--line)] bg-[var(--card)] p-3">
          <b>N°{o.num} · {LBL[o.status]}{o.table_no && ` · Table ${o.table_no}`}</b>
          <p>{o.lines.map((l: any) => `${l.q} × ${l.n}`).join(", ")} : {o.total} DH</p>
          {NEXT[o.status]?.map(([s, label]) => <button key={s} onClick={() => move(o.id, s)} className="mr-2 rounded-lg border px-3 py-1">{label}</button>)}
          {o.rating && <p>{"★".repeat(o.rating)} {o.comment}</p>}
          <details><summary>Traçabilité</summary>{o.order_events.sort((a: any, b: any) => a.at.localeCompare(b.at)).map((e: any) => <div key={e.at}>{hm(e.at)} · {LBL[e.status]}</div>)}</details>
        </section>
      ))}
      {r && <details className="rounded-xl border border-[var(--line)] p-3"><summary>Historique des modifications</summary>
        {audit.map((a, i) => <div key={i}>{hm(a.at)} · {a.action} · {JSON.stringify(a.detail)}</div>)}
      </details>}
    </main>
    </Frame>
  );
}
