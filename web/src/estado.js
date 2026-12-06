// Estado global mínimo de Pandora (sin librerías). Lo que importa se guarda en localStorage con el prefijo «pandora.».
import { useState, useEffect } from 'preact/hooks';
import { recordarFoco } from './ui/foco.js';

export const ls = {
  get(k, d) { try { const v = localStorage.getItem('pandora.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('pandora.' + k, JSON.stringify(v)); } catch { /* sin espacio o modo privado */ } },
  del(k) { try { localStorage.removeItem('pandora.' + k); } catch { /* nada */ } },
};

const S = {
  modo: ls.get('modo', 'nube'),         // nube | mixto | equipo
  tema: ls.get('tema', 'auto'),         // auto | claro | oscuro
  anim: ls.get('anim', 'auto'),         // auto | reducidas | completas
  tipo: 'video',                        // video | imagen | animar
  categoria: null,
  texto: '',
  imagen: null,                         // { id, url, ancho, alto } (animar)
  formato: '9:16',
  tarea: null,                          // { id, tipo, categoria, texto, trabajo, inicio }
  yo: null,                             // { usuario, cupo }
  sinSesion: null,                      // { entrar }
  equipo: null,                         // resultado de ui/equipo.js
  hojaModo: false,
  proyectos: {},                        // id de trabajo -> Proyecto del editor
  voces: {},                            // archivo_id -> { url, mime, duracion, nombre } de las voces grabadas
  exportado: null,                      // { id, blob } cuando el editor armó el MP4 en el equipo
  aviso: null,                          // toast
  curso: null,                          // GET /curso: clases, funciones abiertas y mensaje final (ui/curso.js)
  bloqueo: null,                        // función bloqueada cuya hoja está abierta (ui/HojaBloqueo.jsx)
  ejercicio: null,                      // n de la clase cuyo ejercicio se está haciendo
};
const subs = new Set();

export const get = () => S;
export function set(parche) {
  if ((parche.hojaModo && !S.hojaModo) || (parche.bloqueo && !S.bloqueo)) recordarFoco();
  Object.assign(S, parche);
  if ('modo' in parche) ls.set('modo', S.modo);
  if ('tema' in parche) { ls.set('tema', S.tema); aplicarTema(); }
  if ('anim' in parche) { ls.set('anim', S.anim); document.documentElement.dataset.anim = S.anim; }
  if ('anim' in parche || 'equipo' in parche) window.dispatchEvent(new Event('pandora:movimiento'));
  subs.forEach((f) => f());
}
export function useStore() {
  const [, r] = useState(0);
  useEffect(() => { const f = () => r((n) => n + 1); subs.add(f); return () => subs.delete(f); }, []);
  return S;
}

export function aplicarTema() {
  const r = document.documentElement;
  if (S.tema === 'auto') r.removeAttribute('data-tema'); else r.setAttribute('data-tema', S.tema);
  const oscuro = S.tema === 'oscuro' || (S.tema === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelectorAll('meta[name=theme-color]').forEach((m) => { if (!m.media) m.remove(); });
  const m = document.createElement('meta'); m.name = 'theme-color'; m.content = oscuro ? '#13112A' : '#F6F4FB';
  document.head.appendChild(m);
}

export function avisar(texto, tipo = 'info') { set({ aviso: { texto, tipo, n: Date.now() } }); }

/* Las ideas no viajan en el Trabajo del contrato; las guardamos aquí para poder retomar tras recargar. */
export const ideas = {
  guardar(id, d) { const m = ls.get('ideas', {}); m[id] = d; const ks = Object.keys(m); if (ks.length > 40) delete m[ks[0]]; ls.set('ideas', m); },
  leer(id) { return ls.get('ideas', {})[id] || null; },
};
