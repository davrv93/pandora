// Voz: monta el componente del agente «voz». Contrato: <Voz onListo({blob, preset, duracion, local?}) modo={…}>{Mime}</Voz>.
// Nube: el shell sube el audio (/subir) y pide el efecto (/voz). Mixto o equipo: el blob ya viene con el efecto aplicado (local:true),
// solo se sube para que el render de respaldo en la nube lo encuentre. Luego agrega la pista al proyecto y vuelve al editor.
import { useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { Pantalla, ruta } from '../ui/Pantalla.jsx';
import { ModuloV, MimeV } from '../ui/modulos.jsx';
import { api } from '../api/index.js';
import { set, get, useStore, avisar } from '../estado.js';
import { useTrabajo } from './Resultado.jsx';
import { proyectoDe, proyectoGuardado, guardarProyecto } from './Editar.jsx';
import { esperarTrabajo } from '../ui/tareas.js';
import { abierta, siBloqueada } from '../ui/curso.js';
import { PanelBloqueado } from '../ui/HojaBloqueo.jsx';

export default function VozPantalla({ id }) {
  const S = useStore(), { route } = useLocation(), [t] = useTrabajo(id), [msg, setMsg] = useState('');
  async function listo({ blob, preset, duracion, local }) {
    try {
      setMsg('Subiendo tu voz…');
      const ext = /wav/.test(blob.type) ? 'wav' : /mp4/.test(blob.type) ? 'm4a' : /ogg/.test(blob.type) ? 'ogg' : 'webm';
      const sub = await api.subir(new File([blob], 'voz.' + ext, { type: blob.type || 'audio/webm' }));
      let aid = sub.id, url = URL.createObjectURL(blob), mime = blob.type || 'audio/webm';
      if (!local && preset && preset !== 'natural') {
        setMsg('Aplicando el efecto en la nube…');
        const j = await api.crearVoz({ audio_id: sub.id, preset }), fin = await esperarTrabajo(j.id);
        aid = fin.resultado.archivo_id; url = fin.resultado.url; mime = fin.resultado.mime || mime;
      }
      set({ voces: { ...get().voces, [aid]: { url, mime, duracion, nombre: 'Mi voz' } } });
      const base = proyectoGuardado(id) || (t && t.resultado ? proyectoDe(t) : null);
      if (base) guardarProyecto(id, { ...base, pistas: { ...base.pistas, voz: [...base.pistas.voz, { archivo_id: aid, en: 0, volumen: 1 }] } });
      avisar('Listo. La voz quedó en tu video.');
      route(ruta('editar/' + id));
    } catch (e) {
      setMsg('');
      if (e.codigo === 'sin_sesion') set({ sinSesion: { entrar: e.entrar || '/?next=%2Fpandora%2F' } });
      siBloqueada(e);
      throw e;
    }
  }
  if (!abierta('voz')) return <Pantalla titulo="Voz" atras={ruta('resultado/' + id)}><PanelBloqueado f="voz" /></Pantalla>;
  return (
    <Pantalla titulo="Voz" atras={ruta('resultado/' + id)} clase="ancha editor">
      {msg ? <p class="banner" role="status">{msg}</p> : null}
      <ModuloV k="voz" modo={S.modo} onListo={listo}><MimeV estado="escuchando" tam={72} /></ModuloV>
    </Pantalla>
  );
}
