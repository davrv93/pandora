// Ruta del curso en el front (GET /curso, docs/CONTRATO_API.md «Ruta del curso»).
// El candado de la interfaz es solo aviso: quien decide es la API (403 «bloqueada»). Sin curso o sin respuesta, todo queda abierto.
import { api } from '../api/index.js';
import { get, set, ls } from '../estado.js';

let ultimo = 0, pidiendo = null;

export function cargarCurso(forzar = false) {
  if (!api.curso) return Promise.resolve(null);
  if (pidiendo) return pidiendo;
  if (!forzar && Date.now() - ultimo < 20000 && get().curso) return Promise.resolve(get().curso);
  pidiendo = api.curso().then((c) => { ultimo = Date.now(); set({ curso: c }); return c; }).catch(() => null).finally(() => { pidiendo = null; });
  return pidiendo;
}

// Si el instructor abre una clase durante la sesión, se ve al volver a la pestaña (sin recargar).
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden) cargarCurso(); });

const activo = (c) => !!(c && c.activa);
export const abierta = (f) => { const c = get().curso; return !activo(c) || !c.funciones[f] || c.funciones[f].abierta !== false; };
export const claseDe = (f) => { const c = get().curso, i = activo(c) && c.funciones[f]; return i && i.clase ? c.clases.find((x) => x.n === i.clase) || null : null; };
export const nombreDe = (f) => { const c = get().curso; return (c && c.funciones && c.funciones[f] && c.funciones[f].nombre) || f; };

// «dom 13 dic» y «3:00 p. m.» en hora de Lima, sin librerías.
export function fechaCorta(iso) {
  if (!iso) return '';
  try { return new Date(iso).toLocaleDateString('es-PE', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'America/Lima' }).replace(/[.,]/g, ''); }
  catch { return ''; }
}
export function horaCorta(iso) {
  if (!iso) return '';
  try { return new Date(iso).toLocaleTimeString('es-PE', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'America/Lima' }).replace(/\s+/g, ' '); }
  catch { return ''; }
}

// Texto corto para una fila o un botón con candado: «Se abre en la Clase 2 · dom 13 dic».
export function cuandoAbre(f) {
  const c = claseDe(f);
  if (!c) return 'Todavía no está abierta';
  return 'Se abre en la Clase ' + c.n + (c.fecha ? ' · ' + fechaCorta(c.fecha) : '');
}

// Abre la hoja que explica el candado (no es un error: es lo que viene).
export const verBloqueo = (f) => set({ bloqueo: f });

// Un 403 «bloqueada» de la API: actualiza la ruta (pudo cerrarse una clase) y muestra la hoja.
export function siBloqueada(e) {
  if (!e || e.codigo !== 'bloqueada') return false;
  cargarCurso(true).then(() => set({ bloqueo: e.funcion || 'video' }));
  return true;
}

// Ejercicio de una clase: el flujo real de crear (Describir) con la descripción ya escrita.
export function empezarEjercicio(clase) {
  const ej = clase.ejercicio;
  set({ tipo: ej.tipo || 'video', categoria: ej.categoria || 'paisaje', texto: ej.texto, formato: ej.formato || '9:16', ejercicio: clase.n });
}
export const ejercicioHecho = (n) => ls.get('ejercicio.' + n, null);
export const marcarEjercicio = (n, id) => ls.set('ejercicio.' + n, id);
