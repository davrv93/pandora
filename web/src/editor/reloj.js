// Reloj de reproducción: la fuente de verdad del cabezal. Los componentes se suscriben; nada se re-renderiza por cuadro salvo lo necesario.
import { useEffect, useState } from 'preact/hooks';

export function crearReloj() {
  const oyentes = new Set(); let t = 0, dur = 0, play = false, raf = 0, w0 = 0, t0 = 0;
  const emitir = () => oyentes.forEach((f) => f(t, play));
  const tick = () => {
    if (!play) return;
    t = Math.min(dur, t0 + (performance.now() - w0) / 1000);
    if (t >= dur) { play = false; }
    emitir();
    if (play) raf = requestAnimationFrame(tick);
  };
  return {
    get t() { return t; }, get playing() { return play; }, get dur() { return dur; },
    ponerDuracion(d) { dur = d; if (t > d) { t = d; emitir(); } },
    suscribir(f) { oyentes.add(f); return () => oyentes.delete(f); },
    ir(x) { t = Math.min(dur, Math.max(0, x)); if (play) { w0 = performance.now(); t0 = t; } emitir(); },
    reproducir() { if (play || dur <= 0) return; if (t >= dur - 0.02) t = 0; play = true; w0 = performance.now(); t0 = t; raf = requestAnimationFrame(tick); emitir(); },
    pausar() { if (!play) return; play = false; cancelAnimationFrame(raf); emitir(); },
    destruir() { play = false; cancelAnimationFrame(raf); oyentes.clear(); },
  };
}
/** Re-renderiza con el tiempo actual, como máximo cada `paso` s (0 = en cada cuadro). */
export function useReloj(reloj, paso = 0) {
  const q = (x) => (paso ? Math.floor(x / paso) * paso : x);
  const [v, setV] = useState([q(reloj.t), reloj.playing]);
  useEffect(() => reloj.suscribir((t, pl) => setV((a) => (a[0] === q(t) && a[1] === pl ? a : [q(t), pl]))), [reloj]);
  return v;
}
