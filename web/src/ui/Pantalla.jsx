// Marco común de todas las pantallas (UX §3): encabezado de 56 px, contenido que se desplaza y zona inferior con el botón primario.
import { useEffect, useRef } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { Ic } from './Ic.jsx';
import { useStore, set } from '../estado.js';
import { modoPorId } from './textos.js';
import { rangoTxt } from './eta.js';

const BASE = import.meta.env.BASE_URL;
export const ruta = (p = '') => BASE + p.replace(/^\//, '');

export function ChipModo() {
  const S = useStore(), m = modoPorId(S.modo);
  return (
    <button type="button" class="modo" aria-haspopup="dialog" aria-label={'Dónde se procesa: ' + m.titulo} onClick={() => set({ hojaModo: true })}>
      {m.chip}<Ic n="caret" t={16} />
    </button>
  );
}
export function Pasos({ n }) {
  const nom = ['elige', 'describe', 'crea'];
  return (
    <span class="pasos" role="img" aria-label={`Paso ${n} de 3: ${nom[n - 1]}`}>
      {[1, 2, 3].map((i) => <i key={i} class={i < n ? 'hecho' : i === n ? 'act' : ''} />)}
    </span>
  );
}

function Pildora() {
  const S = useStore(), { route, path } = useLocation(), t = S.tarea, tr = t && t.trabajo;
  const listo = tr && tr.estado === 'listo', err = tr && tr.estado === 'error';
  const enFlujo = /\/(espera|resultado|editar|voz|publicar)\//.test(path);
  if (!t || enFlujo || ((listo || err) && !/\/pandora\/(mis)?$/.test(path))) return null;
  const txt = listo ? 'Tu pieza está lista' : err ? 'No se pudo crear' : 'Creando · ' + rangoTxt(t.tipo);
  return (
    <button type="button" class={'pildora' + (listo ? ' lista' : err ? ' err' : '')} onClick={() => route(ruta(listo ? 'resultado/' + t.id : 'espera/' + t.id))}>
      <span class="punto" aria-hidden="true" />{txt}
    </button>
  );
}

export function Pantalla({ titulo, tituloPrincipal = false, atras, pasos, chip = true, accion, izq, izqSoloAncho, pie, clase = '', encabezado, sinEncabezado, children }) {
  const { route } = useLocation(), ref = useRef(null);
  useEffect(() => { if (ref.current) ref.current.focus({ preventScroll: true }); }, []);
  return (
    <div class={'pantalla ' + clase + (izq ? ' con-izq' : '')}>
      {sinEncabezado ? null : <header class="encabezado">
        {encabezado || (
          <>
            {atras ? <button type="button" class="atras" aria-label="Volver" onClick={() => (atras === true ? history.back() : route(atras))}><Ic n="atras" /></button> : <span class="marca-esp" />}
            {typeof titulo === 'string' ? (tituloPrincipal ? <h1 class="cab-titulo">{titulo}</h1> : <p class="cab-titulo">{titulo}</p>) : titulo}
            {pasos ? <Pasos n={pasos} /> : null}
            {accion}
            {chip ? <ChipModo /> : null}
          </>
        )}
      </header>}
      <Pildora />
      <main class={'contenido' + (izq ? ' dos' : '')} ref={ref} tabIndex={-1}>
        {izq ? <div class={'izq' + (izqSoloAncho ? ' solo-ancho' : '')}>{izq}</div> : null}
        <div class="der">{children}</div>
      </main>
      {pie ? <div class="pie">{pie}</div> : null}
    </div>
  );
}
