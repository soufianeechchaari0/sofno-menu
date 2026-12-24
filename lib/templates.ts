// 5 modèles de menu
export type Layout = "burgerx" | "bucket" | "cafe" | "livr" | "luxe" | "ivoire" | "crispy" | "vedette" | "tv" | "nuit" | "galerie" | "bandeau";
export type Template = {
  id: string;
  name: { fr: string; da: string; ar: string; en: string };
  headingFont: string;
  bodyFont: string;
  radius: number;
  layout: Layout;
  hero: "center" | "left" | "band";
  colors: { bg: string; card: string; ink: string; mut: string; pri: string; pi: string; line: string };
};

export const TEMPLATES: Template[] = [
  { id: "t6", name: { fr: "Croustillant", da: "المقرمش", ar: "المقرمش", en: "Crispy" }, headingFont: "Barlow Condensed", bodyFont: "DM Sans", radius: 20, layout: "crispy", hero: "center", colors: {"bg": "#fff6e8", "card": "#ffffff", "ink": "#14100c", "mut": "#7b6a58", "pri": "#f26a1b", "pi": "#ffffff", "line": "#ecdcc4"} },
  { id: "t1", name: { fr: "Néon", da: "نيون", ar: "نيون", en: "Néon" }, headingFont: "Bebas Neue", bodyFont: "DM Sans", radius: 4, layout: "vedette", hero: "center", colors: {bg:"#0a0a0f",card:"#14141c",ink:"#ffffff",mut:"#9a9ab0",pri:"#ff5a1f",pi:"#0a0a0f",line:"#2a2a38"} },
  { id: "t2", name: { fr: "Tableau", da: "لوحة", ar: "لوحة", en: "Tableau" }, headingFont: "Archivo Black", bodyFont: "DM Sans", radius: 8, layout: "tv", hero: "center", colors: {bg:"#fff6df",card:"#ffffff",ink:"#2a1a12",mut:"#7c685c",pri:"#c4162f",pi:"#ffffff",line:"#f0dfb4"} },
  { id: "t3", name: { fr: "Cinéma", da: "سينما", ar: "سينما", en: "Cinéma" }, headingFont: "Oswald", bodyFont: "DM Sans", radius: 10, layout: "nuit", hero: "center", colors: {bg:"#07090d",card:"#11151c",ink:"#f4f1ea",mut:"#8b93a1",pri:"#e8c36a",pi:"#07090d",line:"#232a35"} },
  { id: "t4", name: { fr: "Magazine", da: "مجلة", ar: "مجلة", en: "Magazine" }, headingFont: "Playfair Display", bodyFont: "DM Sans", radius: 18, layout: "galerie", hero: "center", colors: {bg:"#fbf7f2",card:"#ffffff",ink:"#1f1b18",mut:"#7a6f66",pri:"#e4572e",pi:"#ffffff",line:"#eadfd3"} },
  { id: "t5", name: { fr: "Ticket", da: "تذكرة", ar: "تذكرة", en: "Ticket" }, headingFont: "Courier New", bodyFont: "Courier New", radius: 0, layout: "bandeau", hero: "center", colors: {bg:"#e9e7e2",card:"#fffdf8",ink:"#222222",mut:"#666666",pri:"#222222",pi:"#ffffff",line:"#bbbbbb"} },
  { id: "t7", name: { fr: "Pop", da: "بوب", ar: "بوب", en: "Pop" }, headingFont: "Archivo Black", bodyFont: "DM Sans", radius: 12, layout: "burgerx", hero: "center", colors: {bg:"#ffd23f",card:"#ffffff",ink:"#111111",mut:"#444444",pri:"#ff3b30",pi:"#ffffff",line:"#111111"} },
  { id: "t8", name: { fr: "Numéros", da: "أرقام", ar: "أرقام", en: "Numéros" }, headingFont: "Anton", bodyFont: "DM Sans", radius: 0, layout: "bucket", hero: "center", colors: {bg:"#ffffff",card:"#ffffff",ink:"#202020",mut:"#666666",pri:"#e4002b",pi:"#ffffff",line:"#202020"} },
  { id: "t9", name: { fr: "Ardoise", da: "سبورة", ar: "سبورة", en: "Ardoise" }, headingFont: "Caveat", bodyFont: "DM Sans", radius: 16, layout: "cafe", hero: "center", colors: {bg:"#1f2d27",card:"#263830",ink:"#f3efe4",mut:"#b8c4b9",pri:"#f4d58d",pi:"#1f2d27",line:"#5c7566"} },
  { id: "t10", name: { fr: "Appli", da: "تطبيق", ar: "تطبيق", en: "Appli" }, headingFont: "Fredoka", bodyFont: "DM Sans", radius: 14, layout: "livr", hero: "center", colors: {bg:"#fffbe8",card:"#ffffff",ink:"#1b1b1b",mut:"#777777",pri:"#00a082",pi:"#ffffff",line:"#f0e6b8"} },
  { id: "t11", name: { fr: "Art déco", da: "آرت ديكو", ar: "آرت ديكو", en: "Art déco" }, headingFont: "Cinzel", bodyFont: "DM Sans", radius: 2, layout: "luxe", hero: "center", colors: {bg:"#0b0b0b",card:"#141414",ink:"#f2e8d0",mut:"#a69a82",pri:"#c9a35b",pi:"#0b0b0b",line:"#3a3222"} },
  { id: "t12", name: { fr: "Journal", da: "جريدة", ar: "جريدة", en: "Journal" }, headingFont: "Playfair Display", bodyFont: "DM Sans", radius: 0, layout: "ivoire", hero: "center", colors: {bg:"#f4efe3",card:"#f4efe3",ink:"#1c1a17",mut:"#5e574b",pri:"#1c1a17",pi:"#f4efe3",line:"#1c1a17"} },
];

export const templateById = (id: string | null | undefined) => TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0];

