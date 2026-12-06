// Editor con línea de tiempo de Pandora. Contrato: <Editor proyecto medios onCambio onExportar [pistas onGrabarVoz onVolver donde] />.
// `medios`: archivo_id → {url, mime, ancho, alto, duracion, nombre?}. El proyecto es el JSON `Proyecto` de docs/CONTRATO_API.md.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import './editor.css';
import {
  FORMATOS, nuevoProyecto, validarProyecto, crearHistorial, empujar, deshacer, rehacer, recuperarProyecto, guardarProyecto,
  indiceClipEn, puedeDividir, dividir, recortarClip, moverClip, duplicarClip, eliminarClip, cambiarClip, ponerFormato, agregarTexto,
  agregarSticker, agregarVoz, agregarMusica, cambiarItem, moverItem, eliminarItem, durClip, fmtTiempo, fmtSeg, DUR_IMAGEN,
} from './proyecto.js';
import { FILTRO_IDS, valoresSvg } from './filtros.js';
import { tipoMedio } from './medios.js';
import { crearReloj, useReloj } from './reloj.js';
import { Escena } from './Escena.jsx';
import { Linea } from './Linea.jsx';
import { Barra, Panel } from './Herramientas.jsx';
import { Ic } from './iconos.jsx';
import { protegerFoco, recordarFoco, focoGuardado } from '../ui/foco.js';

export { nuevoProyecto, validarProyecto };
const HERR_CLIP = ['recortar', 'ordenar', 'velocidad', 'volumen', 'filtros', 'transicion', 'movimiento', 'encuadre'];
const SEL_A_HERR = { texto: 'texto', stickers: 'stickers', voz: 'voz', musica: 'musica' };

