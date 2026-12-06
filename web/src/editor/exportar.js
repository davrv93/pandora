// Exportación en el navegador: lienzo → VideoEncoder (H.264) + audio mezclado con OfflineAudioContext → AudioEncoder (AAC u Opus) → MP4.
// Se carga por import() solo al pulsar «Crear video». El muxer MP4 (paquete `mp4-muxer`, ~10 KB gz) es un trozo aparte y opcional:
// si no está instalado, falla con un mensaje claro y el editor ofrece hacerlo en la nube.
import { FORMATOS, indiceClipEn, encuadreEn, ventana, estadoTransicion, estadoTexto, volumenMusica } from './proyecto.js';
import { FILTROS } from './filtros.js';
import { STICKER_POR_ID, svgSticker } from './stickers.js';
import { tipoMedio } from './medios.js';

const FPS = 30, FUENTE = 'system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",Arial,sans-serif';
const muxers = import.meta.glob('../../node_modules/mp4-muxer/build/mp4-muxer.mjs'); // vacío si el paquete no está instalado

export const soportaLocal = () => typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';
export async function cargarMuxer() {
  const g = globalThis.__PANDORA_MUXER__; if (g) return typeof g === 'function' ? g() : g; // laboratorio y pruebas
  const f = Object.values(muxers)[0];
  if (!f) throw new Error('Falta el componente que arma el archivo MP4 en tu equipo (mp4-muxer). Puedes crear el video en la nube.');
  return f();
}
const cede = () => new Promise((r) => setTimeout(r, 0));
const aborta = (s) => { if (s && s.aborted) throw new DOMException('Cancelado', 'AbortError'); };
const espera = (el, ev, ms = 8000) => new Promise((ok, no) => { const t = setTimeout(() => no(new Error('Un archivo tardó demasiado en cargar.')), ms); el.addEventListener(ev, () => { clearTimeout(t); ok(); }, { once: true }); el.addEventListener('error', () => { clearTimeout(t); no(new Error('No se pudo leer uno de los archivos.')); }, { once: true }); });
function buscar(v, t) {
  if (Math.abs(v.currentTime - t) < 0.0005 && v.readyState >= 2) return Promise.resolve();
  return new Promise((ok) => { const f = () => { clearTimeout(id); v.removeEventListener('seeked', f); ok(); }, id = setTimeout(f, 4000); v.addEventListener('seeked', f); v.currentTime = t; });
}
async function cargarImagen(url) { const i = new Image(); i.crossOrigin = 'anonymous'; i.src = url; await i.decode(); return i; }

function envolver(ctx, texto, max) {
  const out = [];
  for (const par of String(texto).split('\n')) {
    let l = '';
    for (const w of par.split(/\s+/)) { const x = l ? `${l} ${w}` : w; if (l && ctx.measureText(x).width > max) { out.push(l); l = w; } else l = x; }
    out.push(l);
  }
  return out;
}

