// API simulada: imita docs/CONTRATO_API.md completa, sin backend. Las piezas se dibujan con canvas en este mismo equipo.
// Parámetros: ?simulado=1  ·  ?lento=3 (tiempos ×3)  ·  ?falla=cupo|moderacion|501|sin_sesion|error
import { ApiError } from './cliente.js';

const Q = new URLSearchParams(location.search);
const K = Math.max(0.2, Number(Q.get('lento')) || 1);
const FALLA = Q.get('falla') || sessionStorage.getItem('pandora.falla') || '';
if (Q.get('falla')) sessionStorage.setItem('pandora.falla', Q.get('falla'));
const LIMITE = 10;
const MIN = () => new Date(Date.now() + 864e5).toISOString();

const CATS = [
  ['paisaje', 'Paisaje'], ['animalitos', 'Animalitos'], ['personas', 'Personas'], ['vehiculos', 'Vehículos'], ['lugares', 'Lugares'],
  ['personajes', 'Personajes animados'], ['anime', 'Anime'], ['boceto', 'Boceto'], ['doodles', 'Doodles'],
].map(([id, nombre]) => ({ id, nombre, tipos: ['video', 'imagen', 'animar'], disponible: id !== 'doodles', nota: id === 'doodles' ? 'Estará lista pronto.' : '' }));

// Ruta del curso simulada (misma forma que GET /curso). ?clase=N abre hasta la clase N; ?clase=0 quita el curso.
if (Q.get('clase') != null) sessionStorage.setItem('pandora.sim.clase', Q.get('clase'));
const HASTA = Number(sessionStorage.getItem('pandora.sim.clase') ?? 1);
const FN = { video: 'Video desde texto', imagen: 'Imagen desde texto', animar: 'Animar una imagen', editor: 'Editor de video', voz: 'Cambiar tu voz', publicar: 'Compartir en redes' };
const CLASES = [
  [1, 'Tu primer video', '2026-12-06T15:00:00-05:00', 'domingo 6 de diciembre, 3:00 p. m.', ['video']],
  [2, 'Imágenes y movimiento', '2026-12-13T15:00:00-05:00', 'domingo 13 de diciembre, 3:00 p. m.', ['imagen', 'animar']],
  [3, 'Edita tu pieza', null, null, ['editor']], [4, 'Ponle tu voz', null, null, ['voz']], [5, 'Comparte tu trabajo', null, null, ['publicar']],
];
function cursoSim() {
  if (!HASTA) return { activa: false, clases: [], funciones: Object.fromEntries(Object.entries(FN).map(([f, nombre]) => [f, { nombre, abierta: true, clase: null }])), final: null };
  const clases = CLASES.map(([n, titulo, fecha, fecha_texto, funciones]) => ({ n, titulo, fecha, fecha_texto, funciones, abierta: n <= HASTA, estado: n <= HASTA ? 'abierta' : 'bloqueada',
    ...(n === 1 ? { ejercicio: { titulo: 'Crea tu primer video: una cascada', texto: 'Una cascada cae sobre una poza azul rodeada de grandes piedras oscuras.', tipo: 'video', categoria: 'paisaje', formato: '9:16' } } : {}) }));
  const funciones = {};
  clases.forEach((c) => c.funciones.forEach((f) => { funciones[f] = { nombre: FN[f], abierta: c.abierta, clase: c.n }; }));
  return { activa: true, curso: 'PandoraGenBox', clases, funciones, final: { titulo: 'Al final del curso te llevas Pandora para ti', texto: 'Con todas sus funciones abiertas, para seguir creando por tu cuenta.' } };
}
function exigir(f) {
  const c = cursoSim(), i = c.funciones[f];
  if (i && !i.abierta) throw new ApiError('bloqueada', '«' + i.nombre + '» se abre en la Clase ' + i.clase + '. Mientras tanto, sigue con lo que ya está abierto.', 403, { funcion: f, clase: i.clase });
}

