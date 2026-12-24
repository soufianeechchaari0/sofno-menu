"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const box = "w-full rounded-lg border border-[var(--line)] bg-[var(--card)] px-3 py-2";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await createClient().auth.signInWithPassword({ email, password });
    if (error) { setBusy(false); return setMsg("Email ou mot de passe incorrect."); }
    router.push("/admin");
  }

  return (
    <main className="mx-auto max-w-sm p-4">
      <h1 className="mb-4 text-2xl font-bold">Connexion</h1>
      <form onSubmit={submit} className="space-y-3">
        <input type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className={box} />
        <input type="password" required placeholder="Mot de passe" value={password} onChange={(e) => setPassword(e.target.value)} className={box} />
        <button disabled={busy} className="w-full rounded-lg bg-[var(--pri)] px-4 py-2 font-semibold text-[var(--pi)] disabled:opacity-60">Se connecter</button>
        {msg && <p role="alert" className="text-sm text-red-600">{msg}</p>}
      </form>
      <p className="mt-4 text-center text-sm text-[var(--mut)]">Pas encore de compte ? <a href="/signup" className="underline">Créer mon compte</a></p>
    </main>
  );
}
