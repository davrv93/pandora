// Efectos de voz en el navegador: la vista previa y el WAV de «Mi equipo» salen del MISMO render.
// Cadena y parametros: ../../../api/pandora/voz_presets.json (la misma fuente que usa api/pandora/voz.py).
// Tono sin cambiar la velocidad: estiramiento WSOLA (JS, por tandas para no bloquear) + playbackRate nativo.
// El resto son nodos nativos de Web Audio (biquad, retardo, ganancia, WaveShaper, oscilador).
import CFG from '../../../api/pandora/voz_presets.json';

export const SR = CFG.frecuencia || 44100;
export const PRESETS = CFG.presets;
export const ORDEN = CFG.orden;
const BUTTERWORTH_DB = -3.0103; // Q en dB que da Q lineal 0,7071 (lo que usa ffmpeg por omision)

export const ratioTono = (semitonos) => Math.pow(2, semitonos / 12);

/** Retardo mas largo de la cadena = cola que hay que dejar sonar (eco). */
export function colaDe(id) {
  let m = 0;
  for (const n of PRESETS[id].web) if (n.t === 'retardos') for (const t of n.taps) m = Math.max(m, t.s);
  return m;
}

// ---------- decodificar y medir ----------
/** Blob -> Float32Array mono a SR. Lanza si el navegador no entiende el audio. */
export async function decodificar(blob) {
  const datos = await blob.arrayBuffer();
  const ctx = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, SR);
  const buf = await new Promise((ok, mal) => {
    const p = ctx.decodeAudioData(datos, ok, mal); // la forma con callbacks sirve en Safari viejo
    if (p && p.then) p.then(ok, mal);
  });
  const n = buf.length, mono = new Float32Array(n), canales = buf.numberOfChannels;
  for (let c = 0; c < canales; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < n; i++) mono[i] += d[i] / canales;
  }
  return buf.sampleRate === SR ? mono : remuestrear(mono, buf.sampleRate);
}
function remuestrear(x, de) {
  const r = de / SR, n = Math.floor(x.length / r), y = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = i * r, k = p | 0, f = p - k;
    y[i] = x[k] * (1 - f) + (x[k + 1] || 0) * f;
  }
  return y;
}
export function rms(x) {
  let s = 0;
  for (let i = 0; i < x.length; i++) s += x[i] * x[i];
  return Math.sqrt(s / Math.max(1, x.length));
}
export function pico(x) {
  let m = 0;
  for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > m) m = a; }
  return m;
}

// ---------- estiramiento WSOLA ----------
const N = 1280, HS = N / 2, TOL = 480, D = 4;
const VENTANA = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
const cede = () => new Promise((r) => setTimeout(r, 0));

/** Alarga x por `alfa` (>1 mas largo) sin cambiar el tono. Cede el hilo cada ~25 ms. */
export async function estirar(x, alfa, senal) {
  const n = x.length, PAD = N + TOL + 8, ha = HS / alfa;
  const xp = new Float32Array(n + 2 * PAD);
  xp.set(x, PAD);
  const nd = (xp.length / D) | 0, xd = new Float32Array(nd);
  for (let j = 0; j < nd; j++) xd[j] = (xp[4 * j] + xp[4 * j + 1] + xp[4 * j + 2] + xp[4 * j + 3]) * 0.25;
  const salidaLen = Math.round(n * alfa), K = Math.ceil(salidaLen / HS) + 2;
  const y = new Float32Array(salidaLen + 3 * N);
  let prev = 0, t0 = performance.now();
  const nPts = N / D;
  const costo = (a, b, paso) => { // diferencia absoluta media entre dos tramos decimados
    let s = 0;
    for (let i = 0; i < nPts; i += paso) s += Math.abs(xd[a + i] - xd[b + i]);
    return s;
  };
  for (let k = 0; k < K; k++) {
    const nominal = Math.round((k - 1) * ha);
    let pos = nominal;
    if (k > 0) {
      const plantilla = (prev + HS + PAD) / D | 0; // continuacion natural del tramo anterior
      let mejor = Infinity, mj = 0;
      const lo = Math.max(-TOL, nominal - TOL), hi = Math.min(n + TOL, nominal + TOL);
      for (let c = lo; c <= hi; c += D) {
        const cd = ((c + PAD) / D) | 0;
        if (plantilla + nPts >= nd || cd + nPts >= nd) continue;
        const e = costo(cd, plantilla, 2);
        if (e < mejor) { mejor = e; mj = c; }
      }
      pos = mj;
      // refinado a resolucion completa
      const ref = prev + HS;
      let mejor2 = Infinity, p2 = pos;
      for (let c = pos - D; c <= pos + D; c++) {
        let s = 0;
        const a = c + PAD, b = ref + PAD;
        if (a < 0 || b < 0 || a + N >= xp.length || b + N >= xp.length) continue;
        for (let i = 0; i < N; i += 4) s += Math.abs(xp[a + i] - xp[b + i]);
        if (s < mejor2) { mejor2 = s; p2 = c; }
      }
      pos = p2;
    }
    const o = k * HS, a = pos + PAD;
    if (a >= 0 && a + N <= xp.length && o + N <= y.length) for (let i = 0; i < N; i++) y[o + i] += VENTANA[i] * xp[a + i];
    prev = pos;
    if (performance.now() - t0 > 25) {
      if (senal && senal.aborted) throw new DOMException('cancelado', 'AbortError');
      await cede();
      t0 = performance.now();
    }
  }
  return y.subarray(HS, HS + salidaLen);
}

