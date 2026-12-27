"use client";
import { useRef, useState } from "react";

type Msg = { role: "user" | "bot"; text: string };

export default function ChatEditor({ onChanged, compact }: { onChanged?: () => void; compact?: boolean }) {
  const [msgs, setMsgs] = useState<Msg[]>([
    { role: "bot", text: "Dites-moi ce que vous voulez changer : « ajoute une pizza à 45 DH », « change le prix du thé à 12 », « supprime la catégorie Boissons »…" },
  ]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const message = text.trim();
    if (!message || busy) return;
    const next: Msg[] = [...msgs, { role: "user", text: message }];
    setMsgs(next); setText(""); setBusy(true);
    try {
      const res = await fetch("/api/chat-edit", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, history: msgs.slice(1) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setMsgs([...next, { role: "bot", text: data.error ?? "Erreur, réessayez." }]);
      else {
        const note = data.applied ? ` ✅ ${data.applied} modification(s) appliquée(s).` : "";
        const skip = data.skipped ? ` ⚠️ ${data.skipped} refusée(s).` : "";
        setMsgs([...next, { role: "bot", text: `${data.reply}${note}${skip}` }]);
        if (data.applied) onChanged?.();
      }
    } catch {
      setMsgs([...next, { role: "bot", text: "Connexion perdue, réessayez." }]);
    }
    setBusy(false);
    setTimeout(() => end.current?.scrollIntoView({ behavior: "smooth" }), 50);
  }

  return (
    <section className={compact ? "p-3" : "rounded-xl border border-[var(--line)] bg-[var(--card)] p-3"}>
      <b>{compact ? "🤖 Assistant IA" : "Modifier mon menu par chat"}</b>
      <div className={`my-2 space-y-2 overflow-y-auto text-sm ${compact ? "max-h-44" : "max-h-72"}`}>
        {msgs.map((m, i) => (
          <div key={i} className={m.role === "user" ? "text-right" : ""}>
            <span className={`inline-block rounded-lg px-3 py-2 ${m.role === "user" ? "bg-[var(--pri)] text-[var(--pi)]" : "border border-[var(--line)]"}`}>{m.text}</span>
          </div>
        ))}
        {busy && <div className="text-[var(--mut)]">…</div>}
        <div ref={end} />
      </div>
      <form onSubmit={send} className="flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={600} placeholder="Dites-moi quoi changer et je le fais…" aria-label="Message"
          className="min-w-0 flex-1 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2" />
        <button disabled={busy} className="rounded-lg bg-[var(--pri)] px-4 py-2 font-semibold text-[var(--pi)] disabled:opacity-60">Envoyer</button>
      </form>
    </section>
  );
}
