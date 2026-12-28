export type Theme = Record<string, string>;
export const FONTS = ["DM Sans", "Playfair Display", "Barlow Condensed", "Fredoka", "Cinzel", "Oswald", "Caveat"] as const;

const P = (name: string, icon: string, bg: string, card: string, ink: string, mut: string, pri: string, pi: string, line: string, font: string, skin = "") =>
  ({ name, icon, theme: { bg, card, ink, mut, pri, pi, line, font, skin } as Theme });
export const PRESETS = [
  P("MacRoy Night", "🍔", "#050505", "#121212", "#fafafa", "#a3a3a3", "#f59e0b", "#050505", "#262626", "Barlow Condensed", "macroy"),
  P("Golden Crispy", "🍗", "#fff8e7", "#ffffff", "#1f1400", "#7a6a4a", "#c81e0f", "#ffffff", "#f3dfae", "Fredoka", "crispy"),
  P("Mi Pasta", "🍝", "#f8f1e4", "#fffdf8", "#33261a", "#7d6a55", "#9c3d24", "#ffffff", "#e6d8c1", "Playfair Display", "mipasta"),
  P("Gourmet", "✨", "#fbf7ef", "#ffffff", "#2b2418", "#7d705a", "#a8873a", "#ffffff", "#ece2cc", "Playfair Display"),
  P("Nocturne", "🌙", "#171513", "#22201d", "#f4efe6", "#a89f90", "#cfae63", "#171513", "#36322d", "Cinzel"),
  P("Trattoria", "🍝", "#fcf1e3", "#fffaf2", "#3f2413", "#85654d", "#b5602a", "#ffffff", "#eed9c0", "Playfair Display"),
  P("Gastrobar", "🍸", "#ffffff", "#f6f9f9", "#14282a", "#5b7274", "#2f6f73", "#ffffff", "#dbe7e8", "Oswald"),
  P("Nordique", "⚪", "#fafafa", "#ffffff", "#222222", "#6e6e6e", "#2b2b2b", "#ffffff", "#e3e3e3", "DM Sans"),
  P("Lin", "🪶", "#efece7", "#faf8f5", "#3b332c", "#7e746a", "#a9866a", "#ffffff", "#ddd6cc", "DM Sans"),
  P("Jardin", "🌿", "#f1f6ec", "#ffffff", "#1f3320", "#5f7560", "#54804b", "#ffffff", "#d9e6d2", "Fredoka"),
  P("Cantine", "🔥", "#fff1ee", "#ffffff", "#35150f", "#86605a", "#d9463f", "#ffffff", "#f5d5d0", "Barlow Condensed"),
  P("Orient", "🍜", "#f8f3ec", "#fffdf9", "#331714", "#7f625c", "#b5322b", "#ffffff", "#e9ddcd", "Cinzel"),
  P("Café", "☕", "#f7efe4", "#fffaf3", "#3a2717", "#80694f", "#96673f", "#ffffff", "#e8d9c4", "Playfair Display"),
  P("Ardoise", "🍺", "#e5e3df", "#f4f3f0", "#2a2723", "#6d6861", "#a86f24", "#ffffff", "#cfccc5", "Oswald"),
  P("Côte", "🌊", "#eef7f9", "#ffffff", "#0f2e38", "#557580", "#2787a3", "#ffffff", "#d2e8ee", "Fredoka"),
];

/** Styles du logo et de la couverture, communs au menu public et à l'aperçu. */
export function decor(t: Theme) {
  const cover = t.cover_off !== "1" && /^https:\/\/[^"'()\\\s]+$/.test(t.cover_url ?? "") ? t.cover_url : "";
  const size = Math.min(200, Math.max(40, Number(t.logo_size) || 0));
  return {
    logo: { display: t.logo_off === "1" ? "none" : "", width: t.logo_size ? `${size}px` : "", height: t.logo_size ? "auto" : "", order: t.logo_pos === "right" ? "2" : "", marginInline: t.logo_pos === "center" ? "auto" : "" },
    hero: { backgroundImage: cover ? `linear-gradient(#0006,#0006),url("${cover}")` : "", backgroundSize: cover ? "cover" : "", backgroundPosition: cover ? "center" : "", color: cover ? "#fff" : "", minHeight: cover ? "200px" : "" },
  };
}
