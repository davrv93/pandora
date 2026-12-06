// Mime, la mascota de Pandora (el arpa de JMD Learning). Contrato del shell:
//   <Mime estado="reposo" tam={96} etiqueta="..." />
// SVG en línea con la expresión de cada estado en CSS: sin JS o con «reducir movimiento» se ve completa
// y quieta. El movimiento (animar.js + GSAP) se importa de forma perezosa, solo mientras Mime está en
// pantalla, la pestaña visible y la persona no pidió reducir el movimiento (UX_DIRECCION §2.4 y §4).
import { useEffect, useRef } from 'preact/hooks';
import { ALIAS, ESTADOS, MASCOTA_CSS, ROTULO, mascotaSvg } from './dibujo.js';
import { cargarGsap, sinMovimiento } from './movimiento.js';

export { ESTADOS };

let uid = 0;
let hayCss = false;
function estilos() {
  if (hayCss || typeof document === 'undefined') return;
  hayCss = true;
  const s = document.createElement('style');
  s.setAttribute('data-mime', '');
  s.textContent = MASCOTA_CSS;
  document.head.appendChild(s);
}

/** Estado canónico (UX_DIRECCION §4) a partir de un nombre o de un alias corto. */
export const normalizar = (e) => (ESTADOS.includes(e) ? e : ALIAS[e] || 'reposo');

// Un solo «motor» por Mime: decide si algo debe moverse y cambia de estado sin tirones.
function sincronizar(m, raiz) {
  if (m.ocupado || m.muerto) return;
  const quiere = m.vis && !document.hidden && !sinMovimiento() ? m.est : null;
  if (quiere === m.activo) return;
  if (m.parar) {
    // Primero se lleva lo anterior a su pose neutra (0,2 s); con la pestaña oculta o fuera de pantalla, al instante.
    const p = m.parar;
    m.parar = null;
    m.activo = null;
    m.ocupado = true;
    p(m.vis && !document.hidden && !sinMovimiento(), () => {
      m.ocupado = false;
      sincronizar(m, raiz);
    });
    return;
  }
  if (!quiere) return;
  m.ocupado = true;
  cargarGsap()
    .then((g) => g && import('./animar.js').then((a) => [g, a.animarMascota]))
    .then((r) => {
      m.ocupado = false;
      if (m.muerto) return;
      const q = m.vis && !document.hidden && !sinMovimiento() ? m.est : null;
      if (r && q === quiere && raiz.current) {
        m.parar = r[1](r[0], raiz.current, q);
        m.activo = q;
      } else sincronizar(m, raiz);
    });
}

export function Mime({ estado = 'reposo', tam = 96, etiqueta, class: clase }) {
  const est = normalizar(estado);
  const raiz = useRef(null);
  const dibujo = useRef(null);
  const motor = useRef(null);
  if (!dibujo.current) {
    estilos();
    dibujo.current = { __html: mascotaSvg('m' + ++uid) };
    motor.current = { vis: false, est, activo: null, parar: null, ocupado: false, muerto: false };
  }
  const m = motor.current;
  m.est = est;

  useEffect(() => {
    const el = raiz.current;
    const alCambiar = () => sincronizar(m, raiz);
    const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver((es) => {
      m.vis = es[es.length - 1].isIntersecting;
      alCambiar();
    }) : null;
    if (io) io.observe(el);
    else m.vis = true;
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    media.addEventListener('change', alCambiar);
    window.addEventListener('pandora:movimiento', alCambiar);
    document.addEventListener('visibilitychange', alCambiar);
    alCambiar();
    return () => {
      media.removeEventListener('change', alCambiar);
      window.removeEventListener('pandora:movimiento', alCambiar);
      m.muerto = true;
      io?.disconnect();
      document.removeEventListener('visibilitychange', alCambiar);
      m.parar?.(false);
      m.parar = null;
    };
  }, []);

  useEffect(() => sincronizar(m, raiz), [est]);

  const texto = etiqueta === undefined ? ROTULO[est] : etiqueta;
  return (
    <span
      ref={raiz}
      class={clase ? 'mascota-arpa ' + clase : 'mascota-arpa'}
      data-estado={est}
      style={{ width: tam + 'px', height: tam + 'px' }}
      role={texto ? 'img' : undefined}
      aria-label={texto || undefined}
      aria-hidden={texto ? undefined : 'true'}
      dangerouslySetInnerHTML={dibujo.current}
    />
  );
}
