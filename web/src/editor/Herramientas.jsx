// Barra de herramientas contextual y sus paneles (una herramienta abierta a la vez).
import { useEffect, useState } from 'preact/hooks';
import { FORMATOS, ESTILOS, ANIMACIONES, TRANSICIONES, KEN_BURNS, puedeDividir, durClip, fmtSeg, fmtTiempo } from './proyecto.js';
import { FILTROS, FILTRO_IDS } from './filtros.js';
import { STICKERS } from './stickers.js';
import { miniatura } from './medios.js';
import { useReloj } from './reloj.js';
import { filtroCss } from './Escena.jsx';
import { Ic } from './iconos.jsx';

export const HERRAMIENTAS = [
  { id: 'dividir', n: 'Dividir', ic: 'dividir', accion: true }, { id: 'recortar', n: 'Recortar', ic: 'recortar' }, { id: 'ordenar', n: 'Ordenar', ic: 'mover' },
  { id: 'velocidad', n: 'Velocidad', ic: 'velocidad' }, { id: 'volumen', n: 'Volumen', ic: 'volumen' },
  { id: 'filtros', n: 'Filtros', ic: 'filtros' }, { id: 'transicion', n: 'Transición', ic: 'transicion' },
  { id: 'movimiento', n: 'Movimiento', ic: 'movimiento' }, { id: 'encuadre', n: 'Encuadre', ic: 'encuadre' },
  { id: 'texto', n: 'Texto', ic: 'texto' }, { id: 'stickers', n: 'Stickers', ic: 'sticker' },
  { id: 'voz', n: 'Voz', ic: 'voz' }, { id: 'musica', n: 'Música', ic: 'musica' },
];
const pct = (v) => `${Math.round(v * 100)} %`, xx = (v) => `${String(Math.round(v * 100) / 100).replace('.', ',')}×`;

export function Barra({ herr, onHerr, p, reloj }) {
  const [t] = useReloj(reloj, 0.1);
  return (
    <nav class="barra" aria-label="Herramientas" aria-describedby="ed-herr-ayuda">
      {HERRAMIENTAS.map((h) => (
        <button key={h.id} type="button" class={`bt${herr === h.id ? ' on' : ''}`} aria-pressed={h.accion ? undefined : herr === h.id} disabled={h.id === 'dividir' && !puedeDividir(p, t)} onClick={() => onHerr(h.id)}>
          <Ic n={h.ic} /><span>{h.n}</span>
        </button>
      ))}
    </nav>
  );
}

function Desliz({ etq, v, min, max, paso, fmt, onInput }) {
  return (
    <label class="ds"><span class="ds-e">{etq}</span><output>{fmt(v)}</output>
      <input type="range" min={min} max={max} step={paso} value={v} onInput={(e) => onInput(+e.currentTarget.value)} /></label>
  );
}
function Chips({ opciones, v, onElige, etq }) {
  return <div class="chips" role="radiogroup" aria-label={etq}>{opciones.map(([k, n]) => <button key={k} type="button" role="radio" aria-checked={v === k} class={`chip${v === k ? ' on' : ''}`} onClick={() => onElige(k)}>{n}</button>)}</div>;
}
const Nada = ({ t }) => <p class="pn-nota">{t}</p>;

function MiniFiltro({ m, t, f, activo, onClick }) {
  const [u, setU] = useState(null);
  useEffect(() => { let vivo = true; miniatura(m, t).then((x) => vivo && setU(x)); return () => { vivo = false; }; }, [m && m.url]);
  return (
    <button type="button" class={`fil${activo ? ' on' : ''}`} aria-pressed={activo} onClick={onClick}>
      <span class="fil-i" style={{ backgroundImage: u ? `url(${u})` : undefined, filter: filtroCss(f) }} /><span>{FILTROS[f].nombre}</span>
    </button>
  );
}

