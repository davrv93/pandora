// Categoría (UX §3.3): nueve chips en varias líneas, selección única; «Seguir» habilitado al elegir (no avanza solo).
import { useEffect, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { Pantalla, ruta } from '../ui/Pantalla.jsx';
import { CajaSvg } from '../ui/CajaSvg.jsx';
import { MimeV } from '../ui/modulos.jsx';
import { api } from '../api/index.js';
import { useStore, set } from '../estado.js';
import { CATEGORIAS, TIPOS } from '../ui/textos.js';
import { momento } from '../ui/mov.js';
import { abierta } from '../ui/curso.js';
import { PanelBloqueado } from '../ui/HojaBloqueo.jsx';

export default function Categoria() {
  const S = useStore(), { route } = useLocation(), [srv, setSrv] = useState(null);
  const [error, setError] = useState(false);
  const cargar = () => { setError(false); setSrv(null); api.categorias().then((l) => setSrv(Object.fromEntries(l.map((c) => [c.id, c])))).catch(() => setError(true)); };
  const tipo = TIPOS[S.tipo] ? S.tipo : 'video';
  useEffect(cargar, []);
  useEffect(() => momento((G) => G.from('.chips .chip', { opacity: 0, y: 8, duration: 0.32, ease: 'power3.out', stagger: 0.04, delay: 0.05 })), []);
  const sel = srv && srv[S.categoria]?.disponible === true ? S.categoria : null;
  if (!abierta(tipo)) return <Pantalla titulo={TIPOS[tipo].titulo} atras={ruta('')}><PanelBloqueado f={tipo} /></Pantalla>;
  return (
    <Pantalla titulo={TIPOS[tipo].titulo} atras={ruta('')} pasos={1} chip={false}
      izqSoloAncho izq={<div class="e-inicio"><span class="plato" aria-hidden="true" /><div class="caja"><CajaSvg ang={0} luz={0.2} /></div><MimeV estado="reposo" tam={64} /></div>}
      pie={<button type="button" class="btn btn-pri" disabled={!sel} onClick={() => route(ruta('describir'))}>Seguir</button>}>
      <h1 class="titulo" id="t-cat">¿De qué trata?</h1>
      {error ? <div class="error-recuperable"><p role="alert">No se pudieron cargar las categorías.</p><button type="button" class="btn btn-sec" onClick={cargar}>Reintentar</button></div> : !srv ? <p role="status">Cargando categorías…</p> : null}
      <div class="chips" role="group" aria-labelledby="t-cat">
        {CATEGORIAS.map((c) => {
          const s = srv && srv[c.id], off = !srv || !s || s.disponible === false;
          return (
            <button type="button" class="chip" key={c.id} aria-pressed={sel === c.id} disabled={off} aria-describedby={off ? 'n-' + c.id : undefined}
              onClick={() => set({ categoria: c.id, texto: S.categoria === c.id ? S.texto : '' })}>
              {c.nombre}{s && s.disponible === false ? <small id={'n-' + c.id}>Pronto</small> : null}
            </button>
          );
        })}
      </div>
      <p class="sub-t">Elige una y en el siguiente paso te damos ejemplos para empezar.</p>
    </Pantalla>
  );
}
