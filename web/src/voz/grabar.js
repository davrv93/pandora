// Grabacion con el microfono: permiso, tipo de archivo, medidor de nivel y limite de tiempo.

const TIPOS = [
  'audio/webm;codecs=opus', 'audio/webm', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/aac',
];

export function tipoSoportado() {
  if (!window.MediaRecorder) return '';
  for (const t of TIPOS) if (MediaRecorder.isTypeSupported(t)) return t;
  return ''; // el navegador elegira uno
}

export function puedeGrabar() {
  return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
}

/** Convierte el error del navegador en un mensaje claro: { codigo, titulo, texto }. */
export function errorMicro(e) {
  const n = (e && e.name) || '';
  if (!window.isSecureContext)
    return { codigo: 'inseguro', titulo: 'El micrófono necesita una página segura', texto: 'Abre Pandora con https:// para poder grabar. Mientras tanto puedes subir un audio.' };
  if (!puedeGrabar() || n === 'NotSupportedError')
    return { codigo: 'nosoportado', titulo: 'Este navegador no puede grabar', texto: 'Actualiza el navegador o sube un audio que ya tengas.' };
  if (n === 'NotAllowedError' || n === 'SecurityError' || n === 'PermissionDeniedError')
    return { codigo: 'negado', titulo: 'No tenemos permiso para usar el micrófono', texto: 'Toca el candado junto a la dirección, elige «Permitir» en Micrófono y vuelve a intentar. En iPhone: Ajustes, Safari, Micrófono.' };
  if (n === 'NotFoundError' || n === 'OverconstrainedError' || n === 'DevicesNotFoundError')
    return { codigo: 'sinmic', titulo: 'No encontramos un micrófono', texto: 'Conecta unos audífonos con micrófono o sube un audio que ya tengas.' };
  if (n === 'NotReadableError' || n === 'AbortError' || n === 'TrackStartError')
    return { codigo: 'ocupado', titulo: 'El micrófono está en uso', texto: 'Otra aplicación lo está usando. Ciérrala y vuelve a intentar.' };
  return { codigo: 'otro', titulo: 'No se pudo grabar', texto: 'Vuelve a intentar. Si sigue igual, sube un audio que ya tengas.' };
}

export async function pedirMicro() {
  if (!window.isSecureContext || !puedeGrabar()) throw Object.assign(new Error('nosoportado'), { name: 'NotSupportedError' });
  return navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true, channelCount: 1 },
  });
}

/**
 * Graba desde `stream`. onNivel(arr12) se llama ~14 veces por segundo con 12 niveles 0..1 (el mas nuevo al final);
 * onTick(ms) cada 200 ms; termina sola a los `max` segundos. stop() devuelve { blob, ms, pico }.
 */
export function grabadora(stream, { max = 60, onNivel, onTick } = {}) {
  const tipo = tipoSoportado();
  const rec = new MediaRecorder(stream, tipo ? { mimeType: tipo } : undefined);
  const trozos = [];
  let t0 = 0, fin, pico = 0, raf = 0, ctx = null, cancelado = false, ultimo = 0, nTick = 0;
  const hist = new Array(12).fill(0);
  const promesa = new Promise((ok) => { fin = ok; });
  rec.ondataavailable = (e) => { if (e.data && e.data.size) trozos.push(e.data); };
  rec.onstop = () => {
    cancelAnimationFrame(raf);
    clearInterval(nTick);
    clearTimeout(limite);
    stream.getTracks().forEach((t) => t.stop());
    if (ctx) ctx.close().catch(() => {});
    const ms = Math.min(max * 1000, performance.now() - t0);
    fin(cancelado ? null : { blob: new Blob(trozos, { type: rec.mimeType || tipo || 'audio/webm' }), ms, pico });
  };
  const limite = setTimeout(() => { if (rec.state !== 'inactive') rec.stop(); }, max * 1000);

  try { // medidor: si algo falla se graba igual, sin barras
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    if (ctx.state === 'suspended') ctx.resume();
    const an = ctx.createAnalyser();
    an.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(an); // no se conecta a la salida: no hay retorno
    const buf = new Float32Array(an.fftSize);
    const paso = () => {
      raf = requestAnimationFrame(paso);
      const ahora = performance.now();
      if (ahora - ultimo < 70) return;
      ultimo = ahora;
      an.getFloatTimeDomainData(buf);
      let s = 0, m = 0;
      for (let i = 0; i < buf.length; i++) { s += buf[i] * buf[i]; const a = Math.abs(buf[i]); if (a > m) m = a; }
      if (m > pico) pico = m;
      const db = 20 * Math.log10(Math.sqrt(s / buf.length) + 1e-6); // -120..0
      hist.push(Math.max(0, Math.min(1, (db + 56) / 50)));
      hist.shift();
      if (onNivel) onNivel(hist);
    };
    raf = requestAnimationFrame(paso);
  } catch (_) { /* sin medidor */ }

  return {
    empezar() {
      t0 = performance.now();
      rec.start();
      nTick = setInterval(() => onTick && onTick(performance.now() - t0), 200);
    },
    parar() { if (rec.state !== 'inactive') rec.stop(); return promesa; },
    cancelar() {
      cancelado = true;
      if (rec.state !== 'inactive') rec.stop();
      else { clearTimeout(limite); cancelAnimationFrame(raf); stream.getTracks().forEach((t) => t.stop()); if (ctx) ctx.close().catch(() => {}); fin(null); }
      return promesa;
    },
    promesa,
  };
}
