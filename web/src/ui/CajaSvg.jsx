// La caja de Pandora en SVG (menos de 6 KB), de dos capas con tapa y luz. Ángulo y luz van por variables CSS (--ang, --luz),
// de modo que sirve igual estática (Inicio), por etapas (respaldo de Esperando) o movida por GSAP (variables, sin conflicto).
import { useState } from 'preact/hooks';
let n = 0;
const CHISPA = 'M0-7C.7-1.8 1.8-.7 7 0C1.8.7.7 1.8 0 7C-.7 1.8-1.8.7-7 0C-1.8-.7-.7-1.8 0-7Z';
const CH = [[66, 44, 1], [100, 16, 1.2], [136, 40, .9], [84, -6, .8], [122, -14, .85], [54, 8, .7]];

export function CajaSvg({ ang = 8, luz = 0.85, chispeando = false, suave = true, clase = '', refe }) {
  const [id] = useState(() => 'cj' + (++n));
  return (
    <svg ref={refe} class={'caja-svg ' + clase + (chispeando ? ' chispeando' : '') + (suave ? ' suave' : '')} viewBox="0 -30 200 190"
      style={{ '--ang': ang + 'deg', '--luz': luz }} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id + 'l'} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#FFE9A8" stop-opacity=".95"/><stop offset="1" stop-color="#F5BD55" stop-opacity="0"/></linearGradient>
        <linearGradient id={id + 'c'} x1=".1" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="#8F7CF5"/><stop offset="1" stop-color="#6A52E0"/></linearGradient>
        <linearGradient id={id + 't'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#B2A5FF"/><stop offset="1" stop-color="#8F7CF5"/></linearGradient>
      </defs>
      <ellipse class="cj-sombra" cx="100" cy="150" rx="68" ry="7"/>
      <ellipse class="cj-int" cx="100" cy="88" rx="60" ry="11"/>
      <ellipse class="cj-fondo-luz cj-glow" cx="100" cy="90" rx="48" ry="6.5"/>
      <g class="cj-luz"><path d="M52 91L148 91L172 -30L28 -30Z" fill={`url(#${id}l)`}/></g>
      <g class="cj-chispas">{CH.map(([x, y, s], i) => (
        <g transform={`translate(${x} ${y}) scale(${s})`} key={i}><path class="cj-chispa" style={{ animationDelay: i * 0.27 + 's' }} d={CHISPA}/></g>
      ))}</g>
      <path class="cj-cara" fill={`url(#${id}c)`} d="M40 88A60 11 0 0 0 160 88V136Q160 148 148 148H52Q40 148 40 136Z"/>
      <path class="cj-brillo" d="M49 106V132"/><path class="cj-banda" d="M41 120H159"/>
      <path class="cj-estrella" d="M100 107c.6 5 1.6 6 6.6 6.6c-5 .6-6 1.6-6.6 6.6c-.6-5-1.6-6-6.6-6.6c5-.6 6-1.6 6.6-6.6Z"/>
      <g class="cj-tapa">
        <path class="cj-tapa-f" fill={`url(#${id}t)`} d="M38 88V76Q38 54 64 54H136Q162 54 162 76V88A62 11 0 0 1 38 88Z"/>
        <path class="cj-borde" d="M40 87A60 9.5 0 0 0 160 87"/><path class="cj-tapa-b" d="M50 72Q54 63 68 62"/>
      </g>
    </svg>
  );
}
