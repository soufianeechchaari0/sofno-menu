"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import GoogleBlock from "@/components/GoogleBlock";
import AuthShell, { btn } from "@/components/AuthShell";
import Field from "@/components/Field";

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const sb = createClient();
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error || !data.user) { setBusy(false); return setMsg("Email ou mot de passe incorrect."); }
    const { data: r } = await sb.from("restaurants").select("id").eq("owner_id", data.user.id).limit(1).maybeSingle();
    router.push(r ? "/admin" : "/onboarding");
  }

  return (
    <AuthShell title="Bon retour" subtitle="Connectez-vous pour gérer votre menu">
      <GoogleBlock />
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email" icon="mail" type="email" value={email} onChange={setEmail} placeholder="vous@restaurant.com" autoComplete="email" />
        <Field label="Mot de passe" icon="lock" type="password" value={password} onChange={setPassword} autoComplete="current-password" />
        <button disabled={busy} className={btn}>Se connecter →</button>
        {msg && <p role="alert" className="text-sm text-red-600">{msg}</p>}
      </form>
      <p className="mt-5 text-center text-sm text-[var(--mut)]">Pas encore de compte ? <a href="/signup" className="font-bold text-[var(--pri)] underline">Créer mon compte</a></p>
    </AuthShell>
  );
}