export function Panel({ herr, p, medios, sel, reloj, acc, pistas, voces, escuchando, puedeGrabar }) {
  const [t] = useReloj(reloj, 0.1);
  const ci = sel && sel.pista === 'clips' ? sel.i : -1, c = ci >= 0 ? p.pistas.clips[ci] : null, m = c && medios[c.archivo_id];
  const item = sel && sel.pista !== 'clips' ? p.pistas[sel.pista][sel.i] : null;
  const sinClip = <Nada t="Toca un clip en la línea de tiempo para usar esta herramienta." />;
  const quitar = <button type="button" class="chip pel" onClick={acc.eliminarSel}><Ic n="eliminar" s={18} />Eliminar</button>;

  if (!herr) return <Nada t="Selecciona un clip para recortarlo o elige una herramienta. Mueve el cabezal para revisar el video." />;
  if (herr === 'recortar') return !c ? sinClip : (
    <div class="pn">
      <p class="pn-t">Este clip dura <b>{fmtSeg(durClip(c))}</b> · El video, <b>{fmtSeg(p.duracion)}</b></p>
      <div class="rec">
        {['inicio', 'final'].map((l) => (
          <div class="rec-g" key={l}><span>{l === 'inicio' ? 'Inicio del clip' : 'Final del clip'}</span>
            <div><button type="button" class="chip" aria-label={`Quitar 0,1 segundos al ${l}`} onClick={() => acc.recortarPaso(l, -0.1)}>−0,1 s</button>
              <button type="button" class="chip" aria-label={`Añadir 0,1 segundos al ${l}`} onClick={() => acc.recortarPaso(l, 0.1)}>+0,1 s</button></div></div>
        ))}
      </div>
      <p class="pn-nota">También puedes arrastrar las asas moradas.</p>
    </div>
  );
  if (herr === 'ordenar') return !c ? sinClip : (
    <div class="pn">
      <p class="pn-t">Clip {ci + 1} de {p.pistas.clips.length}. También puedes mantenerlo pulsado y arrastrarlo.</p>
      <div class="chips">
        <button type="button" class="chip" disabled={ci === 0} onClick={() => acc.moverSel(-1)}><Ic n="izq" s={18} />Mover antes</button>
        <button type="button" class="chip" disabled={ci === p.pistas.clips.length - 1} onClick={() => acc.moverSel(1)}>Mover después<Ic n="der" s={18} /></button>
        <button type="button" class="chip" onClick={acc.duplicarSel}><Ic n="duplicar" s={18} />Duplicar</button>
        <button type="button" class="chip pel" disabled={p.pistas.clips.length < 2} onClick={acc.eliminarSel}><Ic n="eliminar" s={18} />Eliminar</button>
      </div>
    </div>
  );
  if (herr === 'velocidad') return !c ? sinClip : (
    <div class="pn">
      <Desliz etq="Velocidad" v={c.velocidad} min={0.5} max={2} paso={0.05} fmt={xx} onInput={(v) => acc.clip({ velocidad: v }, 'vel')} />
      <Chips etq="Velocidades rápidas" opciones={[[0.5, '0,5×'], [1, '1×'], [1.5, '1,5×'], [2, '2×']]} v={c.velocidad} onElige={(v) => acc.clip({ velocidad: v })} />
      <p class="pn-nota">Con esta velocidad el clip dura {fmtSeg(durClip(c))}.</p>
    </div>
  );
  if (herr === 'volumen') {
    if (item && (sel.pista === 'voz' || sel.pista === 'musica')) return <PanelAudio sel={sel} item={item} acc={acc} quitar={quitar} />;
    return !c ? sinClip : (
      <div class="pn">
        <Desliz etq="Volumen del clip" v={c.volumen} min={0} max={1} paso={0.01} fmt={pct} onInput={(v) => acc.clip({ volumen: v }, 'vol')} />
        <Chips etq="Volumen rápido" opciones={[[0, 'Sin sonido'], [0.5, '50 %'], [1, '100 %']]} v={c.volumen} onElige={(v) => acc.clip({ volumen: v })} />
      </div>
    );
  }
  if (herr === 'filtros') return !c ? sinClip : (
    <div class="pn"><div class="fils" role="group" aria-label="Filtros de color">{FILTRO_IDS.map((f) => <MiniFiltro key={f} m={m} t={c.desde} f={f} activo={c.filtro === f} onClick={() => acc.clip({ filtro: f })} />)}</div></div>
  );
  if (herr === 'transicion') return !c ? sinClip : ci === 0 ? <Nada t="La transición es la entrada de un clip después del primero. Elige otro clip de la línea de tiempo." /> : (
    <div class="pn">
      <Chips etq="Transición de entrada" v={c.transicion_entrada ? c.transicion_entrada.tipo : 'ninguna'} opciones={[['ninguna', 'Ninguna'], ...Object.entries(TRANSICIONES)]}
        onElige={(k) => acc.clip({ transicion_entrada: k === 'ninguna' ? undefined : { tipo: k, duracion: c.transicion_entrada ? c.transicion_entrada.duracion : 0.6 } })} />
      {c.transicion_entrada && <Desliz etq="Duración" v={c.transicion_entrada.duracion} min={0.2} max={1.5} paso={0.1} fmt={fmtSeg} onInput={(v) => acc.clip({ transicion_entrada: { ...c.transicion_entrada, duracion: v } }, 'trd')} />}
      <p class="pn-nota">La transición ocurre al empezar este clip, a partir del clip anterior.</p>
    </div>
  );
  if (herr === 'movimiento') {
    const act = Object.keys(KEN_BURNS).find((k) => (k === 'ninguno' ? !c || !c.ken_burns : c && c.ken_burns && JSON.stringify(c.ken_burns) === JSON.stringify({ de: KEN_BURNS[k].de, a: KEN_BURNS[k].a }))) || 'otro';
    return !c ? sinClip : (
      <div class="pn">
        <Chips etq="Movimiento de cámara" v={act} opciones={Object.entries(KEN_BURNS).map(([k, o]) => [k, o.nombre])} onElige={(k) => acc.clip({ ken_burns: k === 'ninguno' ? undefined : { de: KEN_BURNS[k].de, a: KEN_BURNS[k].a } })} />
        <p class="pn-nota">Mueve el encuadre poco a poco durante el clip. Va bien con fotos.</p>
      </div>
    );
  }
  if (herr === 'encuadre') return (
    <div class="pn">
      <div class="fmts" role="radiogroup" aria-label="Formato del video">
        {Object.entries(FORMATOS).map(([k, f]) => (
          <button key={k} type="button" role="radio" aria-checked={p.formato === k} class={`fmt${p.formato === k ? ' on' : ''}`} onClick={() => acc.formato(k)}>
            <i style={{ aspectRatio: `${f.ancho}/${f.alto}` }} /><b>{k}</b><span>{f.uso}</span>
          </button>
        ))}
      </div>
      {c ? <>
        <Desliz etq="Acercar" v={c.encuadre.zoom} min={1} max={3} paso={0.05} fmt={xx} onInput={(v) => acc.clip({ encuadre: { ...c.encuadre, zoom: v } }, 'zoom')} />
        <div class="chips"><button type="button" class="chip" onClick={() => acc.clip({ encuadre: { x: 0.5, y: 0.5, zoom: 1 } })}>Centrar y restablecer</button></div>
        <p class="pn-nota">Arrastra la vista previa para mover el encuadre de este clip.</p>
      </> : sinClip}
    </div>
  );
  if (herr === 'texto') {
    const o = sel && sel.pista === 'texto' ? item : null, k = o ? sel.i : -1;
    return (
      <div class="pn">
        {!o && <><button type="button" class="btn-sec" onClick={acc.agregarTexto}><Ic n="mas" s={20} />Añadir texto en {fmtTiempo(t)}</button><p class="pn-nota">El texto aparece 3 segundos. Cambia su duración con las asas de la línea de tiempo.</p></>}
        {o && <>
          <label class="ds"><span class="ds-e">Texto</span><input class="campo" type="text" maxLength={80} value={o.texto} onInput={(e) => acc.item('texto', k, { texto: e.currentTarget.value }, 'txt')} /></label>
          <Chips etq="Estilo del texto" v={o.estilo} opciones={Object.entries(ESTILOS)} onElige={(v) => acc.item('texto', k, { estilo: v })} />
          <Chips etq="Animación de entrada" v={o.animacion} opciones={Object.entries(ANIMACIONES)} onElige={(v) => acc.item('texto', k, { animacion: v })} />
          <Desliz etq="Tamaño" v={o.tam} min={24} max={200} paso={2} fmt={(v) => `${v}`} onInput={(v) => acc.item('texto', k, { tam: v }, 'tam')} />
          <Chips etq="Posición" v={o.y < 0.3 ? 'a' : o.y > 0.65 ? 'b' : 'c'} opciones={[['a', 'Arriba'], ['c', 'Centro'], ['b', 'Abajo']]} onElige={(v) => acc.item('texto', k, { x: 0.5, y: v === 'a' ? 0.15 : v === 'c' ? 0.5 : 0.82 })} />
          <p class="pn-nota">También puedes arrastrar el texto sobre la vista previa.</p>{quitar}
        </>}
      </div>
    );
  }
  if (herr === 'stickers') {
    const o = sel && sel.pista === 'stickers' ? item : null, k = o ? sel.i : -1;
    return (
      <div class="pn">
        {o && <><Desliz etq="Tamaño" v={o.escala} min={0.3} max={3} paso={0.05} fmt={xx} onInput={(v) => acc.item('stickers', k, { escala: v }, 'esc')} />
          <Desliz etq="Giro" v={o.giro} min={-180} max={180} paso={5} fmt={(v) => `${v}°`} onInput={(v) => acc.item('stickers', k, { giro: v }, 'giro')} />{quitar}</>}
        <p class="pn-nota">Toca uno para ponerlo en {fmtTiempo(t)}.</p>
        <div class="stks">{STICKERS.map((s) => <button key={s.id} type="button" class="stk" aria-label={`Añadir sticker ${s.nombre}`} onClick={() => acc.agregarSticker(s.id)}><svg viewBox="0 0 100 100" stroke="#24162F" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" dangerouslySetInnerHTML={{ __html: s.svg }} /></button>)}</div>
      </div>
    );
  }
  if (herr === 'voz') {
    const o = sel && sel.pista === 'voz' ? item : null;
    return (
      <div class="pn">
        {o && <PanelAudio sel={sel} item={o} acc={acc} quitar={quitar} />}
        <p class="pn-nota">{voces.length ? `Toca una grabación para ponerla en ${fmtTiempo(t)}.` : 'Todavía no hay grabaciones de voz.'}</p>
        <div class="lista">{voces.map((v) => <button key={v.id} type="button" class="fila" onClick={() => acc.agregarVoz(v.id)}><Ic n="voz" s={20} /><span>{v.nombre || 'Voz'}</span><small>{v.duracion ? fmtSeg(Math.round(v.duracion * 10) / 10) : ''}</small></button>)}</div>
        {puedeGrabar && <button type="button" class="btn-sec" onClick={acc.grabarVoz}><Ic n="voz" s={20} />Grabar o cambiar mi voz</button>}
      </div>
    );
  }
  if (herr === 'musica') {
    const o = sel && sel.pista === 'musica' ? item : null;
    return (
      <div class="pn">
        {o && <PanelAudio sel={sel} item={o} acc={acc} quitar={quitar} />}
        <p class="pn-nota">{pistas.length ? 'Escucha 20 segundos y toca «Usar» para ponerla desde el inicio.' : 'No hay pistas de música disponibles ahora.'}</p>
        <div class="lista">{pistas.map((v) => (
          <div key={v.id} class="fila"><Ic n="musica" s={20} /><span>{v.nombre}</span><small>{v.duracion ? fmtSeg(Math.round(v.duracion)) : ''}</small>
            <button type="button" class="chip" aria-pressed={escuchando === v.id} onClick={() => acc.escuchar(v)}>{escuchando === v.id ? 'Parar' : 'Escuchar'}</button>
            <button type="button" class="chip on" onClick={() => acc.agregarMusica(v.id)}>Usar</button></div>
        ))}</div>
      </div>
    );
  }
  return null;
}
function PanelAudio({ sel, item, acc, quitar }) {
  return (
    <div class="pn-in">
      <Desliz etq={sel.pista === 'voz' ? 'Volumen de la voz' : 'Volumen de la música'} v={item.volumen} min={0} max={1} paso={0.01} fmt={pct} onInput={(v) => acc.item(sel.pista, sel.i, { volumen: v }, 'vola')} />
      {sel.pista === 'musica' && <Desliz etq="Fundido al empezar y al terminar" v={item.fundido} min={0} max={5} paso={0.5} fmt={(v) => (v ? fmtSeg(v) : 'Sin fundido')} onInput={(v) => acc.item('musica', sel.i, { fundido: v }, 'fun')} />}
      {quitar}
    </div>
  );
}
