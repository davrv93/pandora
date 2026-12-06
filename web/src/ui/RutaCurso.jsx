// Ruta del curso en Inicio: el ejercicio de la clase abierta y la lista de clases con lo que abre cada una.
// Las clases cerradas se ven (motivan), con candado y tono apagado; el último paso dice que al final Pandora es tuya.
import { useLocation } from 'preact-iso';
import { Ic } from './Ic.jsx';
import { ruta } from './Pantalla.jsx';
import { abierta, empezarEjercicio, ejercicioHecho, fechaCorta, horaCorta, nombreDe } from './curso.js';

// El ejercicio de la última clase abierta que tenga uno.
export function TarjetaEjercicio({ curso }) {
  const { route } = useLocation();
  const c = [...curso.clases].reverse().find((x) => x.abierta && x.ejercicio && abierta(x.ejercicio.tipo || 'video'));
  if (!c) return null;
  const ej = c.ejercicio, hecho = ejercicioHecho(c.n);
  const empezar = () => { empezarEjercicio(c); route(ruta('describir')); };
  return (
    <section class="ejercicio" aria-labelledby="ej-t">
      <p class="ej-eyebrow">Clase {c.n} · Ejercicio</p>
      <h2 id="ej-t">{ej.titulo || 'Ejercicio de la clase'}</h2>
      <blockquote class="ej-texto">{ej.texto}</blockquote>
      <p class="ej-ayuda">La descripción ya está escrita. Puedes cambiarla antes de crear.</p>
      <button type="button" class={'btn ' + (hecho ? 'btn-sec' : 'btn-pri')} onClick={empezar}>{hecho ? 'Hacerlo otra vez' : 'Empezar el ejercicio'}</button>
      {c.n === 1 ? <button type="button" class="btn btn-texto ej-ver" onClick={() => route(ruta('foto-viva'))}><Ic n="animar" t={18} />O dale vida a la foto de una cascada</button> : null}
      {hecho ? <button type="button" class="btn btn-texto ej-ver" onClick={() => route(ruta('resultado/' + hecho))}><Ic n="ok" t={18} />Ya lo hiciste · Ver tu video</button> : null}
    </section>
  );
}

export function RutaCurso({ curso }) {
  const { route } = useLocation(), clases = curso.clases;
  const abiertas = clases.filter((c) => c.abierta).length, actual = abiertas ? clases[abiertas - 1].n : 0;
  const fin = curso.final || { titulo: 'Al final del curso te llevas Pandora para ti', texto: '' };
  return (
    <section class="ruta" id="ruta" aria-labelledby="ruta-t">
      <div class="ruta-cab">
        <h2 id="ruta-t">Tu ruta en el curso</h2>
        <span>{abiertas} de {clases.length} clases abiertas</span>
      </div>
      <ol class="ruta-lista">
        {clases.map((c) => {
          const cuando = c.fecha ? fechaCorta(c.fecha) + ' · ' + horaCorta(c.fecha) : 'Fecha por confirmar';
          const fns = c.funciones.map(nombreDe).join(' · ');
          return (
            <li key={c.n} class={'paso ' + (c.abierta ? 'abierto' : 'cerrado') + (c.n === actual ? ' actual' : '')}>
              <span class="marca" aria-hidden="true"><Ic n={c.abierta ? 'ok' : 'candado'} t={16} /></span>
              <div class="paso-txt">
                <p class="paso-cab"><b>Clase {c.n}</b><span class="oculto-v">{c.abierta ? ', abierta' : ', todavía cerrada'}</span><span class="paso-fecha">{cuando}</span></p>
                <p class="paso-tit">{c.titulo}</p>
                {fns ? <p class="paso-fn">{c.abierta ? 'Abierto: ' : 'Abre: '}{fns}</p> : null}
                {c.abierta && c.ejercicio && c.n !== actual ? (
                  <button type="button" class="paso-mas" onClick={() => { empezarEjercicio(c); route(ruta('describir')); }}>Repasar el ejercicio</button>
                ) : null}
              </div>
            </li>
          );
        })}
        <li class="paso final">
          <span class="marca" aria-hidden="true"><Ic n="caja" t={16} /></span>
          <div class="paso-txt">
            <p class="paso-cab"><b>Al terminar</b></p>
            <p class="paso-tit">{fin.titulo}</p>
            {fin.texto ? <p class="paso-fn">{fin.texto}</p> : null}
          </div>
        </li>
      </ol>
    </section>
  );
}
