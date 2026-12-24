import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { translateChunk, type Tr } from "@/lib/ai/translate";
import { isLang } from "@/lib/languages";

export const runtime = "nodejs";
export const maxDuration = 60;
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

// Traduit les catégories et les plats du menu de l'utilisateur vers les langues choisies.
export async function POST() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail("Connectez-vous pour continuer.", 401);

  const { data: r } = await supabase.from("restaurants").select("id, menu_language, languages").eq("owner_id", user.id).limit(1).maybeSingle();
  if (!r) return fail("Créez d'abord votre menu.", 404);
  const targets: string[] = (r.languages ?? []).filter((l: string) => isLang(l) && l !== r.menu_language);
  if (!targets.length) return NextResponse.json({ done: [], failed: [] });

  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await supabase.from("extractions").select("id", { count: "exact", head: true }).gte("created_at", since);
  if ((count ?? 0) >= 40) return fail("Trop de demandes cette heure. Réessayez plus tard.", 429);
  await supabase.from("extractions").insert({});

  const { data: cats } = await supabase.from("categories").select("id, name, translations").eq("restaurant_id", r.id);
  const { data: items } = await supabase.from("items").select("id, name, description, translations").eq("restaurant_id", r.id);
  const rows: Tr[] = [
    ...(cats ?? []).map((c) => ({ id: c.id, name: c.name })),
    ...(items ?? []).map((i) => ({ id: i.id, name: i.name, description: i.description ?? "" })),
  ];
  const catIds = new Set((cats ?? []).map((c) => c.id));
  const old: Record<string, any> = Object.fromEntries([...(cats ?? []), ...(items ?? [])].map((x) => [x.id, x.translations ?? {}]));

  const done: string[] = [], failed: string[] = [];
  await Promise.all(targets.map(async (lang) => {
    try {
      const tr: Record<string, { name: string; description: string }> = {};
      for (let i = 0; i < rows.length; i += 80) Object.assign(tr, await translateChunk(rows.slice(i, i + 80), lang));
      if (!Object.keys(tr).length) throw new Error("empty");
      for (const [id, v] of Object.entries(tr)) old[id] = { ...old[id], [lang]: v };
      done.push(lang);
    } catch (e) { console.error("translate", lang, e); failed.push(lang); }
  }));

  const ids = Object.keys(old).filter((id) => Object.keys(old[id]).length);
  for (let i = 0; i < ids.length; i += 25) {
    await Promise.all(ids.slice(i, i + 25).map((id) =>
      supabase.from(catIds.has(id) ? "categories" : "items").update({ translations: old[id] }).eq("id", id).eq("restaurant_id", r.id)));
  }
  return NextResponse.json({ done, failed });
}
