// Modelo del proyecto del editor. Todo es puro e inmutable (cada operación devuelve un proyecto nuevo) para que
// deshacer/rehacer sea una pila de proyectos. El JSON es EXACTAMENTE el tipo `Proyecto` de docs/CONTRATO_API.md.
import { FILTRO_IDS } from './filtros.js';

export const FORMATOS = {
  '9:16': { ancho: 1080, alto: 1920, nombre: 'Vertical', uso: 'Reels, TikTok, estados' },
  '1:1': { ancho: 1080, alto: 1080, nombre: 'Cuadrado', uso: 'Publicaciones' },
  '16:9': { ancho: 1920, alto: 1080, nombre: 'Horizontal', uso: 'Pantalla ancha, YouTube' },
};
export const ESTILOS = { limpio: 'Limpio', globo: 'Globo', titulo: 'Título' };
export const ANIMACIONES = { aparecer: 'Aparecer', subir: 'Subir', maquina: 'Máquina' };
export const TRANSICIONES = { fundido: 'Fundido', deslizar: 'Deslizar', zoom: 'Zoom' };
export const CLAVE_GUARDADO = 'pandora.editor.proyecto.v1';
export const MIN_CLIP = 0.3; // s mínimos de un clip en la línea de tiempo
export const MIN_ITEM = 0.3;
export const DUR_IMAGEN = 4; // s por omisión de una imagen fija

export const r3 = (x) => Math.round(x * 1000) / 1000;
export const acotar = (x, a, b) => Math.min(b, Math.max(a, x));
export const durClip = (c) => (c.hasta - c.desde) / c.velocidad;
export const finClip = (c) => c.en + durClip(c);

