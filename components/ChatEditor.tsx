"use client";
import { useRef, useState } from "react";

type Msg = { role: "user" | "bot"; text: string };

export default function ChatEditor({ onChanged, compact }: { onChanged?: () => void; compact?: boolean }) {
  const [msgs, setMsgs] = useState<Msg[]>([
    { role: "bot", text: "Dites-moi ce que vous voulez changer : « ajoute une pizza à 45 DH », « change le prix du thé à 12 », « supprime la catégorie Boissons »…" },
  ]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<{ ops: unknown[]; preview: string[] } | null>(null);

  async function confirmChanges() {
    if (!pending || busy) return;
    setBusy(true);
    const res = await fetch("/api/chat-edit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ apply: pending.ops }) }).catch(() => null);
    const data = await res?.json().catch(() => null);
    const out = res?.ok && data ? `✅ ${data.applied} modification(s) appliquée(s).${data.skipped ? ` ⚠️ ${data.skipped} refusée(s).` : ""}` : data?.error ?? "Erreur : vérifiez votre menu avant de réessayer.";
    setMsgs((m) => [...m, { role: "bot", text: out }]);
    if (data?.applied) onChanged?.();
    setPending(null); setBusy(false);
  }
  const end = useRef<HTMLDivElement>(null);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const message = text.trim();
    if (!message || busy) return;
    const next: Msg[] = [...msgs, { role: "user", text: message }];
    setMsgs(next); setText(""); setBusy(true); setPending(null);
    try {
      const res = await fetch("/api/chat-edit", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, history: msgs.slice(1) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setMsgs([...next, { role: "bot", text: data.error ?? "Erreur, réessayez." }]);
      else {
        setMsgs([...next, { role: "bot", text: data.reply }]);
        if (data.ops?.length) setPending({ ops: data.ops, preview: data.preview });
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
        {pending && (
          <div className="rounded-lg border border-amber-400 bg-amber-50 p-2 text-[#12241d]">
            <b>{pending.preview.length} changement(s) à confirmer</b>
            <ul className="max-h-28 overflow-y-auto">{pending.preview.map((l, i) => <li key={i}>{l}</li>)}</ul>
            <div className="mt-2 flex gap-2">
              <button type="button" disabled={busy} onClick={confirmChanges} className="rounded-lg bg-[#0c3b2c] px-3 py-1 font-semibold text-white">Confirmer</button>
              <button type="button" disabled={busy} onClick={() => setPending(null)} className="rounded-lg border px-3 py-1">Annuler</button>
            </div>
          </div>
        )}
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
