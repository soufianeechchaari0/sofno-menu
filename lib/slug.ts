const RESERVED = new Set(["admin", "api", "login", "signup", "onboarding", "app", "dashboard", "settings", "www"]);

export function slugify(name: string): string {
  const base = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return !base || RESERVED.has(base) ? "menu" : base;
}

export function withSuffix(slug: string): string {
  return `${slug}-${Math.random().toString(36).slice(2, 6)}`;
}
