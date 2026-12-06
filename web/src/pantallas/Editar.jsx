// Editar: monta el Editor del agente «editor» (trae su propio encabezado con volver, deshacer, rehacer y Listo).
// El shell construye el Proyecto (docs/CONTRATO_API.md) desde la pieza, los `medios` (archivo_id → {url, mime, ancho, alto, duracion})
// y recibe onExportar({modo:'nube'|'equipo', proyecto, blob?}): con blob el MP4 ya está armado en el equipo; sin él, se manda a /render.
import { useEffect, useMemo, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { Pantalla, ruta } from '../ui/Pantalla.jsx';
import { ModuloV, MimeV } from '../ui/modulos.jsx';
import { get, set, ls, useStore } from '../estado.js';
import { useTrabajo, formatoDe } from './Resultado.jsx';
import { api } from '../api/index.js';
import { abierta, verBloqueo } from '../ui/curso.js';
import { PanelBloqueado } from '../ui/HojaBloqueo.jsx';

const DUR_IMAGEN = 4;
export function proyectoDe(t) {
  const r = t.resultado, d = r.mime.startsWith('video') ? (r.duracion || 5) : DUR_IMAGEN;
  return { version: 1, formato: formatoDe(r.ancho, r.alto), duracion: d, pistas: {
    clips: [{ archivo_id: r.archivo_id, desde: 0, hasta: d, en: 0, velocidad: 1, volumen: 1, encuadre: { x: 0.5, y: 0.5, zoom: 1 }, filtro: 'natural' }],
    texto: [], stickers: [], voz: [], musica: [] } };
}
export const proyectoGuardado = (id) => get().proyectos[id] || ls.get('proy.' + id, null);
export function guardarProyecto(id, p) { set({ proyectos: { ...get().proyectos, [id]: p } }); ls.set('proy.' + id, p); }
export const mediosDe = (t, voces) => {
  const r = t.resultado, m = { [r.archivo_id]: { url: r.url, mime: r.mime, ancho: r.ancho, alto: r.alto, duracion: r.duracion || 0 } };
  Object.entries(voces || {}).forEach(([k, v]) => { m[k] = v; });
  return m;
};

export default function Editar({ id }) {
  const S = useStore(), { route } = useLocation(), [t, err] = useTrabajo(id), [p, setP] = useState(() => proyectoGuardado(id));
  useEffect(() => { if (!p && t && t.resultado) setP(proyectoDe(t)); }, [t && t.resultado && t.resultado.archivo_id]);
  // Catálogo de música del servidor (GET /musica): entra a `medios` con rol 'musica' para que el editor lo ofrezca.
  const [musica, setMusica] = useState({});
  useEffect(() => {
    if (!api.musica) return;
    api.musica().then((l) => setMusica(Object.fromEntries((l || []).map((m) => [m.id, { url: m.url, mime: m.mime, duracion: m.duracion, nombre: m.nombre, rol: 'musica' }]))))
      .catch(() => {});
  }, []);
  const medios = useMemo(() => (t && t.resultado ? { ...musica, ...mediosDe(t, S.voces) } : {}), [t && t.resultado && t.resultado.archivo_id, S.voces, musica]);
  const cambio = (nuevo) => guardarProyecto(id, nuevo);
  const exportar = (r) => {
    guardarProyecto(id, r.proyecto);
    set({ exportado: { id, blob: r.blob || null } });
    route(ruta('publicar/' + id));
  };
  if (!abierta('editor')) return <Pantalla titulo="Editar" atras={ruta('resultado/' + id)}><PanelBloqueado f="editor" /></Pantalla>;
  if (err) return <Pantalla titulo="Editar" atras={ruta('')}><div class="centrado"><MimeV estado="confundida" tam={72} /><h1 class="titulo">Esa pieza ya no está</h1><p class="sub-t">{err.mensaje}</p></div></Pantalla>;
  return (
    <Pantalla sinEncabezado clase="ancha editor">
      {p && t && t.resultado
        ? <ModuloV k="editor" proyecto={p} medios={medios} donde={S.modo} onCambio={cambio} onExportar={exportar}
            onVolver={() => route(ruta('resultado/' + id))} onGrabarVoz={() => (abierta('voz') ? route(ruta('voz/' + id)) : verBloqueo('voz'))} />
        : <p class="vacio" role="status" style={{ paddingTop: '24px' }}>Preparando el editor…</p>}
    </Pantalla>
  );
}
