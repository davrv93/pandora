// Inicio (UX §3.1): caja inline, saludo, tres filas para crear, cupo del día y últimas piezas.
import { useEffect, useRef, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { Pantalla, ChipModo, ruta } from '../ui/Pantalla.jsx';
import { CajaSvg } from '../ui/CajaSvg.jsx';
import { MimeV } from '../ui/modulos.jsx';
import { Ic } from '../ui/Ic.jsx';
import { api } from '../api/index.js';
import { useStore, set } from '../estado.js';
import { TIPOS } from '../ui/textos.js';
import { yo } from '../ui/tareas.js';
import { momento } from '../ui/mov.js';
import { abierta, cargarCurso, cuandoAbre, verBloqueo } from '../ui/curso.js';
import { RutaCurso, TarjetaEjercicio } from '../ui/RutaCurso.jsx';
import '../ideas/acceso.css';

const Logo = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5.5 15.5h21V25a3 3 0 0 1-3 3h-15a3 3 0 0 1-3-3z" fill="#6A52E0" stroke="#24162F" stroke-width="2" stroke-linejoin="round"/><path d="M4.5 15.5l.9-5a3 3 0 0 1 3-2.5h15.2a3 3 0 0 1 3 2.5l.9 5z" fill="#8F7CF5" stroke="#24162F" stroke-width="2" stroke-linejoin="round"/><path d="M16 19.4l.9 1.9 1.9.9-1.9.9-.9 1.9-.9-1.9-1.9-.9 1.9-.9z" fill="#FFF6D6"/></svg>
);

export function Piezas({ lista, max }) {
  const { route } = useLocation();
  return (
    <div class="rejilla">
      {lista.slice(0, max).map((j) => {
        const r = j.resultado, esVideo = r && r.mime.startsWith('video');
        return (
          <button type="button" class="mini" key={j.id} onClick={() => route(ruta('resultado/' + j.id))} aria-label={(esVideo ? 'Video' : 'Imagen') + ' creado, abrir'}>
            {esVideo ? <video src={r.url + '#t=0.1'} preload="metadata" muted playsInline tabIndex={-1} /> : <img src={r.url} alt="" loading="lazy" decoding="async" />}
            <span class="tipo">{esVideo ? 'Video' : 'Imagen'}</span>
          </button>
        );
      })}
    </div>
  );
}

