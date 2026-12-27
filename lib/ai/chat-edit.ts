import { z } from "zod";
import Anthropic from "@anthropic-ai/sdk";

const PROVIDER = (process.env.AI_PROVIDER ?? "anthropic").toLowerCase();

export const Op = z.discriminatedUnion("op", [
  z.object({ op: z.literal("add_category"), name: z.string().min(1).max(80) }),
  z.object({ op: z.literal("rename_category"), id: z.string(), name: z.string().min(1).max(80) }),
  z.object({ op: z.literal("delete_category"), id: z.string() }),
  z.object({
    op: z.literal("add_item"),
    category_id: z.string().optional(),
    category_name: z.string().max(80).optional(),
    name: z.string().min(1).max(120),
    price: z.number().min(0).max(100000),
    description: z.string().max(300).optional(),
  }),
  z.object({
    op: z.literal("update_item"),
    id: z.string(),
    name: z.string().min(1).max(120).optional(),
    price: z.number().min(0).max(100000).optional(),
    description: z.string().max(300).optional(),
    available: z.boolean().optional(),
  }),
  z.object({ op: z.literal("delete_item"), id: z.string() }),
  z.object({ op: z.literal("set_open"), is_open: z.boolean() }),
  z.object({ op: z.literal("scale_prices"), percent: z.number().min(-90).max(500).optional(), add: z.number().min(-10000).max(10000).optional(), category_id: z.string().optional() }),
]);
export type Op = z.infer<typeof Op>;

const Plan = z.object({ reply: z.string().max(800), ops: z.array(Op).max(25).default([]) });

const SYSTEM = `Tu es l'assistant de modification du menu d'un restaurant. Le gérant te parle en français, arabe ou darija (écrit en lettres latines ou arabes).
Tu reçois le menu actuel en JSON (avec les id) et la demande du gérant. Réponds UNIQUEMENT avec un JSON : {"reply": "...", "ops": [...]}.
"reply" : une phrase courte, dans la langue du gérant, qui dit ce que tu proposes (rien n'est encore appliqué) ou ce qu'il manque.
"ops" : liste d'opérations, parmi :
- {"op":"add_category","name":"..."}
- {"op":"rename_category","id":"<id>","name":"..."}
- {"op":"delete_category","id":"<id>"}
- {"op":"add_item","category_id":"<id>" OU "category_name":"...","name":"...","price":nombre,"description":"..."}
- {"op":"update_item","id":"<id>","name":"...","price":nombre,"description":"...","available":true|false}
- {"op":"delete_item","id":"<id>"}
- {"op":"set_open","is_open":true|false}  (restaurant ouvert / fermé)
- {"op":"scale_prices","percent":10,"add":0,"category_id":"<id facultatif>"}  (hausse ou baisse de plusieurs prix : utilise toujours cette opération, jamais une liste de update_item)
Tu comprends aussi l'anglais.
Règles : utilise uniquement les id présents dans le menu fourni. Prix en dirhams (nombre, sans symbole). N'invente jamais un plat ou un prix que le gérant n'a pas donné ; s'il manque une info (ex. le prix), laisse "ops" vide et demande-la dans "reply". Si la demande n'est pas une modification du menu, "ops" est vide et tu réponds brièvement. Pour "rupture de stock" ou "plus disponible", utilise update_item avec available=false.`;

function parseJson(t: string) {
  const s = t.replace(/```json|```/g, "").trim();
  try { return JSON.parse(s); } catch { /* essaie d'extraire l'objet */ }
  const a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a >= 0 && b > a) { try { return JSON.parse(s.slice(a, b + 1)); } catch { /* ignore */ } }
  return null;
}

export class ChatAiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function ask(userText: string): Promise<string> {
  if (PROVIDER === "gemini") {
    const key = process.env.GEMINI_API_KEY;
    if (!key) throw new ChatAiError(0, "GEMINI_API_KEY manquante");
    const model = process.env.GEMINI_MODEL ?? "gemini-flash-latest";
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: [{ role: "user", parts: [{ text: userText }] }],
        generationConfig: { responseMimeType: "application/json", maxOutputTokens: 4000, temperature: 0.1 },
      }),
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) throw new ChatAiError(res.status, data?.error?.message ?? res.statusText);
    return (data?.candidates?.[0]?.content?.parts ?? []).map((x: any) => x?.text ?? "").join("");
  }
  const res = await new Anthropic().messages.create({
    model: process.env.ANTHROPIC_MODEL ?? "claude-sonnet-5-5",
    max_tokens: 3000,
    system: SYSTEM,
    messages: [{ role: "user", content: userText }],
  });
  return res.content.map((b: any) => (b.type === "text" ? b.text : "")).join("");
}

export async function planEdits(menu: unknown, message: string, history: { role: "user" | "bot"; text: string }[]) {
  const past = history.slice(-6).map((h) => `${h.role === "user" ? "Gérant" : "Assistant"} : ${h.text}`).join("\n");
  const userText = `MENU ACTUEL :\n${JSON.stringify(menu)}\n\n${past ? `CONVERSATION RÉCENTE :\n${past}\n\n` : ""}DEMANDE DU GÉRANT :\n${message}`;
  const parsed = Plan.safeParse(parseJson(await ask(userText)));
  if (!parsed.success) return { reply: "Je n'ai pas compris. Reformulez, par exemple : « ajoute une pizza à 45 DH ».", ops: [] as Op[] };
  return parsed.data;
}
