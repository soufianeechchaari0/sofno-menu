const ICONS = [
  ["whatsapp", "WhatsApp", "#25d366", "M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3Zm-3 5c2 5 4 6 7 7"],
  ["instagram_url", "Instagram", "#e1306c", "M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Zm5 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm5-1.5v.1"],
  ["facebook_url", "Facebook", "#1877f2", "M15 3h-1a4 4 0 0 0-4 4v14M7 12h8"],
  ["tiktok_url", "TikTok", "#111111", "M14 3v12a4 4 0 1 1-4-4M14 3c0 3 2 5 5 5"],
  ["maps_url", "Google Maps", "#ea4335", "M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11Zm0-13a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z"],
] as const;

export default function Social({ r }: { r: Record<string, any> }) {
  return (
    <footer style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 14, padding: "24px 12px 120px" }}>
      {ICONS.map(([k, label, color, path]) => {
        const v = String(r[k] ?? "");
        const href = k === "whatsapp" ? (/^\d{8,15}$/.test(v) ? `https://wa.me/${v}` : "") : /^https:\/\//.test(v) ? v : "";
        return href ? (
          <a key={k} href={href} target="_blank" rel="noreferrer" aria-label={label} title={label} style={{ width: 46, height: 46, borderRadius: 99, background: color, display: "grid", placeItems: "center" }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>
          </a>
        ) : null;
      })}
    </footer>
  );
}