export async function exportarLocal(p, medios, { senal, progreso = () => {}, fps = FPS } = {}) {
  if (!soportaLocal()) throw new Error('Tu navegador no tiene el codificador de video (WebCodecs).');
  const { Muxer, ArrayBufferTarget } = await cargarMuxer();
  const F = FORMATOS[p.formato], W = F.ancho, H = F.alto, N = Math.max(1, Math.round(p.duracion * fps));
  let cfg = null;
  for (const codec of ['avc1.640028', 'avc1.4D0028', 'avc1.42E028']) {
    const c = { codec, width: W, height: H, bitrate: 8e6, framerate: fps, avc: { format: 'avc' } };
    try { if ((await VideoEncoder.isConfigSupported(c)).supported) { cfg = c; break; } } catch {}
  }
  if (!cfg) throw new Error('Tu equipo no puede codificar video H.264 a este tamaño.');

  // recursos
  progreso(0, 1, 'Cargando los archivos');
  const videos = new Map(), imagenes = new Map(), stk = new Map();
  for (const c of p.pistas.clips) {
    const m = medios[c.archivo_id]; if (!m) throw new Error('Un archivo del proyecto ya no está disponible.');
    if (videos.has(c.archivo_id) || imagenes.has(c.archivo_id)) continue;
    if (tipoMedio(m) === 'video') { const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous'; v.src = m.url; await espera(v, 'loadeddata'); videos.set(c.archivo_id, v); }
    else imagenes.set(c.archivo_id, await cargarImagen(m.url));
  }
  for (const s of p.pistas.stickers) if (!stk.has(s.id) && STICKER_POR_ID[s.id]) stk.set(s.id, await cargarImagen('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgSticker(s.id).replace('<svg ', '<svg width="256" height="256" '))));
  aborta(senal);

  // audio
  progreso(0, 1, 'Mezclando el audio');
  const mezcla = await mezclarAudio(p, medios, senal);
  let codecAudio = null;
  if (mezcla && typeof AudioEncoder !== 'undefined') for (const [k, c] of [['aac', 'mp4a.40.2'], ['opus', 'opus']]) { try { if ((await AudioEncoder.isConfigSupported({ codec: c, sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 })).supported) { codecAudio = k; break; } } catch {} }

  const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: 'avc', width: W, height: H }, ...(codecAudio ? { audio: { codec: codecAudio, numberOfChannels: 2, sampleRate: 48000 } } : {}), fastStart: 'in-memory' });
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const ctx = cv.getContext('2d');
  const sc = document.createElement('canvas'); sc.width = W; sc.height = H; const sx = sc.getContext('2d', { willReadFrequently: true });

  const filtrar = (id) => {
    const m = FILTROS[id].matriz, im = sx.getImageData(0, 0, W, H), d = im.data;
    const [a, b, c, e, f, g, h, i, j] = [m[0], m[1], m[2], m[5], m[6], m[7], m[10], m[11], m[12]];
    for (let k = 0; k < d.length; k += 4) { const r = d[k], gg = d[k + 1], bb = d[k + 2]; d[k] = a * r + b * gg + c * bb; d[k + 1] = e * r + f * gg + g * bb; d[k + 2] = h * r + i * gg + j * bb; }
    sx.putImageData(im, 0, 0);
  };
  const pintarClip = async (t) => {
    const i = indiceClipEn(p, t), c = p.pistas.clips[i]; if (!c) return;
    const m = medios[c.archivo_id], v = videos.get(c.archivo_id), im = imagenes.get(c.archivo_id);
    let fuente = im, fw, fh;
    if (v) { await buscar(v, Math.min(c.desde + (t - c.en) * c.velocidad, (v.duration || 1e9) - 0.001)); fuente = v; fw = v.videoWidth; fh = v.videoHeight; } else { fw = im.naturalWidth; fh = im.naturalHeight; }
    const w = ventana(encuadreEn(c, t), fw / fh, W / H), cual = c.filtro !== 'natural' ? sx : ctx;
    if (cual === sx) sx.clearRect(0, 0, W, H);
    ctx.save();
    if (cual === ctx) {
      const tr = c.transicion_entrada;
      if (tr && t - c.en < tr.duracion) { const e = estadoTransicion(tr.tipo, (t - c.en) / tr.duracion); ctx.globalAlpha = e.op; ctx.translate(W / 2 + e.dx * W, H / 2); ctx.scale(e.esc, e.esc); ctx.translate(-W / 2, -H / 2); }
    }
    cual.drawImage(fuente, w.sx * fw, w.sy * fh, w.sw * fw, w.sh * fh, 0, 0, W, H);
    if (cual === sx) {
      filtrar(c.filtro);
      const tr = c.transicion_entrada;
      if (tr && t - c.en < tr.duracion) { const e = estadoTransicion(tr.tipo, (t - c.en) / tr.duracion); ctx.globalAlpha = e.op; ctx.translate(W / 2 + e.dx * W, H / 2); ctx.scale(e.esc, e.esc); ctx.translate(-W / 2, -H / 2); }
      ctx.drawImage(sc, 0, 0);
    }
    ctx.restore();
  };
  const pintarTexto = (o, t) => {
    const k = Math.min(W, H) / 1080, e = estadoTexto(o.animacion, t - o.en, o.hasta - o.en); if (e.op <= 0) return;
    const tam = o.tam * k, globo = o.estilo === 'globo';
    ctx.save(); ctx.globalAlpha = e.op; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `${o.estilo === 'titulo' ? 800 : globo ? 600 : 700} ${tam}px ${FUENTE}`;
    const lineas = envolver(ctx, o.texto, W * 0.86 - (globo ? tam * 1.4 : 0)), lh = tam * 1.2, cx = o.x * W, cy = o.y * H + e.dy * k, top = cy - (lineas.length * lh) / 2;
    let quedan = Math.ceil([...o.texto].length * e.chars);
    if (globo) { const ancho = Math.max(...lineas.map((l) => ctx.measureText(l).width)) + tam * 1.4, alto = lineas.length * lh + tam * 0.6; ctx.fillStyle = 'rgba(20,18,43,.78)'; ctx.beginPath(); ctx.roundRect(cx - ancho / 2, cy - alto / 2, ancho, alto, tam * 0.7); ctx.fill(); }
    if (o.estilo === 'limpio') { ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = tam * 0.14; ctx.shadowOffsetY = tam * 0.04; }
    ctx.lineJoin = 'round'; ctx.lineWidth = tam * 0.09; ctx.strokeStyle = 'rgba(20,18,43,.85)'; ctx.fillStyle = '#fff';
    lineas.forEach((l, n) => { const cs = [...l], mostrar = cs.slice(0, Math.max(0, quedan)).join(''); quedan -= cs.length + 1; if (!mostrar) return; const y = top + lh * (n + 0.5), x = cx - ctx.measureText(l).width / 2; ctx.textAlign = 'left'; if (o.estilo === 'titulo') ctx.strokeText(mostrar, x, y); ctx.fillText(mostrar, x, y); });
    ctx.restore();
  };

  let err = null; const enc = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: (e) => { err = e; } });
  enc.configure(cfg);
  for (let n = 0; n < N; n++) {
    aborta(senal); if (err) throw err;
    const t = Math.min(p.duracion - 1e-6, n / fps);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    await pintarClip(t);
    for (const s of p.pistas.stickers) { const im = stk.get(s.id); if (im && t >= s.en && t < s.hasta) { const z = 0.25 * Math.min(W, H) * s.escala; ctx.save(); ctx.translate(s.x * W, s.y * H); ctx.rotate((s.giro * Math.PI) / 180); ctx.drawImage(im, -z / 2, -z / 2, z, z); ctx.restore(); } }
    for (const o of p.pistas.texto) if (t >= o.en && t < o.hasta) pintarTexto(o, t);
    const fr = new VideoFrame(cv, { timestamp: Math.round((n * 1e6) / fps), duration: Math.round(1e6 / fps) });
    enc.encode(fr, { keyFrame: n % (fps * 2) === 0 }); fr.close();
    while (enc.encodeQueueSize > 6) { await cede(); aborta(senal); }
    if (n % 3 === 0) { progreso(n + 1, N, 'Creando los cuadros'); await cede(); }
  }
  await enc.flush(); enc.close(); if (err) throw err;
  if (codecAudio) { progreso(N, N, 'Codificando el audio'); await codificarAudio(mezcla, codecAudio, muxer, senal); }
  muxer.finalize();
  progreso(N, N, 'Listo');
  return { blob: new Blob([muxer.target.buffer], { type: 'video/mp4' }), ancho: W, alto: H, audio: codecAudio, cuadros: N };
}

