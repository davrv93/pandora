// Ajustes: tema, animaciones y dónde se procesa (UX §3.0 y §6.4). Muestra lo que se detectó del equipo.
import { useEffect, useState } from 'preact/hooks';
import { Pantalla, ruta } from '../ui/Pantalla.jsx';
import { api } from '../api/index.js';
import { useStore, set, ls, avisar } from '../estado.js';
import { modoPorId } from '../ui/textos.js';
import { detectar, provisional } from '../ui/equipo.js';

const Seg = ({ valor, opciones, onElige, etiqueta }) => (
  <div class="seg" role="group" aria-label={etiqueta}>
    {opciones.map(([v, n]) => <button type="button" class="chip" key={v} aria-pressed={valor === v} onClick={() => onElige(v)}>{n}</button>)}
  </div>
);
const CLASE = { modesto: 'Modesto', medio: 'Medio', potente: 'Potente' };

export default function Ajustes() {
  const S = useStore(), [midiendo, setMidiendo] = useState(false), e = S.equipo || provisional(), m = modoPorId(S.modo);
  useEffect(() => { detectar().then((r) => set({ equipo: r })); }, []);
  async function medir() { setMidiendo(true); const r = await detectar({ forzar: true }); set({ equipo: r }); setMidiendo(false); }
  async function borrar() {
    let n = 0;
    try { if (window.caches) for (const k of await caches.keys()) if (/pandora/i.test(k)) { await caches.delete(k); n++; } } catch { /* sin Cache Storage */ }
    ls.del('equipo'); set({ equipo: null });
    avisar(n ? 'Listo. Se borraron las descargas del equipo.' : 'No había descargas en este equipo. Se limpió la medición guardada.');
  }
  const s = e.senales || {};
  return (
    <Pantalla titulo="Ajustes" tituloPrincipal atras={ruta('')} chip={false}>
      <section class="ajuste"><h2>Tema</h2><p>Sigue al sistema por defecto.</p>
        <Seg valor={S.tema} etiqueta="Tema" opciones={[['auto', 'Automático'], ['claro', 'Claro'], ['oscuro', 'Oscuro']]} onElige={(v) => set({ tema: v })} /></section>
      <section class="ajuste"><h2>Animaciones</h2><p>Automático reduce las animaciones en equipos modestos. Siempre respetamos la preferencia de reducir movimiento de tu sistema.</p>
        <Seg valor={S.anim} etiqueta="Animaciones" opciones={[['auto', 'Automático'], ['reducidas', 'Reducidas'], ['completas', 'Completas']]} onElige={(v) => set({ anim: v })} /></section>
      <section class="ajuste"><h2>Dónde se procesa</h2>
        <p>Ahora: <b style={{ color: 'var(--tinta)' }}>{m.titulo}</b>. {m.txt}</p>
        <button type="button" class="btn btn-suave" onClick={() => set({ hojaModo: true })}>Cambiar dónde se procesa</button>
        <p class="recomendacion-modo">{e.provisional ? 'Revisando qué modo funciona mejor en tu equipo…' : <>Recomendado para tu equipo: <b>{modoPorId(e.recomienda).titulo}</b>.</>}</p>
        <details class="detalles-equipo"><summary>Detalles de tu equipo</summary>
        <dl class="datos">
          <dt>Tu equipo</dt><dd>{CLASE[e.clase]}{e.provisional ? ' (midiendo)' : ''}</dd>
          <dt>Recomendado</dt><dd>{modoPorId(e.recomienda).titulo}</dd>
          <dt>Memoria</dt><dd>{s.memoria ? s.memoria + ' GB' : 'no informada'}</dd>
          <dt>Núcleos</dt><dd>{s.nucleos || 'no informados'}</dd>
          <dt>WebGPU</dt><dd>{s.webgpu ? 'sí' : 'no'}</dd>
          <dt>Video final en el equipo</dt><dd>{s.webcodecs ? 'sí' : 'no'}</dd>
          <dt>Prueba de velocidad</dt><dd>{e.prueba != null ? Math.round(e.prueba) + ' pts' : 'sin medir'}</dd>
        </dl>
        {e.motivos && e.motivos.length ? <p style={{ marginTop: '8px' }}>Por qué: {e.motivos.join(', ')}.</p> : null}
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '8px' }}>
          <button type="button" class="btn btn-suave" onClick={medir} disabled={midiendo}>{midiendo ? 'Midiendo…' : 'Volver a medir'}</button>
        </div>
        </details>
        <button type="button" class="btn btn-suave" onClick={borrar}>Borrar descargas del equipo</button>
      </section>
      <section class="ajuste"><h2>Tus creaciones de hoy</h2>
        <p>{S.yo ? `Llevas ${S.yo.cupo.usados} de ${S.yo.cupo.limite}.` : 'Sin datos todavía.'}{api.simulado ? ' Modo de prueba.' : ''}</p></section>
    </Pantalla>
  );
}
