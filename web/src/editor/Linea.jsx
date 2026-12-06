// Línea de tiempo: pistas de clips, texto, stickers, voz y música; cabezal arrastrable; zoom con pellizco, rueda y botones.
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { durClip, fmtTiempo, fmtSeg, MIN_CLIP } from './proyecto.js';
import { STICKER_POR_ID, svgSticker } from './stickers.js';
import { tipoMedio, miniatura, onda } from './medios.js';

export const PAD = 30, PPS_MIN = 8, PPS_MAX = 320;
const FILAS = [['clips', 'Clips'], ['texto', 'Texto'], ['stickers', 'Stickers'], ['voz', 'Voz'], ['musica', 'Música']];
const PASOS = [0.5, 1, 2, 5, 10, 15, 30, 60, 120];

function Mini({ m, t, ancho }) {
  const [u, setU] = useState(null);
  useEffect(() => { let vivo = true; miniatura(m, t).then((x) => vivo && setU(x)); return () => { vivo = false; }; }, [m && m.url, Math.round(t * 2)]);
  return <span class="bl-mini" style={u ? { backgroundImage: `url(${u})`, backgroundSize: 'auto 100%' } : null} />;
}
function Onda({ m }) {
  const [pk, setPk] = useState(null);
  useEffect(() => { let vivo = true; onda(m).then((x) => vivo && setPk(x)); return () => { vivo = false; }; }, [m && m.url]);
  const a = pk || Array.from({ length: 80 }, (_, i) => 0.35 + 0.3 * Math.abs(Math.sin(i * 0.7)));
  return <svg class="bl-onda" viewBox="0 0 80 20" preserveAspectRatio="none" aria-hidden="true"><path d={a.map((v, i) => `M${i + 0.5} ${10 - v * 8.5}V${10 + v * 8.5}`).join('')} stroke="currentColor" stroke-width="0.7" fill="none" vector-effect="non-scaling-stroke" /></svg>;
}

