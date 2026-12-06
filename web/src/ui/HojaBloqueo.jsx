// Hoja «se abre en la Clase N» (mismo armazón que la hoja de modo: foco protegido, Escape y velo cierran).
// Un candado no es un error: dice qué viene y cuándo, con tono tranquilo.
import { useEffect, useRef, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { useStore, set } from '../estado.js';
import { Ic } from './Ic.jsx';
import { ruta } from './Pantalla.jsx';
import { claseDe, nombreDe } from './curso.js';
import { protegerFoco, focoGuardado } from './foco.js';
import './curso.css';

// Lleva al inicio y baja hasta la ruta del curso.
export function irARuta(route) {
  const el = document.getElementById('ruta');
  if (el && /\/pandora\/?$/.test(location.pathname)) { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  sessionStorage.setItem('pandora.verRuta', '1');
  route(ruta(''));
}

function textos(f) {
  const c = claseDe(f), nombre = nombreDe(f);
  if (!c) return { titulo: nombre + ' todavía no está abierta', cuando: 'Se abre más adelante en el curso.' };
  return {
    titulo: nombre + ' llega en la Clase ' + c.n,
    cuando: c.fecha_texto ? 'Se abre el ' + c.fecha_texto.replace(/\.?$/, '.') : 'La fecha se confirma en clase.',
  };
}

export function HojaBloqueo() {
  const S = useStore(), f = S.bloqueo, abierta = !!f, panel = useRef(null), { route } = useLocation();
  const [ultima, setUltima] = useState(f);           // mantiene el texto mientras la hoja se cierra
  useEffect(() => { if (f) setUltima(f); }, [f]);
  useEffect(() => { if (abierta) return protegerFoco(panel.current, cerrar, focoGuardado()); }, [abierta]);
  function cerrar() { set({ bloqueo: null }); }
  const g = f || ultima, t = g ? textos(g) : { titulo: '', cuando: '' };
  return (
    <div class={'hoja hoja-bloqueo' + (abierta ? ' abierta' : '')} role="dialog" aria-modal="true" aria-labelledby="hb-t" aria-describedby="hb-d" inert={abierta ? undefined : true}>
      <div class="velo" onClick={cerrar} />
      <div class="panel-hoja" ref={panel} tabIndex={-1}>
        <span class="candado-g" aria-hidden="true"><Ic n="candado" /></span>
        <h3 id="hb-t">{t.titulo}</h3>
        <p class="sub" id="hb-d">{t.cuando} Mientras tanto, sigue con lo que ya está abierto.</p>
        <button type="button" class="btn btn-pri" onClick={cerrar}>Entendido</button>
        <button type="button" class="btn btn-texto hb-ruta" onClick={() => { cerrar(); irARuta(route); }}><Ic n="ruta" t={18} />Ver la ruta del curso</button>
      </div>
    </div>
  );
}

// Para quien llega a una pantalla bloqueada por un enlace directo.
export function PanelBloqueado({ f }) {
  const { route } = useLocation(), t = textos(f);
  return (
    <div class="panel-bloq">
      <span class="candado-g" aria-hidden="true"><Ic n="candado" /></span>
      <h1 class="titulo">{t.titulo}</h1>
      <p class="sub-t">{t.cuando} Mientras tanto, sigue con lo que ya está abierto.</p>
      <button type="button" class="btn btn-sec" onClick={() => irARuta(route)}>Ver la ruta del curso</button>
    </div>
  );
}