const trabajos = new Map(), archivos = new Map(), oyentes = new Map();
let usados = Number(sessionStorage.getItem('pandora.sim.usados') || 0), n = 0;
const ES = (s) => new Promise((r) => setTimeout(r, s * 1000 * K));
const id = (p) => p + '-' + (++n).toString(36) + Math.random().toString(36).slice(2, 6);
const pideSesion = () => { if (FALLA === 'sin_sesion') throw new ApiError('sin_sesion', 'Necesitas entrar para crear.', 401, { entrar: '/?next=%2Fpandora%2F' }); };

/* ---------- Dibujo de las piezas de ejemplo ---------- */
const PAL = {
  paisaje: ['#FBE3EC', '#D3C8F7', '#6A52E0'], animalitos: ['#FFEFD5', '#F7C79F', '#D98E5B'], personas: ['#FCE8D5', '#F0CDB8', '#C98F7B'],
  vehiculos: ['#DDEBFA', '#9DBDF0', '#4F79C9'], lugares: ['#FFF1D6', '#F2C98A', '#C9893A'], personajes: ['#E3F7F2', '#9FE0CC', '#2FA39A'],
  anime: ['#FFD9E6', '#E8B6F0', '#8F7CF5'], boceto: ['#F5F1E8', '#E6DFCE', '#8C8473'], doodles: ['#FFF6D6', '#FFE08A', '#F5BD55'],
};
const poli = (c, pts, f) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fillStyle = f; c.fill(); };
const circ = (c, x, y, r, f) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = f; c.fill(); };
const caja = (c, x, y, w, h, r, f) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = f; c.fill(); };
const ph = (t, k = 1) => Math.sin(t * Math.PI * 2 * k);

