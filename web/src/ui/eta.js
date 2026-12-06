// Tiempos honestos: mediana móvil de los últimos 10 trabajos del mismo tipo, mostrada como rango (±25 %, a 5 s).
import { ls } from '../estado.js';

const BASE = { video: 50, imagen: 20, animar: 45, voz: 8, render: 25 };
const r5 = (s) => Math.max(5, Math.round(s / 5) * 5);
export function mediana(tipo) {
  const d = ls.get('dur.' + tipo, []);
  if (!d.length) return BASE[tipo] || 40;
  const o = [...d].sort((a, b) => a - b); return o[Math.floor(o.length / 2)];
}
export const registrar = (tipo, seg) => { const d = ls.get('dur.' + tipo, []); d.push(Math.round(seg)); ls.set('dur.' + tipo, d.slice(-10)); };
export function txt(s) { s = Math.round(s); return s >= 90 ? Math.floor(s / 60) + ' min' + (s % 60 >= 5 ? ' ' + r5(s % 60) + ' s' : '') : s + ' s'; }
export function rango(tipo) { const m = mediana(tipo); return [r5(m * 0.75), r5(m * 1.25)]; }
export const rangoTxt = (tipo) => { const [a, b] = rango(tipo); return a === b ? 'unos ' + txt(a) : 'unos ' + a + ' a ' + txt(b); };
export const aprox = (tipo) => 'unos ' + txt(r5(mediana(tipo)));
