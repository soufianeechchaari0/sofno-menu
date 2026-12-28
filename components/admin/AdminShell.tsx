"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ding } from "@/lib/sound";
import { Themed } from "../AuthShell";
import ChatEditor from "../ChatEditor";
import { Ctx, type R } from "./ctx";
import { LANGS } from "@/lib/languages";

type NavItem = { href?: string; icon: string; label: string; soon?: boolean };
const SERVICE: NavItem[] = [
  { href: "/admin/orders", icon: "🧾", label: "Commandes" },
  { href: "/admin/reservations", icon: "📅", label: "Réservations" },
  { href: "/admin/tables", icon: "🪑", label: "Tables" },
  { href: "/admin/delivery", icon: "🛵", label: "Livraison" },
  { icon: "⭐", label: "Avis clients", soon: true },
];
const MENU: NavItem[] = [
  { href: "/admin/menu", icon: "✏️", label: "Éditeur du menu" },
  { href: "/admin/design", icon: "🎨", label: "Personnaliser" },
  { href: "/admin/languages", icon: "🌍", label: "Langues du menu" },
  { icon: "🏷️", label: "Étiquettes et allergènes", soon: true },
  { href: "/admin/import", icon: "📥", label: "Importer un menu" },
];
const MORE: NavItem[] = [
  { href: "/admin/share", icon: "📤", label: "Partager (QR)" },
  { href: "/admin/team", icon: "👥", label: "Mon équipe" },
  { icon: "💳", label: "Abonnement", soon: true },
];

