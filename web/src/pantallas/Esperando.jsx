// Esperando (UX §3.5): fila, etapa real, tiempo en rango, caja y Mime. El estado real es texto; la caja es decorativa.
import { useEffect, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { Pantalla, ruta } from '../ui/Pantalla.jsx';
import { CajaV, MimeV } from '../ui/modulos.jsx';
import { Ic } from '../ui/Ic.jsx';
import { useStore, set, ideas } from '../estado.js';
import { TIPOS, etapaDe, lugarTxt } from '../ui/textos.js';
import { rango, rangoTxt } from '../ui/eta.js';
import { cancelarTarea, seguirTarea, iniciarTrabajo } from '../ui/tareas.js';

const PROG = [0, 0.14, 0.4, 0.75, 1];
const nombres = (tipo) => ['En cola', 'Preparar la idea', tipo === 'imagen' ? 'Crear la imagen' : tipo === 'animar' ? 'Dar movimiento' : 'Crear el video', 'Ajustar el resultado', 'Lista'];

export default function Esperando({ id }) {
  const S = useStore(), { route } = useLocation(), [ahora, setAhora] = useState(Date.now()), [enLinea, setEnLinea] = useState(navigator.onLine !== false);
  const t = S.tarea && S.tarea.id === id ? S.tarea : null, tr = t && t.trabajo;
  const tipo = (t && t.tipo) || 'video', idea = t ? t.texto : (ideas.leer(id) || {}).texto || '';

  useEffect(() => { if (!t) seguirTarea(id); }, [id]);
  useEffect(() => {
    const a = () => setEnLinea(true), b = () => setEnLinea(false);
    window.addEventListener('online', a); window.addEventListener('offline', b);
    const i = setInterval(() => setAhora(Date.now()), 5000);
    return () => { window.removeEventListener('online', a); window.removeEventListener('offline', b); clearInterval(i); };
  }, []);
  useEffect(() => {
    if (!tr || tr.estado !== 'listo') return;
    const f = setTimeout(() => route(ruta('resultado/' + id), true), 1500);   // deja ver abrirse la caja
    return () => clearTimeout(f);
  }, [tr && tr.estado]);

  const e = etapaDe(tr), error = tr && tr.estado === 'error', lista = tr && tr.estado === 'listo';
  const [, hi] = rango(tipo), lento = t && !lista && !error && (ahora - t.inicio) / 1000 > hi * 1.5;
  const cab = error ? 'No se pudo crear' : e === 0 ? 'En cola' + (tr && tr.posicion ? ', posición ' + tr.posicion : '') : e === 1 ? 'Preparando tu idea' : e === 2 ? TIPOS[tipo].cab : e === 3 ? 'Ajustando el resultado' : 'Lista';
  const eta = lista ? 'Tu pieza está guardada.' : error ? 'Tu texto sigue guardado.' : 'Tarda ' + rangoTxt(tipo);
  const mime = error ? 'error' : lista ? 'celebra' : lento ? 'trabaja' : 'piensa';
  const caja = error ? 'cerrada' : lista ? 'abierta' : e === 0 ? 'cerrada' : 'abriendo';
  const lugar = lugarTxt('nube');   // en v1 generar siempre va a la nube (se dice en la hoja de modos)

  async function otraVez() {
    try { const nid = await iniciarTrabajo({ tipo, categoria: t.categoria, texto: t.texto, imagen_id: t.imagen_id, formato: t.formato }); route(ruta('espera/' + nid), true); }
    catch (er) { set({ aviso: { texto: er.mensaje, tipo: 'error', n: Date.now() } }); }
  }
  async function cancelar() { await cancelarTarea(); route(ruta('describir')); }

  return (
    <Pantalla titulo="Creando" atras={ruta('describir')} pasos={3}
      izq={<div class="e-espera">
        <MimeV estado={mime} tam={72} />
        <CajaV progreso={lista ? 1 : error ? 0 : PROG[e]} estado={caja} />
        {!lista && !error ? <button type="button" class="btn btn-texto cancelar" onClick={cancelar}>Cancelar</button> : null}
      </div>}
      pie={error ? null : <button type="button" class="btn btn-sec" onClick={() => route(ruta(''))}>Seguir en segundo plano</button>}>
      {!enLinea ? <p class="banner" role="status"><Ic n="alerta" />Sin conexión. Seguimos cuando vuelva; tu pieza no se cancela.</p> : null}
      <div class="estado" aria-live="polite">
        <span class="lugar"><Ic n="nube" t={18} />{lugar}</span>
        <h1 class="titulo">{cab}</h1>
        <p>{eta}</p>
        {lento ? <p class="aviso-lento">Está tardando más de lo normal. Tu pieza sigue en la cola y queda guardada.</p> : null}
      </div>
      {error ? (
        <div class="caja-error" role="alert">
          <h3><Ic n="alerta" />Algo no salió</h3>
          <p>{tr.error ? tr.error.mensaje : 'No se pudo crear. Tu texto sigue aquí.'}</p>
          <button type="button" class="btn btn-pri" onClick={otraVez}>Probar otra vez</button>
          <button type="button" class="btn btn-texto" onClick={() => route(ruta('describir'))}>Cambiar la idea</button>
        </div>
      ) : (
        <>
          {tr && tr.estado === 'creando' ? <div class="barra-p" role="progressbar" aria-label="Avance de la creación" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(tr.progreso * 100)}><i style={{ transform: `scaleX(${tr.progreso})` }} /></div> : null}
          <ol class="etapas">
            {nombres(tipo).map((n, i) => {
              const s = i < e || lista ? 'hecho' : i === e ? 'actual' : 'pendiente';
              return (
                <li key={n} data-s={s}>
                  <span class="m-e" />
                  <span class="n">{n}{s === 'actual' && tr && tr.estado === 'creando' && tr.etapa && tr.etapa.toLowerCase() !== n.toLowerCase() ? <small>{tr.etapa}</small> : null}</span>
                  <span class="m">{s === 'hecho' ? 'listo' : s === 'actual' ? (i === 0 ? 'en la nube' : 'en curso') : 'pendiente'}</span>
                </li>
              );
            })}
            {S.modo !== 'nube' ? <li data-s="pendiente"><span class="m-e" /><span class="n">Video final<small>se arma en tu equipo al publicar</small></span><span class="m">en tu equipo</span></li> : null}
          </ol>
        </>
      )}
      {idea ? <div class="idea-ref"><span class="etq">Tu idea</span><p>{idea}</p></div> : null}
    </Pantalla>
  );
}