function escena(c, w, h, t, cat, texto) {
  const p = PAL[cat] || PAL.paisaje, u = Math.min(w, h) / 360, g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, p[0]); g.addColorStop(0.6, p[1] === p[0] ? p[2] : p[1]); g.addColorStop(1, p[1]);
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  circ(c, w * 0.7, h * 0.22 + ph(t) * 4 * u, 26 * u, 'rgba(255,240,200,.95)');
  circ(c, w * 0.7, h * 0.22 + ph(t) * 4 * u, 42 * u, 'rgba(255,240,200,.3)');
  for (let i = 0; i < 3; i++) caja(c, ((t * w * 0.6 + i * w * 0.42) % (w * 1.4)) - w * 0.2, h * (0.12 + i * 0.07), 70 * u, 14 * u, 8 * u, 'rgba(255,255,255,.7)');
  const B = h * 0.72;
  if (cat === 'paisaje') {
    const m = (col, dx, a, b) => poli(c, [[-20, B], [w * 0.2 + dx, B - a], [w * 0.4 + dx, B - b], [w * 0.62 + dx, B - a * 1.2], [w * 0.85 + dx, B - b * 0.8], [w + 20, B]], col);
    m('#C3B8F3', ph(t) * 6 * u, 150 * u, 90 * u); m('#A395EE', ph(t) * -9 * u, 100 * u, 60 * u);
    caja(c, 0, B, w, h - B, 0, '#8F7CF5');
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 2 * u; c.lineCap = 'round';
    for (let i = 0; i < 4; i++) { const y = B + 18 * u + i * 20 * u, x = w * (0.2 + i * 0.2) + ph(t, 1) * 8 * u; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 40 * u, y); c.stroke(); }
  } else if (cat === 'animalitos') {
    c.fillStyle = p[2]; c.beginPath(); c.ellipse(w * 0.5, B + 120 * u, w * 0.8, 150 * u, 0, 0, 7); c.fill();
    const s = 1 + ph(t) * 0.02, x = w * 0.5, y = B - 10 * u; c.save(); c.translate(x, y); c.scale(s, s);
    c.fillStyle = '#F4E6D0'; c.beginPath(); c.ellipse(0, 0, 70 * u, 46 * u, 0, 0, 7); c.fill();
    circ(c, 0, -52 * u, 38 * u, '#F4E6D0'); poli(c, [[-34 * u, -72 * u], [-24 * u, -104 * u], [-8 * u, -82 * u]], '#F4E6D0'); poli(c, [[34 * u, -72 * u], [24 * u, -104 * u], [8 * u, -82 * u]], '#F4E6D0');
    c.strokeStyle = '#24162F'; c.lineWidth = 3 * u; c.lineCap = 'round'; c.beginPath(); c.arc(-13 * u, -52 * u, 6 * u, 0.15 * Math.PI, 0.85 * Math.PI); c.moveTo(19 * u, -52 * u); c.arc(13 * u, -52 * u, 6 * u, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
    circ(c, 0, -40 * u, 4 * u, '#FF8FB6'); c.restore();
  } else if (cat === 'vehiculos') {
    c.fillStyle = p[2]; c.fillRect(0, B, w, h - B); c.fillStyle = '#24162F'; c.fillRect(0, B + 4 * u, w, 3 * u);
    const x0 = ((t * w * 1.6) % (w * 1.6)) - w * 0.8 + w * 0.2;
    for (let i = 0; i < 3; i++) { const x = x0 + i * 112 * u; caja(c, x, B - 56 * u, 104 * u, 54 * u, 10 * u, i ? '#8F7CF5' : '#6A52E0'); for (let k = 0; k < 3; k++) caja(c, x + 10 * u + k * 30 * u, B - 44 * u, 22 * u, 20 * u, 5 * u, '#FFF6D6'); circ(c, x + 24 * u, B + 2 * u, 7 * u, '#24162F'); circ(c, x + 80 * u, B + 2 * u, 7 * u, '#24162F'); }
  } else if (cat === 'lugares' || cat === 'personas') {
    const k = cat === 'personas' ? 0 : 1; c.fillStyle = p[2]; c.fillRect(0, B, w, h - B);
    [[0.06, 120], [0.26, 170], [0.5, 140], [0.72, 190]].forEach(([fx, hh], i) => { const x = w * fx, bh = hh * u; caja(c, x, B - bh, 70 * u, bh, 6 * u, i % 2 ? '#8F7CF5' : '#6A52E0');
      for (let r = 0; r < 4; r++) for (let q = 0; q < 2; q++) caja(c, x + 12 * u + q * 30 * u, B - bh + 14 * u + r * 30 * u, 18 * u, 18 * u, 4 * u, (r + q + Math.floor(t * 3) * k) % 3 ? '#FFE9A8' : 'rgba(255,255,255,.35)'); });
  } else if (cat === 'personajes') {
    c.fillStyle = p[2]; c.fillRect(0, B, w, h - B); const x = w * 0.5, y = B - 30 * u + ph(t) * 4 * u;
    caja(c, x - 50 * u, y - 140 * u, 100 * u, 84 * u, 22 * u, '#FFFFFF'); caja(c, x - 38 * u, y - 52 * u, 76 * u, 70 * u, 16 * u, '#F5BD55');
    c.strokeStyle = '#24162F'; c.lineWidth = 4 * u; c.beginPath(); c.moveTo(x, y - 140 * u); c.lineTo(x, y - 168 * u); c.stroke(); circ(c, x, y - 172 * u, (6 + (ph(t, 2) > 0 ? 2 : 0)) * u, '#FF8FB6');
    circ(c, x - 18 * u, y - 100 * u, 7 * u, '#24162F'); circ(c, x + 18 * u, y - 100 * u, 7 * u, '#24162F');
  } else if (cat === 'anime') {
    caja(c, 0, B + 20 * u, w, h, 0, '#5A43D1'); poli(c, [[w * 0.05, B + 30 * u], [w * 0.12, B - 30 * u], [w * 0.55, B - 40 * u], [w * 0.65, B + 30 * u]], '#3D2F8F');
    const x = w * 0.35, y = B - 40 * u; poli(c, [[x - 14 * u, y], [x - 8 * u, y - 100 * u], [x + 8 * u, y - 100 * u], [x + 14 * u, y]], '#FFFFFF'); caja(c, x - 12 * u, y - 116 * u, 24 * u, 18 * u, 4 * u, '#F5BD55');
    c.save(); c.globalAlpha = 0.35 + 0.25 * ph(t, 2); poli(c, [[x, y - 107 * u], [x + 220 * u, y - 140 * u], [x + 220 * u, y - 70 * u]], '#FFF6D6'); c.restore();
  } else if (cat === 'boceto' || cat === 'doodles') {
    c.fillStyle = p[0]; c.fillRect(0, 0, w, h); c.strokeStyle = cat === 'boceto' ? '#4A4458' : '#6A52E0'; c.lineWidth = 3 * u; c.lineCap = c.lineJoin = 'round';
    const j = (a) => a + Math.sin(t * 6.28 * 2 + a) * 1.6 * u;
    if (cat === 'boceto') { c.beginPath(); [[90, 0], [-90, 0]].forEach(([dx]) => { c.moveTo(j(w * 0.5 + dx * u), B); c.lineTo(j(w * 0.5 + dx * u), B - 90 * u); }); c.moveTo(w * 0.5 - 100 * u, B - 90 * u); c.lineTo(j(w * 0.5), B - 160 * u); c.lineTo(w * 0.5 + 100 * u, B - 90 * u); c.moveTo(w * 0.5 - 90 * u, B); c.lineTo(w * 0.5 + 90 * u, B); c.stroke(); caja(c, w * 0.5 - 18 * u, B - 60 * u, 36 * u, 60 * u, 4 * u, 'rgba(0,0,0,0)'); c.strokeRect(w * 0.5 - 18 * u, B - 60 * u, 36 * u, 60 * u); }
    else for (let i = 0; i < 5; i++) { const x = w * (0.18 + i * 0.16), y = B - 90 * u + ph(t + i * 0.2) * 10 * u; c.beginPath(); for (let k = 0; k < 5; k++) { const a = k * 1.2566 - 1.5708; c.lineTo(x + Math.cos(a) * 22 * u * (i % 2 ? 1 : 1.3), y + Math.sin(a) * 22 * u * (i % 2 ? 1 : 1.3)); c.lineTo(x + Math.cos(a + 0.628) * 9 * u, y + Math.sin(a + 0.628) * 9 * u); } c.closePath(); c.stroke(); }
  }
  // rótulo con la idea, para ver qué se pidió
  const tx = (texto || '').slice(0, 70); c.font = `600 ${Math.round(15 * u)}px system-ui, sans-serif`; c.textAlign = 'center';
  const ls = []; let l = ''; tx.split(' ').forEach((pa) => { if (c.measureText(l + ' ' + pa).width > w * 0.78) { ls.push(l); l = pa; } else l = (l + ' ' + pa).trim(); }); ls.push(l);
  const hh = ls.length * 20 * u + 14 * u; caja(c, w * 0.08, h - hh - 26 * u, w * 0.84, hh, 14 * u, 'rgba(36,22,47,.72)');
  c.fillStyle = '#fff'; ls.forEach((s, i) => c.fillText(s, w / 2, h - hh - 26 * u + 22 * u + i * 20 * u));
  c.font = `500 ${Math.round(11 * u)}px system-ui, sans-serif`; c.textAlign = 'left'; c.fillStyle = 'rgba(36,22,47,.55)'; c.fillText('Ejemplo simulado', 12 * u, 18 * u);
}