export function fmtTiempo(t) {
  t = Math.max(0, t);
  const m = Math.floor(t / 60), s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
export const fmtSeg = (s) => `${String(r3(s)).replace('.', ',')} s`;

/* ---------- Construcción ---------- */
export function clipNuevo(archivo_id, duracion = DUR_IMAGEN, desde = 0) {
  return { archivo_id, desde, hasta: r3(desde + duracion), en: 0, velocidad: 1, volumen: 1, encuadre: { x: 0.5, y: 0.5, zoom: 1 }, filtro: 'natural' };
}

/** clips: [{archivo_id, duracion?}] (duracion en s; imágenes fijas: 4 s por omisión). */
export function nuevoProyecto(formato = '9:16', clips = []) {
  return recalcular({
    version: 1, formato: FORMATOS[formato] ? formato : '9:16', duracion: 0,
    pistas: { clips: clips.map((c) => clipNuevo(c.archivo_id, c.duracion > 0 ? c.duracion : DUR_IMAGEN)), texto: [], stickers: [], voz: [], musica: [] },
  });
}

/** Reencadena los clips (sin huecos), fija la duración total y recorta lo que quede fuera. */
export function recalcular(p) {
  let t = 0;
  const clips = p.pistas.clips.map((c) => { const n = { ...c, en: r3(t) }; t += durClip(c); return n; });
  const dur = r3(t);
  const ajusta = (it) => {
    const en = Math.max(0, it.en);
    return it.hasta === undefined ? { ...it, en: r3(en) } : { ...it, en: r3(en), hasta: r3(Math.min(Math.max(it.hasta, en + 0.1), dur)) };
  };
  // se descarta lo que quedó fuera del video (o con menos de 0,1 s dentro)
  const vivo = (it) => it.en <= dur - 0.1 + 1e-9;
  const { texto, stickers, voz, musica } = p.pistas;
  return { ...p, duracion: dur, pistas: { clips, texto: texto.map(ajusta).filter(vivo), stickers: stickers.map(ajusta).filter(vivo), voz: voz.map(ajusta).filter(vivo), musica: musica.map(ajusta).filter(vivo) } };
}

/* ---------- Consultas ---------- */
/** Índice del clip que se ve en el instante t (en el último instante, el último clip). */
export function indiceClipEn(p, t) {
  const cs = p.pistas.clips;
  for (let i = 0; i < cs.length; i++) if (t < finClip(cs[i]) - 1e-9) return i;
  return cs.length ? cs.length - 1 : -1;
}
export function puedeDividir(p, t) {
  const i = indiceClipEn(p, t);
  if (i < 0) return false;
  const c = p.pistas.clips[i];
  return t - c.en >= 0.2 && finClip(c) - t >= 0.2;
}

/* ---------- Operaciones sobre clips ---------- */
const mapClip = (p, i, f) => recalcular({ ...p, pistas: { ...p.pistas, clips: p.pistas.clips.map((c, k) => (k === i ? f(c) : c)) } });
const lerp = (a, b, k) => ({ x: r3(a.x + (b.x - a.x) * k), y: r3(a.y + (b.y - a.y) * k), zoom: r3(a.zoom + (b.zoom - a.zoom) * k) });

export function limpiarClip(c) {
  const e = c.encuadre || { x: 0.5, y: 0.5, zoom: 1 };
  const n = { ...c, velocidad: acotar(r3(c.velocidad), 0.5, 2), volumen: acotar(r3(c.volumen), 0, 1), encuadre: { x: acotar(r3(e.x), 0, 1), y: acotar(r3(e.y), 0, 1), zoom: acotar(r3(e.zoom), 1, 3) } };
  if (n.transicion_entrada) n.transicion_entrada = { ...n.transicion_entrada, duracion: acotar(r3(n.transicion_entrada.duracion), 0.2, 1.5) };
  return n;
}
/** Cambia campos de un clip (velocidad, volumen, filtro, encuadre, ken_burns, transicion_entrada…). */
export function cambiarClip(p, i, cambios) {
  return mapClip(p, i, (c) => {
    const n = { ...c, ...cambios };
    for (const k of Object.keys(n)) if (n[k] === undefined) delete n[k];
    return limpiarClip(n);
  });
}

/** Divide el clip que está bajo t. Si no se puede (menos de 0,2 s de cada lado) devuelve el mismo proyecto. */
export function dividir(p, t) {
  if (!puedeDividir(p, t)) return p;
  const i = indiceClipEn(p, t), c = p.pistas.clips[i];
  const local = t - c.en, fuente = r3(c.desde + local * c.velocidad), k = local / durClip(c);
  const a = { ...c, hasta: fuente }, b = { ...c, desde: fuente };
  delete b.transicion_entrada;
  if (c.ken_burns) { const m = lerp(c.ken_burns.de, c.ken_burns.a, k); a.ken_burns = { de: c.ken_burns.de, a: m }; b.ken_burns = { de: m, a: c.ken_burns.a }; }
  const clips = [...p.pistas.clips]; clips.splice(i, 1, a, b);
  return recalcular({ ...p, pistas: { ...p.pistas, clips } });
}

/** Mueve el borde de un clip en segundos de la FUENTE. lado: 'inicio'|'final'. `max` = duración del archivo (si se conoce). */
export function recortarClip(p, i, lado, valor, max = Infinity) {
  return mapClip(p, i, (c) => {
    const minFuente = MIN_CLIP * c.velocidad;
    if (lado === 'inicio') return { ...c, desde: r3(acotar(valor, 0, c.hasta - minFuente)) };
    return { ...c, hasta: r3(acotar(valor, c.desde + minFuente, max)) };
  });
}

export function moverClip(p, i, j) {
  const cs = [...p.pistas.clips];
  if (i === j || i < 0 || j < 0 || i >= cs.length || j >= cs.length) return p;
  const [c] = cs.splice(i, 1); cs.splice(j, 0, c);
  return recalcular({ ...p, pistas: { ...p.pistas, clips: cs } });
}
export function duplicarClip(p, i) {
  const cs = [...p.pistas.clips], c = cs[i]; if (!c) return p;
  const d = { ...c }; delete d.transicion_entrada;
  cs.splice(i + 1, 0, d);
  return recalcular({ ...p, pistas: { ...p.pistas, clips: cs } });
}
export function agregarClip(p, archivo_id, duracion = DUR_IMAGEN) {
  return recalcular({ ...p, pistas: { ...p.pistas, clips: [...p.pistas.clips, clipNuevo(archivo_id, duracion)] } });
}
export function eliminarClip(p, i) {
  return recalcular({ ...p, pistas: { ...p.pistas, clips: p.pistas.clips.filter((_, k) => k !== i) } });
}
export function ponerFormato(p, formato) { return FORMATOS[formato] ? { ...p, formato } : p; }

/* ---------- Texto, stickers, voz y música ---------- */
export const TEXTO_BASE = { texto: 'Tu texto', tam: 72, x: 0.5, y: 0.8, estilo: 'limpio', animacion: 'aparecer' };
export function agregarItem(p, pista, item) {
  return recalcular({ ...p, pistas: { ...p.pistas, [pista]: [...p.pistas[pista], item] } });
}
export function agregarTexto(p, en, extra = {}) {
  return agregarItem(p, 'texto', { ...TEXTO_BASE, en: r3(en), hasta: r3(Math.min(p.duracion, en + 3)), ...extra });
}
export function agregarSticker(p, id, en) {
  const n = p.pistas.stickers.length % 4;
  return agregarItem(p, 'stickers', { id, en: r3(en), hasta: r3(Math.min(p.duracion, en + 3)), x: r3(0.5 + (n - 1.5) * 0.12), y: r3(0.4 + (n % 2) * 0.1), escala: 1, giro: 0 });
}
export function agregarVoz(p, archivo_id, en) { return agregarItem(p, 'voz', { archivo_id, en: r3(en), volumen: 1 }); }
export function agregarMusica(p, pista_id, en = 0) { return agregarItem(p, 'musica', { pista_id, en: r3(en), volumen: 0.6, fundido: 1 }); }

export function limpiarItem(pista, it) {
  const n = { ...it };
  if ('x' in n) { n.x = acotar(r3(n.x), 0, 1); n.y = acotar(r3(n.y), 0, 1); }
  if ('volumen' in n) n.volumen = acotar(r3(n.volumen), 0, 1);
  if ('fundido' in n) n.fundido = acotar(r3(n.fundido), 0, 5);
  if ('escala' in n) n.escala = acotar(r3(n.escala), 0.3, 3);
  if ('giro' in n) n.giro = acotar(Math.round(n.giro), -180, 180);
  if ('tam' in n) n.tam = acotar(Math.round(n.tam), 24, 200);
  return n;
}
export function cambiarItem(p, pista, i, cambios) {
  return recalcular({ ...p, pistas: { ...p.pistas, [pista]: p.pistas[pista].map((it, k) => (k === i ? limpiarItem(pista, { ...it, ...cambios }) : it)) } });
}
/** Mueve un ítem a un nuevo inicio conservando su duración. */
export function moverItem(p, pista, i, en) {
  const it = p.pistas[pista][i]; if (!it) return p;
  if (it.hasta === undefined) return cambiarItem(p, pista, i, { en: Math.max(0, en) });
  const d = it.hasta - it.en, e = acotar(en, 0, Math.max(0, p.duracion - d));
  return cambiarItem(p, pista, i, { en: e, hasta: e + d });
}
export function eliminarItem(p, pista, i) {
  return recalcular({ ...p, pistas: { ...p.pistas, [pista]: p.pistas[pista].filter((_, k) => k !== i) } });
}

/* ---------- Geometría compartida (vista previa y exportación) ---------- */
/** Ventana visible de la fuente (fracciones 0..1 de la fuente) para un encuadre {x,y,zoom}.
 *  x,y = centro de la ventana en la fuente; zoom 1 = «cubrir» el cuadro; fa/fo = aspecto (ancho/alto) de la fuente y de la salida. */
export function ventana(enc, fa, fo) {
  const w1 = fo < fa ? fo / fa : 1, h1 = fo < fa ? 1 : fa / fo, z = acotar(enc.zoom, 1, 3);
  const w = w1 / z, h = h1 / z, cx = acotar(enc.x, w / 2, 1 - w / 2), cy = acotar(enc.y, h / 2, 1 - h / 2);
  return { sx: cx - w / 2, sy: cy - h / 2, sw: w, sh: h, cx, cy, w1, h1, z };
}
/** CSS equivalente para un elemento con object-fit:fill dentro del cuadro. */
export function cssEncuadre(enc, fa, fo) {
  const v = ventana(enc, fa, fo);
  return { width: `${100 / v.w1}%`, height: `${100 / v.h1}%`, left: `${(100 - 100 / v.w1) / 2}%`, top: `${(100 - 100 / v.h1) / 2}%`, transform: `translate(${-v.z * (v.cx - 0.5) * 100}%,${-v.z * (v.cy - 0.5) * 100}%) scale(${v.z})` };
}
export const encuadreEn = (c, t) => {
  if (!c.ken_burns) return c.encuadre;
  const k = acotar((t - c.en) / Math.max(0.001, durClip(c)), 0, 1), e = k * k * (3 - 2 * k);
  return lerp(c.ken_burns.de, c.ken_burns.a, e);
};
export const KEN_BURNS = {
  ninguno: { nombre: 'Ninguno' },
  acercar: { nombre: 'Acercar', de: { x: 0.5, y: 0.5, zoom: 1 }, a: { x: 0.5, y: 0.5, zoom: 1.3 } },
  alejar: { nombre: 'Alejar', de: { x: 0.5, y: 0.5, zoom: 1.3 }, a: { x: 0.5, y: 0.5, zoom: 1 } },
  izquierda: { nombre: 'Hacia la derecha', de: { x: 0.3, y: 0.5, zoom: 1.4 }, a: { x: 0.7, y: 0.5, zoom: 1.4 } },
  derecha: { nombre: 'Hacia la izquierda', de: { x: 0.7, y: 0.5, zoom: 1.4 }, a: { x: 0.3, y: 0.5, zoom: 1.4 } },
};
const suave = (k) => 1 - Math.pow(1 - acotar(k, 0, 1), 3);
/** Transición de entrada: avance k 0..1 → {op, dx (fracción del ancho), esc}. Fundido y zoom parten de negro. */
export function estadoTransicion(tipo, k) {
  const e = suave(k);
  if (tipo === 'fundido') return { op: e, dx: 0, esc: 1 };
  if (tipo === 'deslizar') return { op: 1, dx: 1 - e, esc: 1 };
  return { op: e, dx: 0, esc: 1.25 - 0.25 * e }; // zoom
}
/** Animación de entrada del texto: tl = segundos desde que aparece. → {op, dy (px a 1080), chars (0..1)} */
export function estadoTexto(anim, tl, dur) {
  if (anim === 'maquina') return { op: 1, dy: 0, chars: acotar(tl / Math.min(1.8, Math.max(0.4, dur * 0.6)), 0, 1) };
  if (anim === 'subir') return { op: acotar(tl / 0.4, 0, 1), dy: 44 * (1 - suave(tl / 0.5)), chars: 1 };
  return { op: acotar(tl / 0.35, 0, 1), dy: 0, chars: 1 };
}
/** Volumen de la música en t (fundido de entrada y de salida de `fundido` segundos). */
export function volumenMusica(m, t, durProyecto, durPista) {
  const fin = Math.min(durProyecto, m.en + (durPista || Infinity));
  let g = m.volumen;
  if (m.fundido > 0) g *= Math.min(acotar((t - m.en) / m.fundido, 0, 1), acotar((fin - t) / m.fundido, 0, 1));
  return g;
}

/* ---------- Validación contra docs/CONTRATO_API.md ---------- */
const esNum = (x) => typeof x === 'number' && Number.isFinite(x);
const en01 = (x) => esNum(x) && x >= 0 && x <= 1;
const solo = (o, ks, ctx, e) => { for (const k of Object.keys(o)) if (!ks.includes(k)) e.push(`${ctx}: campo desconocido «${k}»`); };
const encOk = (o, ctx, e) => { if (!o || !en01(o.x) || !en01(o.y) || !esNum(o.zoom) || o.zoom < 1 || o.zoom > 3) e.push(`${ctx}: encuadre inválido`); };

/** → {ok, errores[]}. `medios` (opcional) comprueba que existan los archivos y que el recorte quepa en ellos. */
export function validarProyecto(p, medios) {
  const e = [];
  if (!p || typeof p !== 'object') return { ok: false, errores: ['El proyecto no es un objeto'] };
  solo(p, ['version', 'formato', 'duracion', 'pistas'], 'proyecto', e);
  if (p.version !== 1) e.push('version debe ser 1');
  if (!FORMATOS[p.formato]) e.push('formato debe ser 9:16, 1:1 o 16:9');
  if (!esNum(p.duracion) || p.duracion < 0) e.push('duracion inválida');
  const pi = p.pistas;
  if (!pi || typeof pi !== 'object') { e.push('faltan las pistas'); return { ok: false, errores: e }; }
  solo(pi, ['clips', 'texto', 'stickers', 'voz', 'musica'], 'pistas', e);
  for (const k of ['clips', 'texto', 'stickers', 'voz', 'musica']) if (!Array.isArray(pi[k])) e.push(`pistas.${k} debe ser una lista`);
  if (e.length) return { ok: false, errores: e };
  let t = 0;
  pi.clips.forEach((c, i) => {
    const x = `clip ${i + 1}`;
    solo(c, ['archivo_id', 'desde', 'hasta', 'en', 'velocidad', 'volumen', 'encuadre', 'filtro', 'ken_burns', 'transicion_entrada'], x, e);
    if (typeof c.archivo_id !== 'string' || !c.archivo_id) e.push(`${x}: falta archivo_id`);
    if (!esNum(c.desde) || !esNum(c.hasta) || c.desde < 0 || c.hasta <= c.desde) e.push(`${x}: desde/hasta inválidos`);
    if (!esNum(c.velocidad) || c.velocidad < 0.5 || c.velocidad > 2) e.push(`${x}: velocidad fuera de 0,5–2`);
    if (!en01(c.volumen)) e.push(`${x}: volumen fuera de 0–1`);
    encOk(c.encuadre, x, e);
    if (!FILTRO_IDS.includes(c.filtro)) e.push(`${x}: filtro desconocido`);
    if (c.ken_burns) { encOk(c.ken_burns.de, `${x} (ken burns de)`, e); encOk(c.ken_burns.a, `${x} (ken burns a)`, e); }
    if (c.transicion_entrada && (!TRANSICIONES[c.transicion_entrada.tipo] || !(c.transicion_entrada.duracion > 0))) e.push(`${x}: transición inválida`);
    if (esNum(c.desde) && esNum(c.hasta) && esNum(c.velocidad)) { if (!esNum(c.en) || Math.abs(c.en - t) > 0.01) e.push(`${x}: «en» no sigue al clip anterior`); t += durClip(c); }
    const m = medios && medios[c.archivo_id];
    if (medios && !m) e.push(`${x}: el archivo ya no está disponible`);
    else if (m && m.duracion && c.hasta > m.duracion + 0.05 && /^video/.test(m.mime || '')) e.push(`${x}: el recorte pasa del final del archivo`);
  });
  if (esNum(p.duracion) && Math.abs(p.duracion - t) > 0.01) e.push('duracion no coincide con la suma de los clips');
  const D = p.duracion;
  pi.texto.forEach((o, i) => {
    const x = `texto ${i + 1}`;
    solo(o, ['texto', 'en', 'hasta', 'x', 'y', 'tam', 'estilo', 'animacion'], x, e);
    if (typeof o.texto !== 'string' || !o.texto.trim()) e.push(`${x}: está vacío`);
    if (!esNum(o.en) || !esNum(o.hasta) || o.en < 0 || o.hasta <= o.en || o.hasta > D + 0.01) e.push(`${x}: tiempos inválidos`);
    if (!en01(o.x) || !en01(o.y)) e.push(`${x}: posición fuera de 0–1`);
    if (!esNum(o.tam) || o.tam <= 0) e.push(`${x}: tamaño inválido`);
    if (!ESTILOS[o.estilo]) e.push(`${x}: estilo desconocido`);
    if (!ANIMACIONES[o.animacion]) e.push(`${x}: animación desconocida`);
  });
  pi.stickers.forEach((o, i) => {
    const x = `sticker ${i + 1}`;
    solo(o, ['id', 'en', 'hasta', 'x', 'y', 'escala', 'giro'], x, e);
    if (typeof o.id !== 'string' || !o.id) e.push(`${x}: falta id`);
    if (!esNum(o.en) || !esNum(o.hasta) || o.en < 0 || o.hasta <= o.en || o.hasta > D + 0.01) e.push(`${x}: tiempos inválidos`);
    if (!en01(o.x) || !en01(o.y) || !(o.escala > 0) || !esNum(o.giro)) e.push(`${x}: posición, escala o giro inválidos`);
  });
  pi.voz.forEach((o, i) => {
    solo(o, ['archivo_id', 'en', 'volumen'], `voz ${i + 1}`, e);
    if (typeof o.archivo_id !== 'string' || !o.archivo_id || !esNum(o.en) || o.en < 0 || !en01(o.volumen)) e.push(`voz ${i + 1}: inválida`);
    if (medios && !medios[o.archivo_id]) e.push(`voz ${i + 1}: el audio ya no está disponible`);
  });
  pi.musica.forEach((o, i) => {
    solo(o, ['pista_id', 'en', 'volumen', 'fundido'], `música ${i + 1}`, e);
    if (typeof o.pista_id !== 'string' || !o.pista_id || !esNum(o.en) || o.en < 0 || !en01(o.volumen) || !esNum(o.fundido) || o.fundido < 0) e.push(`música ${i + 1}: inválida`);
  });
  return { ok: e.length === 0, errores: e };
}

/* ---------- Historial (deshacer / rehacer) ---------- */
export const crearHistorial = (inicial) => ({ pasado: [], presente: inicial, futuro: [], clave: null, t: 0 });
/** `clave` fusiona ediciones continuas (p. ej. arrastrar un deslizador) en un solo paso si ocurren con menos de 900 ms. */
export function empujar(h, nuevo, clave = null, ahora = Date.now()) {
  if (nuevo === h.presente) return h;
  if (clave && clave === h.clave && ahora - h.t < 900) return { ...h, presente: nuevo, futuro: [], t: ahora };
  return { pasado: [...h.pasado, h.presente].slice(-100), presente: nuevo, futuro: [], clave, t: ahora };
}
export const deshacer = (h) => (h.pasado.length ? { pasado: h.pasado.slice(0, -1), presente: h.pasado[h.pasado.length - 1], futuro: [h.presente, ...h.futuro], clave: null, t: 0 } : h);
export const rehacer = (h) => (h.futuro.length ? { pasado: [...h.pasado, h.presente], presente: h.futuro[0], futuro: h.futuro.slice(1), clave: null, t: 0 } : h);

/* ---------- Guardado local ---------- */
export function guardarProyecto(p, almacen = globalThis.localStorage) {
  try { almacen.setItem(CLAVE_GUARDADO, JSON.stringify(p)); return true; } catch { return false; }
}
export function recuperarProyecto(almacen = globalThis.localStorage) {
  try { const p = JSON.parse(almacen.getItem(CLAVE_GUARDADO)); return p && validarProyecto(p).ok ? p : null; } catch { return null; }
}
export function borrarProyecto(almacen = globalThis.localStorage) { try { almacen.removeItem(CLAVE_GUARDADO); } catch {} }
