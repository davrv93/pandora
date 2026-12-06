// La caja de Pandora. Contrato del shell:
//   <Caja progreso={0..1} estado="cerrada" | "abriendo" | "abierta" />
// Por defecto se ve la caja SVG (UX_DIRECCION §5, alternativa sin WebGL), que es la que verá la mayoría.
// Solo si el equipo puede (WebGL real, no modesto, sin «reducir movimiento», sin ahorro de datos) se carga
// OGL de forma perezosa y una escena 3D ligera se funde encima. Si se pierde el contexto o va lento, vuelve
// al SVG sin parpadeo. Es decorativa: todo lo que informa (etapa, tiempo) es texto en la pantalla.
//   progreso  0..1, solo sube dentro de una tarea. `abierta` equivale a 1 y `cerrada` con progreso 0 a 0.
//   modo      'auto' (por defecto) | 'svg' (forzar respaldo) | 'webgl' (probar; sin las heurísticas de equipo)
import { useEffect, useRef, useState } from 'preact/hooks';
import { equipoModesto, puedeWebGL, sinMovimiento } from './soporte.js';

const CHISPA = 'M0-7C.7-1.8 1.8-.7 7 0C1.8.7.7 1.8 0 7C-.7 1.8-1.8.7-7 0C-1.8-.7-.7-1.8 0-7Z';
const CHISPAS = [[66, 44, 1], [100, 16, 1.2], [136, 40, .9], [84, -6, .8], [122, -14, .85], [54, 8, .7]];
const ANG = 46; // grados de apertura máxima (los mismos que la escena 3D)

let uid = 0;
let hayCss = false;
const CSS = `
.pj-caja{position:relative;display:block;width:100%;max-width:220px;aspect-ratio:200/190;contain:layout style}
.pj-caja>*{position:absolute;inset:0;width:100%;height:100%}
.pj-caja canvas{display:block;opacity:0;transition:opacity .2s linear}
.pj-caja[data-modo=webgl] canvas{opacity:1}
.pj-caja[data-modo=webgl] .cj-fondo{visibility:hidden;transition:visibility 0s linear .22s}
.caja-svg{display:block;width:100%;height:100%;overflow:visible}
.cj-sombra{fill:#24162F;opacity:.18}
.cj-int{fill:#33238A;stroke:#24162F;stroke-width:2.4}
.cj-fondo-luz{fill:#F5BD55;opacity:var(--l,0);transition:opacity .6s var(--sale,ease)}
.cj-luz{opacity:var(--l,0);transition:opacity .6s var(--sale,ease)}
.cj-cara{stroke:#24162F;stroke-width:2.4;stroke-linejoin:round}
.cj-brillo{fill:none;stroke:#D9D1FF;stroke-width:2;stroke-linecap:round;opacity:.7}
.cj-banda{fill:none;stroke:#24162F;stroke-width:1.6;opacity:.35}
.cj-tapa{transform-box:view-box;transform-origin:160px 88px;transform:rotate(var(--a,0deg));transition:transform .6s cubic-bezier(.34,1.45,.64,1)}
.cj-tapa-f{stroke:#24162F;stroke-width:2.4;stroke-linejoin:round}
.cj-borde{fill:none;stroke:#F5BD55;stroke-width:3.4;stroke-linecap:round}
.cj-tapa-b{fill:none;stroke:#E4DEFF;stroke-width:2;stroke-linecap:round;opacity:.8}
.cj-estrella{fill:#FFF6D6;stroke:#E9A82C;stroke-width:.9;stroke-linejoin:round}
.cj-chispas{opacity:var(--c,0);transition:opacity .6s var(--sale,ease)}
.cj-chispa{fill:#F5BD55}
.pj-caja[data-vivo] .cj-chispa{animation:cj-brilla 2.6s ease-in-out infinite}
.pj-caja[data-vivo] g:nth-child(2n) .cj-chispa{animation-delay:-.9s}
.pj-caja[data-vivo] g:nth-child(3n) .cj-chispa{animation-delay:-1.7s}
@keyframes cj-brilla{50%{opacity:.35}}
.pj-caja[data-quieta] .cj-tapa{transition:none}
.pj-caja[data-quieta] .cj-luz,.pj-caja[data-quieta] .cj-fondo-luz,.pj-caja[data-quieta] .cj-chispas{transition:opacity .12s linear}
@media (prefers-reduced-motion:reduce){.cj-tapa{transition:none}.cj-luz,.cj-fondo-luz,.cj-chispas{transition:opacity .12s linear}.pj-caja .cj-chispa{animation:none!important}}
`;
function estilos() {
  if (hayCss || typeof document === 'undefined') return;
  hayCss = true;
  const s = document.createElement('style');
  s.setAttribute('data-caja', '');
  s.textContent = CSS;
  document.head.appendChild(s);
}

