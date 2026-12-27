import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AdminShell from "@/components/admin/AdminShell";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login");
  const { data: r } = await sb.from("restaurants").select("*").eq("owner_id", user.id).limit(1).maybeSingle();
  if (!r) redirect("/onboarding");
  const { data: sub } = await sb.from("subscriptions").select("status, trial_ends_at").maybeSingle();
  return <AdminShell initialR={r} sub={sub} email={user.email ?? ""}>{children}</AdminShell>;
}
