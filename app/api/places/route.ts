import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

// Recherche d'établissements sur Google Maps (Places API). Sans clé, la recherche est simplement désactivée.
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ enabled: false, places: [] }, { status: 401 });
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) return NextResponse.json({ enabled: false, places: [] });

  const body = await req.json().catch(() => ({}));
  const q = String(body?.q ?? "").trim().slice(0, 120);
  if (q.length < 3) return NextResponse.json({ enabled: true, places: [] });
  const lat = Number(body?.lat), lng = Number(body?.lng);
  const hasLoc = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && body?.lat != null;

  try {
    const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": key,
        "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.rating,places.userRatingCount,places.googleMapsUri,places.internationalPhoneNumber,places.regularOpeningHours.weekdayDescriptions,places.primaryTypeDisplayName",
      },
      body: JSON.stringify({
        textQuery: q, languageCode: "fr", maxResultCount: 5,
        ...(hasLoc ? { locationBias: { circle: { center: { latitude: lat, longitude: lng }, radius: 50000 } } } : {}),
      }),
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) { console.error("places", res.status, data?.error?.message); return NextResponse.json({ enabled: true, error: true, places: [] }); }
    const places = (data.places ?? []).map((p: any) => ({
      id: p.id, name: p.displayName?.text ?? "", address: p.formattedAddress ?? "", rating: p.rating ?? null,
      ratings: p.userRatingCount ?? null, type: p.primaryTypeDisplayName?.text ?? "", mapsUrl: p.googleMapsUri ?? "",
      phone: p.internationalPhoneNumber ?? "", hours: p.regularOpeningHours?.weekdayDescriptions ?? [],
    }));
    return NextResponse.json({ enabled: true, places });
  } catch (e) {
    console.error("places", e);
    return NextResponse.json({ enabled: true, error: true, places: [] });
  }
}
