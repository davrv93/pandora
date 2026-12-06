// E11-A1 · Detección del equipo y recomendación de modo (UX_DIRECCION §3.0).
// Señales del navegador + una microprueba de ~1 s en un Worker (en tiempo ocioso, una vez cada 7 días).
import { ls } from '../estado.js';

const DIAS7 = 7 * 864e5;
// Puntaje de la microprueba: millones de pasos por segundo en un hilo. Una laptop M-series da ~157 (medido).
const UMBRAL = { lento: 20, bueno: 80 };   // lento ≈ 8× más lento que una laptop M-series; bueno ≈ 2×

export function senales() {
  const n = navigator, c = n.connection || {}, ua = n.userAgent || '';
  return {
    memoria: n.deviceMemory ?? null,                       // GB (Chromium; Safari y Firefox no lo exponen)
    nucleos: n.hardwareConcurrency ?? null,
    webgpu: 'gpu' in n,
    wasm: typeof WebAssembly === 'object',
    webcodecs: typeof window.VideoEncoder === 'function',
    ahorro: !!c.saveData,
    red: c.effectiveType || null,                          // slow-2g, 2g, 3g, 4g
    apple: /iPhone|iPad|Macintosh/.test(ua) && 'ontouchend' in document,
    tactil: matchMedia('(pointer: coarse)').matches,
  };
}
export async function bateria() {
  try { const b = await navigator.getBattery(); return { nivel: b.level, cargando: b.charging }; } catch { return null; }
}

const CODIGO = `
onmessage = (e) => {
  const ms = e.data, buf = new Float64Array(4096); let x = 1, pasos = 0, t0 = performance.now(), t = t0;
  while ((t = performance.now()) - t0 < ms) {
    for (let i = 0; i < 20000; i++) { x = (x * 1664525 + 1013904223) % 4294967296; buf[x & 4095] += Math.sqrt(x & 1023); }
    pasos += 20000;
  }
  postMessage({ pasos, ms: t - t0 });
};`;
export function microprueba(ms = 900) {
  return new Promise((res) => {
    let w, fin = false;
    const sal = (v) => { if (fin) return; fin = true; try { w && w.terminate(); } catch { /* ya cerrado */ } res(v); };
    try { w = new Worker(URL.createObjectURL(new Blob([CODIGO], { type: 'text/javascript' }))); }
    catch { return sal(null); }
    w.onmessage = (e) => sal(e.data.pasos / e.data.ms / 1000);   // Mpasos/s
    w.onerror = () => sal(null);
    setTimeout(() => sal(null), ms + 2500);
    w.postMessage(ms);
  });
}

// El Worker no sufre el estrangulamiento de CPU de DevTools, así que se mide también el hilo principal en 8 rebanadas
// de ~20 ms (ninguna tarea larga) y se toma el menor de los dos puntajes.
function pruebaPrincipal() {
  return new Promise((res) => {
    const st = { pasos: 0, ms: 0, n: 0, x: 1 }, buf = new Float64Array(4096);
    const trozo = () => {
      let x = st.x, pasos = 0, t = performance.now(); const t0 = t;   // locales: el motor las optimiza como en el Worker
      while (t - t0 < 20) { for (let i = 0; i < 20000; i++) { x = (x * 1664525 + 1013904223) % 4294967296; buf[x & 4095] += Math.sqrt(x & 1023); } pasos += 20000; t = performance.now(); }
      st.x = x; st.pasos += pasos; st.ms += t - t0;
      if (++st.n < 8) setTimeout(trozo, 0); else res(st.pasos / st.ms / 1000);
    };
    trozo();
  });
}

export function clasificar(s, prueba, bat) {
  const motivos = [];
  const lenta = prueba != null && prueba < UMBRAL.lento, buena = prueba != null && prueba >= UMBRAL.bueno;
  if (s.memoria != null && s.memoria <= 2) motivos.push('poca memoria');
  if (s.ahorro) motivos.push('ahorro de datos activado');
  if (s.red && /(^|-)(2g|3g)$/.test(s.red)) motivos.push('red lenta');
  if (bat && bat.nivel < 0.2 && !bat.cargando) motivos.push('batería baja');
  if (lenta) motivos.push('el equipo midió lento');
  if (!s.wasm) motivos.push('sin WebAssembly');
  let clase;
  if (motivos.length) clase = 'modesto';
  else if ((s.memoria != null ? s.memoria >= 6 : s.apple) && buena && (s.webgpu || (s.nucleos || 0) >= 8 || s.apple)) clase = 'potente';
  else clase = 'medio';
  const recomienda = clase === 'modesto' ? 'nube' : 'mixto';
  const equipoOk = clase === 'potente' && !!(bat && bat.cargando);
  return { clase, recomienda, equipoOk, motivos };
}

let enCurso = null;
// Devuelve { clase, recomienda, motivos, senales, prueba, bateria, t }. Usa la caché de 7 días salvo forzar.
export function detectar({ forzar = false } = {}) {
  const c = ls.get('equipo', null);
  if (!forzar && c && Date.now() - c.t < DIAS7) return Promise.resolve(c);
  return (enCurso ||= (async () => {
    const s = senales(), bat = await bateria(); let prueba = s.wasm ? await microprueba() : null;
    const pp = await pruebaPrincipal(); if (prueba != null) prueba = Math.min(prueba, pp); else prueba = pp;
    const r = { ...clasificar(s, prueba, bat), senales: s, prueba, bateria: bat, t: Date.now() };
    ls.set('equipo', r); enCurso = null; return r;
  })());
}
// Para pantallas: señales inmediatas (sin prueba) mientras llega la medición.
export const provisional = () => { const s = senales(); return { ...clasificar(s, null, null), senales: s, prueba: null, provisional: true }; };
export function idle(fn) { (window.requestIdleCallback || ((f) => setTimeout(f, 200)))(fn); }
