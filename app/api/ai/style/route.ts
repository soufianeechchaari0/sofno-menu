import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { FONTS, PRESETS } from "@/lib/theme";

export const runtime = "nodejs";
export const maxDuration = 60;
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const Style = z.object({ bg: hex, card: hex, ink: hex, mut: hex, pri: hex, pi: hex, line: hex, font: z.enum(FONTS) });
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return fail("Connectez-vous pour continuer.", 401);
  const body = await req.json().catch(() => null);
  const prompt = String(body?.prompt ?? "").trim().slice(0, 300);
  if (!prompt) return fail("Décrivez votre style.", 400);

  const key = process.env.GEMINI_API_KEY;
  if (!key) return NextResponse.json({ theme: PRESETS[prompt.length % PRESETS.length].theme, mock: true });

  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await sb.from("extractions").select("id", { count: "exact", head: true }).gte("created_at", since);
  if ((count ?? 0) >= 40) return fail("Trop de demandes cette heure.", 429);
  await sb.from("extractions").insert({});

  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL ?? "gemini-flash-latest"}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: `Tu crées le style d'un menu de restaurant. Réponds en JSON : {bg,card,ink,mut,pri,pi,line,font}. Couleurs #rrggbb, très bon contraste (ink sur bg et card, pi sur pri). font parmi : ${FONTS.join(", ")}.` }] },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.8 },
    }),
  }).catch(() => null);
  if (!res?.ok) return fail(`L'IA est indisponible (${res?.status ?? "réseau"}), réessayez.`, 502);
  const data = await res.json().catch(() => null);
  let out: unknown = null;
  try { out = JSON.parse(data?.candidates?.[0]?.content?.parts?.[0]?.text ?? ""); } catch {}
  const parsed = Style.safeParse(out);
  return parsed.success ? NextResponse.json({ theme: parsed.data }) : fail("Style illisible, réessayez.", 502);
}