export function Linea({ p, medios, sel, onSel, reloj, pps, setPps, acc, zoomRef }) {
  const sc = useRef(), li = useRef(), cab = useRef(), g = useRef(null), ppsR = useRef(pps), ancla = useRef(null);
  useEffect(() => () => clearTimeout(g.current?.timer), []);
  const [arr, setArr] = useState(null); // {pista,i,dx} arrastrando un bloque
  if (!pps) pps = 24;
  ppsR.current = pps;
  const X = (t) => PAD + t * pps;
  const tDe = (cx) => { const b = sc.current.getBoundingClientRect(); return (cx - b.left + sc.current.scrollLeft - PAD) / ppsR.current; };

  // zoom anclado
  const zoom = (nuevo, tAncla, xPantalla) => {
    nuevo = Math.min(PPS_MAX, Math.max(PPS_MIN, nuevo)); if (Math.abs(nuevo - ppsR.current) < 0.01) return;
    ancla.current = { t: tAncla, x: xPantalla }; setPps(nuevo);
  };
  useLayoutEffect(() => { if (ancla.current) { sc.current.scrollLeft = PAD + ancla.current.t * pps - ancla.current.x; ancla.current = null; } }, [pps]);
  const zoomBoton = (k) => {
    const s = sc.current, x = PAD + reloj.t * ppsR.current - s.scrollLeft;
    if (x > 0 && x < s.clientWidth) zoom(ppsR.current * k, reloj.t, x);
    else zoom(ppsR.current * k, (s.scrollLeft + s.clientWidth / 2 - PAD) / ppsR.current, s.clientWidth / 2);
  };

  zoomRef.current = zoomBoton;
  useLayoutEffect(() => { const a = (sc.current.clientWidth - PAD - 70) / Math.max(3, p.duracion); setPps(Math.min(PPS_MAX, Math.max(18, a))); }, []); // ajusta el video al ancho disponible

  // cabezal: posición y seguimiento durante la reproducción
  useEffect(() => reloj.suscribir((t, play) => {
    if (cab.current) cab.current.style.transform = `translateX(${PAD + t * ppsR.current}px)`;
    const s = sc.current, x = PAD + t * ppsR.current;
    if (play && (x > s.scrollLeft + s.clientWidth - 50 || x < s.scrollLeft)) s.scrollLeft = Math.max(0, x - 50);
  }), [reloj]);
  useLayoutEffect(() => { if (cab.current) cab.current.style.transform = `translateX(${PAD + reloj.t * pps}px)`; }, [pps, reloj]);

  // pellizco (táctil), rueda y trackpad
  useEffect(() => {
    const s = sc.current; let d0 = 0, p0 = 0, tA = 0;
    const dist = (e) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    const medio = (e) => (e.touches[0].clientX + e.touches[1].clientX) / 2 - s.getBoundingClientRect().left;
    const ts = (e) => { if (e.touches.length === 2) { g.current = null; setArr(null); d0 = dist(e); p0 = ppsR.current; tA = (s.scrollLeft + medio(e) - PAD) / p0; } };
    const tm = (e) => {
      if (e.touches.length === 2 && d0) { e.preventDefault(); zoom(p0 * dist(e) / d0, tA, medio(e)); }
      else if (g.current && (g.current.modo === 'mov')) e.preventDefault();
    };
    const te = (e) => { if (e.touches.length < 2) d0 = 0; };
    const rueda = (e) => {
      if (e.ctrlKey || e.metaKey) { e.preventDefault(); const x = e.clientX - s.getBoundingClientRect().left; zoom(ppsR.current * Math.exp(-e.deltaY * 0.01), (s.scrollLeft + x - PAD) / ppsR.current, x); }
      else if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && s.scrollWidth > s.clientWidth) { e.preventDefault(); s.scrollLeft += e.deltaY; }
    };
    s.addEventListener('touchstart', ts, { passive: true }); s.addEventListener('touchmove', tm, { passive: false });
    s.addEventListener('touchend', te); s.addEventListener('wheel', rueda, { passive: false });
    return () => { s.removeEventListener('touchstart', ts); s.removeEventListener('touchmove', tm); s.removeEventListener('touchend', te); s.removeEventListener('wheel', rueda); };
  }, []);

  /* ---- gestos sobre bloques, asas y cabezal ---- */
  const cabezalA = (cx) => { reloj.pausar(); reloj.ir(tDe(cx)); const s = sc.current, b = s.getBoundingClientRect(); if (cx < b.left + 36) s.scrollLeft -= 14; else if (cx > b.right - 36) s.scrollLeft += 14; };
  const abajo = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const el = e.target.closest('[data-k]'), k = el && el.dataset.k, lienzo = li.current;
    if (k === 'cab' || k === 'regla') { g.current = { modo: 'cab' }; lienzo.setPointerCapture(e.pointerId); cabezalA(e.clientX); return; }
    if (k === 'asa') { const [pista, i] = el.dataset.b.split(':'); const it = p.pistas[pista][+i]; g.current = { modo: 'asa', pista, i: +i, lado: el.dataset.l, x0: e.clientX, orig: it }; lienzo.setPointerCapture(e.pointerId); reloj.pausar(); return; }
    if (k === 'bl') {
      const [pista, i] = el.dataset.b.split(':'), id = e.pointerId, tacto = e.pointerType !== 'mouse';
      const gg = g.current = { modo: 'esp', pista, i: +i, x0: e.clientX, y0: e.clientY, orig: p.pistas[pista][+i], tacto };
      if (tacto) gg.timer = setTimeout(() => { if (g.current === gg) { gg.modo = 'mov'; try { lienzo.setPointerCapture(id); } catch {} navigator.vibrate && navigator.vibrate(12); setArr({ pista, i: +i, dx: 0 }); } }, 320);
      return;
    }
    g.current = { modo: 'fondo', x0: e.clientX, y0: e.clientY };
  };
  const mueve = (e) => {
    const gg = g.current; if (!gg) return;
    const dx = e.clientX - gg.x0, dy = e.clientY - (gg.y0 || 0);
    if (gg.modo === 'cab') cabezalA(e.clientX);
    else if (gg.modo === 'asa') acc.asa(gg.pista, gg.i, gg.lado, dx / ppsR.current, gg.orig);
    else if (gg.modo === 'esp') {
      if (gg.tacto) { if (Math.hypot(dx, dy) > 9) { clearTimeout(gg.timer); g.current = null; } }
      else if (Math.abs(dx) > 4) { gg.modo = 'mov'; try { li.current.setPointerCapture(e.pointerId); } catch {} setArr({ pista: gg.pista, i: gg.i, dx }); }
    } else if (gg.modo === 'mov') {
      setArr({ pista: gg.pista, i: gg.i, dx });
      if (gg.pista !== 'clips') acc.itemA(gg.pista, gg.i, gg.orig.en + dx / ppsR.current);
      const s = sc.current, b = s.getBoundingClientRect(); if (e.clientX < b.left + 30) s.scrollLeft -= 10; else if (e.clientX > b.right - 30) s.scrollLeft += 10;
    }
  };
  const termina = (e, cancel) => {
    const gg = g.current; g.current = null; if (!gg) return; clearTimeout(gg.timer);
    if (gg.modo === 'esp' && !cancel) acc.sel({ pista: gg.pista, i: gg.i });
    else if (gg.modo === 'mov' && !cancel && gg.pista === 'clips') {
      const cs = p.pistas.clips, c = cs[gg.i], centro = c.en + durClip(c) / 2 + (e.clientX - gg.x0) / ppsR.current;
      const j = cs.filter((o, k) => k !== gg.i && o.en + durClip(o) / 2 < centro).length;
      acc.moverClip(gg.i, j);
    } else if (gg.modo === 'fondo' && !cancel && Math.hypot(e.clientX - gg.x0, e.clientY - gg.y0) < 6) acc.sel(null);
    setArr(null);
  };

  const ancho = Math.max(PAD * 2 + 160 + p.duracion * pps, 0);
  const paso = PASOS.find((x) => x * pps >= 64) || 120, marcas = [];
  for (let s = 0; s <= p.duracion + 1e-6; s += paso) marcas.push(s);

  const bloque = (pista, o, i, dur, cls, contenido) => {
    const sel1 = sel && sel.pista === pista && sel.i === i, mov = arr && arr.pista === pista && arr.i === i;
    const x = X(o.en) + (mov && pista !== 'clips' ? 0 : mov ? arr.dx : 0), w = Math.max(6, dur * pps);
    return (
      <div key={pista + i} class={`bl ${cls}${sel1 ? ' sel' : ''}${mov ? ' mov' : ''}`} data-k="bl" data-b={`${pista}:${i}`} role="button" tabIndex={0} aria-pressed={!!sel1}
        aria-label={`${FILAS.find(([k]) => k === pista)[1]} ${i + 1}, desde ${fmtSeg(o.en)}, duración ${fmtSeg(dur)}`}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); acc.sel({ pista, i }); } }} style={{ left: `${x}px`, width: `${w}px` }}>
        {contenido}
        {sel1 && pista !== 'voz' && pista !== 'musica' && <><span class="asa asa-i" data-k="asa" data-b={`${pista}:${i}`} data-l="inicio" aria-hidden="true" /><span class="asa asa-d" data-k="asa" data-b={`${pista}:${i}`} data-l="final" aria-hidden="true" /></>}
      </div>
    );
  };
  const dMedio = (id) => (medios[id] && medios[id].duracion) || 0;

  return (
    <div class="tl" role="group" aria-label="Línea de tiempo">
      <div class="tl-etq" aria-hidden="true"><span class="tl-reg-e" />{FILAS.map(([k, n]) => <span key={k} class={`tl-e tl-e-${k}`}>{n}</span>)}</div>
      <div class="tl-sc" ref={sc} tabIndex={0} aria-label="Línea de tiempo: se desplaza de lado, pellizca para acercar">
        <div class="tl-li" ref={li} style={{ width: `${ancho}px` }} onPointerDown={abajo} onPointerMove={mueve} onPointerUp={(e) => termina(e, false)} onPointerCancel={(e) => termina(e, true)}>
          <div class="tl-regla" data-k="regla" style={{ backgroundImage: `repeating-linear-gradient(90deg, var(--borde) 0 1px, transparent 1px ${paso * pps / 4}px)`, backgroundSize: `100% 7px`, backgroundPosition: `${PAD}px bottom`, backgroundRepeat: 'repeat-x' }}>
            {marcas.map((s) => <span key={s} class="tl-marca" style={{ left: `${X(s)}px` }}>{paso < 1 ? `${fmtTiempo(s)}${s % 1 ? ',5' : ''}` : fmtTiempo(s)}</span>)}
          </div>
          <div class="tl-fila tl-f-clips">
            {p.pistas.clips.map((c, i) => bloque('clips', c, i, durClip(c), 'bl-clip',
              <><Mini m={medios[c.archivo_id]} t={c.desde} /><span class="bl-et">{`${i + 1} · ${fmtSeg(durClip(c))}${c.velocidad !== 1 ? ` · ×${String(c.velocidad).replace('.', ',')}` : ''}${medios[c.archivo_id] ? '' : ' · sin archivo'}`}</span>{c.transicion_entrada && <i class="bl-tr" title="Transición" />}</>))}
          </div>
          <div class="tl-fila">{p.pistas.texto.map((o, i) => bloque('texto', o, i, o.hasta - o.en, 'bl-texto', <span class="bl-et">{o.texto}</span>))}</div>
          <div class="tl-fila">{p.pistas.stickers.map((o, i) => bloque('stickers', o, i, o.hasta - o.en, 'bl-stk', <span class="bl-et"><span class="bl-sv" dangerouslySetInnerHTML={{ __html: svgSticker(o.id) }} />{STICKER_POR_ID[o.id] ? STICKER_POR_ID[o.id].nombre : o.id}</span>))}</div>
          <div class="tl-fila">{p.pistas.voz.map((o, i) => bloque('voz', o, i, dMedio(o.archivo_id) || 2, 'bl-voz', <Onda m={medios[o.archivo_id]} />))}</div>
          <div class="tl-fila">{p.pistas.musica.map((o, i) => bloque('musica', { ...o }, i, Math.min(dMedio(o.pista_id) || p.duracion, Math.max(0.5, p.duracion - o.en)), 'bl-mus', <><Onda m={medios[o.pista_id]} /><span class="bl-et">{(medios[o.pista_id] && medios[o.pista_id].nombre) || 'Música'}</span></>))}</div>
          <div class="tl-cab" ref={cab}><i data-k="cab" /></div>
        </div>
      </div>
    </div>
  );
}
