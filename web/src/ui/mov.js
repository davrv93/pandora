// Movimiento: GSAP perezoso (núcleo, tras el primer pintado). Devuelve null con «reducir movimiento», en nivel «quieta» o
// con el ajuste «Reducidas». Un solo momento orquestado por pantalla (UX_DIRECCION §2.5).
import { get } from '../estado.js';

let prom = null;
export const reducido = () => {
  const a = get().anim;
  return a === 'reducidas' || matchMedia('(prefers-reduced-motion: reduce)').matches;
};
export function nivel() {
  if (reducido()) return 'sin';
  const e = get().equipo;
  if (get().anim !== 'completas' && e && e.clase === 'modesto') return 'quieta';
  return 'completa';
}
export function cargarGsap() {
  if (nivel() !== 'completa') return Promise.resolve(null);
  return (prom ||= import('gsap').then((m) => m.gsap || m.default));
}
// Ejecuta fn(gsap) una vez al montar; devuelve la limpieza (mata la línea de tiempo al salir de la pantalla).
export function momento(fn) {
  let ctx = null, vivo = true;
  const arrancar = () => cargarGsap().then((G) => { if (!G || !vivo || nivel() !== 'completa') return; ctx = G.context(() => fn(G)); });
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 60));
  idle(arrancar);
  const cambio = () => { if (nivel() !== 'completa' && ctx) { ctx.revert(); ctx = null; } };
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  media.addEventListener('change', cambio); window.addEventListener('pandora:movimiento', cambio);
  return () => { vivo = false; media.removeEventListener('change', cambio); window.removeEventListener('pandora:movimiento', cambio); if (ctx) ctx.revert(); };
}
