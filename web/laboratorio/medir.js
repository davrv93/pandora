// Medicion de laboratorio (no se publica): vista previa (OfflineAudioContext) contra el render de ffmpeg.
import { ORDEN, SR, decodificar, renderizar, rms } from '../src/voz/efectos.js';

const db = (v) => 20 * Math.log10(Math.max(v, 1e-9));

export function f0Mediana(x) {
  const N = 1764, H = 882, minL = Math.floor(SR / 500), maxL = Math.floor(SR / 60), v = [];
  let mx = 0;
  for (let i = 0; i < x.length; i++) mx = Math.max(mx, Math.abs(x[i]));
  for (let s = 0; s + N + maxL < x.length; s += H) {
    let e = 0;
    for (let i = 0; i < N; i++) e += x[s + i] * x[s + i];
    if (Math.sqrt(e / N) < 0.08 * mx) continue;
    let mejor = 0, lag = 0;
    for (let l = minL; l <= maxL; l++) {
      let c = 0, e2 = 0;
      for (let i = 0; i < N; i++) { c += x[s + i] * x[s + i + l]; e2 += x[s + i + l] * x[s + i + l]; }
      const r = c / Math.sqrt(e * e2 + 1e-12);
      if (r > mejor) { mejor = r; lag = l; }
    }
    if (mejor > 0.6 && lag) v.push(SR / lag);
  }
  v.sort((a, b) => a - b);
  return v.length ? { f0: v[v.length >> 1], tramos: v.length } : { f0: null, tramos: 0 };
}

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = i + k + len / 2;
        const tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}
const BANDAS = [200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000];
export function espectro(x) { // potencia media por tercio de octava (dB)
  const N = 2048, p = new Float64Array(N / 2);
  let m = 0;
  for (let s = 0; s + N <= x.length; s += N / 2) {
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < N; i++) re[i] = x[s + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
    fft(re, im);
    for (let k = 0; k < N / 2; k++) p[k] += re[k] * re[k] + im[k] * im[k];
    m++;
  }
  const res = [];
  for (let b = 0; b < BANDAS.length - 1; b++) {
    let s = 0;
    const k0 = Math.round((BANDAS[b] * N) / SR), k1 = Math.round((BANDAS[b + 1] * N) / SR);
    for (let k = k0; k < k1; k++) s += p[k];
    res.push(10 * Math.log10(s / Math.max(m, 1) + 1e-12));
  }
  let num = 0, den = 0;
  for (let k = 1; k < N / 2; k++) { num += k * (SR / N) * p[k]; den += p[k]; }
  return { bandas: res, centroide: num / Math.max(den, 1e-12) };
}

function envolvente(x, paso = 441) { // RMS cada 10 ms
  const e = [];
  for (let s = 0; s + paso <= x.length; s += paso) { let a = 0; for (let i = 0; i < paso; i++) a += x[s + i] * x[s + i]; e.push(Math.sqrt(a / paso)); }
  return e;
}
function correlacion(a, b, lag) {
  let sa = 0, sb = 0, n = 0;
  const ia = [], ib = [];
  for (let i = 0; i < a.length; i++) { const j = i + lag; if (j < 0 || j >= b.length) continue; ia.push(a[i]); ib.push(b[j]); }
  n = ia.length; if (n < 10) return -1;
  for (let i = 0; i < n; i++) { sa += ia[i]; sb += ib[i]; }
  sa /= n; sb /= n;
  let c = 0, va = 0, vb = 0;
  for (let i = 0; i < n; i++) { c += (ia[i] - sa) * (ib[i] - sb); va += (ia[i] - sa) ** 2; vb += (ib[i] - sb) ** 2; }
  return c / Math.sqrt(va * vb + 1e-12);
}

export async function medirTodo(urlBase, muestra, log = () => {}) {
  const orig = await decodificar(await (await fetch(urlBase + muestra + '.wav')).blob());
  const filas = [], t = {};
  const f0o = f0Mediana(orig);
  for (const id of ORDEN) {
    const t0 = performance.now();
    const web = await renderizar(orig, id);
    const ms = Math.round(performance.now() - t0);
    const ff = await decodificar(await (await fetch(urlBase + 'ff_' + muestra + '_' + id + '.wav')).blob());
    const ew = envolvente(web), ef = envolvente(ff);
    let mejorLag = 0, mejorC = -2;
    for (let lag = -10; lag <= 10; lag++) { const c = correlacion(ew, ef, lag); if (c > mejorC) { mejorC = c; mejorLag = lag; } }
    const sw = espectro(web), sf = espectro(ff);
    const dif = sw.bandas.map((v, i) => v - sf.bandas[i]);
    const fw = f0Mediana(web), ffo = f0Mediana(ff);
    const fila = {
      muestra, preset: id, ms_render_web: ms,
      dur_web: +(web.length / SR).toFixed(3), dur_ffmpeg: +(ff.length / SR).toFixed(3),
      f0_original: f0o.f0 && +f0o.f0.toFixed(1),
      f0_web: fw.f0 && +fw.f0.toFixed(1), f0_ffmpeg: ffo.f0 && +ffo.f0.toFixed(1),
      f0_dif_pct: fw.f0 && ffo.f0 ? +(((fw.f0 - ffo.f0) / ffo.f0) * 100).toFixed(1) : null,
      rms_web_db: +db(rms(web)).toFixed(2), rms_ffmpeg_db: +db(rms(ff)).toFixed(2), rms_orig_db: +db(rms(orig)).toFixed(2),
      centroide_web: Math.round(sw.centroide), centroide_ffmpeg: Math.round(sf.centroide),
      espectro_dif_media_db: +(dif.reduce((a, v) => a + Math.abs(v), 0) / dif.length).toFixed(2),
      espectro_dif_max_db: +Math.max(...dif.map(Math.abs)).toFixed(2),
      env_corr: +mejorC.toFixed(3), env_desfase_ms: mejorLag * 10,
    };
    filas.push(fila);
    log(JSON.stringify(fila));
  }
  return filas;
}

/** Prueba sintetica (solo web): armonicos a 150 Hz con vibrato suave. Mide f0 esperado contra obtenido y la regularidad de la envolvente. */
export async function medirSintetica() {
  const n = SR * 2, x = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR, f = 150 * (1 + 0.02 * Math.sin(2 * Math.PI * 5 * t));
    let ph = 0;
    for (let h = 1; h <= 8; h++) ph += Math.sin(2 * Math.PI * f * h * t) / h;
    x[i] = 0.25 * ph;
  }
  const f0o = f0Mediana(x).f0, filas = [];
  for (const id of ['kawaii', 'ardilla', 'gigante']) {
    const y = await renderizar(x, id), esp = f0o * Math.pow(2, ({ kawaii: 4, ardilla: 8, gigante: -5 })[id] / 12);
    const e = envolvente(y.subarray(4410, y.length - 4410)), m = e.reduce((a, v) => a + v, 0) / e.length;
    const cv = Math.sqrt(e.reduce((a, v) => a + (v - m) ** 2, 0) / e.length) / m;
    const f = f0Mediana(y).f0;
    filas.push({ preset: id, f0_original: +f0o.toFixed(1), f0_esperado: +esp.toFixed(1), f0_obtenido: f && +f.toFixed(1), error_pct: f && +(((f - esp) / esp) * 100).toFixed(2), envolvente_cv: +cv.toFixed(3), dur: +(y.length / SR).toFixed(3) });
  }
  return filas;
}
