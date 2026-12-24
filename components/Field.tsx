"use client";
import { useState } from "react";

const I = {
  mail: <path d="M4 6h16v12H4zM4 7l8 6 8-6" />,
  lock: <path d="M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3" />,
  phone: <path d="M6 3h4l2 5-2.5 1.5a11 11 0 0 0 5 5L16 12l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 4 5a2 2 0 0 1 2-2z" />,
};

type Props = {
  label: string; icon: keyof typeof I; type?: string; value: string; onChange: (v: string) => void;
  placeholder?: string; hint?: string; autoComplete?: string;
};

// Champ avec libellé, icône et (pour le mot de passe) bouton « afficher ».
export default function Field({ label, icon, type = "text", value, onChange, placeholder, hint, autoComplete }: Props) {
  const [show, setShow] = useState(false);
  const pw = type === "password";
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold">{label}</span>
      <span className="flex items-center gap-2 rounded-xl border border-[#d6e2dc] bg-white px-3 focus-within:border-[#0f7a55]">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#587068" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{I[icon]}</svg>
        <input required type={pw && show ? "text" : type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoComplete={autoComplete}
          className="min-w-0 flex-1 bg-transparent py-3 text-[#12241d] outline-none" />
        {pw && (
          <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"} className="text-[#587068]">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />{show && <path d="M4 4l16 16" />}
            </svg>
          </button>
        )}
      </span>
      {hint && <span className="mt-1 block text-xs text-[#587068]">{hint}</span>}
    </label>
  );
}