function dibujo(id) {
  const ch = CHISPAS.map((p) => `<g transform="translate(${p[0]} ${p[1]}) scale(${p[2]})"><path class="cj-chispa" d="${CHISPA}"/></g>`).join('');
  return `<svg class="caja-svg" viewBox="0 -30 200 190" aria-hidden="true" focusable="false"><defs>` +
    `<linearGradient id="cl${id}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#FFE9A8" stop-opacity=".95"/><stop offset="1" stop-color="#F5BD55" stop-opacity="0"/></linearGradient>` +
    `<linearGradient id="cc${id}" x1=".1" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="#8F7CF5"/><stop offset="1" stop-color="#6A52E0"/></linearGradient>` +
    `<linearGradient id="ct${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#B2A5FF"/><stop offset="1" stop-color="#8F7CF5"/></linearGradient></defs>` +
    `<ellipse class="cj-sombra" cx="100" cy="150" rx="68" ry="7"/>` +
    `<ellipse class="cj-int" cx="100" cy="88" rx="60" ry="11"/>` +
    `<ellipse class="cj-fondo-luz cj-glow" cx="100" cy="90" rx="48" ry="6.5"/>` +
    `<g class="cj-luz"><path d="M52 91L148 91L172 -30L28 -30Z" fill="url(#cl${id})"/></g>` +
    `<g class="cj-chispas">${ch}</g>` +
    `<path class="cj-cara" fill="url(#cc${id})" d="M40 88A60 11 0 0 0 160 88V136Q160 148 148 148H52Q40 148 40 136Z"/>` +
    `<path class="cj-brillo" d="M49 106V132"/><path class="cj-banda" d="M41 120H159"/>` +
    `<path class="cj-estrella" d="M100 107c.6 5 1.6 6 6.6 6.6c-5 .6-6 1.6-6.6 6.6c-.6-5-1.6-6-6.6-6.6c5-.6 6-1.6 6.6-6.6Z"/>` +
    `<g class="cj-tapa"><path class="cj-tapa-f" fill="url(#ct${id})" d="M38 88V76Q38 54 64 54H136Q162 54 162 76V88A62 11 0 0 1 38 88Z"/>` +
    `<path class="cj-borde" d="M40 87A60 9.5 0 0 0 160 87"/><path class="cj-tapa-b" d="M50 72Q54 63 68 62"/></g></svg>`;
}

const lim = (x) => Math.min(1, Math.max(0, +x || 0));

export function Caja({ progreso = 0, estado = 'cerrada', modo = 'auto', class: clase }) {
  const p = estado === 'abierta' ? 1 : lim(progreso);
  const raiz = useRef(null);
  const lienzo = useRef(null);
  const svg = useRef(null);
  const esc = useRef(null);
  const ult = useRef(null);
  const [motor, setMotor] = useState('svg'); // 'svg' | 'webgl' (webgl solo tras dibujar el primer cuadro)
  const [quieta, setQuieta] = useState(false);
  if (!svg.current) {
    estilos();
    svg.current = { __html: dibujo('c' + ++uid) };
  }
  ult.current = { p, estado };

  // ¿Se intenta la escena 3D? Se decide una vez al montar (UX_DIRECCION §5 y §6.4).
  const [intentar, setIntentar] = useState(false);
  useEffect(() => {
    const actualizar = () => {
      const q = sinMovimiento() || (modo !== 'webgl' && equipoModesto());
      setQuieta(q || modo === 'svg');
      const permitido = !sinMovimiento() && modo !== 'svg' && (modo === 'webgl' ? puedeWebGL(false) : !q && puedeWebGL());
      setIntentar(permitido);
      if (!permitido) setMotor('svg');
    };
    actualizar();
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    media.addEventListener('change', actualizar); window.addEventListener('pandora:movimiento', actualizar);
    return () => { media.removeEventListener('change', actualizar); window.removeEventListener('pandora:movimiento', actualizar); };
  }, [modo]);

  useEffect(() => {
    if (!intentar) return;
    let muerto = false;
    let io, ro;
    const alVis = () => esc.current?.oculta(document.hidden);
    import('./escena.js').then((m) => {
      if (muerto || !lienzo.current) return;
      try {
        esc.current = m.crearEscena(lienzo.current, {
          alListo: () => !muerto && setMotor('webgl'),
          alFallar: () => { if (!muerto) { setIntentar(false); setMotor('svg'); } },
        });
      } catch (e) {
        setIntentar(false);
        return;
      }
      esc.current.fijar(ult.current.p, ult.current.estado);
      esc.current.oculta(document.hidden);
      if (typeof IntersectionObserver === 'function') {
        io = new IntersectionObserver((es) => esc.current?.visible(es[es.length - 1].isIntersecting));
        io.observe(raiz.current);
      }
      if (typeof ResizeObserver === 'function') {
        ro = new ResizeObserver(() => {
          const r = raiz.current;
          if (r && esc.current) esc.current.tamano(r.clientWidth, r.clientHeight);
        });
        ro.observe(raiz.current);
      }
      document.addEventListener('visibilitychange', alVis);
    });
    return () => {
      muerto = true;
      io?.disconnect();
      ro?.disconnect();
      document.removeEventListener('visibilitychange', alVis);
      esc.current?.destruir();
      esc.current = null;
    };
  }, [intentar]);

  useEffect(() => { esc.current?.fijar(p, estado); }, [p, estado]);

  // Caja SVG: la apertura se expresa en variables CSS (con transiciones de 600 ms; sin ellas en «quieta»).
  const e = quieta ? Math.round(p * 4) / 4 : p;
  const vars = {
    '--a': Math.round(e * ANG * 10) / 10 + 'deg',
    '--l': Math.round((1 - Math.pow(1 - e, 1.6)) * 100) / 100,
    '--c': Math.min(1, Math.max(0, (e - 0.4) * 4)),
  };
  return (
    <div
      ref={raiz}
      class={clase ? 'pj-caja ' + clase : 'pj-caja'}
      aria-hidden="true"
      data-modo={motor}
      data-etapa={Math.round(p * 4)}
      data-estado={estado}
      data-quieta={quieta ? '' : undefined}
      data-vivo={!quieta && p > 0.4 ? '' : undefined}
      style={vars}
    >
      <div class="cj-fondo" dangerouslySetInnerHTML={svg.current} />
      {intentar && <canvas ref={lienzo} />}
    </div>
  );
}