const TAM = { '9:16': [360, 640], '1:1': [480, 480], '16:9': [640, 360] };
async function bitmapDe(blob) { try { return await createImageBitmap(blob); } catch { return null; } }
function cuadro(c, w, h, t, d, base) {
  if (base) { const z = 1 + 0.09 * t, r = Math.max(w / base.width, h / base.height) * z, bw = base.width * r, bh = base.height * r; c.drawImage(base, (w - bw) / 2 - t * 10, (h - bh) / 2, bw, bh); c.fillStyle = 'rgba(36,22,47,.55)'; c.font = '500 11px system-ui'; c.fillText('Ejemplo simulado', 12, 18); }
  else escena(c, w, h, t, d.categoria, d.texto);
}
async function hacerMedia(d) {
  const [w, h] = TAM[d.formato] || TAM['9:16'], cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d'), base = d.fuente ? await bitmapDe(d.fuente) : null;
  const recibe = (b) => new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.9));
  if (d.tipo === 'imagen') { cuadro(c, w, h, 0.3, d, null); return { blob: await recibe(), mime: 'image/jpeg', w, h }; }
  const mimes = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  const mt = window.MediaRecorder && mimes.find((m) => MediaRecorder.isTypeSupported(m));
  if (!mt || !cv.captureStream) { cuadro(c, w, h, 0.3, d, base); return { blob: await recibe(), mime: 'image/jpeg', w, h, sinVideo: true }; }
  return new Promise((ok) => {
    const rec = new MediaRecorder(cv.captureStream(24), { mimeType: mt, videoBitsPerSecond: 1.2e6 }), partes = [], T = 3000, t0 = performance.now();
    rec.ondataavailable = (e) => e.data.size && partes.push(e.data);
    rec.onstop = () => ok({ blob: new Blob(partes, { type: mt.split(';')[0] }), mime: mt.split(';')[0], w, h, duracion: 3 });
    cuadro(c, w, h, 0, d, base); rec.start(250);
    const tick = setInterval(() => { const t = (performance.now() - t0) / T; cuadro(c, w, h, t % 1, d, base); if (t >= 1) { clearInterval(tick); rec.stop(); } }, 1000 / 24);
  });
}

