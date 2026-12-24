import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Google renvoie ici avec un `code` : on l'échange contre une session.
export async function GET(req: Request) {
  const { searchParams, origin } = new URL(req.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/onboarding";
  // Redirection interne uniquement (évite les redirections ouvertes)
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/onboarding";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${safeNext}`);
  }
  return NextResponse.redirect(`${origin}/signup?error=google`);
}
