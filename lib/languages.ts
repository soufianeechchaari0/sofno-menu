// Mêmes langues que la page d'accueil. La darija est la langue par défaut.
export const LANGS = [
  { code: "da", label: "الدارجة", name: "Darija", rtl: true },
  { code: "fr", label: "Français", name: "Français", rtl: false },
  { code: "ar", label: "العربية", name: "العربية", rtl: true },
  { code: "en", label: "English", name: "English", rtl: false },
] as const;
export type LangCode = (typeof LANGS)[number]["code"];
export const DEFAULT_LANG: LangCode = "da";
export const isLang = (v: unknown): v is LangCode => LANGS.some((l) => l.code === v);
export const isRtl = (c: string) => c === "da" || c === "ar";
export const CURRENCIES = [
  { code: "MAD", label: "MAD (DH)", short: "DH" },
  { code: "EUR", label: "EUR (€)", short: "€" },
  { code: "USD", label: "USD ($)", short: "$" },
] as const;
export const currencyShort = (c?: string | null) => CURRENCIES.find((x) => x.code === c)?.short ?? "DH";
