import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { PublishInput } from "@/lib/menu-schema";
import { slugify, withSuffix } from "@/lib/slug";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail("Connectez-vous pour continuer.", 401);

  const parsed = PublishInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Données invalides.", 400);
  const { template_id, menu_language, languages, currency, address, place_id, ...input } = parsed.data;

  // Le logo doit venir de notre stockage, dans le dossier de l'utilisateur
  const allowed = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/logos/${user.id}/`;
  if (input.logo_url && !input.logo_url.startsWith(allowed)) return fail("Logo invalide.", 400);

  const base = slugify(input.name);
  for (let attempt = 0; attempt < 4; attempt++) {
    const slug = attempt === 0 ? base : withSuffix(base);
    const { error } = await supabase.rpc("create_menu", { p: { ...input, slug } });
    if (!error) {
      const extra = { menu_language, languages: languages.filter((l) => l !== menu_language), currency, address: address || null, place_id: place_id || null };
      const { error: upErr } = await supabase.from("restaurants").update({ template_id, ...extra }).eq("slug", slug);
      let needsMigration = false;
      if (upErr) { // la migration 010 n'est peut-être pas encore appliquée : on garde au moins le modèle
        needsMigration = true;
        console.error("menus update", upErr.message);
        await supabase.from("restaurants").update({ template_id }).eq("slug", slug);
      }
      return NextResponse.json({ slug, needsMigration });
    }
    if (error.message.includes("NAME_TAKEN")) return fail("Un menu porte déjà ce nom. Choisissez un nom différent.", 409);
    if (error.message.includes("NAME_INVALID")) return fail("Nom de menu invalide.", 400);
    if (error.code === "23505") continue; // slug déjà pris
    if (error.message.includes("PHONE_REQUIRED")) return fail("Ajoutez votre numéro de téléphone.", 403);
    if (error.message.includes("MENU_LIMIT")) return fail("Votre essai inclut un seul menu.", 403);
    if (error.message.includes("TRIAL_EXPIRED")) return fail("Votre essai gratuit est terminé.", 403);
    console.error("create_menu", error);
    return fail("Impossible de publier le menu.", 500);
  }
  return fail("Nom déjà utilisé. Essayez un autre nom.", 409);
}
