"use client";
import { usePathname } from "next/navigation";

const ITEMS: [string, string][] = [
  ["/", "Démo"],
  ["/signup", "Inscription"],
  ["/login", "Connexion"],
  ["/onboarding", "Créer mon menu"],
  ["/admin", "Mon admin"],
];

// Barre de navigation identique à celle de la démo : on passe d'une page à l'autre en un clic.
export default function SiteBar() {
  const path = usePathname() ?? "";
  return (
    <nav className="sticky top-0 z-30 flex items-center gap-2 overflow-x-auto bg-[#0c3b2c] px-3 py-2 text-[13px] text-white" aria-label="Navigation">
      <a href="/" className="flex shrink-0 items-center gap-2 font-bold" style={{ color: "#fff", textDecoration: "none" }}>
        <img src="/sofno-logo.svg" alt="" width={24} height={24} />
        <span className="whitespace-nowrap">Sofno Menu</span>
      </a>
      <span className="flex-1" />
      {ITEMS.map(([href, label]) => {
        const on = href === "/" ? path === "/" : path.startsWith(href);
        return (
          <a key={href} href={href} aria-current={on ? "page" : undefined}
            className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1 ${on ? "border-white bg-white text-[#0c3b2c]" : "border-white/40 text-white"}`}
            style={{ textDecoration: "none" }}>{label}</a>
        );
      })}
    </nav>
  );
}
