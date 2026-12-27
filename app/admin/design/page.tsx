"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAdmin } from "@/components/admin/ctx";
import { card, H1, pill, pillOn } from "@/components/admin/ui";
import { TEMPLATES } from "@/lib/templates";

export default function Design() {
  const { r, setR, refresh } = useAdmin();
  const [msg, setMsg] = useState("");
  const save = async (p: Record<string, any>, ok: string) => {
    const { error } = await createClient().from("restaurants").update(p).eq("id", r.id);
    if (error) return setMsg("Modification refusée.");
    setR({ ...r, ...p }); setMsg(ok); refresh();
  };
  async function logo(f?: File) {
    if (!f) return;
    const sb = createClient();
    const path = `${r.owner_id}/${crypto.randomUUID()}`;
    const { error } = await sb.storage.from("logos").upload(path, f, { contentType: f.type });
    if (error) return setMsg("Logo refusé (PNG, JPG ou WebP, 1 Mo maximum).");
    save({ logo_url: sb.storage.from("logos").getPublicUrl(path).data.publicUrl }, "Logo enregistré.");
  }
  return (
    <div className="space-y-4">
      <H1>Personnaliser le menu</H1>
      {msg && <p role="status" className="text-sm text-[var(--pri)]">{msg}</p>}
      <div className={card + " flex flex-wrap items-center gap-4"}>
        {r.logo_url && <img src={r.logo_url} alt="" width={56} height={56} className="rounded-xl" />}
        <label className="text-sm font-semibold">Logo (PNG, JPG ou WebP)<input className="mt-1 block font-normal" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => logo(e.target.files?.[0])} /></label>
        <label className="text-sm font-semibold">Couleur<input className="ms-2 align-middle" type="color" defaultValue={r.primary_color} onBlur={(e) => e.target.value !== r.primary_color && save({ primary_color: e.target.value }, "Couleur enregistrée.")} /></label>
        <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={r.is_open} onChange={(e) => save({ is_open: e.target.checked }, e.target.checked ? "Restaurant ouvert." : "Restaurant fermé.")} />Restaurant ouvert</label>
      </div>
      <div className={card}>
        <b>Modèle de design ({TEMPLATES.length})</b>
        <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-3">
          {TEMPLATES.map((t) => (
            <button key={t.id} className={t.id === r.template_id ? pillOn : pill} onClick={() => save({ template_id: t.id }, `Modèle « ${t.name.fr} » appliqué.`)} style={{ borderRadius: 16, textAlign: "start" }}>
              {t.name.fr}<span className="block text-[11px] font-normal opacity-70">{t.layout}</span>
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-[var(--mut)]">L’aperçu (à droite) se met à jour tout de suite.</p>
      </div>
    </div>
  );
}
