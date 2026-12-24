import { askJson } from "./llm";

export type Tr = { id: string; name: string; description?: string };
const TARGET: Record<string, string> = {
  da: "la darija marocaine, écrite en lettres arabes (comme on parle au Maroc, pas l'arabe littéraire)",
  ar: "l'arabe standard moderne, en lettres arabes",
  fr: "le français",
  en: "l'anglais",
};
const SYSTEM = `Tu traduis des noms de catégories et de plats d'un menu de restaurant.
Réponds UNIQUEMENT avec un JSON {"<id>": {"name": "...", "description": "..."}} avec exactement les mêmes id que ceux fournis.
Garde tels quels les noms propres, les marques et les mots qui n'ont pas de traduction courante (ex. Coca-Cola, Tacos, Burger). N'invente rien, n'ajoute aucune description absente (laisse "" si vide).`;

export async function translateChunk(rows: Tr[], lang: string): Promise<Record<string, { name: string; description: string }>> {
  const out = await askJson(SYSTEM, `Traduis vers ${TARGET[lang] ?? lang}.\n${JSON.stringify(rows)}`, 12000);
  const res: Record<string, { name: string; description: string }> = {};
  if (!out || typeof out !== "object") return res;
  for (const r of rows) {
    const t = out[r.id];
    if (t && typeof t.name === "string" && t.name.trim()) {
      res[r.id] = { name: t.name.trim().slice(0, 120), description: String(t.description ?? "").trim().slice(0, 300) };
    }
  }
  return res;
}
