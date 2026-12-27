import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { planEdits, ChatAiError, Op } from "@/lib/ai/chat-edit";

export const runtime = "nodejs";
export const maxDuration = 60;
const MAX_PER_HOUR = 40;
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail("Connectez-vous pour continuer.", 401);

  const { data: sub } = await supabase.from("subscriptions").select("status, trial_ends_at").maybeSingle();
  if (!sub || sub.status === "expired" || (sub.status === "trialing" && new Date(sub.trial_ends_at) < new Date()))
    return fail("Votre essai gratuit est terminé.", 403);

  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await supabase.from("extractions").select("id", { count: "exact", head: true }).gte("created_at", since);
  const body = await req.json().catch(() => null);
  const confirmed = body?.apply ? z.array(Op).min(1).max(500).safeParse(body.apply) : null;
  if (confirmed && !confirmed.success) return fail("Changements invalides.", 400);
  if (!confirmed && (count ?? 0) >= MAX_PER_HOUR) return fail("Trop de messages cette heure. Réessayez plus tard.", 429);

  const message = String(body?.message ?? "").trim().slice(0, 600);
  if (!confirmed && !message) return fail("Message vide.", 400);
  const history = Array.isArray(body?.history) ? body.history.slice(-6) : [];

  const { data: r } = await supabase.from("restaurants").select("id, name, is_open").eq("owner_id", user.id).limit(1).maybeSingle();
  if (!r) return fail("Créez d'abord votre menu.", 404);
  const { data: cats } = await supabase.from("categories").select("id, name, position").eq("restaurant_id", r.id).order("position");
  const { data: items } = await supabase.from("items").select("id, category_id, name, price, description, available, position").eq("restaurant_id", r.id).order("position");
  const catList = cats ?? [];
  const itemList = items ?? [];

  if (!confirmed) {
    await supabase.from("extractions").insert({});
    let plan;
    try {
      plan = await planEdits(
        { restaurant: { name: r.name, is_open: r.is_open }, categories: catList.map((c) => ({ id: c.id, name: c.name, items: itemList.filter((i) => i.category_id === c.id).map(({ id, name, price, description, available }) => ({ id, name, price, description, available })) })) },
        message, history,
      );
    } catch (e) {
      const s = (e as ChatAiError).status;
      console.error("chat-edit", e);
      return fail(s === 429 ? "Limite de l'IA atteinte, réessayez dans une minute." : "L'assistant est indisponible pour le moment.", 502);
    }
    // Les prix en masse sont calculés ici, pas par l'IA.
    const ops: Op[] = plan.ops.flatMap((o): Op[] => o.op !== "scale_prices" ? [o] : itemList
      .filter((i) => !o.category_id || i.category_id === o.category_id)
      .map((i) => ({ op: "update_item", id: i.id, price: Math.max(0, Math.round((Number(i.price) * (1 + (o.percent ?? 0) / 100) + (o.add ?? 0)) * 100) / 100) })));
    const item = (id: string) => itemList.find((i) => i.id === id);
    const cat = (id?: string) => catList.find((c) => c.id === id)?.name ?? "?";
    const preview = ops.map((o) => {
      if (o.op === "update_item") {
        const i = item(o.id);
        const diff = (["name", "price", "description", "available"] as const).filter((k) => o[k] !== undefined).map((k) => `${k} : ${i?.[k]} → ${o[k]}`);
        return `${i?.name} | ${diff.join(", ")}`;
      }
      if (o.op === "delete_item") return `Supprimer le plat ${item(o.id)?.name}`;
      if (o.op === "add_item") return `Ajouter ${o.name}, ${o.price} (${o.category_name ?? cat(o.category_id)})`;
      if (o.op === "add_category") return `Ajouter la catégorie ${o.name}`;
      if (o.op === "rename_category") return `Renommer ${cat(o.id)} → ${o.name}`;
      if (o.op === "delete_category") return `Supprimer la catégorie ${cat(o.id)} et ses plats`;
      return o.op === "set_open" ? (o.is_open ? "Ouvrir le restaurant" : "Fermer le restaurant") : o.op;
    });
    return NextResponse.json({ reply: plan.reply, ops, preview });
  }

  const catIds = new Set(catList.map((c) => c.id));
  const itemIds = new Set(itemList.map((i) => i.id));
  let nextCatPos = Math.max(-1, ...catList.map((c) => c.position)) + 1;
  const applied: string[] = [];
  const skipped: string[] = [];

  async function ensureCat(name: string): Promise<string | null> {
    const found = catList.find((c) => c.name.trim().toLowerCase() === name.trim().toLowerCase());
    if (found) return found.id;
    const { data, error } = await supabase.from("categories").insert({ restaurant_id: r!.id, name: name.trim(), position: nextCatPos++ }).select("id, name, position").single();
    if (error || !data) return null;
    catList.push(data); catIds.add(data.id);
    return data.id;
  }

  for (const op of confirmed.data) {
    let ok = false;
    if (op.op === "add_category") { ok = !!(await ensureCat(op.name)); }
    else if (op.op === "rename_category" && catIds.has(op.id)) { ok = !(await supabase.from("categories").update({ name: op.name }).eq("id", op.id).eq("restaurant_id", r.id)).error; }
    else if (op.op === "delete_category" && catIds.has(op.id)) { ok = !(await supabase.from("categories").delete().eq("id", op.id).eq("restaurant_id", r.id)).error; }
    else if (op.op === "add_item") {
      const cid = op.category_id && catIds.has(op.category_id) ? op.category_id : op.category_name ? await ensureCat(op.category_name) : catList[0]?.id ?? null;
      if (cid) ok = !(await supabase.from("items").insert({ restaurant_id: r.id, category_id: cid, name: op.name, price: op.price, description: op.description ?? "", position: itemList.length + applied.length }) ).error;
    }
    else if (op.op === "update_item" && itemIds.has(op.id)) {
      const { op: _o, id, ...patch } = op;
      ok = Object.keys(patch).length > 0 && !(await supabase.from("items").update(patch).eq("id", id).eq("restaurant_id", r.id)).error;
    }
    else if (op.op === "delete_item" && itemIds.has(op.id)) { ok = !(await supabase.from("items").delete().eq("id", op.id).eq("restaurant_id", r.id)).error; }
    else if (op.op === "set_open") { ok = !(await supabase.from("restaurants").update({ is_open: op.is_open }).eq("id", r.id)).error; }
    (ok ? applied : skipped).push(op.op);
  }

  return NextResponse.json({ applied: applied.length, skipped: skipped.length });
}
