import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { extractMenu, ExtractionError, type ImageType } from "@/lib/ai/extract-menu";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_PER_HOUR = 10;

function sniff(b: Buffer): ImageType | null {
  if (b.length > 12 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length > 12 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  return null;
}

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail("Connectez-vous pour continuer.", 401);

  // Essai valide ?
  const { data: sub } = await supabase.from("subscriptions").select("status, trial_ends_at").maybeSingle();
  if (!sub || sub.status === "expired" || (sub.status === "trialing" && new Date(sub.trial_ends_at) < new Date())) {
    return fail("Votre essai gratuit est terminé.", 403);
  }

  // Limite d'appels IA (contrôle des coûts)
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await supabase
    .from("extractions")
    .select("id", { count: "exact", head: true })
    .gte("created_at", since);
  if ((count ?? 0) >= MAX_PER_HOUR) return fail("Trop d'analyses cette heure. Réessayez plus tard.", 429);

  // Fichier
  const form = await req.formData().catch(() => null);
  const files = (form?.getAll("menu") ?? []).filter((f): f is File => f instanceof File).slice(0, 6);
  if (!files.length) return fail("Photo ou PDF du menu manquant.", 400);

  const parts: { b64: string; type: ImageType | "application/pdf" }[] = [];
  for (const file of files) {
    if (file.size > MAX_BYTES) return fail("Fichier trop lourd (5 Mo maximum).", 413);
    const buf = Buffer.from(await file.arrayBuffer());
    const type = buf.toString("ascii", 0, 4) === "%PDF" ? "application/pdf" : sniff(buf);
    if (!type) return fail("Format non pris en charge. Utilisez PNG, JPG, WebP ou PDF.", 415);
    parts.push({ b64: buf.toString("base64"), type });
  }

  await supabase.from("extractions").insert({});

  try {
    const categories: any[] = [];
    let brand_color: string | null = null;
    for (const p of parts) {
      const menu = await extractMenu(p.b64, p.type);
      brand_color ??= menu.brand_color ?? null;
      for (const c of menu.categories) {
        const same = categories.find((k) => k.name.toLowerCase() === c.name.toLowerCase());
        if (same) same.items.push(...c.items); else categories.push(c);
      }
    }
    return NextResponse.json({ categories, brand_color });
  } catch (e) {
    if (e instanceof ExtractionError && e.code === "UNREADABLE") {
      return fail("Fichier illisible. Reprenez la photo à plat, avec une bonne lumière.", 422);
    }
    console.error("extract-menu", e);
    const err = e as any;
    const status: number | undefined = err?.status;
    const type: string | undefined = err?.error?.error?.type;
    const gemini = (process.env.AI_PROVIDER ?? "").toLowerCase() === "gemini";
    const msg = String(err?.message ?? "");
    let hint = "";
    if (gemini) {
      if (!process.env.GEMINI_API_KEY) hint = "GEMINI_API_KEY est absente sur le serveur (Vercel > Settings > Environment Variables, puis Redeploy).";
      else if (status === 400 && /api key/i.test(msg)) hint = "Clé Gemini invalide.";
      else if (status === 403) hint = "Accès refusé : clé Gemini invalide ou région non supportée.";
      else if (status === 404) hint = "Modèle introuvable : vérifiez GEMINI_MODEL.";
      else if (status === 429) hint = "Limite gratuite Gemini atteinte, réessayez dans une minute.";
      else if (status && status >= 500) hint = "Service Gemini momentanément indisponible, réessayez.";
    } else {
      if (!process.env.ANTHROPIC_API_KEY) hint = "ANTHROPIC_API_KEY est absente sur le serveur (Vercel > Settings > Environment Variables, puis Redeploy).";
      else if (status === 401) hint = "Clé API invalide ou révoquée.";
      else if (status === 403) hint = "Accès refusé pour cette clé (workspace ou permissions).";
      else if (status === 404) hint = "Modèle introuvable : vérifiez ANTHROPIC_MODEL.";
      else if (status === 400 && /credit|balance/i.test(msg)) hint = "Crédit API insuffisant : ajoutez du crédit dans la Console Claude (Billing).";
      else if (status === 429) hint = "Limite de requêtes atteinte, réessayez dans une minute.";
      else if (status === 529 || (status && status >= 500)) hint = "Service IA momentanément indisponible, réessayez.";
    }
    const code = status ? ` [${status}${type ? " " + type : ""}]` : "";
    return fail(`L'analyse a échoué${code}. ${hint || "Réessayez dans un instant."}`, 502);
  }
}