async function mezclarAudio(p, medios, senal) {
  const sr = 48000, ctx = new OfflineAudioContext(2, Math.max(1, Math.ceil(p.duracion * sr)), sr);
  let hay = false;
  const decodificar = async (url) => ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
  const fuente = (buf, ganancia, en, desde, dur, rate = 1) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf; s.playbackRate.value = rate; g.gain.value = ganancia; s.connect(g).connect(ctx.destination); s.start(en, desde, dur); hay = true; return g; };
  for (const c of p.pistas.clips) {
    const m = medios[c.archivo_id]; if (tipoMedio(m) !== 'video' || c.volumen <= 0) continue;
    try { fuente(await decodificar(m.url), c.volumen, c.en, c.desde, c.hasta - c.desde, c.velocidad); } catch { /* el video no tiene pista de audio */ }
    aborta(senal);
  }
  for (const v of p.pistas.voz) { const m = medios[v.archivo_id]; if (!m || v.volumen <= 0) continue; try { fuente(await decodificar(m.url), v.volumen, v.en, 0, Math.max(0.01, p.duracion - v.en)); } catch {} aborta(senal); }
  for (const mu of p.pistas.musica) {
    const m = medios[mu.pista_id]; if (!m || mu.volumen <= 0) continue;
    try {
      const b = await decodificar(m.url), fin = Math.min(p.duracion, mu.en + b.duration), g = fuente(b, 0, mu.en, 0, fin - mu.en);
      const f = Math.min(mu.fundido, (fin - mu.en) / 2);
      g.gain.setValueAtTime(f > 0 ? 0 : mu.volumen, mu.en); if (f > 0) { g.gain.linearRampToValueAtTime(mu.volumen, mu.en + f); g.gain.setValueAtTime(mu.volumen, fin - f); g.gain.linearRampToValueAtTime(0, fin); }
    } catch {}
    aborta(senal);
  }
  return hay ? ctx.startRendering() : null;
}
async function codificarAudio(buf, codec, muxer, senal) {
  const sr = buf.sampleRate, L = buf.getChannelData(0), R = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L;
  let err = null; const enc = new AudioEncoder({ output: (c, m) => muxer.addAudioChunk(c, m), error: (e) => { err = e; } });
  enc.configure({ codec: codec === 'aac' ? 'mp4a.40.2' : 'opus', sampleRate: sr, numberOfChannels: 2, bitrate: 128000 });
  for (let i = 0; i < L.length; i += 4800) {
    aborta(senal); if (err) throw err;
    const n = Math.min(4800, L.length - i), d = new Float32Array(n * 2); d.set(L.subarray(i, i + n), 0); d.set(R.subarray(i, i + n), n);
    const a = new AudioData({ format: 'f32-planar', sampleRate: sr, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round((i / sr) * 1e6), data: d });
    enc.encode(a); a.close(); if (enc.encodeQueueSize > 12) await cede();
  }
  await enc.flush(); enc.close(); if (err) throw err;
}
