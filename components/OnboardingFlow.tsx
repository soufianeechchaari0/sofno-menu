"use client";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import AuthShell from "./AuthShell";
import { TEMPLATES } from "@/lib/templates";
import { LANGS, CURRENCIES, DEFAULT_LANG, type LangCode } from "@/lib/languages";

type Item = { name: string; description: string; price: number };
type Cat = { name: string; items: Item[] };
type Place = { id: string; name: string; address: string; rating: number | null; ratings: number | null; type: string; mapsUrl: string; phone: string; hours: string[] };

const field = "w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2.5";
const primary = "rounded-full bg-[#0c3b2c] px-5 py-3 font-bold text-white shadow-[3px_3px_0_#ffa31a] disabled:opacity-50";
const ghost = "rounded-full border border-[var(--line)] bg-white px-4 py-2 text-sm font-semibold";

const SOCIAL = [
  ["instagram_url", "Lien Instagram (https://…)"],
  ["facebook_url", "Lien Facebook (https://…)"],
  ["tiktok_url", "Lien TikTok (https://…)"],
] as const;

function Side({ children }: { children: React.ReactNode }) { return <>{children}</>; }
const SideCard = ({ icon, title, text }: { icon: string; title: string; text: string }) => (
  <div className="flex items-start gap-4 py-4">
    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0f7a55] text-xl">{icon}</span>
    <div><b>{title}</b><p className="text-sm text-white/70">{text}</p></div>
  </div>
);

