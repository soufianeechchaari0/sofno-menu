import type { ReactNode } from "react";
import SiteBar from "./SiteBar";
import Stepper from "./Stepper";

// Mêmes couleurs que la page d'accueil (thème clair, vert profond, ombre orange).
export const box = "w-full rounded-xl border border-[#d6e2dc] bg-[#f6f8f7] px-4 py-3 text-[#12241d] outline-none focus:border-[#0f7a55]";
export const btn = "w-full rounded-full bg-[#0c3b2c] px-5 py-3 text-base font-bold text-white shadow-[4px_4px_0_#ffa31a] disabled:opacity-60";

const THEME = { ["--bg" as any]: "#ffffff", ["--card" as any]: "#f6f8f7", ["--ink" as any]: "#12241d", ["--mut" as any]: "#587068", ["--pri" as any]: "#0f7a55", ["--pi" as any]: "#ffffff", ["--line" as any]: "#d6e2dc", colorScheme: "light" as const };

export function Logo() {
  return (
    <a href="/" className="flex items-center gap-2 no-underline" style={{ color: "inherit" }}>
      <img src="/sofno-logo.svg" alt="Sofno Menu" width={46} height={46} />
      <span className="fd leading-none"><b className="block text-2xl font-normal">sofno</b><b className="block text-2xl font-normal text-[#ff8a1f]">menu</b></span>
    </a>
  );
}

export function Themed({ children }: { children: ReactNode }) {
  return <div style={THEME} className="sofno-theme min-h-screen bg-[var(--bg)] text-[var(--ink)]">{children}</div>;
}

// Cadre commun (barre de navigation + thème clair) pour toutes les pages de l'application.
export function Frame({ children }: { children: ReactNode }) {
  return (
    <div style={THEME} className="sofno-theme min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <SiteBar />
      {children}
    </div>
  );
}

const TOOLS: [string, string][] = [
  ["📱", "Menu digital + QR code"],
  ["🤖", "Import photo par IA"],
  ["💬", "Modification par chat"],
  ["🌍", "4 langues automatiques"],
  ["🎨", "12 modèles de design"],
  ["🧾", "Commandes en direct"],
];

export function DefaultSide() {
  return (
    <>
      <p className="fd text-5xl"><span className="text-[#ffb347]">6</span> outils inclus</p>
      <p className="mt-2 text-white/70">Importez votre menu, modifiez-le par chat, recevez les commandes.</p>
      <ul className="mt-8 grid grid-cols-2 gap-4">
        {TOOLS.map(([icon, label]) => (
          <li key={label} className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/5 p-4">
            <span className="text-2xl" aria-hidden="true">{icon}</span><span className="text-sm font-semibold">{label}</span>
          </li>
        ))}
      </ul>
      <p className="mt-10 border-t border-white/15 pt-4 text-sm text-white/80">✓ 14 jours gratuits &nbsp; ✓ Sans carte bancaire</p>
    </>
  );
}

export default function AuthShell({ children, title, subtitle, badges, step, side, wide }: {
  children: ReactNode; title?: string; subtitle?: string; badges?: boolean; step?: number; side?: ReactNode; wide?: boolean;
}) {
  return (
    <Frame>
      <div className="grid min-h-[calc(100vh-40px)] lg:grid-cols-2">
        <main className={`mx-auto w-full px-5 py-8 ${wide ? "max-w-xl" : "max-w-md"}`}>
          <Logo />
          {step && <div className="mt-6"><Stepper step={step} /></div>}
          {title && <h1 className={`fd text-3xl leading-tight text-[#12241d] ${step ? "mt-2" : "mt-8"}`}>{title}</h1>}
          {subtitle && <p className="mt-1 text-[var(--mut)]">{subtitle}</p>}
          {badges && <p className="mb-5 mt-3 text-sm font-semibold text-[var(--pri)]">✓ 14 jours gratuits &nbsp;·&nbsp; ✓ Sans carte bancaire</p>}
          <div className={title || step ? "" : "mt-8"}>{children}</div>
        </main>
        <aside className="hidden bg-[#12241d] p-10 text-white lg:block">
          <div className="sticky top-16">{side ?? <DefaultSide />}</div>
        </aside>
      </div>
    </Frame>
  );
}