/* ---------- Trabajos ---------- */
const avisa = (j) => { (oyentes.get(j.id) || []).forEach((f) => f({ ...j })); };
function etapas(j, tipo) {
  const mov = tipo !== 'imagen';
  return [
    [0.12, 'Leyendo tu idea', 1.5], [0.38, 'Pintando', 2.2], [0.62, mov ? 'Dando movimiento' : 'Afinando colores', 2.2], [0.86, 'Ajustando el resultado', 1.5],
  ];
}
async function correr(j, d) {
  const media = hacerMedia(d); media.catch(() => {});
  j.posicion = 2; avisa(j); await ES(2); j.posicion = 1; j.etapa = 'En cola'; avisa(j); await ES(2);
  j.estado = 'creando'; j.posicion = 0;
  for (const [pr, et, seg] of etapas(j, d.tipo)) {
    j.progreso = pr; j.etapa = et; avisa(j); await ES(seg);
    if (FALLA === 'error' && pr > 0.6) { j.estado = 'error'; j.error = { error: 'falla_modelo', mensaje: 'Esta vez no salió, y está bien. Tu texto sigue aquí; probamos otra vez.' }; avisa(j); return; }
  }
  let m; try { m = await media; } catch { j.estado = 'error'; j.error = { error: 'falla', mensaje: 'No se pudo armar la pieza de ejemplo.' }; avisa(j); return; }
  const aid = id('arc'); archivos.set(aid, { blob: m.blob, url: URL.createObjectURL(m.blob), mime: m.mime });
  j.resultado = { archivo_id: aid, url: archivos.get(aid).url, mime: m.mime, ancho: m.w, alto: m.h, ...(m.duracion ? { duracion: m.duracion } : {}) };
  if (d.tipo !== 'imagen' && d.categoria !== 'paisaje') j.etiqueta = 'Imagen animada';
  j.estado = 'listo'; j.progreso = 1; j.etapa = 'Lista'; avisa(j);
}

