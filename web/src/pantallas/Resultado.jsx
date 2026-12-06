// Resultado (UX §3.6): la pieza es lo único grande. El video se reproduce una vez, sin sonido, y queda con su botón de reproducir.
import { useEffect, useRef, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { Pantalla, ruta } from '../ui/Pantalla.jsx';
import { MimeV } from '../ui/modulos.jsx';
import { Ic } from '../ui/Ic.jsx';
import { api } from '../api/index.js';
import { useStore, set, ls, ideas } from '../estado.js';
import { TIPOS } from '../ui/textos.js';
import { iniciarTrabajo } from '../ui/tareas.js';
import { momento } from '../ui/mov.js';
import { abierta, cuandoAbre, siBloqueada, verBloqueo } from '../ui/curso.js';

// Botón de una función: si su clase no se abrió, se ve apagado con candado y explica cuándo llega.
function BotonFn({ f, icono, clase = 'btn-suave', onClick, children }) {
  if (abierta(f)) return <button type="button" class={'btn ' + clase} onClick={onClick}><Ic n={icono} />{children}</button>;
  return <button type="button" class="btn bloq" aria-label={children + '. ' + cuandoAbre(f)} onClick={() => verBloqueo(f)}><Ic n={icono} />{children}<span class="ic-cand"><Ic n="candado" t={16} /></span></button>;
}

export const formatoDe = (w, h) => { const r = w / h; return r < 0.7 ? '9:16' : r > 1.5 ? '16:9' : '1:1'; };
export const dur = (s) => '0:' + String(Math.round(s)).padStart(2, '0');

export function useTrabajo(id) {
  const S = useStore(), [t, setT] = useState(S.tarea && S.tarea.id === id ? S.tarea.trabajo : null), [err, setErr] = useState(null);
  useEffect(() => {
    if (t && t.resultado) return;
    api.trabajo(id).then(setT).catch((e) => setErr(e));
  }, [id]);
  return [t, err];
}

export default function Resultado({ id }) {
  const { route } = useLocation(), [t, err] = useTrabajo(id), v = useRef(null), p = useRef(null);
  const [fin, setFin] = useState(false), [mime, setMime] = useState('reposo');
  const meta = ideas.leer(id) || {}, tipo = (t && t.tipo) || meta.tipo || 'video', r = t && t.resultado, esVideo = r && r.mime.startsWith('video');

  useEffect(() => {
    if (!r) return;
    const hoy = new Date().toDateString();
    if (ls.get('celebro', '') !== hoy) { ls.set('celebro', hoy); setMime('celebra'); const x = setTimeout(() => setMime('reposo'), 4800); return () => clearTimeout(x); }
  }, [!!r]);
  useEffect(() => { if (r) return momento((G) => {
    const luz = p.current.querySelector('.luz-f'), medio = p.current.querySelector('.medio');
    G.set(medio, { opacity: 0, y: 18 }); G.set(luz, { opacity: 0, scale: 0.8 });
    G.timeline().to(luz, { opacity: 1, scale: 1.05, duration: 0.5, ease: 'power3.out' }, 0).to(medio, { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out' }, 0.15).to(luz, { opacity: 0, duration: 0.7, ease: 'sine.in' }, 0.7);
  }); }, [!!r]);

  function jugar() { const x = v.current; if (!x) return; setFin(false); x.currentTime = 0; x.play(); }
  async function otraVersion() {
    try { const nid = await iniciarTrabajo({ tipo, categoria: meta.categoria, texto: meta.texto, imagen_id: meta.imagen_id, formato: meta.formato || '9:16' }); route(ruta('espera/' + nid)); }
    catch (e) { if (!siBloqueada(e)) set({ aviso: { texto: e.mensaje, tipo: 'error', n: Date.now() } }); }
  }
  function cambiarIdea() { set({ ejercicio: null, tipo, categoria: meta.categoria || null, texto: meta.texto || '', formato: meta.formato || '9:16' }); route(ruta('describir')); }

  if (err) return <Pantalla titulo="Tu pieza" atras={ruta('')} chip={false} clase="ancha"><div class="centrado"><MimeV estado="duda" tam={72} /><h1 class="titulo">Esa pieza ya no está</h1><p class="sub-t">{err.mensaje}</p><button type="button" class="btn btn-pri" style={{ marginTop: '12px' }} onClick={() => route(ruta('describir'))}>Crear otra</button></div></Pantalla>;
  if (!r) return <Pantalla titulo="Tu pieza" atras={ruta('')} chip={false} clase="ancha"><p class="vacio" role="status" style={{ paddingTop: '24px' }}>Abriendo tu pieza…</p></Pantalla>;

  const f = formatoDe(r.ancho, r.alto);
  return (
    <Pantalla titulo={TIPOS[tipo].tu} atras={ruta('')} clase="ancha pie-der"
      pie={<>
        <p class="listo"><Ic n="ok" />Guarda una copia antes de que caduque</p>
        <button type="button" class="btn btn-pri" onClick={() => route(ruta('publicar/' + id))}>{abierta('publicar') ? 'Continuar para compartir' : 'Guardar en tu equipo'}</button>
      </>}>
      <div class="resultado">
        <div>
          <div class="pieza" ref={p} style={{ '--ar': r.ancho + '/' + r.alto }}>
            <span class="luz-f" aria-hidden="true" />
            {esVideo
              ? <video class="medio" ref={v} src={r.url} muted playsInline autoplay preload="auto" onEnded={() => setFin(true)} onPause={() => setFin(true)} onPlay={() => setFin(false)} aria-label="Tu video, sin sonido" />
              : <img class="medio" src={r.url} alt="Tu imagen creada" />}
            {esVideo && fin ? <button type="button" class="jugar" aria-label="Reproducir el video" onClick={jugar}><Ic n="play" /></button> : null}
          </div>
          <p class="pie-pieza"><span>{t.etiqueta || (esVideo ? 'Video' : 'Imagen')}</span>{r.duracion ? <span>{dur(r.duracion)}</span> : null}<span>{f}</span></p>
        </div>
        <div class="lado">
          <MimeV estado={mime} tam={72} />
          <h1 class="dice">{esVideo ? 'Tu video está listo' : 'Tu imagen está lista'}</h1>
          <BotonFn f="editor" icono="editar" onClick={() => route(ruta('editar/' + id))}>Editar</BotonFn>
          {esVideo ? <BotonFn f="voz" icono="voz" onClick={() => route(ruta('voz/' + id))}>Voz</BotonFn> : null}
          <BotonFn f={tipo} icono="otra" clase="btn-texto" onClick={otraVersion}>Otra versión</BotonFn>
        </div>
      </div>
      {meta.texto ? <div class="idea-card"><div><span class="etq">Tu idea</span><p>{meta.texto}</p></div><button type="button" class="btn btn-texto" onClick={cambiarIdea}>Cambiar la idea</button></div> : null}
    </Pantalla>
  );
}