function proyectoInicial(proyecto, medios) {
  if (proyecto && validarProyecto(proyecto).ok) return proyecto;
  const g = recuperarProyecto(); if (g) return g;
  const clips = Object.entries(medios).filter(([, m]) => tipoMedio(m) !== 'audio').map(([id, m]) => ({ archivo_id: id, duracion: m.duracion || DUR_IMAGEN }));
  return nuevoProyecto('9:16', clips);
}
const FiltrosSvg = () => (
  <svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
    {FILTRO_IDS.filter((f) => f !== 'natural').map((f) => <filter key={f} id={`pnd-f-${f}`} color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%"><feColorMatrix type="matrix" values={valoresSvg(f)} /></filter>)}
  </defs></svg>
);

export default function Editor({ proyecto, medios = {}, onCambio, onExportar, pistas, onGrabarVoz, onVolver, donde }) {
  const [h, setH] = useState(() => crearHistorial(proyectoInicial(proyecto, medios)));
  const hRef = useRef(h); hRef.current = h;
  const p = h.presente;
  const reloj = useMemo(crearReloj, []);
  const [sel, setSel] = useState(() => (p.pistas.clips.length ? { pista: 'clips', i: 0 } : null));
  const [herr, setHerr] = useState(null), [pps, setPps] = useState(0); // 0 = ajustar al ancho al montar
  const [aviso, setAviso] = useState(''), [exp, setExp] = useState(null), [escuchando, setEscuchando] = useState(null);
  const zoomRef = useRef(() => {}), raiz = useRef(), prev = useRef(null), ctl = useRef(null), avisoT = useRef(0);

  reloj.ponerDuracion(p.duracion);
  const selOk = sel && p.pistas[sel.pista] && p.pistas[sel.pista][sel.i] ? sel : null;
  const decir = (m) => { setAviso(m); clearTimeout(avisoT.current); avisoT.current = setTimeout(() => setAviso(''), 3200); };

  // proyecto nuevo desde fuera
  useEffect(() => { if (proyecto && proyecto !== hRef.current.presente && validarProyecto(proyecto).ok) { const h1 = crearHistorial(proyecto); hRef.current = h1; setH(h1); } }, [proyecto]);
  // guardado automático y aviso al shell
  const primera = useRef(true);
  useEffect(() => {
    if (primera.current) { primera.current = false; guardarProyecto(p); if (onCambio && p !== proyecto) onCambio(p); return; }
    const id = setTimeout(() => guardarProyecto(p), 250); if (onCambio) onCambio(p); return () => clearTimeout(id);
  }, [p]);
  useEffect(() => () => { reloj.destruir(); if (prev.current) prev.current.pause(); clearTimeout(avisoT.current); }, []);

  const commit = (fn, clave) => { const h0 = hRef.current, n = fn(h0.presente); if (n === h0.presente) return n; const h1 = empujar(h0, n, clave); hRef.current = h1; setH(h1); return n; };
  const ci = selOk && selOk.pista === 'clips' ? selOk.i : -1;
  const irA = (x) => { reloj.pausar(); reloj.ir(x); };

  const seleccionar = (s) => {
    setSel(s); if (!s) return;
    const it = p.pistas[s.pista][s.i], tt = reloj.t;
    if (s.pista === 'clips') { if (tt < it.en || tt >= it.en + durClip(it)) reloj.ir(it.en); setHerr((x) => (HERR_CLIP.includes(x) ? x : 'recortar')); }
    else { if (tt < it.en || (it.hasta !== undefined && tt >= it.hasta)) reloj.ir(it.en); setHerr(SEL_A_HERR[s.pista]); }
  };
  const elegirHerr = (id) => {
    if (id === 'dividir') {
      if (!puedeDividir(p, reloj.t)) return decir('Mueve el cabezal al interior de un clip para dividirlo.');
      const i = indiceClipEn(p, reloj.t); commit((x) => dividir(x, reloj.t)); setSel({ pista: 'clips', i: i + 1 }); return decir(`Clip dividido en ${fmtTiempo(reloj.t)}.`);
    }
    setHerr(herr === id ? null : id);
    if (HERR_CLIP.includes(id) && ci < 0) { const i = indiceClipEn(p, reloj.t); if (i >= 0) setSel({ pista: 'clips', i }); }
  };

  const limite = (c) => { const m = medios[c.archivo_id]; return m && tipoMedio(m) === 'video' && m.duracion ? m.duracion : 60; };
  const acc = {
    sel: seleccionar,
    clip: (cambios, clave) => { if (ci >= 0) commit((x) => cambiarClip(x, ci, cambios), clave && `${clave}:${ci}`); },
    item: (pista, i, cambios, clave) => commit((x) => cambiarItem(x, pista, i, cambios), clave && `${clave}:${pista}${i}`),
    itemA: (pista, i, en) => commit((x) => moverItem(x, pista, i, en), `mov:${pista}${i}`),
    asa: (pista, i, lado, dxSeg, orig) => {
      let n;
      if (pista === 'clips') {
        const v = lado === 'inicio' ? orig.desde + dxSeg * orig.velocidad : orig.hasta + dxSeg * orig.velocidad;
        n = commit((x) => recortarClip(x, i, lado, v, limite(orig)), `asa:${pista}${i}${lado}`);
        const c = n.pistas.clips[i]; if (c) irA(lado === 'inicio' ? c.en + 0.01 : c.en + durClip(c) - 0.05);
      } else {
        const ch = lado === 'inicio' ? { en: Math.min(orig.en + dxSeg, orig.hasta - 0.3) } : { hasta: Math.max(orig.hasta + dxSeg, orig.en + 0.3) };
        commit((x) => cambiarItem(x, pista, i, ch), `asa:${pista}${i}${lado}`);
      }
    },
    recortarPaso: (lado, d) => { if (ci < 0) return; const c = p.pistas.clips[ci]; commit((x) => recortarClip(x, ci, lado, lado === 'inicio' ? c.desde - d * c.velocidad : c.hasta + d * c.velocidad, limite(c))); },
    moverClip: (i, j) => { if (i === j) return; commit((x) => moverClip(x, i, j)); setSel({ pista: 'clips', i: j }); },
    moverSel: (d) => { if (ci >= 0) acc.moverClip(ci, ci + d); },
    duplicarSel: () => { if (ci >= 0) { commit((x) => duplicarClip(x, ci)); setSel({ pista: 'clips', i: ci + 1 }); decir('Clip duplicado.'); } },
    eliminarSel: () => {
      if (!selOk) return;
      if (selOk.pista === 'clips') { if (p.pistas.clips.length < 2) return decir('El video necesita al menos un clip.'); commit((x) => eliminarClip(x, selOk.i)); setSel({ pista: 'clips', i: Math.max(0, selOk.i - 1) }); }
      else { commit((x) => eliminarItem(x, selOk.pista, selOk.i)); setSel(null); }
      decir('Eliminado. Puedes deshacerlo.');
    },
    formato: (f) => commit((x) => ponerFormato(x, f)),
    agregarTexto: () => { const n = commit((x) => agregarTexto(x, reloj.t)); setSel({ pista: 'texto', i: n.pistas.texto.length - 1 }); },
    agregarSticker: (id) => { const n = commit((x) => agregarSticker(x, id, reloj.t)); setSel({ pista: 'stickers', i: n.pistas.stickers.length - 1 }); },
    agregarVoz: (id) => { const n = commit((x) => agregarVoz(x, id, reloj.t)); setSel({ pista: 'voz', i: n.pistas.voz.length - 1 }); },
    agregarMusica: (id) => { const n = commit((x) => agregarMusica(x, id, 0)); setSel({ pista: 'musica', i: n.pistas.musica.length - 1 }); },
    grabarVoz: () => onGrabarVoz && onGrabarVoz(p),
    escuchar: (v) => {
      if (prev.current) { prev.current.pause(); prev.current = null; }
      if (escuchando === v.id) return setEscuchando(null);
      const a = new Audio(v.url); a.currentTime = 0; a.play().catch(() => {}); prev.current = a; setEscuchando(v.id);
      setTimeout(() => { if (prev.current === a) { a.pause(); prev.current = null; setEscuchando(null); } }, 20000);
    },
  };
  const puedeGrabar = !!onGrabarVoz;
  const lista = useMemo(() => Object.entries(medios).map(([id, m]) => ({ id, ...m })), [medios]);
  const musicas = pistas || lista.filter((m) => m.rol === 'musica' || (tipoMedio(m) === 'audio' && /^pista/.test(m.id))).map((m) => ({ ...m, nombre: m.nombre || 'Pista' }));
  const voces = lista.filter((m) => tipoMedio(m) === 'audio' && m.rol !== 'musica' && !/^pista/.test(m.id));

  const deshaz = () => { const h1 = deshacer(hRef.current); hRef.current = h1; setH(h1); };
  const rehaz = () => { const h1 = rehacer(hRef.current); hRef.current = h1; setH(h1); };
  const alternar = () => (reloj.playing ? reloj.pausar() : reloj.reproducir());

  const tecla = (e) => {
    if (exp || e.defaultPrevented) return;
    const el = e.target; if (el !== document.body && !(raiz.current && raiz.current.contains(el))) return;
    const escribe = el.matches && el.matches('input[type=text],textarea,select');
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? rehaz() : deshaz(); return; }
    if (escribe) return;
    if (e.key === ' ' && !(el.matches && el.matches('button,a,input'))) { e.preventDefault(); alternar(); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const d = e.key === 'ArrowLeft' ? -1 : 1;
      if (e.altKey && ci >= 0) { e.preventDefault(); acc.moverSel(d); } else if (!(el.matches && el.matches('input'))) { e.preventDefault(); irA(reloj.t + d * (e.shiftKey ? 1 : 0.1)); }
    } else if (e.key === 'Delete' || e.key === 'Backspace') { if (selOk) { e.preventDefault(); acc.eliminarSel(); } }
    else if (e.key.toLowerCase() === 's' && !mod) elegirHerr('dividir');
  };

  const teclaR = useRef(); teclaR.current = tecla;
  useEffect(() => { const f = (e) => teclaR.current(e); document.addEventListener('keydown', f); return () => document.removeEventListener('keydown', f); }, []);

  // exportación
  const local = donde !== 'nube' && typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';
  const validez = validarProyecto(p, Object.keys(medios).length ? medios : undefined);
  const abrirExp = () => { recordarFoco(); reloj.pausar(); setExp({ fase: 'ver' }); };
  const cerrarExp = () => { if (ctl.current) ctl.current.abort(); setExp(null); };
  const crear = async () => {
    if (!validez.ok) return;
    if (!local) { onExportar && onExportar({ modo: 'nube', proyecto: p }); setExp(null); return; }
    ctl.current = new AbortController(); setExp({ fase: 'trabajando', n: 0, total: 1, etapa: 'Preparando' });
    try {
      const r = await (await import('./exportar.js')).exportarLocal(p, medios, { senal: ctl.current.signal, progreso: (n, total, etapa) => setExp((e) => (e && e.fase === 'trabajando' ? { fase: 'trabajando', n, total, etapa } : e)) });
      setExp(null); onExportar && onExportar({ modo: 'equipo', proyecto: p, blob: r.blob, mime: 'video/mp4', ancho: r.ancho, alto: r.alto, duracion: p.duracion });
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      setExp({ fase: 'error', msg: (err && err.message) || 'No se pudo crear el video en tu equipo.' });
    } finally { ctl.current = null; }
  };
  const aNube = () => { onExportar && onExportar({ modo: 'nube', proyecto: p }); setExp(null); };

  const c = ci >= 0 ? p.pistas.clips[ci] : null;
  const F = FORMATOS[p.formato];
  return (
    <div class="ed" ref={raiz}>
      <FiltrosSvg />
      <header class="ed-enc" inert={exp ? true : undefined}>
        {onVolver && <button type="button" class="ib" aria-label="Volver" onClick={onVolver}><Ic n="atras" /></button>}
        <h1>Editar</h1><span class="ed-sp" />
        <button type="button" class="ib" aria-label="Deshacer" disabled={!h.pasado.length} onClick={deshaz}><Ic n="deshacer" /></button>
        <button type="button" class="ib" aria-label="Rehacer" disabled={!h.futuro.length} onClick={rehaz}><Ic n="rehacer" /></button>
        <button type="button" class="btn-listo" disabled={!p.pistas.clips.length} onClick={abrirExp}>Listo</button>
      </header>
      <div class="ed-cuerpo" inert={exp ? true : undefined}>
        <div class="ed-arriba">
          <Escena p={p} medios={medios} reloj={reloj} sel={selOk} herramienta={herr} onSel={setSel}
            onItem={(pista, i, ch) => acc.item(pista, i, ch, `drag:${pista}${i}`)} onEncuadre={(e) => acc.clip({ encuadre: { ...c.encuadre, ...e } }, 'enc')} />
          <div class="ed-lado">
            <div><Tiempo reloj={reloj} dur={p.duracion} />
              <p class="cap">{c ? `Clip ${ci + 1} de ${p.pistas.clips.length} · ${fmtSeg(Math.round(durClip(c) * 10) / 10)}` : `${p.pistas.clips.length} clips · ${F.nombre} ${p.formato}`}</p></div>
            <div class="ed-ctl"><ReproBoton reloj={reloj} onClick={alternar} />
              <button type="button" class="ib" aria-label="Alejar la línea de tiempo" onClick={() => zoomRef.current(0.7)}><Ic n="zmenos" /></button>
              <button type="button" class="ib" aria-label="Acercar la línea de tiempo" onClick={() => zoomRef.current(1.4)}><Ic n="zmas" /></button></div>
            <p class="cap pinch">Pellizca la línea de tiempo para acercar.</p>
          </div>
        </div>
        <Linea p={p} medios={medios} sel={selOk} reloj={reloj} pps={pps} setPps={setPps} acc={acc} onSel={setSel} zoomRef={zoomRef} />
        <div class="ed-herr">
          <div class="ed-panel" aria-live="polite"><Panel herr={herr} p={p} medios={medios} sel={selOk} reloj={reloj} acc={acc} pistas={musicas} voces={voces} escuchando={escuchando} puedeGrabar={puedeGrabar} /></div>
          <p class="ed-ayuda-herr" id="ed-herr-ayuda">Desliza para ver todas las herramientas</p>
          <Barra herr={herr} onHerr={elegirHerr} p={p} reloj={reloj} />
        </div>
      </div>
      <p class="ed-donde"><Ic n={local ? 'equipo' : 'nube'} s={16} />El video final se crea {local ? 'en tu equipo' : 'en la nube'}.</p>
      <p class={`aviso${aviso ? ' on' : ''}`} role="status">{aviso}</p>
      {exp && <HojaExportar exp={exp} local={local} p={p} validez={validez} onCrear={crear} onCerrar={cerrarExp} onNube={aNube} />}
    </div>
  );
}

function Tiempo({ reloj, dur }) { const [t] = useReloj(reloj, 0.1); return <p class="ed-t">{fmtTiempo(t)}<span> / {fmtTiempo(dur)}</span></p>; }
function ReproBoton({ reloj, onClick }) {
  const [, play] = useReloj(reloj, 0.5);
  return <button type="button" class="ed-play" aria-label={play ? 'Pausar' : 'Reproducir'} onClick={onClick}><Ic n={play ? 'pausa' : 'play'} s={26} /></button>;
}

function HojaExportar({ exp, local, p, validez, onCrear, onCerrar, onNube }) {
  const ref = useRef();
  useEffect(() => protegerFoco(ref.current, onCerrar, focoGuardado()), []);
  const F = FORMATOS[p.formato], trabaja = exp.fase === 'trabajando';
  return (
    <div class="hoja-fondo" onClick={(e) => e.target === e.currentTarget && !trabaja && onCerrar()}>
      <div class="ed-hoja" role="dialog" aria-modal="true" aria-labelledby="hoja-t" ref={ref} tabIndex={-1}>
        <h3 id="hoja-t">{trabaja ? 'Creando tu video' : 'Crear el video final'}</h3>
        <p class="hoja-r">{fmtTiempo(p.duracion)} · {p.formato} · {F.ancho}×{F.alto}</p>
        <p class="hoja-d"><Ic n={local ? 'equipo' : 'nube'} s={20} /><span>Se crea <b>{local ? 'en tu equipo' : 'en la nube'}</b>{local ? '. Mantén esta pantalla abierta.' : '. Puedes salir de la pantalla mientras tanto.'}</span></p>
        {exp.fase === 'ver' && !validez.ok && <div class="hoja-e" role="alert"><b>Revisa antes de crear:</b><ul>{validez.errores.slice(0, 3).map((e) => <li key={e}>{e}</li>)}</ul></div>}
        {trabaja && <div><div class="barra-p" role="progressbar" aria-valuemin="0" aria-valuemax={exp.total} aria-valuenow={exp.n}><i style={{ width: `${Math.min(100, (exp.n / exp.total) * 100)}%` }} /></div><p class="hoja-r">{exp.etapa}{exp.total > 1 ? ` · ${exp.n} de ${exp.total}` : ''}</p></div>}
        {exp.fase === 'error' && <div class="hoja-e" role="alert"><b>No se pudo crear en tu equipo.</b><p>{exp.msg}</p></div>}
        <div class="hoja-b">
          {exp.fase === 'ver' && <button type="button" class="btn-listo" disabled={!validez.ok} onClick={onCrear}>Crear video</button>}
          {exp.fase === 'error' && <button type="button" class="btn-listo" onClick={onNube}>Crear en la nube</button>}
          <button type="button" class="btn-sec" onClick={onCerrar}>{trabaja ? 'Cancelar' : exp.fase === 'error' ? 'Volver al editor' : 'Seguir editando'}</button>
        </div>
      </div>
    </div>
  );
}