export const clienteSimulado = {
  simulado: true,
  async salud() { return { ok: true, fila: 0, motores: { paisaje: true } }; },
  async yo() {
    pideSesion();
    return { usuario: { id: 'sim', nombre: 'Persona de prueba' }, cupo: { usados: FALLA === 'cupo' ? LIMITE : usados, limite: LIMITE, reinicia: MIN() } };
  },
  async categorias() { return CATS; },
  async curso() { return cursoSim(); },
  async subir(archivo, { onProgreso } = {}) {
    pideSesion(); exigir(archivo.type.startsWith('audio') ? 'voz' : 'animar');
    for (let i = 1; i <= 4; i++) { await ES(0.15); onProgreso && onProgreso(i / 4); }
    const aid = id('sub'), url = URL.createObjectURL(archivo), b = await bitmapDe(archivo);
    archivos.set(aid, { blob: archivo, url, mime: archivo.type });
    return { id: aid, tipo: archivo.type.startsWith('audio') ? 'audio' : 'imagen', ancho: b ? b.width : 0, alto: b ? b.height : 0, duracion: 0 };
  },
  async crearTrabajo(d) {
    pideSesion(); exigir(d.tipo);
    if (FALLA === 'cupo' || usados >= LIMITE) throw new ApiError('cupo', 'Llegaste al límite de hoy: ' + LIMITE + ' creaciones. Se reinicia mañana.', 429);
    if (FALLA === '501' || d.categoria === 'doodles') throw new ApiError('no_disponible', 'Esta categoría aún no está lista. Prueba con otra.', 501);
    if (FALLA === 'moderacion' || /(sangre|desnud|sexo|terror|cerdo|asesin|arete|pendiente)/i.test(d.texto || '')) throw new ApiError('moderacion', 'Esto no lo puedo crear. ¿Lo contamos de otra forma? Tu texto sigue aquí.', 422);
    if (d.tipo === 'animar' && !archivos.has(d.imagen_id)) throw new ApiError('invalido', 'Falta la imagen para animar.', 400);
    usados++; sessionStorage.setItem('pandora.sim.usados', String(usados));
    const j = { id: id('trb'), tipo: d.tipo, estado: 'en_fila', posicion: 2, progreso: 0, etapa: 'En cola', donde: 'nube', creado: new Date().toISOString(), caduca: MIN() };
    trabajos.set(j.id, j);
    correr(j, { ...d, fuente: d.tipo === 'animar' ? archivos.get(d.imagen_id).blob : null });
    return { id: j.id, posicion: 2 };
  },
  async crearVoz(d) { exigir('voz'); return rapido('voz', d.audio_id); },
  async crearRender() { exigir('editor'); return rapido('render', [...archivos.keys()].filter((k) => k.startsWith('arc')).pop()); },
  async trabajo(i) { const j = trabajos.get(i); if (!j) throw new ApiError('no_existe', 'Esa pieza ya no está (caduca a las 24 h).', 404); return { ...j }; },
  async mis() { return [...trabajos.values()].filter((j) => j.estado === 'listo' && ['video', 'imagen', 'animar'].includes(j.tipo)).reverse().map((j) => ({ ...j })); },
  async cancelar(i) { const j = trabajos.get(i); if (j && j.estado !== 'listo') { j.estado = 'error'; j.error = { error: 'cancelado', mensaje: 'Cancelaste este trabajo.' }; avisa(j); } },
  urlArchivo(i) { return import.meta.env.BASE_URL + 'api/archivo/' + i; },
  blobUrl(i) { const a = archivos.get(i); return a ? a.url : null; },
  seguir(i, onCambio) {
    const l = oyentes.get(i) || new Set(); oyentes.set(i, l); l.add(onCambio);
    const j = trabajos.get(i); if (j) setTimeout(() => onCambio({ ...j }), 0);
    return () => l.delete(onCambio);
  },
};

// Voz y render simulados: terminan rápido y devuelven el último archivo disponible.
async function rapido(tipo, archivoId) {
  pideSesion();
  const j = { id: id(tipo), tipo, estado: 'en_fila', posicion: 1, progreso: 0, etapa: 'En cola', donde: 'nube', creado: new Date().toISOString(), caduca: MIN() };
  trabajos.set(j.id, j);
  (async () => {
    await ES(1); j.estado = 'creando'; j.posicion = 0; j.progreso = 0.4; j.etapa = tipo === 'voz' ? 'Aplicando el efecto' : 'Armando el video final'; avisa(j);
    await ES(1.6); const a = archivos.get(archivoId);
    if (!a) { j.estado = 'error'; j.error = { error: 'no_existe', mensaje: 'No encontré el archivo de ejemplo.' }; avisa(j); return; }
    j.resultado = { archivo_id: archivoId, url: a.url, mime: a.mime, ancho: 360, alto: 640 }; j.estado = 'listo'; j.progreso = 1; j.etapa = 'Lista'; avisa(j);
  })();
  return { id: j.id, posicion: 1 };
}
