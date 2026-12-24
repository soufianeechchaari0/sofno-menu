"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { ding } from "@/lib/sound";

const MSG: Record<string, string> = {
  new: "Commande envoyée", preparing: "Commande en préparation", ready: "Votre commande est prête !",
  paid: "Paiement reçu, merci", refused: "Commande refusée",
};

export default function Order({ rid, cats, cur = "DH" }: { rid: string; cats: any[]; cur?: string }) {
  const [cart, setCart] = useState<Record<string, number>>({});
  const [token, setToken] = useState("");
  const [order, setOrder] = useState<any>(null);
  const [seen, setSeen] = useState("");
  const [table, setTable] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const key = "order:" + rid;
  useEffect(() => { try { setToken(localStorage.getItem(key) ?? ""); } catch {} }, [key]);
  useEffect(() => {
    if (!token) return;
    const load = async () => { const { data } = await createClient().rpc("track_order", { tk: token }); if (data) setOrder(data); };
    load();
    const id = setInterval(load, 4000);
    return () => clearInterval(id);
  }, [token]);

  useEffect(() => { if (order?.status) ding(); }, [order?.status]);

  async function send() {
    const { data, error } = await createClient().rpc("place_order", { rid, cart, t: table });
    if (error) return setError("Envoi impossible. Le restaurant est peut-être fermé.");
    setError(""); setCart({}); setOrder(null); setSeen(""); setToken(data);
    try { localStorage.setItem(key, data); } catch {}
  }
  async function review(stars: number) {
    await createClient().rpc("review_order", { tk: token, stars, note });
    setOrder({ ...order, rating: stars });
  }
  const count = Object.values(cart).reduce((a, b) => a + b, 0);

  return (<>
    {cats.map((c) => (
      <div key={c.id}>
        <h3 id={"c" + c.id} className="cat">{c.name}</h3>
        <div className="items">
          {c.items.map((i: any) => (
            <div key={i.id} className={"item" + (i.available ? "" : " off")}>
              <div className="em" style={i.image_url ? { backgroundImage: `url(${i.image_url})`, backgroundSize: "cover" } : undefined}>{i.image_url ? "" : "🍽️"}</div>
              <div className="n"><b>{i.name}</b><small>{i.description}</small></div>
              <div className="price">{Number(i.price)} {cur}</div>
              {i.available && <button className="btn sm" onClick={() => setCart({ ...cart, [i.id]: (cart[i.id] ?? 0) + 1 })}>Ajouter{cart[i.id] ? ` (${cart[i.id]})` : ""}</button>}
            </div>
          ))}
        </div>
      </div>
    ))}
    {order && (
      <div className="card trk" role="status">
        <b>Commande n°{order.num} : {MSG[order.status]}</b>
        {order.status === "paid" && !order.rating && <button className="btn sm" onClick={() => setSeen("")}>Donner mon avis</button>}
      </div>
    )}
    {order && seen !== order.status && (
      <div className="sheet pop"><div className="in" role="dialog" aria-modal="true">
        <div className="bell">🔔</div>
        <h2>{MSG[order.status]}</h2>
        {order.status === "paid" && !order.rating && (<>
          <input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="Votre commentaire (facultatif)" />
          <div className="stars">{[1, 2, 3, 4, 5].map((n) => <button key={n} aria-label={`${n} sur 5`} onClick={() => review(n)}>★</button>)}</div>
        </>)}
        <button className="btn" onClick={() => setSeen(order.status)}>Fermer</button>
      </div></div>
    )}
    {count > 0 && (
      <div className="bar">
        <input value={table} onChange={(e) => setTable(e.target.value)} placeholder="Numéro de table" />
        {error && <p role="alert">{error}</p>}
        <button className="btn" onClick={send}>Commander ({count})</button> <button className="btn alt" onClick={() => setCart({})}>Vider</button>
      </div>
    )}
  </>);
}