// ---------- cadena Web Audio ----------
function curvaTanh() {
  // El WaveShaper solo mira [-1,1]: con una ganancia previa de 1/4 la curva cubre entradas de +-4, como tanh de ffmpeg.
  const c = new Float32Array(8193);
  for (let i = 0; i < c.length; i++) c[i] = Math.tanh(((i / 4096) - 1) * 4);
  return c;
}
function nodo(ctx, n, entrada) {
  switch (n.t) {
    case 'biquad': {
      const b = ctx.createBiquadFilter();
      b.type = n.tipo;
      b.frequency.value = n.f;
      if (n.g !== undefined) b.gain.value = n.g;
      if (n.tipo === 'lowpass' || n.tipo === 'highpass') b.Q.value = n.q !== undefined ? n.q : BUTTERWORTH_DB;
      else if (n.q !== undefined) b.Q.value = n.q;
      entrada.connect(b);
      return b;
    }
    case 'anillo': {
      const g = ctx.createGain(), o = ctx.createOscillator();
      g.gain.value = 0;
      o.frequency.value = n.f;
      o.connect(g.gain);
      o.start();
      entrada.connect(g);
      return g;
    }
    case 'retardos': {
      const suma = ctx.createGain(), seco = ctx.createGain();
      seco.gain.value = n.seco === undefined ? 1 : n.seco;
      entrada.connect(seco);
      seco.connect(suma);
      for (const t of n.taps) {
        const d = ctx.createDelay(Math.max(1, t.s + 0.1)), g = ctx.createGain();
        d.delayTime.value = t.s;
        g.gain.value = t.g;
        entrada.connect(d);
        d.connect(g);
        g.connect(suma);
      }
      return suma;
    }
    case 'ganancia': {
      const g = ctx.createGain();
      g.gain.value = n.x;
      entrada.connect(g);
      return g;
    }
    case 'saturar': {
      const pre = ctx.createGain(), w = ctx.createWaveShaper();
      pre.gain.value = 0.25;
      w.curve = curvaTanh();
      w.oversample = 'none';
      entrada.connect(pre);
      pre.connect(w);
      return w;
    }
    default:
      return entrada;
  }
}

/**
 * Aplica el preset a una grabacion mono (Float32Array a SR). Devuelve un Float32Array mas largo si hay cola (eco).
 * El resultado queda igualado al RMS del original, sin pasar de -1,5 dBFS de pico (igual que voz.py).
 */
export async function renderizar(x, id, { intensidad = 1, senal } = {}) {
  const p = PRESETS[id];
  if (!p) throw new Error('Preset desconocido: ' + id);
  if (!p.web.length && !p.tono) return x.slice();
  const semis = Math.max(-12, Math.min(12, (p.tono || 0) * Math.max(0, Math.min(1.5, intensidad))));
  const tiene = p.web.some((n) => n.t === 'tono') && Math.abs(semis) > 0.01;
  const ratio = tiene ? ratioTono(semis) : 1;
  const fuente = tiene ? await estirar(x, ratio, senal) : x;
  const cola = colaDe(id), largo = Math.ceil(x.length + cola * SR);
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const ctx = new OAC(1, largo, SR);
  const buf = ctx.createBuffer(1, fuente.length, SR);
  buf.copyToChannel(fuente, 0);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = ratio;
  let n = src;
  for (const e of p.web) if (e.t !== 'tono') n = nodo(ctx, e, n);
  n.connect(ctx.destination);
  src.start(0);
  const sal = (await ctx.startRendering()).getChannelData(0).slice();
  return igualar(sal, x);
}

/** Ajusta la ganancia de y para tener el RMS de ref (tope de pico y de +-max_db). Devuelve y. */
export function igualar(y, ref) {
  const ig = CFG.igualar_volumen || {}, ro = rms(ref), rp = rms(y), pk = pico(y);
  if (ro < 1e-6 || rp < 1e-6) return y;
  let g = ro / rp;
  g = Math.min(g, Math.pow(10, (ig.pico_db ?? -1.5) / 20) / Math.max(pk, 1e-9));
  const mx = Math.pow(10, (ig.max_db ?? 12) / 20);
  g = Math.max(1 / mx, Math.min(mx, g));
  for (let i = 0; i < y.length; i++) y[i] *= g;
  return y;
}

// ---------- WAV ----------
export function aWav(x, sr = SR) {
  const n = x.length, b = new ArrayBuffer(44 + n * 2), v = new DataView(b);
  const t = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  t(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); t(8, 'WAVE'); t(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  t(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const s = Math.max(-1, Math.min(1, x[i]));
    v.setInt16(44 + i * 2, s < 0 ? s * 32768 : s * 32767, true);
  }
  return new Blob([b], { type: 'audio/wav' });
}