export default function Inicio() {
  const S = useStore(), { route } = useLocation(), cajaRef = useRef(null), [piezas, setPiezas] = useState(null);
  const [errorPiezas, setErrorPiezas] = useState(false);
  const cargarPiezas = () => { setErrorPiezas(false); setPiezas(null); api.mis().then(setPiezas).catch(() => { setErrorPiezas(true); }); };
  const [mime, setMime] = useState(sessionStorage.getItem('pandora.saludo') ? 'reposo' : 'saluda');

  useEffect(() => { yo(); cargarPiezas(); cargarCurso(); }, []);
  // «Ver la ruta del curso» desde otra pantalla: baja hasta la ruta en cuanto se dibuja.
  useEffect(() => {
    if (!sessionStorage.getItem('pandora.verRuta') || !S.curso) return;
    sessionStorage.removeItem('pandora.verRuta');
    requestAnimationFrame(() => { const el = document.getElementById('ruta'); if (el) el.scrollIntoView({ block: 'start' }); });
  }, [!!S.curso]);
  useEffect(() => {
    if (mime !== 'saluda') return;
    sessionStorage.setItem('pandora.saludo', '1');
    const t = setTimeout(() => setMime('reposo'), 2400); return () => clearTimeout(t);
  }, []);
  // El momento de Inicio: la caja respira y se abre un poco; la luz sube (GSAP mueve solo variables CSS).
  useEffect(() => momento((G) => {
    const s = cajaRef.current; if (!s) return;
    const o = { ang: 0, luz: 0 }, poner = () => { s.style.setProperty('--ang', o.ang + 'deg'); s.style.setProperty('--luz', o.luz); };
    poner();
    G.timeline({ onUpdate: poner })
      .to(o, { ang: 8, duration: 0.8, ease: 'back.out(1.6)' }, 0.1).to(o, { luz: 0.85, duration: 0.7, ease: 'power3.out' }, 0.2)
      .fromTo(s.parentNode, { y: 0 }, { y: -4, duration: 1.2, ease: 'sine.inOut', yoyo: true, repeat: 1 }, 0.4);
  }), []);

  const elegir = (tipo) => {
    if (!abierta(tipo)) { verBloqueo(tipo); return; }
    set({ tipo, ejercicio: null, ...(tipo === 'animar' ? { categoria: null } : {}) });
    route(ruta(tipo === 'animar' ? 'describir' : 'categoria'));
  };
  const cupo = S.yo && S.yo.cupo, curso = S.curso && S.curso.activa ? S.curso : null;

  return (
    <Pantalla clase="inicio" izq={<div class="e-inicio">
        <span class="plato" aria-hidden="true" />
        <div class="caja" aria-hidden="true"><CajaSvg refe={cajaRef} ang={8} luz={0.85} suave={false} /></div>
        <MimeV estado={mime} tam={64} />
      </div>} encabezado={
      <>
        <div class="marca"><Logo />Pandora</div>
        <button type="button" class="atras" aria-label="Ajustes" onClick={() => route(ruta('ajustes'))}><Ic n="ajustes" /></button>
        <ChipModo />
      </>
    }>
      <h1 class="saludo">Hola. ¿Qué quieres crear hoy?</h1>
      {curso ? <TarjetaEjercicio curso={curso} /> : null}
      <ul class="lista">
        {Object.entries(TIPOS).map(([id, t]) => {
          const bloq = !abierta(id);
          return (
            <li key={id}>
              <button type="button" class={'fila' + (bloq ? ' bloq' : '')} onClick={() => elegir(id)}>
                <span class="ficha"><Ic n={t.icono} /></span>
                <span class="txt"><b>{t.fila}</b><small>{bloq ? cuandoAbre(id) : t.sub}</small></span>
                <Ic n={bloq ? 'candado' : 'der'} />
              </button>
            </li>
          );
        })}
      </ul>
      {abierta('video') ? <button type="button" class="ideas-acceso" onClick={() => route(ruta('ideas'))}><span><b>Explorar ideas de video</b><small>300 descripciones para empezar</small></span><Ic n="der" /></button> : null}
      {abierta('video') ? <button type="button" class="ideas-acceso" onClick={() => route(ruta('foto-viva'))}><span><b>Foto viva</b><small>Tu foto se mueve: agua, nubes y pasto</small></span><Ic n="der" /></button> : null}
      {curso ? <RutaCurso curso={curso} /> : null}
      {cupo ? (
        <p class="cupo">
          <span class="barra-c" aria-hidden="true"><i style={{ width: Math.min(100, (cupo.usados / cupo.limite) * 100) + '%' }} /></span>
          <span>Hoy llevas <b>{cupo.usados} de {cupo.limite}</b> creaciones{cupo.usados >= cupo.limite ? '. Se reinicia mañana' : ''}.</span>
        </p>
      ) : null}
      <div class="piezas-t"><b>Tus piezas</b>{piezas && piezas.length ? <button type="button" onClick={() => route(ruta('mis'))}>Ver todas</button> : null}</div>
      {errorPiezas ? <div class="error-recuperable"><p role="alert">No se pudieron cargar tus creaciones.</p><button type="button" class="btn btn-sec" onClick={cargarPiezas}>Reintentar</button></div> : piezas === null ? <p class="vacio" role="status">Buscando tus piezas…</p>
        : piezas.length ? <Piezas lista={piezas} max={6} />
        : <p class="vacio"><b>Aún no tienes piezas.</b>Lo que crees se guarda aquí por 24 horas.</p>}
      {api.simulado ? <p class="nota-sim">Modo de prueba: las piezas se dibujan en tu equipo y no hay servidor. Sirve para recorrer el flujo.</p> : null}
    </Pantalla>
  );
}
