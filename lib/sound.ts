let ctx: AudioContext | undefined;
const audio = () => { ctx ??= new AudioContext(); ctx.resume(); return ctx; };
// Les navigateurs n'autorisent le son qu'après un premier toucher
if (typeof window !== "undefined") window.addEventListener("pointerdown", audio);

export function ding() {
  try { if (localStorage.getItem("sofno-mute") === "1") return; } catch {}
  const c = audio();
  [880, 1175, 1568].forEach((f, k) => {
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + k * 0.13;
    o.frequency.value = f;
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + 0.3);
  });
}
