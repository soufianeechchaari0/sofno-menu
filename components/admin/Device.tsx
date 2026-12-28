"use client";
import { forwardRef, useEffect, useRef, useState } from "react";

/** Simulateur iPhone 17 Pro Max (440 × 956) ou ordinateur (1280 × 800), ajusté à la largeur disponible. */
const Device = forwardRef<HTMLIFrameElement, { src: string; desktop?: boolean; onReady?: () => void }>(function Device({ src, desktop, onReady }, ref) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(360);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);
  const [w, h, edge] = desktop ? [1280, 800, 6] : [440, 956, 12];
  const k = Math.min((width - edge * 2) / w, desktop ? 1 : 0.82);
  return (
    <div ref={box} className="w-full">
      <div className="relative mx-auto overflow-hidden bg-white" style={{ width: w * k + edge * 2, height: h * k + edge * 2, border: `${edge}px solid #111`, borderRadius: desktop ? 14 : 62 * k + edge, boxShadow: "0 20px 40px #0003" }}>
        {!desktop && <div aria-hidden="true" className="pointer-events-none absolute left-1/2 z-10 -translate-x-1/2 rounded-full bg-black" style={{ top: 11 * k, width: 126 * k, height: 37 * k }} />}
        <iframe ref={ref} src={src} title="Aperçu du menu" style={{ width: w, height: h, transform: `scale(${k})`, transformOrigin: "top left", border: 0 }}
          onLoad={(e) => {
            const doc = e.currentTarget.contentDocument;
            if (doc) doc.head.appendChild(Object.assign(doc.createElement("style"), { textContent: `::-webkit-scrollbar{display:none}${desktop ? "" : ".mn header.h{padding-top:58px}"}` }));
            onReady?.();
          }} />
      </div>
    </div>
  );
});
export default Device;
