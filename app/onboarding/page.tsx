import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import OnboardingFlow from "@/components/OnboardingFlow";

export default async function OnboardingPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/signup");
  const { data: sub } = await supabase.from("subscriptions").select("phone").maybeSingle();
  if (!sub?.phone) redirect("/signup?step=phone");
  return (
    <main className="mx-auto max-w-xl p-4">
      <h1 className="mb-4 text-2xl font-bold">Créer mon menu</h1>
      <OnboardingFlow userId={user.id} />
    </main>
  );
}
