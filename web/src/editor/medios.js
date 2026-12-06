// Utilidades de medios: tipo, miniaturas (una a la vez, sin competir con la reproducción) y ondas de audio.
export const tipoMedio = (m) => (!m ? null : /^video/.test(m.mime || '') ? 'video' : /^audio/.test(m.mime || '') ? 'audio' : 'imagen');

const cacheMini = new Map(); let cola = Promise.resolve();
/** Miniatura (dataURL ~96 px) de una imagen o del cuadro en el segundo t de un video. Se hacen en fila, de una en una. */
export function miniatura(m, t = 0) {
  if (!m) return Promise.resolve(null);
  const k = `${m.url}@${t}`;
  if (cacheMini.has(k)) return cacheMini.get(k);
  const p = (cola = cola.then(() => hacerMini(m, t)).catch(() => null));
  cacheMini.set(k, p);
  return p;
}
async function hacerMini(m, t) {
  const alto = 96, c = document.createElement('canvas'), x = c.getContext('2d');
  if (tipoMedio(m) === 'imagen') {
    const im = new Image(); im.crossOrigin = 'anonymous'; im.src = m.url; await im.decode();
    c.height = alto; c.width = Math.max(1, Math.round(alto * im.naturalWidth / im.naturalHeight)); x.drawImage(im, 0, 0, c.width, c.height);
  } else {
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous'; v.src = m.url;
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = no; setTimeout(no, 6000); });
    if (t > 0.05) { v.currentTime = Math.min(t, (v.duration || t) - 0.05); await new Promise((ok) => { v.onseeked = ok; setTimeout(ok, 2500); }); }
    c.height = alto; c.width = Math.max(1, Math.round(alto * v.videoWidth / v.videoHeight)); x.drawImage(v, 0, 0, c.width, c.height);
    v.removeAttribute('src'); v.load();
  }
  return c.toDataURL('image/jpeg', 0.6);
}

const cacheOnda = new Map();
/** 80 picos (0..1) del audio, o null si no se puede decodificar. */
export function onda(m) {
  if (!m || !m.url) return Promise.resolve(null);
  if (cacheOnda.has(m.url)) return cacheOnda.get(m.url);
  const p = (async () => {
    try {
      const ab = await (await fetch(m.url)).arrayBuffer();
      const b = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(ab), d = b.getChannelData(0), n = 80, paso = Math.max(1, Math.floor(d.length / n)), r = [];
      for (let i = 0; i < n; i++) { let mx = 0; for (let j = i * paso; j < Math.min(d.length, (i + 1) * paso); j += 16) mx = Math.max(mx, Math.abs(d[j])); r.push(mx); }
      const mm = Math.max(...r, 0.001); return r.map((v) => v / mm);
    } catch { return null; }
  })();
  cacheOnda.set(m.url, p);
  return p;
}
