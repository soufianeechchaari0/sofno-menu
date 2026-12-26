"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAdmin } from "@/components/admin/ctx";
import { card, H1, pillOn, pill } from "@/components/admin/ui";
import { Modal, Status, useRows } from "@/components/admin/service";

const ROLES: [string, string][] = [["server", "server"], ["kitchen", "kitchen"], ["driver", "driver"], ["admin", "admin"]];

export default function Team() {
  const { r } = useAdmin();
  const staff = useRows("staff_members", [], "id, name, role, created_at");
  const [add, setAdd] = useState(false);
  return (
    <div className="space-y-3">
      <H1>Mon Équipe</H1>
      <Status s={staff} />
      <p className={card}>Invitations en attente : <b>0</b></p>
      <details className={card}><summary className="font-semibold">Propriétaires et invités</summary><p>Vous (propriétaire)</p></details>
      <div className="flex justify-between"><h2 className="font-bold">Employés</h2><button className={pillOn} onClick={() => setAdd(true)}>+ Créer un utilisateur</button></div>
      {staff.rows.length === 0 && <p className={card}>Aucun employé. Créez le premier utilisateur.</p>}
      {staff.rows.map((s) => <div key={s.id} className={`${card} flex justify-between`}><span><b>{s.name}</b> · {s.role}</span><button className={pill} onClick={() => confirm(`Supprimer ${s.name} ?`) && staff.remove(s.id)}>Supprimer</button></div>)}
      <p className="text-sm text-[var(--mut)]">Le PIN est enregistré, mais la connexion par PIN n’est pas encore active.</p>
      {add && <Modal title="Créer un utilisateur" onClose={() => setAdd(false)} fields={[{ k: "name", label: "Nom", req: true }, { k: "role", label: "Rôle", opts: ROLES }, { k: "pin", label: "PIN (4 à 6 chiffres, facultatif)", type: "password" }]}
        onSave={async (v) => {
          if (v.pin && !/^\d{4,6}$/.test(v.pin)) return false;
          if (staff.local) return staff.add({ name: v.name, role: v.role });
          const { error } = await createClient().rpc("add_staff", { rid: r.id, nm: v.name, rl: v.role, pin: v.pin });
          await staff.load(); return !error;
        }} />}
    </div>
  );
}
