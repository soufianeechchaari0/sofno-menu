import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { templateById } from "@/lib/templates";
import Order from "./Order";
import "./menu.css";

export default async function PublicMenu({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { data: r } = await (await createClient())
    .from("restaurants")
    .select("*, categories(*, items(*))")
    .eq("slug", slug).eq("published", true).maybeSingle();
  if (!r) notFound();
  const t = templateById(r.template_id);
  const vars = {
    ...Object.fromEntries(Object.entries(t.colors).map(([k, v]) => [`--${k}`, v])),
    "--hf": `'${t.headingFont}'`, "--rad": `${t.radius}px`,
    background: t.colors.bg, color: t.colors.ink, fontFamily: `'${t.bodyFont}', sans-serif`,
  } as React.CSSProperties;
  const fonts = [t.headingFont, t.bodyFont].map((f) => "family=" + f.replaceAll(" ", "+")).join("&");
  const byPos = (a: { position: number }, b: { position: number }) => a.position - b.position;
  return (
    <main className={`mn lay-${t.layout} hero-${t.hero}`} style={vars}>
      <link rel="stylesheet" href={`https://fonts.googleapis.com/css2?${fonts}&display=swap`} />
      <header className="h">
        {r.logo_url && <img className="logo" src={r.logo_url} alt="" />}
        <div className="nm">{r.name}</div>
      </header>
      <div className="wrap">
        <section className="hero">
          <div className="floats" aria-hidden="true">
            {["🍔","☕","🍕","🥤","🍟","🍩","🥗","🌮"].map((e, k) => <i key={k} className={"f" + k} style={{ animationDuration: `${7 + (k % 4) * 2}s` }}>{e}</i>)}
          </div><h1>{r.name}</h1></section>
        <section id="s-menu">
          <nav className="chips">{r.categories.map((c: any) => <a key={c.id} href={"#c" + c.id}><button>{c.name}</button></a>)}</nav>
          <Order rid={r.id} cats={r.categories.sort(byPos).map((c: any) => ({ ...c, items: c.items.sort(byPos) }))} />
        </section>
      </div>
    </main>
  );
}
