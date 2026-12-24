import Anthropic from "@anthropic-ai/sdk";

export class LlmError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function parseJson(t: string): any {
  const s = t.replace(/```json|```/g, "").trim();
  try { return JSON.parse(s); } catch { /* essaie d'extraire l'objet */ }
  const a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a >= 0 && b > a) { try { return JSON.parse(s.slice(a, b + 1)); } catch { /* ignore */ } }
  return null;
}

// Texte -> JSON, avec le fournisseur choisi (AI_PROVIDER = gemini | anthropic).
export async function askJson(system: string, user: string, maxTokens = 8000): Promise<any> {
  if ((process.env.AI_PROVIDER ?? "anthropic").toLowerCase() === "gemini") {
    const key = process.env.GEMINI_API_KEY;
    if (!key) throw new LlmError(0, "GEMINI_API_KEY manquante");
    const model = process.env.GEMINI_MODEL ?? "gemini-flash-latest";
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: user }] }],
        generationConfig: { responseMimeType: "application/json", maxOutputTokens: maxTokens, temperature: 0.2 },
      }),
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) throw new LlmError(res.status, data?.error?.message ?? res.statusText);
    return parseJson((data?.candidates?.[0]?.content?.parts ?? []).map((x: any) => x?.text ?? "").join(""));
  }
  const res = await new Anthropic().messages.create({
    model: process.env.ANTHROPIC_MODEL ?? "claude-sonnet-5-5",
    max_tokens: Math.min(maxTokens, 8000),
    system,
    messages: [{ role: "user", content: user }],
  });
  return parseJson(res.content.map((b: any) => (b.type === "text" ? b.text : "")).join(""));
}
