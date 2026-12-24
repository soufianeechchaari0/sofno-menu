import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// Dit si Google est activé dans Supabase (pour afficher le bouton seulement quand il marche).
export async function GET() {
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "" },
      cache: "no-store",
    });
    const j: any = await res.json();
    return NextResponse.json({ google: !!j?.external?.google });
  } catch {
    return NextResponse.json({ google: false });
  }
}
