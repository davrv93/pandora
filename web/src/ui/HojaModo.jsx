// Hoja inferior «Dónde se procesa» (UX §3.0): Nube, Mixto y Mi equipo. Interfaz igual en los tres; cambiar de modo no recarga nada.
import { useState, useEffect, useRef } from 'preact/hooks';
import { useStore, set } from '../estado.js';
import { MODOS } from './textos.js';
import { Ic } from './Ic.jsx';
import { detectar, provisional } from './equipo.js';
import { momento } from './mov.js';
import { protegerFoco, focoGuardado } from './foco.js';

export function HojaModo() {
  const S = useStore(), abierta = S.hojaModo, panel = useRef(null);
  const [aviso, setAviso] = useState(false), [sel, setSel] = useState(S.modo);
  const eq = S.equipo || provisional();

  useEffect(() => {
    if (!abierta) return;
    setSel(S.modo); setAviso(false);
    detectar().then((r) => set({ equipo: r }));
    const liberar = protegerFoco(panel.current, cerrar, focoGuardado());
    const fin = momento((G) => G.from(panel.current.querySelectorAll('.opcion'), { opacity: 0, y: 10, duration: 0.32, ease: 'power3.out', stagger: 0.04, delay: 0.12 }));
    return () => { liberar(); fin(); };
  }, [abierta]);

  function cerrar() { set({ hojaModo: false }); }
  function elegir(id) {
    if (id === 'equipo' && eq.clase === 'modesto' && sel !== 'equipo') { setSel('equipo'); setAviso(true); return; }
    setAviso(false); setSel(id); set({ modo: id });
  }
  const modestoAviso = aviso && eq.clase === 'modesto';
  return (
    <div class={'hoja' + (abierta ? ' abierta' : '')} role="dialog" aria-modal="true" aria-label="Dónde se procesa" inert={abierta ? undefined : true}>
      <div class="velo" onClick={cerrar} />
      <div class="panel-hoja" ref={panel} tabIndex={-1}>
        <h3>Dónde se procesa</h3>
        <p class="sub">Elige dónde procesar. El cambio se aplica a las próximas tareas.</p>
        <div role="radiogroup" aria-label="Dónde se procesa" onKeyDown={(e) => {
          if (!['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
          const radios = [...e.currentTarget.querySelectorAll('[role=radio]')], i = radios.indexOf(document.activeElement);
          const n = e.key === 'Home' ? 0 : e.key === 'End' ? radios.length - 1 : (i + (['ArrowDown', 'ArrowRight'].includes(e.key) ? 1 : -1) + radios.length) % radios.length;
          e.preventDefault(); radios[n].focus(); elegir(MODOS[n].id);
        }}>
          {MODOS.map((m) => {
            const rec = eq.recomienda === m.id && !eq.provisional;
            return (
              <button type="button" key={m.id} class="opcion" role="radio" aria-checked={sel === m.id} tabIndex={sel === m.id ? 0 : -1} onClick={() => elegir(m.id)}>
                <span class="radio" />
                <span>
                  <b>{m.titulo}{rec ? <span class="rec">Recomendado</span> : null}{m.id === 'equipo' && eq.equipoOk ? <span class="rec">Disponible con corriente</span> : null}</b>
                  <small>{m.txt}</small>
                  {m.id !== 'nube' && eq.senales && !eq.senales.webcodecs ? <small class="nota">Tu navegador no arma el video final aquí: ese paso irá a la nube.</small> : null}
                </span>
              </button>
            );
          })}
        </div>
        {modestoAviso ? (
          <div class="aviso-modesto" role="alert">
            <p>Tu equipo es modesto. En este modo puede ir lento, calentarse o cerrarse la pestaña. Te recomendamos Nube o Mixto.</p>
            <div class="fila-btn">
              <button type="button" class="btn btn-pri" onClick={() => { setAviso(false); setSel('nube'); set({ modo: 'nube' }); }}>Quedarme en la nube</button>
              <button type="button" class="btn btn-sec" onClick={() => { setAviso(false); set({ modo: 'equipo' }); }}>Usar Mi equipo de todas formas</button>
            </div>
          </div>
        ) : null}
        <button type="button" class="btn btn-pri" onClick={cerrar}>Listo</button>
      </div>
    </div>
  );
}
