// Utilidades de movimiento de Mime y de la caja. GSAP se importa de forma perezosa y se comparte.
import { reducido, nivel } from '../ui/mov.js';
let gsapP = null;

/** true si la persona pidió reducir el movimiento. */
export const sinMovimiento = () => reducido() || nivel() === 'quieta';

/** Carga GSAP (núcleo) una sola vez. Devuelve null con «reducir movimiento» o si falla la carga. */
export function cargarGsap() {
  if (sinMovimiento()) return Promise.resolve(null);
  return (gsapP ||= import('gsap').then((m) => m.gsap || m.default, () => null));
}
