"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import GoogleBlock from "@/components/GoogleBlock";
import AuthShell, { box, btn } from "@/components/AuthShell";
import Field from "@/components/Field";

export default function Signup() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"form" | "code" | "phone" | "sms">("form");
  useEffect(() => {
    if (location.search.includes("step=phone")) setStep("phone");
    if (location.search.includes("step=sms")) setStep("sms");
    const em = new URLSearchParams(location.search).get("email");
    if (em) setEmail(em);
  }, []);
  const smsOn = process.env.NEXT_PUBLIC_SMS_VERIFY === "1";
  const next = () => (smsOn ? setStep("sms") : router.push("/onboarding"));
  const [smsSent, setSmsSent] = useState(false);
  const e164 = (p: string) => { const d = p.replace(/\D/g, ""); return d.startsWith("212") ? "+" + d : d.startsWith("0") ? "+212" + d.slice(1) : "+" + d; };

  async function sendSms(e?: React.FormEvent) {
    e?.preventDefault();
    const sb = createClient();
    let ph = phone;
    if (!ph) { const { data: { user } } = await sb.auth.getUser(); ph = String(user?.user_metadata?.phone ?? ""); setPhone(ph); }
    if (!ph) return setMsg("Entrez votre numéro de téléphone.");
    const { error } = await sb.auth.updateUser({ phone: e164(ph) });
    if (error) return setMsg(/already|registered|exists/i.test(error.message) ? "Ce numéro est déjà utilisé par un autre compte." : "SMS non envoyé. Vérifiez le numéro.");
    setMsg(""); setSmsSent(true);
  }
  async function verifySms(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await createClient().auth.verifyOtp({ phone: e164(phone), token: code.trim(), type: "phone_change" });
    if (error) return setMsg("Code SMS incorrect ou expiré.");
    router.push("/onboarding");
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await createClient().auth.verifyOtp({ email, token: code.trim(), type: "signup" });
    if (error) return setMsg("Code incorrect ou expiré.");
    next();
  }
  async function resend() {
    const { error } = await createClient().auth.resend({ type: "signup", email });
    setMsg(error ? "Attendez une minute avant de redemander un code." : "Nouveau code envoyé.");
  }
  async function savePhone(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await createClient().rpc("set_phone", { p: phone });
    if (error) return setMsg("Numéro invalide ou déjà utilisé.");
    next();
  }
  const tel = <input type="tel" required placeholder="Téléphone (ex. 0612345678)" value={phone} onChange={(e) => setPhone(e.target.value)} className={box} />;

  if (step === "sms") return (
    <AuthShell step={1}>
      <form onSubmit={smsSent ? verifySms : sendSms} className="space-y-3">
        <h1 className="text-2xl font-bold">Vérifiez votre numéro</h1>
        {!smsSent ? (<>
          <p className="text-sm">Nous envoyons un code par SMS pour confirmer votre numéro (un numéro = un compte).</p>
          {tel}
        </>) : (<>
          <p className="text-sm">Code envoyé au {phone || "numéro indiqué"}.</p>
          <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value)} className={box} aria-label="Code SMS" />
        </>)}
        <button className={btn}>{smsSent ? "Confirmer" : "Envoyer le code SMS"}</button>
        {smsSent && <button type="button" onClick={() => sendSms()} className="w-full text-sm underline">Renvoyer le SMS</button>}
        {msg && <p role="alert" className="text-sm">{msg}</p>}
      </form>
    </AuthShell>
  );

  if (step !== "form") return (
    <AuthShell step={1}>
      <form onSubmit={step === "code" ? verify : savePhone} className="space-y-3">
        <h1 className="text-2xl font-bold">{step === "code" ? "Entrez votre code" : "Votre numéro"}</h1>
        {step === "code" ? (<>
          <p className="text-sm">Code envoyé à {email}. Vérifiez aussi les spams.</p>
          <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value)} className={box} aria-label="Code d’activation" />
        </>) : tel}
        <button className={btn}>{step === "code" ? "Activer mon compte" : "Enregistrer"}</button>
        {step === "code" && <button type="button" onClick={resend} className="w-full text-sm underline">Renvoyer le code</button>}
        {msg && <p role="alert" className="text-sm">{msg}</p>}
      </form>
    </AuthShell>
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setMsg("Le mot de passe doit avoir 8 caractères minimum.");
    const { data, error } = await createClient().auth.signUp({ email, password, options: { data: { phone } } });
    if (error) return setMsg(error.message.includes("Database") ? "Numéro ou email déjà utilisé, ou numéro invalide." : error.message);
    if (data.session) next();
    else { setMsg(""); setStep("code"); }
  }

  return (
    <AuthShell step={1} title="Créez votre compte" subtitle="Votre menu travaille pour vous" badges>
      <GoogleBlock />
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email" icon="mail" type="email" value={email} onChange={setEmail} placeholder="vous@restaurant.com" autoComplete="email" />
        <Field label="Téléphone" icon="phone" type="tel" value={phone} onChange={setPhone} placeholder="0612345678" autoComplete="tel" />
        <Field label="Mot de passe" icon="lock" type="password" value={password} onChange={setPassword} hint="8 caractères minimum" autoComplete="new-password" />
        <button className={btn}>Continuer →</button>
        {msg && <p role="alert" className="text-sm text-red-600">{msg}</p>}
      </form>
      <p className="mt-5 text-center text-sm text-[var(--mut)]">Déjà un compte ? <a href="/login" className="font-bold text-[var(--pri)] underline">Se connecter</a></p>
    </AuthShell>
  );
}
