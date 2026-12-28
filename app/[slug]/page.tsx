import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { templateById } from "@/lib/templates";
import Order from "./Order";
import Social from "./Social";
import Reserve from "./Reserve";
import { LANGS, isLang, isRtl, currencyShort } from "@/lib/languages";
import "./menu.css";
import { decor, FONTS, type Theme } from "@/lib/theme";

export default async function PublicMenu({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ lang?: string }> }) {
  const { slug } = await params;
  const { lang: wanted } = await searchParams;
  const { data: r } = await (await createClient())
    .from("restaurants")
    .select("*, categories(*, items(*))")
    .eq("slug", slug).eq("published", true).maybeSingle();
  if (!r) notFound();
  const base_t = templateById(r.template_id);
  const custom = Object.fromEntries(Object.entries((r.theme ?? {}) as Record<string, string>).filter(([k, v]) => k in base_t.colors && /^#[0-9a-f]{6}$/i.test(v)));
  const theme = (r.theme ?? {}) as Theme;
  const font = (FONTS as readonly string[]).includes(theme.font) ? theme.font : base_t.bodyFont;
  const t = { ...base_t, bodyFont: font, colors: { ...base_t.colors, ...custom } };
  const look = decor(theme);
  const vars = {
    ...Object.fromEntries(Object.entries(t.colors).map(([k, v]) => [`--${k}`, v])),
    "--hf": `'${t.headingFont}'`, "--rad": `${t.radius}px`,
    background: t.colors.bg, color: t.colors.ink, fontFamily: `'${t.bodyFont}', sans-serif`,
  } as React.CSSProperties;
  const fonts = [t.headingFont, t.bodyFont].map((f) => "family=" + f.replaceAll(" ", "+")).join("&");
  const byPos = (a: { position: number }, b: { position: number }) => a.position - b.position;
  // Langues : celle du menu + les traductions disponibles
  const base: string = isLang(r.menu_language) ? r.menu_language : "da";
  const available: string[] = [base, ...((r.languages ?? []) as string[]).filter((l) => isLang(l) && l !== base)];
  const lang = wanted && available.includes(wanted) ? wanted : base;
  const tr = (x: any) => (lang !== base && x.translations?.[lang]?.name ? { ...x, name: x.translations[lang].name, description: x.translations[lang].description ?? x.description } : x);
  const cats = r.categories.sort(byPos).map((c: any) => ({ ...tr(c), items: c.items.sort(byPos).map(tr) }));
  return (
    <main className={`mn lay-${t.layout} hero-${t.hero} ${["macroy", "crispy", "mipasta"].includes(theme.skin) ? `skin-${theme.skin}` : ""}`} style={vars} dir={isRtl(lang) ? "rtl" : "ltr"} lang={lang === "da" ? "ar" : lang}>
      <link rel="stylesheet" href={`https://fonts.googleapis.com/css2?${fonts}&display=swap`} />
      <header className="h">
        {r.logo_url && <img className="logo" src={r.logo_url} alt="" style={look.logo} />}
        <div className="nm">{r.name}</div>
        <span className="st" style={{ padding: "3px 10px", borderRadius: 99, fontSize: 12, fontWeight: 700, color: "#fff", background: r.is_open ? "#15803d" : "#b91c1c", whiteSpace: "nowrap" }}>
          {({ fr: ["Ouvert", "Fermé"], da: ["حالّين", "سادّين"], ar: ["مفتوح", "مغلق"], en: ["Open", "Closed"] } as Record<string, string[]>)[lang]?.[r.is_open ? 0 : 1]}
        </span>
        {available.length > 1 && (
          <nav aria-label="Langue" style={{ display: "flex", gap: 6, marginInlineStart: "auto" }}>
            {available.map((l) => (
              <a key={l} href={`?lang=${l}`} aria-current={l === lang ? "true" : undefined}
                style={{ padding: "4px 10px", borderRadius: 99, border: "1px solid currentColor", fontSize: 13, opacity: l === lang ? 1 : 0.6, textDecoration: "none", color: "inherit" }}>
                {LANGS.find((x) => x.code === l)?.label ?? l}
              </a>
            ))}
          </nav>
        )}
      </header>
      {theme.skin === "macroy" && <div className="mq" aria-hidden="true" dir="ltr"><span>{`${r.name} ★ ${cats.map((c: any) => c.name).join(" ★ ")} ★ `.repeat(4)}</span></div>}
      <div className="wrap">
        <section className="hero" style={look.hero}>
          <div className="floats" aria-hidden="true">
            {["🍔","☕","🍕","🥤","🍟","🍩","🥗","🌮"].map((e, k) => <i key={k} className={"f" + k} style={{ animationDuration: `${7 + (k % 4) * 2}s` }}>{e}</i>)}
          </div><h1>{r.name}</h1></section>
        <section id="s-menu">
          <nav className="chips">{cats.map((c: any) => <a key={c.id} href={"#c" + c.id}><button>{c.name}</button></a>)}</nav>
          <Order rid={r.id} cats={cats} cur={currencyShort(r.currency)} />
        </section>
      </div>
      <Reserve rid={r.id} lang={lang} />
      <Social r={r} />
    </main>
  );
}
