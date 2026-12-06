// Aviso breve (no usa alert/confirm/prompt). Se lee con aria-live; se oculta solo a los 4 s.
import { useEffect } from 'preact/hooks';
import { useStore, set } from '../estado.js';

export function Toast() {
  const S = useStore(), a = S.aviso;
  useEffect(() => { if (!a) return; const t = setTimeout(() => set({ aviso: null }), 4200); return () => clearTimeout(t); }, [a && a.n]);
  return <div class="toast-zona" role="status" aria-live="polite">{a ? <p class={'toast ' + a.tipo} key={a.n}>{a.texto}</p> : null}</div>;
}
