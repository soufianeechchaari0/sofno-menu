import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Lien direct « Continuer avec Google » (utilisable depuis la page d'accueil).
export async function GET(req: Request) {
  const { origin } = new URL(req.url);
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}/auth/callback?next=/onboarding` },
  });
  if (error || !data?.url) return NextResponse.redirect(`${origin}/signup?error=google`);
  return NextResponse.redirect(data.url);
}
