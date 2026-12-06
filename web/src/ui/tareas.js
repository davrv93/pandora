// Tareas en curso: la creación vive aquí (no en la pantalla) para poder «seguir en segundo plano» y retomar tras recargar.
import { api } from '../api/index.js';
import { get, set, ideas } from '../estado.js';
import { registrar } from './eta.js';

let parar = null, tituloBase = null;

export function seguirTarea(id) {
  if (parar) parar();
  const S = get();
  const meta = S.tarea && S.tarea.id === id ? S.tarea : { id, ...(ideas.leer(id) || { tipo: 'video', texto: '' }), inicio: Date.now() };
  set({ tarea: { ...meta, trabajo: meta.trabajo || null } });
  parar = api.seguir(id, (t) => {
    const prev = get().tarea;
    if (!prev || prev.id !== id) return;
    const era = prev.trabajo && prev.trabajo.estado;
    set({ tarea: { ...prev, trabajo: t } });
    if (t.estado === 'listo' && era !== 'listo') {
      registrar(prev.tipo, (Date.now() - prev.inicio) / 1000);
      aviso();
    }
  }, (e) => { const prev = get().tarea; if (prev && prev.id === id) set({ tarea: { ...prev, trabajo: { ...(prev.trabajo || {}), estado: 'error', error: { error: e.codigo, mensaje: e.mensaje } } } }); });
}

export async function iniciarTrabajo({ tipo, categoria, texto, imagen_id, formato }) {
  const body = { tipo, categoria: categoria || 'paisaje', texto: texto || '', formato };
  if (imagen_id) body.imagen_id = imagen_id;
  const r = await api.crearTrabajo(body);
  ideas.guardar(r.id, { tipo, categoria, texto, formato, imagen_id });
  set({ tarea: { id: r.id, tipo, categoria, texto, formato, imagen_id, inicio: Date.now(), trabajo: { id: r.id, tipo, estado: 'en_fila', posicion: r.posicion, progreso: 0, etapa: 'En cola', donde: 'nube' } } });
  seguirTarea(r.id);
  yo();
  return r.id;
}
export async function cancelarTarea() {
  const t = get().tarea; if (!t) return;
  if (parar) parar(); parar = null;
  api.cancelar(t.id);
  set({ tarea: null });
}
export function olvidarTarea() { if (parar) parar(); parar = null; set({ tarea: null }); }

// Espera un trabajo corto (voz, render) y devuelve su Trabajo final. onCambio recibe cada actualización.
export function esperarTrabajo(id, onCambio) {
  return new Promise((ok, fallo) => {
    const stop = api.seguir(id, (t) => {
      onCambio && onCambio(t);
      if (t.estado === 'listo') { stop(); ok(t); }
      else if (t.estado === 'error') { stop(); fallo(Object.assign(new Error(t.error ? t.error.mensaje : 'Falló'), { mensaje: t.error ? t.error.mensaje : 'No se pudo completar.' })); }
    }, (e) => fallo(e));
  });
}

export async function yo() {
  try { const r = await api.yo(); set({ yo: r, sinSesion: null }); return r; }
  catch (e) { if (e.codigo === 'sin_sesion') set({ sinSesion: { entrar: e.entrar || '/?next=%2Fpandora%2F' } }); return null; }
}

// Cuando termina con la pestaña oculta: un punto en el título y una vibración corta (sin notificaciones push en v1).
function aviso() {
  if (document.hidden) {
    tituloBase = tituloBase || document.title; document.title = '• ' + tituloBase;
    try { navigator.vibrate && navigator.vibrate(120); } catch { /* sin permiso */ }
    const q = () => { if (!document.hidden) { document.title = tituloBase; document.removeEventListener('visibilitychange', q); } };
    document.addEventListener('visibilitychange', q);
  }
}
