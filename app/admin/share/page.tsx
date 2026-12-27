"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { useAdmin } from "@/components/admin/ctx";
import { card, H1, pill } from "@/components/admin/ui";

export default function Share() {
  const { r, link } = useAdmin();
  const [qr, setQr] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => { QRCode.toDataURL(link, { margin: 1, width: 480 }).then(setQr); }, [link]);
  return (
    <div className="space-y-4">
      <H1>Partager mon menu</H1>
      <div className={card}>
        <b>Lien de votre menu</b>
        <p dir="ltr" className="my-2 break-all">{link}</p>
        <div className="flex flex-wrap gap-2">
          <button className={pill} onClick={() => navigator.clipboard.writeText(link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}>{copied ? "Copié ✓" : "Copier"}</button>
          <a className={pill} style={{ textDecoration: "none" }} href={`https://wa.me/?text=${encodeURIComponent(link)}`} target="_blank" rel="noreferrer">WhatsApp</a>
          <a className={pill} style={{ textDecoration: "none" }} href={link} target="_blank" rel="noreferrer">Ouvrir</a>
        </div>
      </div>
      <div className={card}>
        <b>QR code</b>
        <p className="mb-3 text-sm text-[var(--mut)]">Imprimez-le et posez-le sur vos tables : vos clients scannent et voient le menu.</p>
        {qr && <img src={qr} alt="QR code du menu" width={220} height={220} className="rounded-lg border border-[var(--line)]" />}
        {qr && <a className={pill + " mt-3 inline-block"} style={{ textDecoration: "none" }} href={qr} download={`${r.slug}-qr.png`}>Télécharger le QR</a>}
      </div>
    </div>
  );
}