export default function AdminShell({ initialR, sub, email, children }: { initialR: R; sub: { status: string; trial_ends_at: string } | null; email: string; children: React.ReactNode }) {
  const path = usePathname() ?? "";
  const [r, setR] = useState<R>(initialR);
  const [version, setVersion] = useState(0);
  const [nav, setNav] = useState(false);
  const [newOrders, setNewOrders] = useState(0);
  const [copied, setCopied] = useState(false);
  const [lang, setLang] = useState<string>(initialR.menu_language ?? "da");
  const seen = useRef<number | null>(null);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(location.origin), []);
  const link = `${origin}/${r.slug}`;
  const trialDays = sub?.status === "trialing" ? Math.max(0, Math.ceil((new Date(sub.trial_ends_at).getTime() - Date.now()) / 86400000)) : null;
  const refresh = () => setVersion((v) => v + 1);
  const [chat, setChat] = useState(false);
  const wide = path === "/admin/design" || path === "/admin/customize"; // cette page a son propre aperçu

  // Alerte sonore pour les nouvelles commandes, sur toutes les pages
  useEffect(() => {
    const sb = createClient();
    const tick = async () => {
      const { count } = await sb.from("orders").select("id", { count: "exact", head: true }).eq("restaurant_id", r.id).eq("status", "new");
      const n = count ?? 0;
      setNewOrders(n);
      if (seen.current !== null && n > seen.current) ding();
      seen.current = n;
    };
    tick();
    const id = setInterval(tick, 5000);
    return () => clearInterval(id);
  }, [r.id]);

  const langs = [r.menu_language ?? "da", ...((r.languages ?? []) as string[])].filter((l, i, a) => a.indexOf(l) === i);
  const lbl = (c: string) => LANGS.find((l) => l.code === c)?.label ?? c;

  const Item = ({ it }: { it: NavItem }) => {
    const on = it.href && path === it.href;
    const base = "flex items-center gap-3 rounded-xl px-3 py-2 text-sm";
    if (it.soon) return <span className={`${base} cursor-not-allowed text-[#9bb0a7]`}><span>{it.icon}</span>{it.label}<span className="ms-auto rounded-full bg-[#eef3f0] px-2 py-0.5 text-[10px]">Bientôt</span></span>;
    return (
      <a href={it.href} onClick={() => setNav(false)} className={`${base} ${on ? "bg-[#e6f2ec] font-semibold text-[#0c3b2c]" : "hover:bg-[#f1f6f3]"}`} style={{ textDecoration: "none", color: "inherit" }}>
        <span>{it.icon}</span>{it.label}
        {it.href === "/admin/orders" && newOrders > 0 && <span className="ms-auto rounded-full bg-[#ff8a1f] px-2 py-0.5 text-[11px] font-bold text-white">{newOrders}</span>}
      </a>
    );
  };
  const Group = ({ title, items }: { title: string; items: NavItem[] }) => (
    <div className="mt-4"><p className="mb-1 px-3 text-[11px] font-bold tracking-wide text-[#7c9188]">{title}</p>{items.map((it) => <Item key={it.label} it={it} />)}</div>
  );

  return (
    <Themed>
      <Ctx.Provider value={{ r, setR, version, refresh, trialDays, newOrders, link }}>
        {/* barre du haut */}
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-[var(--line)] bg-white px-3 py-2">
          <button className="rounded-lg border border-[var(--line)] px-2 py-1 lg:hidden" aria-label="Menu" onClick={() => setNav(!nav)}>☰</button>
          <a href="/admin" className="flex items-center gap-2" style={{ textDecoration: "none", color: "inherit" }}>
            <img src="/sofno-logo.svg" alt="" width={32} height={32} />
            <span className="fd hidden text-lg leading-none sm:block"><b className="font-normal">sofno</b> <b className="font-normal text-[#ff8a1f]">menu</b></span>
          </a>
          <span className="mx-1 hidden h-6 w-px bg-[var(--line)] md:block" />
          <b className="hidden max-w-[180px] truncate md:block">{r.name}</b>
          <div className="ms-auto flex items-center gap-2 text-sm">
            <span className="hidden text-[var(--mut)] lg:inline">Menu en ligne</span>
            <a href={link} target="_blank" rel="noreferrer" dir="ltr" className="hidden max-w-[220px] truncate font-semibold text-[var(--pri)] md:inline">{link.replace(/^https?:\/\//, "")} ↗</a>
            <button className="rounded-full border border-[var(--line)] px-3 py-1" onClick={() => navigator.clipboard.writeText(link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}>{copied ? "Copié ✓" : "Copier"}</button>
            <a className="hidden rounded-full border border-[var(--line)] px-3 py-1 sm:inline" style={{ textDecoration: "none", color: "inherit" }} href={`https://wa.me/?text=${encodeURIComponent(link)}`} target="_blank" rel="noreferrer">WhatsApp</a>
            <a href="/admin/orders" aria-label="Commandes" className="relative px-1 text-lg" style={{ textDecoration: "none" }}>🔔{newOrders > 0 && <span className="absolute -end-1 -top-1 rounded-full bg-[#ff8a1f] px-1.5 text-[10px] font-bold text-white">{newOrders}</span>}</a>
            <button title={email} className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0c3b2c] text-sm font-bold text-white" onClick={async () => { await createClient().auth.signOut(); location.href = "/login"; }} aria-label="Se déconnecter">{(email[0] ?? "?").toUpperCase()}</button>
          </div>
        </header>

        <div className="flex">
          {/* menu de gauche */}
          <nav className={`${nav ? "block" : "hidden"} fixed inset-x-0 bottom-0 top-[49px] z-20 overflow-y-auto border-e border-[var(--line)] bg-white p-3 lg:static lg:block lg:w-60 lg:shrink-0`} aria-label="Navigation du tableau de bord">
            <Item it={{ href: "/admin", icon: "🏠", label: "Accueil" }} />
            <Group title="SERVICE" items={SERVICE} />
            <Group title="VOTRE MENU" items={MENU} />
            <Group title="PLUS" items={MORE} />
            <a href="/" className="mt-6 block rounded-xl px-3 py-2 text-sm text-[var(--mut)]" style={{ textDecoration: "none" }}>← Retour au site</a>
          </nav>

          {/* contenu */}
          <main className="min-w-0 flex-1 p-4 lg:p-6">
            {trialDays !== null && (
              <div className="mb-4 rounded-xl border border-[var(--line)] bg-[#f1f8f5] px-4 py-2 text-sm"><b>Essai gratuit</b> · il vous reste {trialDays} jour{trialDays > 1 ? "s" : ""} · tous les outils sont inclus</div>
            )}
            {children}
          </main>

          {/* aperçu téléphone + assistant */}
          <aside className={`sticky top-[49px] hidden h-[calc(100vh-49px)] w-[380px] shrink-0 flex-col overflow-y-auto border-s border-[var(--line)] bg-[#f6f8f7] ${wide ? "" : "xl:flex"}`}>
            <div className="flex items-center gap-2 border-b border-[var(--line)] bg-white px-3 py-2 text-sm">
              <b>📱 Aperçu</b>
              <select aria-label="Langue de l’aperçu" className="ms-auto rounded-lg border border-[var(--line)] px-2 py-1" value={lang} onChange={(e) => setLang(e.target.value)}>
                {langs.map((l) => <option key={l} value={l}>{lbl(l)}</option>)}
              </select>
              <button className="rounded-lg border border-[var(--line)] px-2 py-1" onClick={refresh} aria-label="Actualiser l’aperçu">⟳</button>
              <a className="rounded-lg border border-[var(--line)] px-2 py-1" href={`${link}?lang=${lang}`} target="_blank" rel="noreferrer" aria-label="Ouvrir le menu">↗</a>
            </div>
            <div className="flex justify-center p-4">
              <div className="overflow-hidden rounded-[36px] border-[8px] border-[#12241d] bg-white" style={{ width: 300, height: 600 }}>
                <iframe key={`${version}-${lang}`} title="Aperçu du menu" src={`/${r.slug}?lang=${lang}`} style={{ width: 375, height: 750, transform: "scale(0.8)", transformOrigin: "top left", border: 0 }} />
              </div>
            </div>
            <div className="mt-auto border-t border-[var(--line)] bg-white"><ChatEditor compact onChanged={refresh} /></div>
          </aside>
        </div>
        <div className={`fixed bottom-20 end-4 z-40 flex flex-col items-end gap-2 ${wide ? "" : "xl:hidden"}`}>
          {chat && <div className="w-[min(360px,calc(100vw-2rem))] rounded-2xl border border-[var(--line)] bg-white shadow-xl"><a href="/admin/import" className="block p-3 text-sm font-semibold underline">📥 Importer un menu</a><ChatEditor compact onChanged={refresh} /></div>}
          <button onClick={() => setChat(!chat)} aria-expanded={chat} className="rounded-full bg-[#0c3b2c] px-5 py-3 font-bold text-white shadow-lg">{chat ? "✕ Fermer" : "🤖 Assistant IA"}</button>
        </div>
      </Ctx.Provider>
    </Themed>
  );
}