export default function OnboardingFlow({ userId }: { userId: string }) {
  const [step, setStep] = useState<2 | 3 | 4>(2);
  // --- étape 3 : établissement
  const [name, setName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [social, setSocial] = useState({ instagram_url: "", facebook_url: "", tiktok_url: "" });
  const [place, setPlace] = useState<Place | null>(null);
  const [manual, setManual] = useState(false);
  const [mapsEnabled, setMapsEnabled] = useState<boolean | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [geoMsg, setGeoMsg] = useState("");
  const [menuLang, setMenuLang] = useState<LangCode>(DEFAULT_LANG);
  const [targets, setTargets] = useState<LangCode[]>(["fr", "ar", "en"]);
  const [currency, setCurrency] = useState("MAD");
  // --- étape 4 : menu
  const [logo, setLogo] = useState<File | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [cats, setCats] = useState<Cat[] | null>(null);
  const [color, setColor] = useState("#0f7a55");
  const [tpl, setTpl] = useState("t6");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [slug, setSlug] = useState("");
  const [tr, setTr] = useState<{ status: "idle" | "run" | "ok" | "partial" | "err" | "off"; failed: string[] }>({ status: "idle", failed: [] });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const searchPlaces = async (q: string, c = coords) => {
    setSearching(true);
    try {
      const res = await fetch("/api/places", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ q, lat: c?.lat, lng: c?.lng }) });
      const j = await res.json();
      setMapsEnabled(!!j.enabled);
      setResults(j.places ?? []);
    } catch { setResults([]); }
    setSearching(false);
  };
  useEffect(() => { fetch("/api/places", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ q: "" }) }).then((r) => r.json()).then((j) => setMapsEnabled(!!j.enabled)).catch(() => setMapsEnabled(false)); }, []);

  function onQuery(v: string) {
    setQuery(v); setName(v);
    if (timer.current) clearTimeout(timer.current);
    if (v.trim().length < 3) return setResults([]);
    timer.current = setTimeout(() => searchPlaces(v.trim()), 600);
  }
  function geo() {
    if (!navigator.geolocation) return setGeoMsg("Localisation non disponible sur cet appareil.");
    navigator.geolocation.getCurrentPosition(
      (p) => { const c = { lat: p.coords.latitude, lng: p.coords.longitude }; setCoords(c); setGeoMsg("Localisation activée ✓"); if (query.trim().length >= 3) searchPlaces(query.trim(), c); },
      () => setGeoMsg("Localisation refusée. Autorisez-la dans votre navigateur."),
      { timeout: 10000 },
    );
  }
  function pick(p: Place) {
    setPlace(p); setName(p.name); setResults([]);
    if (!whatsapp && p.phone) setWhatsapp(p.phone.replace(/\D/g, ""));
  }
  const toggle = (c: LangCode) => setTargets((t) => (t.includes(c) ? t.filter((x) => x !== c) : [...t, c]));
  const effTargets = targets.filter((t) => t !== menuLang);

  function next3() {
    setError("");
    if (!name.trim()) return setError("Ajoutez le nom de votre établissement.");
    if (whatsapp && !/^\d{8,15}$/.test(whatsapp.replace(/\D/g, ""))) return setError("WhatsApp : chiffres seulement, avec indicatif (ex. 212600000000).");
    setStep(4);
  }

  async function analyze() {
    setError("");
    if (!photo) return setError("Ajoutez la photo de votre menu.");
    setBusy(true);
    try {
      const body = new FormData();
      body.append("menu", photo);
      const res = await fetch("/api/extract-menu", { method: "POST", body });
      const data = await res.json();
      if (!res.ok) return setError(data.error ?? "L'analyse a échoué.");
      setCats(data.categories);
      if (data.brand_color) setColor(data.brand_color);
    } catch { setError("Connexion impossible. Réessayez."); } finally { setBusy(false); }
  }

  async function publish() {
    if (!cats) return;
    setError("");
    const clean = cats.map((c) => ({ ...c, name: c.name.trim(), items: c.items.filter((i) => i.name.trim()) })).filter((c) => c.name && c.items.length);
    if (!clean.length) return setError("Ajoutez au moins un plat.");
    setBusy(true);
    try {
      let logo_url: string | null = null;
      if (logo) {
        const sb = createClient();
        const ext = logo.type === "image/png" ? "png" : logo.type === "image/webp" ? "webp" : "jpg";
        const path = `${userId}/${crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await sb.storage.from("logos").upload(path, logo, { contentType: logo.type });
        if (upErr) return setError("Logo refusé (PNG, JPG ou WebP, 1 Mo maximum).");
        logo_url = sb.storage.from("logos").getPublicUrl(path).data.publicUrl;
      }
      const res = await fetch("/api/menus", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name, whatsapp: whatsapp.replace(/\D/g, ""), maps_url: place?.mapsUrl ?? "", ...social, logo_url, primary_color: color, template_id: tpl, categories: clean,
          menu_language: menuLang, languages: effTargets, currency, address: place?.address ?? "", place_id: place?.id ?? "",
        }),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.error ?? "Publication impossible.");
      setSlug(data.slug);
      if (effTargets.length && !data.needsMigration) translate(); else setTr({ status: effTargets.length ? "off" : "idle", failed: [] });
    } catch { setError("Connexion impossible. Réessayez."); } finally { setBusy(false); }
  }

  async function translate() {
    setTr({ status: "run", failed: [] });
    try {
      const res = await fetch("/api/translate-menu", { method: "POST" });
      const j = await res.json();
      if (!res.ok) return setTr({ status: "err", failed: [] });
      setTr(j.failed?.length ? { status: j.done?.length ? "partial" : "err", failed: j.failed } : { status: "ok", failed: [] });
    } catch { setTr({ status: "err", failed: [] }); }
  }

  const setCat = (ci: number, f: (c: Cat) => Cat) => setCats((cs) => cs!.map((c, i) => (i === ci ? f(c) : c)));
  const langLabel = (c: string) => LANGS.find((l) => l.code === c)?.label ?? c;

  // ---------------- succès ----------------
  if (slug) {
    return (
      <AuthShell wide title="Votre menu est publié" side={<Side><p className="fd text-4xl">Bravo 🎉</p><p className="mt-2 text-white/70">Partagez le lien ou imprimez le QR code depuis votre espace admin.</p></Side>}>
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4">
          <p>Votre lien : <b dir="ltr">{location.origin}/{slug}</b></p>
          {tr.status === "run" && <p className="mt-2 text-sm text-[var(--mut)]">Traduction en cours ({effTargets.map(langLabel).join(", ")})…</p>}
          {tr.status === "ok" && <p className="mt-2 text-sm text-[var(--pri)]">✓ Menu traduit : {effTargets.map(langLabel).join(", ")}.</p>}
          {(tr.status === "partial" || tr.status === "err") && (
            <p className="mt-2 text-sm text-red-700">La traduction n’a pas pu se terminer{tr.failed.length ? ` (${tr.failed.map(langLabel).join(", ")})` : ""}. <button className="underline" onClick={translate}>Réessayer</button></p>
          )}
          {tr.status === "off" && <p className="mt-2 text-sm text-red-700">Les langues ne sont pas encore activées sur ce site : appliquez la migration 010 dans Supabase, puis <button className="underline" onClick={translate}>traduisez</button>.</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <a className={primary} href={`/${slug}`}>Voir mon menu</a>
            <button className={ghost} onClick={() => navigator.clipboard.writeText(`${location.origin}/${slug}`)}>Copier le lien</button>
            <a className={ghost} href={`https://wa.me/?text=${encodeURIComponent(`${location.origin}/${slug}`)}`} target="_blank" rel="noreferrer">Partager sur WhatsApp</a>
            <a className={ghost} href="/admin">QR code et commandes</a>
          </div>
        </div>
      </AuthShell>
    );
  }

  // ---------------- étape 2 : comment commencer ----------------
  if (step === 2) {
    return (
      <AuthShell wide step={2} title="Comment voulez-vous commencer ?"
        side={<Side><p className="fd text-4xl">Essayez Sofno Menu</p>
          <div className="mt-8 rounded-2xl border border-white/15 bg-white/5 px-6 divide-y divide-white/15">
            <SideCard icon="💳" title="Sans carte bancaire" text="Nous ne demandons pas vos informations de paiement." />
            <SideCard icon="⏱️" title="14 jours gratuits" text="Un menu complet pour tester avec vos clients." />
          </div></Side>}>
        <div className="space-y-3">
          <div className="rounded-2xl border-2 border-[#0f7a55] bg-[#f1f8f5] p-4">
            <p className="flex flex-wrap items-center gap-2 text-lg font-bold">✅ Essai gratuit de 14 jours <span className="rounded-full bg-[#0f7a55] px-2 py-0.5 text-[11px] text-white">RECOMMANDÉ</span></p>
            <p className="ms-7 text-sm font-semibold text-[var(--pri)]">Sans carte bancaire</p>
            <ul className="ms-7 mt-3 space-y-2 border-t border-[var(--line)] pt-3 text-sm">
              <li>🤖 Importez votre menu depuis une photo, l’IA le lit pour vous.</li>
              <li>💬 Modifiez votre menu en discutant avec l’assistant.</li>
              <li>🌍 Traduction automatique : darija, français, arabe, anglais.</li>
              <li>🎨 12 modèles de design et vos couleurs.</li>
              <li>📱 QR code à imprimer et lien à partager sur WhatsApp.</li>
              <li>🧾 Commandes en direct dans votre espace admin.</li>
            </ul>
            <p className="ms-7 mt-3 border-t border-[var(--line)] pt-2 text-xs text-[var(--mut)]">Un seul menu pendant l’essai.</p>
          </div>
          <div className="rounded-2xl border border-[var(--line)] p-4 opacity-60" aria-disabled="true">
            <p className="flex items-center gap-2 font-bold">⭕ S’abonner maintenant <span className="rounded-full bg-[#e6ece9] px-2 py-0.5 text-[11px]">BIENTÔT</span></p>
            <p className="ms-7 text-sm text-[var(--mut)]">Le paiement en ligne n’est pas encore disponible. Les formules sont proposées à la fin de l’essai.</p>
          </div>
        </div>
        <div className="mt-5 flex gap-3">
          <a href="/" className={ghost + " flex-1 text-center"}>← Retour</a>
          <button className={primary + " flex-1"} onClick={() => setStep(3)}>Continuer →</button>
        </div>
      </AuthShell>
    );
  }

  // ---------------- étape 3 : établissement + langues ----------------
  if (step === 3) {
    const today = place?.hours?.length ? place.hours[(new Date().getDay() + 6) % 7] : "";
    return (
      <AuthShell wide step={3}
        side={<Side><p className="fd text-5xl"><span className="text-[#ffb347]">4</span> langues disponibles</p>
          <p className="mt-2 text-white/70">Traduction automatique par IA.</p>
          <ul className="mt-6 space-y-3 text-white/90">
            <li>✓ Chaque client lit le menu dans sa langue.</li>
            <li>✓ Darija, français, arabe et anglais.</li>
            <li>✓ Le client change de langue en un clic sur votre menu.</li>
          </ul>
          <p className="mt-8 border-t border-white/15 pt-4 text-sm text-white/80">Votre menu : <b>{langLabel(menuLang)}</b>{effTargets.map((c) => <span key={c}> · {langLabel(c)}</span>)}</p></Side>}>
        {error && <p role="alert" className="mb-3 rounded-lg bg-red-100 p-3 text-sm text-red-800">{error}</p>}
        <div className="space-y-4">
          <div>
            <span className="mb-1 block text-sm font-semibold">Nom de votre établissement</span>
            {place ? (
              <div className="rounded-2xl border-2 border-[#0f7a55] bg-[#f1f8f5] p-3">
                <div className="flex items-start justify-between gap-2">
                  <div><b className="uppercase">{place.name}</b><p className="text-sm text-[var(--mut)]">{place.address}</p>
                    <p className="text-sm">{place.rating != null && <>⭐ {place.rating}{place.ratings != null && ` · ${place.ratings}`} · </>}{place.type}</p></div>
                  <button aria-label="Changer d’établissement" className="text-lg" onClick={() => { setPlace(null); setQuery(""); setName(""); }}>✕</button>
                </div>
                {today && <p className="mt-2 border-t border-[var(--line)] pt-2 text-sm">🕒 {today}</p>}
                <p className="mt-1 text-sm text-[var(--pri)]">✓ Nom, adresse et horaires récupérés depuis Google Maps.</p>
              </div>
            ) : mapsEnabled && !manual ? (
              <div className="space-y-2">
                <input className={field} value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Cherchez votre établissement sur Google Maps…" aria-label="Rechercher sur Google Maps" autoComplete="off" />
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <button type="button" className={ghost} onClick={geo}>📍 Activer ma localisation</button>
                  {geoMsg && <span className="text-[var(--mut)]">{geoMsg}</span>}
                </div>
                {searching && <p className="text-sm text-[var(--mut)]">Recherche…</p>}
                {results.length > 0 && (
                  <ul className="divide-y divide-[var(--line)] rounded-xl border border-[var(--line)] bg-white">
                    {results.map((p) => (
                      <li key={p.id}><button type="button" className="w-full p-3 text-start hover:bg-[#f1f8f5]" onClick={() => pick(p)}>
                        <b>{p.name}</b><span className="block text-sm text-[var(--mut)]">{p.address}</span></button></li>
                    ))}
                  </ul>
                )}
                {!searching && query.trim().length >= 3 && results.length === 0 && <p className="text-sm text-[var(--mut)]">Aucun résultat sur Google Maps.</p>}
                <button type="button" className="text-sm underline" onClick={() => { setManual(true); setName(query); }}>Mon établissement n’est pas sur Google Maps</button>
              </div>
            ) : (
              <div className="space-y-2">
                <input className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="Nom de votre restaurant ou snack" aria-label="Nom" />
                {mapsEnabled && <button type="button" className="text-sm underline" onClick={() => { setManual(false); setQuery(name); }}>Chercher sur Google Maps</button>}
              </div>
            )}
          </div>

          <label className="block text-sm font-semibold">Devise du menu
            <select className={field + " mt-1 font-normal"} value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
            </select>
          </label>

          <div className="rounded-2xl border border-[var(--line)] p-3">
            <label className="block text-sm font-semibold">Écrire mon menu en
              <select className={field + " mt-1 font-normal"} value={menuLang} onChange={(e) => setMenuLang(e.target.value as LangCode)}>
                {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
              </select>
            </label>
            <p className="mt-1 text-xs text-[var(--mut)]">Vos plats sont dans cette langue ; les autres sont traduits automatiquement.</p>
          </div>

          <div>
            <p className="mb-2 text-sm font-semibold">Et il est traduit automatiquement en…</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {LANGS.filter((l) => l.code !== menuLang).map((l) => (
                <label key={l.code} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 ${targets.includes(l.code) ? "border-[#0f7a55] bg-[#f1f8f5]" : "border-[var(--line)]"}`}>
                  <input type="checkbox" checked={targets.includes(l.code)} onChange={() => toggle(l.code)} />{l.label}
                </label>
              ))}
            </div>
          </div>

          <label className="block text-sm font-semibold">WhatsApp pour recevoir les commandes
            <input className={field + " mt-1 font-normal"} value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="Avec indicatif, ex. 212600000000" inputMode="numeric" />
          </label>

          <details className="text-sm">
            <summary className="cursor-pointer font-semibold">Réseaux sociaux (facultatif)</summary>
            <div className="mt-2 space-y-2">
              {SOCIAL.map(([k, label]) => (
                <input key={k} className={field} placeholder={label} aria-label={label} value={social[k]} onChange={(e) => setSocial({ ...social, [k]: e.target.value })} />
              ))}
            </div>
          </details>
        </div>
        <div className="mt-5 flex gap-3">
          <button className={ghost + " flex-1"} onClick={() => setStep(2)}>← Retour</button>
          <button className={primary + " flex-1"} onClick={next3}>Continuer →</button>
        </div>
      </AuthShell>
    );
  }

  // ---------------- étape 4 : le menu ----------------
  return (
    <AuthShell wide step={4} title={cats ? "Vérifiez votre menu" : "Importez votre menu"}
      side={<Side><p className="fd text-4xl">L’IA lit votre menu</p>
        <ul className="mt-6 space-y-3 text-white/90">
          <li>✓ Prenez une photo nette et bien éclairée.</li>
          <li>✓ Vérifiez les prix avant de publier (en rouge = à compléter).</li>
          <li>✓ Choisissez parmi {TEMPLATES.length} modèles de design.</li>
        </ul>
        <p className="mt-8 border-t border-white/15 pt-4 text-sm text-white/80">{name} · {langLabel(menuLang)}{effTargets.map((c) => <span key={c}> · {langLabel(c)}</span>)}</p></Side>}>
      <div className="space-y-4">
        {error && <p role="alert" className="rounded-lg bg-red-100 p-3 text-sm text-red-800">{error}</p>}
        {!cats ? (
          <div className="space-y-3">
            <label className="block text-sm font-semibold">Photo de votre menu (PNG, JPG ou WebP, 5 Mo maximum)
              <input className="mt-1 block w-full font-normal" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
            </label>
            <label className="block text-sm font-semibold">Logo (PNG, JPG ou WebP, facultatif)
              <input className="mt-1 block w-full font-normal" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setLogo(e.target.files?.[0] ?? null)} />
            </label>
            <div className="flex gap-3">
              <button className={ghost + " flex-1"} onClick={() => setStep(3)}>← Retour</button>
              <button className={primary + " flex-1"} disabled={busy} onClick={analyze}>{busy ? "Analyse en cours…" : "Analyser mon menu →"}</button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-[var(--mut)]">Vérifiez les plats avant de publier. Les prix à 0 sont à compléter.</p>
            <label className="flex items-center gap-3 text-sm">Couleur du menu <input type="color" value={color} onChange={(e) => setColor(e.target.value)} /></label>
            <label className="block text-sm">Modèle du menu ({TEMPLATES.length})
              <select className={field} value={tpl} onChange={(e) => setTpl(e.target.value)}>
                {TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.name.fr} ({t.layout})</option>)}
              </select>
            </label>
            {cats.map((c, ci) => (
              <section key={ci} className="space-y-2 rounded-xl border border-[var(--line)] bg-[var(--card)] p-3">
                <div className="flex gap-2">
                  <input className={field + " font-semibold"} value={c.name} aria-label="Catégorie" onChange={(e) => setCat(ci, (x) => ({ ...x, name: e.target.value }))} />
                  <button className={ghost} onClick={() => setCats(cats.filter((_, i) => i !== ci))}>Supprimer</button>
                </div>
                {c.items.map((it, ii) => (
                  <div key={ii} className="flex gap-2">
                    <input className={field} value={it.name} aria-label="Plat" onChange={(e) => setCat(ci, (x) => ({ ...x, items: x.items.map((y, j) => (j === ii ? { ...y, name: e.target.value } : y)) }))} />
                    <input type="number" min={0} step="0.5" aria-label="Prix" className={field + " max-w-24 " + (it.price === 0 ? "border-red-500" : "")} value={it.price}
                      onChange={(e) => setCat(ci, (x) => ({ ...x, items: x.items.map((y, j) => (j === ii ? { ...y, price: Math.max(0, Number(e.target.value) || 0) } : y)) }))} />
                    <button className={ghost} aria-label="Retirer le plat" onClick={() => setCat(ci, (x) => ({ ...x, items: x.items.filter((_, j) => j !== ii) }))}>×</button>
                  </div>
                ))}
                <button className={ghost} onClick={() => setCat(ci, (x) => ({ ...x, items: [...x.items, { name: "", description: "", price: 0 }] }))}>Ajouter un plat</button>
              </section>
            ))}
            <button className={ghost} onClick={() => setCats([...cats, { name: "Nouvelle catégorie", items: [{ name: "", description: "", price: 0 }] }])}>Ajouter une catégorie</button>
            <div className="flex gap-3">
              <button className={ghost + " flex-1"} onClick={() => setCats(null)}>← Retour</button>
              <button className={primary + " flex-1"} disabled={busy} onClick={publish}>{busy ? "Publication…" : "Publier mon menu"}</button>
            </div>
          </div>
        )}
      </div>
    </AuthShell>
  );
}
