// Video de 5 s (120 cuadros, bucle exacto) de la foto viva, hecho en el equipo.
// 1. VideoEncoder (H.264) + mp4-muxer: cuadro a cuadro, determinista, más rápido que tiempo real en equipos buenos.
// 2. Si no hay VideoEncoder (iOS < 16.4, navegadores viejos): MediaRecorder sobre el lienzo, en tiempo real (5 s).
import { CUADROS, FPS } from './motor.js';

const muxers = import.meta.glob('../../node_modules/mp4-muxer/build/mp4-muxer.mjs');
const cede = () => new Promise((r) => setTimeout(r, 0));

async function conEncoder(motor, canvas, W, H, progreso) {
  const f = Object.values(muxers)[0];
  if (!f || typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null;
  let cfg = null;
  for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'avc1.42001f']) {
    const c = { codec, width: W, height: H, bitrate: 6e6, framerate: FPS, avc: { format: 'avc' } };
    try { if ((await VideoEncoder.isConfigSupported(c)).supported) { cfg = c; break; } } catch { /* siguiente */ }
  }
  if (!cfg) return null;
  const { Muxer, ArrayBufferTarget } = await f();
  const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: 'avc', width: W, height: H }, fastStart: 'in-memory' });
  let err = null;
  const enc = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: (e) => { err = e; } });
  enc.configure(cfg);
  for (let n = 0; n < CUADROS; n++) {
    if (err) throw err;
    motor.dibujar(n);
    // En la misma tarea que el dibujo: el búfer del lienzo todavía tiene el cuadro.
    const fr = new VideoFrame(canvas, { timestamp: Math.round((n * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
    enc.encode(fr, { keyFrame: n % FPS === 0 }); fr.close();
    while (enc.encodeQueueSize > 4) await cede();
    if (n % 4 === 0) { progreso(n / CUADROS); await cede(); }
  }
  await enc.flush(); enc.close();
  if (err) throw err;
  muxer.finalize();
  return new Blob([muxer.target.buffer], { type: 'video/mp4' });
}

async function conRecorder(motor, canvas, progreso) {
  if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) throw new Error('Tu navegador no puede guardar videos. Prueba con Chrome o Safari actualizados.');
  const tipo = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t)) || '';
  const flujo = canvas.captureStream(FPS);
  const rec = new MediaRecorder(flujo, tipo ? { mimeType: tipo, videoBitsPerSecond: 6e6 } : {});
  const partes = [];
  rec.ondataavailable = (e) => { if (e.data && e.data.size) partes.push(e.data); };
  const fin = new Promise((ok) => { rec.onstop = ok; });
  rec.start();
  const t0 = performance.now(), dur = (CUADROS / FPS) * 1000;
  await new Promise((ok) => {
    const paso = (ahora) => {
      const e = ahora - t0;
      motor.dibujar(Math.min(CUADROS - 1e-3, (e / 1000) * FPS));
      progreso(Math.min(1, e / dur));
      if (e < dur) requestAnimationFrame(paso); else ok();
    };
    requestAnimationFrame(paso);
  });
  rec.stop(); await fin;
  flujo.getTracks().forEach((t) => t.stop());
  return new Blob(partes, { type: (rec.mimeType || tipo || 'video/webm').split(';')[0] });
}

/** Cambia el lienzo al tamaño del video, graba y lo deja como estaba. */
export async function grabar(motor, canvas, progreso = () => {}) {
  const [w, h] = motor.tam, k = Math.min(1, 1280 / Math.max(w, h));
  const W = Math.round((w * k) / 2) * 2, H = Math.round((h * k) / 2) * 2;
  const antes = [canvas.width, canvas.height];
  canvas.width = W; canvas.height = H;
  try {
    return (await conEncoder(motor, canvas, W, H, progreso)) || (await conRecorder(motor, canvas, progreso));
  } finally {
    canvas.width = antes[0]; canvas.height = antes[1];
  }
}
