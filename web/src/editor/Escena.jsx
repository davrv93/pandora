// Vista previa: un solo <video> decodificando (el resto, imágenes), sincronizado con el reloj. Texto y stickers son DOM.
import { useEffect, useRef, useState } from 'preact/hooks';
import { FORMATOS, indiceClipEn, cssEncuadre, encuadreEn, estadoTransicion, estadoTexto, volumenMusica, durClip } from './proyecto.js';
import { STICKER_POR_ID, svgSticker } from './stickers.js';
import { tipoMedio } from './medios.js';
import { useReloj } from './reloj.js';

export const filtroCss = (f) => (f && f !== 'natural' ? `url(#pnd-f-${f})` : 'none');

export function Escena({ p, medios, reloj, sel, herramienta, onItem, onEncuadre, onSel }) {
  const [t] = useReloj(reloj);
  const marco = useRef(), vid = useRef(), pm = useRef({}); pm.current = { p, medios };
  const [esc, setEsc] = useState(0.2), [vinculo, setVinculo] = useState(0);
  const F = FORMATOS[p.formato], fo = F.ancho / F.alto;

  // Escala de texto: lado corto del cuadro / 1080
  useEffect(() => {
    const el = marco.current;
    if (!el) return;
    let vivo = true;
    const medir = () => { if (!vivo || !el.isConnected) return; const b = el.getBoundingClientRect(); setEsc(Math.min(b.width, b.height) / 1080); };
    medir();
    const r = new ResizeObserver(medir);
    r.observe(el); return () => { vivo = false; r.disconnect(); };
  }, []);

  // Sincronía de medios con el reloj
  useEffect(() => {
    const v = vid.current, audios = new Map();
    const audio = (k, url) => { let a = audios.get(k); if (!a) { a = new Audio(); a.preload = 'auto'; a.src = url; audios.set(k, a); } return a; };
    const sync = (t, play) => {
      const { p, medios } = pm.current;
      const i = indiceClipEn(p, t), c = p.pistas.clips[i], m = c && medios[c.archivo_id];
      if (c && m && tipoMedio(m) === 'video') {
        if (v.getAttribute('src') !== m.url) v.src = m.url;
        const alvo = c.desde + Math.min(t - c.en, durClip(c)) * c.velocidad;
        v.volume = c.volumen; if (v.playbackRate !== c.velocidad) v.playbackRate = c.velocidad;
        if (play && t < p.duracion) { if (v.paused) v.play().catch(() => {}); if (Math.abs(v.currentTime - alvo) > 0.3) v.currentTime = alvo; }
        else { if (!v.paused) v.pause(); if (Math.abs(v.currentTime - alvo) > 0.04) v.currentTime = alvo; }
      } else if (!v.paused) v.pause();
      // voz y música
      const todos = [...p.pistas.voz.map((o, k) => ['v' + k, o, o.archivo_id, 'voz']), ...p.pistas.musica.map((o, k) => ['m' + k, o, o.pista_id, 'musica'])];
      const vivos = new Set();
      for (const [k, o, id, tipo] of todos) {
        const md = medios[id]; if (!md) continue;
        const clave = k + id; vivos.add(clave);
        if (!play && !audios.has(clave)) continue;
        const a = audio(clave, md.url), local = t - o.en, dentro = play && local >= 0 && local < (md.duracion || 1e9) && t < p.duracion;
        a.volume = tipo === 'musica' ? Math.min(1, Math.max(0, volumenMusica(o, t, p.duracion, md.duracion))) : o.volumen;
        if (dentro) { if (a.paused) { a.currentTime = local; a.play().catch(() => {}); } else if (Math.abs(a.currentTime - local) > 0.35) a.currentTime = local; }
        else if (!a.paused) a.pause();
      }
      for (const [k, a] of audios) if (!vivos.has(k)) { a.pause(); a.removeAttribute('src'); audios.delete(k); }
    };
    const baja = reloj.suscribir(sync); sync(reloj.t, reloj.playing);
    const refresca = () => sync(reloj.t, reloj.playing);
    const vinc = () => setVinculo((x) => x + 1);
    v.addEventListener('loadedmetadata', vinc); window.addEventListener('pnd-medios', refresca);
    return () => { baja(); v.pause(); v.removeAttribute('src'); v.load(); audios.forEach((a) => { a.pause(); a.removeAttribute('src'); }); v.removeEventListener('loadedmetadata', vinc); window.removeEventListener('pnd-medios', refresca); };
  }, [reloj]);
  useEffect(() => { window.dispatchEvent(new Event('pnd-medios')); }, [p, medios]);

  const i = indiceClipEn(p, t), c = p.pistas.clips[i], m = c && medios[c.archivo_id], tm = tipoMedio(m);
  const fa = m && m.ancho && m.alto ? m.ancho / m.alto : (vid.current && vid.current.videoWidth ? vid.current.videoWidth / vid.current.videoHeight : fo);
  let capa = {}, med = {};
  if (c) {
    const enc = encuadreEn(c, t), css = cssEncuadre(enc, fa, fo);
    med = { ...css, filter: filtroCss(c.filtro) };
    const tr = c.transicion_entrada;
    if (tr && t - c.en < tr.duracion) { const e = estadoTransicion(tr.tipo, (t - c.en) / tr.duracion); capa = { opacity: e.op, transform: `translateX(${e.dx * 100}%) scale(${e.esc})` }; }
  }

  // arrastre en la vista previa: mover el ítem elegido o el encuadre
  const arr = useRef(null);
  const abajo = (e) => {
    const b = marco.current.getBoundingClientRect(), el = e.target.closest('[data-it]');
    if (el) {
      const [pista, k] = el.dataset.it.split(':'), n = +k;
      onSel({ pista, i: n });
      const it = p.pistas[pista][n]; arr.current = { tipo: 'item', pista, i: n, x0: e.clientX, y0: e.clientY, ox: it.x, oy: it.y, b };
    } else if (herramienta === 'encuadre' && c && sel && sel.pista === 'clips') {
      arr.current = { tipo: 'enc', x0: e.clientX, y0: e.clientY, ox: c.encuadre.x, oy: c.encuadre.y, b, v: cssV(c, fa, fo) };
    } else return;
    marco.current.setPointerCapture(e.pointerId);
  };
  const mueve = (e) => {
    const a = arr.current; if (!a) return;
    const dx = (e.clientX - a.x0) / a.b.width, dy = (e.clientY - a.y0) / a.b.height;
    if (a.tipo === 'item') onItem(a.pista, a.i, { x: a.ox + dx, y: a.oy + dy });
    else onEncuadre({ x: a.ox - dx * a.v.w, y: a.oy - dy * a.v.h });
  };
  const arriba = () => { arr.current = null; };

  const selVisible = (pista, k) => sel && sel.pista === pista && sel.i === k;
  const arrastrable = (sel && (sel.pista === 'texto' || sel.pista === 'stickers')) || herramienta === 'encuadre';
  return (
    <div class="pv-caja">
      <div class={`pv${arrastrable ? ' pv-arr' : ''}`} ref={marco} style={{ aspectRatio: `${F.ancho} / ${F.alto}`, '--ar': F.ancho / F.alto, '--esc': `${esc}px` }}
        onPointerDown={abajo} onPointerMove={mueve} onPointerUp={arriba} onPointerCancel={arriba}>
        <div class="pv-capa" style={capa}>
          <video ref={vid} class="pv-med" playsInline preload="auto" style={tm === 'video' ? med : { display: 'none' }} />
          {tm === 'imagen' && <img class="pv-med" src={m.url} alt="" draggable={false} style={med} />}
        </div>
        {c && !m && <p class="pv-falta">Este archivo ya no está disponible.<br />Se guardó el proyecto, pero hay que volver a crearlo.</p>}
        {p.pistas.stickers.map((s, k) => t >= s.en && t < s.hasta && STICKER_POR_ID[s.id] && (
          <div key={'s' + k} data-it={`stickers:${k}`} class={`pv-st${selVisible('stickers', k) ? ' on' : ''}`}
            style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%`, width: `calc(${270 * s.escala} * var(--esc))`, transform: `translate(-50%,-50%) rotate(${s.giro}deg)` }}
            dangerouslySetInnerHTML={{ __html: svgSticker(s.id) }} />
        ))}
        {p.pistas.texto.map((o, k) => {
          if (!(t >= o.en && t < o.hasta)) return null;
          const e = estadoTexto(o.animacion, t - o.en, o.hasta - o.en), ch = [...o.texto], n = Math.ceil(ch.length * e.chars);
          return (
            <div key={'t' + k} data-it={`texto:${k}`} class={`pv-tx pv-${o.estilo}${selVisible('texto', k) ? ' on' : ''}`}
              style={{ left: `${o.x * 100}%`, top: `${o.y * 100}%`, fontSize: `calc(${o.tam} * var(--esc))`, opacity: e.op, transform: `translate(-50%, calc(-50% + ${e.dy} * var(--esc)))` }}>
              {ch.slice(0, n).join('')}<span class="pv-oculto">{ch.slice(n).join('')}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
function cssV(c, fa, fo) { const w1 = fo < fa ? fo / fa : 1, h1 = fo < fa ? 1 : fa / fo, z = Math.min(3, Math.max(1, c.encuadre.zoom)); return { w: w1 / z, h: h1 / z }; }
