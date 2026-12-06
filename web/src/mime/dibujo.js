// Dibujo de Mime (el arpa de JMD Learning): SVG en texto y el CSS que pone la cara de cada estado.
// Portado de lms/web/src/components/mascota-arpa.tsx sin cambiar la forma. Sin JS o con «reducir movimiento»
// Mime se ve completa y quieta con la expresión del estado; animar.js (GSAP, perezoso) solo añade movimiento.

export const ESTADOS = [
  'reposo', 'escuchando', 'pensando', 'hablando', 'celebrando', 'animando', 'saludando', 'cantando', 'bailando',
  'sorprendida', 'confundida', 'dormida', 'cargando', 'despidiendose', 'orgullosa', 'leyendo',
];

// Nombres cortos que también se aceptan; los canónicos son los de UX_DIRECCION §4.
export const ALIAS = {
  saluda: 'saludando', escucha: 'escuchando', piensa: 'pensando', trabaja: 'pensando', celebra: 'celebrando',
  duda: 'confundida', error: 'sorprendida', sorpresa: 'sorprendida', duerme: 'dormida', 'guiña': 'celebrando',
  'señala': 'hablando', carga: 'cargando', sube: 'animando', ok: 'orgullosa', adios: 'despidiendose',
  lee: 'leyendo', canta: 'cantando', baila: 'bailando', habla: 'hablando', anima: 'animando',
};

// Texto accesible por estado (femenino: Mime es «ella»).
export const ROTULO = {
  reposo: 'Mime, en reposo', escuchando: 'Mime te escucha', pensando: 'Mime está pensando', hablando: 'Mime te habla',
  celebrando: 'Mime celebra', animando: 'Mime te anima', saludando: 'Mime te saluda', cantando: 'Mime canta',
  bailando: 'Mime baila', sorprendida: 'Mime, sorprendida', confundida: 'Mime, confundida', dormida: 'Mime duerme',
  cargando: 'Mime está trabajando', despidiendose: 'Mime se despide', orgullosa: 'Mime, orgullosa', leyendo: 'Mime lee',
};

// Cuerdas: x, y en el cuello, y en la tapa armónica. animar.js las hace vibrar leyendo
// data-c, así que la geometría vive solo aquí.
const CUERDAS = [
  [40, 16.9, 88.1], [46.5, 17.6, 80.5], [53, 20.4, 72.9], [59.5, 24.9, 64.7], [66, 27, 56.2], [72.5, 26.9, 46.3], [79, 25, 33.5],
];
// Caja de resonancia: barriga redonda abajo, tapa armónica en S y hombro que sube al cuello.
const CAJA =
  "M93 12C101 12 107 22 109.5 36C112.5 56 113 80 106 96C99 109 82 112.5 64 111.5C50 110.8 40 108.6 36 104C32.5 100 34 95.5 38 92C52 76 62 64 70 52C77 41 80 33 84 24C86 17 88.5 12 93 12Z";
// Columna, cuello y voluta en un solo trazo (se pinta dos veces: contorno y madera).
const MARCO = "M31 106C23 84 21 52 26 22C33 10 47 11 56 19C63 25 74 25 82 20C86 17.5 89 15 93 13M26 22C22.5 13 12 10 9 16.5C6.5 22 11 27 16.5 25.5";

/** El SVG de la mascota. `id` hace únicos los degradados cuando hay varias en la página. */
export function mascotaSvg(id) {
  const g = (n) => `ma-${n}-${id}`;
  const cuerdas = CUERDAS.map(
    ([x, a, b]) => `<path class="ma-cuerda" data-c="${x} ${a} ${b}" d="M${x} ${a}Q${x} ${((a + b) / 2).toFixed(1)} ${x} ${b}"/>`,
  ).join("");
  const ojo = (lado, cx) =>
    `<g class="ma-ojo ma-${lado}"><g class="ma-ojo-pose"><g class="ma-ojo-abierto"><ellipse class="ma-pupila" cx="${cx}" cy="80" rx="5.6" ry="6.8"/><circle class="ma-luz" cx="${cx + 2.2}" cy="76.9" r="2.2"/><circle class="ma-luz" cx="${cx - 1.9}" cy="83" r="1"/></g><path class="ma-ojo-feliz" d="M${cx - 4.6} 81.4Q${cx} 75 ${cx + 4.6} 81.4"/><path class="ma-ojo-cerrado" d="M${cx - 4.8} 79.6Q${cx} 84.2 ${cx + 4.8} 79.6"/></g></g>`;
  return `<svg class="ma-svg" viewBox="0 0 120 120" aria-hidden="true" focusable="false">
<defs>
<linearGradient id="${g("caja")}" x1=".2" y1="0" x2=".75" y2="1"><stop offset="0" stop-color="#ffe4a0"/><stop offset=".5" stop-color="#f5bd55"/><stop offset="1" stop-color="#e0923a"/></linearGradient>
<linearGradient id="${g("marco")}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a796ff"/><stop offset="1" stop-color="#6a52e0"/></linearGradient>
<radialGradient id="${g("volumen")}" cx=".85" cy=".95" r=".7"><stop offset=".35" stop-color="#b8601a" stop-opacity=".42"/><stop offset="1" stop-color="#b8601a" stop-opacity="0"/></radialGradient>
<clipPath id="${g("recorte")}"><path d="${CAJA}"/></clipPath>
</defs>
<ellipse class="ma-sombra" cx="72" cy="113.6" rx="38" ry="3.6"/>
<g class="ma-salto"><g class="ma-pose"><g class="ma-mecer">
<g class="ma-pies"><ellipse cx="56" cy="110.4" rx="6.4" ry="3.6"/><ellipse cx="93" cy="107.4" rx="6.4" ry="3.6"/></g>
<g class="ma-cuerdas">${cuerdas}</g>
<g class="ma-marco" stroke-linecap="round" stroke-linejoin="round" fill="none">
<path class="ma-marco-borde" d="${MARCO}"/>
<path class="ma-marco-madera" stroke="url(#${g("marco")})" d="${MARCO}"/>
<path class="ma-marco-brillo" d="M24.6 92C21 70 21 48 23.6 28M34 15.6C41 12.4 48 14 53 17.6"/>
</g>
<circle class="ma-boton" cx="16.4" cy="19.4" r="2.5"/>
<g class="ma-brazo-pose"><g class="ma-brazo"><path class="ma-brazo-borde" d="M110.4 70Q115.6 74.6 116 81.6"/><path class="ma-brazo-piel" d="M110.4 70Q115.6 74.6 116 81.6"/><circle class="ma-mano" cx="116" cy="83" r="3.6"/></g></g>
<path class="ma-caja" fill="url(#${g("caja")})" d="${CAJA}"/>
<g clip-path="url(#${g("recorte")})"><rect x="30" y="10" width="86" height="104" fill="url(#${g("volumen")})"/><path class="ma-tapa" d="M40.6 94.4C54.6 78.4 64.4 66.4 72.6 54.4C79.4 43.6 82.6 35.4 86 26.4"/></g>
<path class="ma-brillo" d="M100.4 19.6C105.4 27 108 38.6 108.6 50"/>
<g class="ma-clavijas">${CUERDAS.map(([x, , b]) => `<circle cx="${x + 1.5}" cy="${(b + 2.6).toFixed(1)}" r="1"/>`).join("")}</g>
<g class="ma-cara-pose"><g class="ma-cara">
<g class="ma-mejillas"><ellipse cx="63.6" cy="89.4" rx="4.6" ry="2.8"/><ellipse cx="101.4" cy="89.4" rx="4.6" ry="2.8"/></g>
<g class="ma-cejas"><path class="ma-ceja ma-i" d="M67.6 70.4Q71.6 67.9 75.6 69.6"/><path class="ma-ceja ma-d" d="M89.4 69.6Q93.4 67.9 97.4 70.4"/></g>
${ojo("i", 72)}
${ojo("d", 93)}
<g class="ma-bocas">
<path class="ma-boca ma-b-sonrisa" d="M79.2 89.4Q82.5 92.6 85.8 89.4"/>
<ellipse class="ma-boca ma-b-hmm" cx="85" cy="91.2" rx="1.7" ry="2"/>
<path class="ma-boca ma-b-tierna" d="M80 90Q82.5 92 85 90"/>
<g class="ma-boca ma-b-canta"><path class="ma-hueco" d="M78.2 88.4Q82.5 87.2 86.8 88.4Q86.6 96.4 82.5 96.8Q78.4 96.4 78.2 88.4Z"/><path class="ma-lengua" d="M79.7 94.2Q82.5 92.2 85.3 94.2Q84.3 96.3 82.5 96.4Q80.7 96.3 79.7 94.2Z"/></g>
<ellipse class="ma-boca ma-b-o" cx="82.5" cy="91.6" rx="2.7" ry="3.3"/>
<path class="ma-boca ma-b-duda" d="M78.8 91.2Q80.6 89.4 82.4 91.2T86 91.2"/>
<path class="ma-boca ma-b-recta" d="M80 91H85.2"/>
<path class="ma-boca ma-b-ancha" d="M77.6 88.4Q82.5 94.6 87.4 88.4"/>
<g class="ma-boca ma-b-alegre"><path class="ma-hueco" d="M76.6 88Q82.5 86.8 88.4 88Q87.8 97.4 82.5 97.8Q77.2 97.4 76.6 88Z"/><path class="ma-lengua" d="M78.8 94.6Q82.5 91.6 86.2 94.6Q84.8 97.3 82.5 97.4Q80.2 97.3 78.8 94.6Z"/></g>
</g>
</g></g>
<g class="ma-libro"><path class="ma-tapas" d="M79 97V110Q85.6 108.4 92 110.4Q98.4 108.4 105 110V97"/><path class="ma-pagina" d="M80.6 95.6Q86.4 93.8 92 96.2V108.6Q86.4 106.4 80.6 108Z"/><path class="ma-pagina" d="M92 96.2Q97.6 93.8 103.4 95.6V108Q97.6 106.4 92 108.6Z"/><path class="ma-renglones" d="M83 98.8L89.6 99.8M83 101.8L89.6 102.8M83 104.8L88 105.6M94.4 99.8L101 98.8M94.4 102.8L101 101.8M94.4 105.6L99.4 104.8"/><path class="ma-pagina ma-hoja" d="M92 96.2Q97.6 93.8 103.4 95.6V108Q97.6 106.4 92 108.6Z"/><circle class="ma-mano" cx="80.2" cy="105.6" r="3.2"/><circle class="ma-mano" cx="103.8" cy="105.6" r="3.2"/></g>
<path class="ma-joya" d="M27 6.6C27.5 10 28.4 10.9 31.8 11.4C28.4 11.9 27.5 12.8 27 16.2C26.5 12.8 25.6 11.9 22.2 11.4C25.6 10.9 26.5 10 27 6.6Z"/>
</g></g></g>
<g class="ma-notas"></g>
</svg>`;
}

// La cara de cada estado, sin JS: inclinación (pose), mirada (cara), ojos, cejas, boca, brazo y
// mejillas. De aquí sale el CSS; animar.js solo mueve lo que va encima.
const CARAS = {
  reposo: {},
  escuchando: { pose: "rotate(-5deg)", ojo: "scale(1.13)", ceja: "translateY(-1.8px)", boca: "tierna", brazo: -18 },
  pensando: { cara: "translate(1.2px,-2px)", ojo: "translate(1px,-1.6px) scale(.94)", cejaI: "translateY(-1.2px) rotate(4deg)", cejaD: "translateY(-3.4px) rotate(-8deg)", boca: "hmm", brazo: -28 },
  hablando: { ceja: "translateY(-.8px)", boca: "canta", brazo: -58 },
  celebrando: { ojos: "guino", ojoI: "scale(1.08)", ceja: "translateY(-2.4px)", boca: "alegre", brazo: -112, mejillas: 0.75 },
  animando: { pose: "rotate(5deg)", ojo: "scale(.92,.86)", cejaI: "translateY(-.6px) rotate(-14deg)", cejaD: "translateY(-.6px) rotate(14deg)", boca: "tierna", brazo: -66, mejillas: 0.72 },
  saludando: { ojo: "scale(1.12)", ceja: "translateY(-2.2px)", boca: "alegre", brazo: -112, mejillas: 0.7 },
  cantando: { cara: "translateY(-1px)", ojos: "cerrado", ceja: "translateY(-2.6px)", boca: "o", brazo: -58, mejillas: 0.75 },
  bailando: { ojos: "feliz", ceja: "translateY(-1.6px)", boca: "alegre", brazo: -112, mejillas: 0.72 },
  sorprendida: { pose: "rotate(3deg)", ojo: "scale(1.2,.98)", ceja: "translateY(-4px)", boca: "o", brazo: -80 },
  confundida: { pose: "rotate(4deg)", ojoI: "scale(1.08)", ojoD: "scale(.88)", cejaI: "translateY(-3.2px) rotate(-10deg)", cejaD: "translateY(1px) rotate(8deg)", boca: "duda", brazo: -28 },
  dormida: { pose: "rotate(3deg)", cara: "translateY(1px)", ojos: "cerrado", ceja: "translateY(1.6px)", boca: "hmm", brazo: 0, mejillas: 0.4 },
  cargando: { ojo: "scale(1,.8)", cejaI: "translateY(1.2px) rotate(12deg)", cejaD: "translateY(1.2px) rotate(-12deg)", boca: "recta" },
  despidiendose: { pose: "rotate(3deg)", ojo: "scale(.92,.86)", ceja: "translateY(-1px)", boca: "tierna", brazo: -112 },
  orgullosa: { pose: "rotate(-3deg)", cara: "translateY(-1.5px)", ojos: "feliz", ceja: "translateY(-2.4px)", boca: "ancha", mejillas: 0.75 },
  leyendo: { cara: "translateY(-1px)", ojo: "translate(-.6px,2.2px) scale(.95,.9)", ceja: "translateY(.6px)", boca: "tierna", libro: true },
};
const CARAS_CSS = Object.entries(CARAS)
  .map(([e, c]) => {
    const r = [];
    const t = (sel, v) => v && r.push(`${sel}{transform:${v}}`);
    t(".ma-pose", c.pose);
    t(".ma-cara-pose", c.cara);
    t(".ma-ojo-pose", c.ojo);
    t(".ma-ojo.ma-i .ma-ojo-pose", c.ojoI);
    t(".ma-ojo.ma-d .ma-ojo-pose", c.ojoD);
    t(".ma-ceja", c.ceja);
    t(".ma-ceja.ma-i", c.cejaI);
    t(".ma-ceja.ma-d", c.cejaD);
    if (c.brazo !== undefined) t(".ma-brazo-pose", `rotate(${c.brazo}deg)`);
    if (c.mejillas) r.push(`.ma-mejillas ellipse{opacity:${c.mejillas}}`);
    if (c.boca) r.push(`.ma-b-sonrisa{opacity:0}`, `.ma-b-${c.boca}{opacity:1}`);
    const lado = c.ojos === "guino" ? ".ma-ojo.ma-d " : ".ma-ojo ";
    if (c.ojos) r.push(`${lado}.ma-ojo-abierto{opacity:0}`, `${lado}.ma-ojo-${c.ojos === "cerrado" ? "cerrado" : "feliz"}{opacity:1}`);
    if (c.libro) r.push(".ma-libro{opacity:1}", ".ma-brazo-pose{opacity:0}");
    return r.map((x) => `.mascota-arpa[data-estado="${e}"] ${x}`).join("\n");
  })
  .join("\n");
// Colores propios de la mascota (iguales en los dos temas: el contorno de tinta la recorta tanto en
// Noche como en Claro). Las cuerdas y las notas sí siguen al tema con las variables del atlas.
export const MASCOTA_CSS = `
.mascota-arpa{display:inline-block;position:relative;vertical-align:middle;contain:layout style;line-height:0;
  --ma-tinta:#24162f;--ma-borde:var(--ma-tinta);--ma-mejilla:#ff8fb6;--ma-cuerda:var(--atlas-estrella,#f3f0ff)}
.mascota-arpa .ma-svg{width:100%;height:100%;overflow:visible;display:block}
.mascota-arpa .ma-sombra{fill:var(--ma-tinta);opacity:.22}
.mascota-arpa .ma-pies ellipse{fill:#6a52e0;stroke:var(--ma-borde);stroke-width:2.2}
.mascota-arpa .ma-cuerda{fill:none;stroke:var(--ma-cuerda);stroke-width:1.15;stroke-linecap:round;opacity:.9}
.mascota-arpa .ma-marco-borde{stroke:var(--ma-borde);stroke-width:9.6}
.mascota-arpa .ma-marco-madera{stroke-width:5.2}
.mascota-arpa .ma-marco-brillo{stroke:#d9d1ff;stroke-width:1.2;opacity:.75}
.mascota-arpa .ma-caja{stroke:var(--ma-borde);stroke-width:2.4;stroke-linejoin:round}
.mascota-arpa .ma-tapa{fill:none;stroke:#fff3cf;stroke-width:3;stroke-linecap:round;opacity:.8}
.mascota-arpa .ma-brillo{fill:none;stroke:#fff7dd;stroke-width:2;stroke-linecap:round;opacity:.8}
.mascota-arpa .ma-clavijas circle{fill:#a8661c}
.mascota-arpa .ma-boton{fill:#8f7cf5;stroke:var(--ma-borde);stroke-width:2}
.mascota-arpa .ma-mejillas ellipse{fill:var(--ma-mejilla);opacity:.55}
.mascota-arpa .ma-brazo-borde{fill:none;stroke:var(--ma-borde);stroke-width:8.8;stroke-linecap:round}
.mascota-arpa .ma-brazo-piel{fill:none;stroke:#efae4a;stroke-width:4.4;stroke-linecap:round}
.mascota-arpa .ma-mano{fill:#f5bd55;stroke:var(--ma-borde);stroke-width:2}
.mascota-arpa .ma-ceja,.mascota-arpa .ma-ojo-feliz,.mascota-arpa .ma-ojo-cerrado,.mascota-arpa .ma-b-sonrisa,.mascota-arpa .ma-b-tierna,.mascota-arpa .ma-b-duda,.mascota-arpa .ma-b-recta,.mascota-arpa .ma-b-ancha{fill:none;stroke:var(--ma-tinta);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.mascota-arpa .ma-ojo-feliz,.mascota-arpa .ma-ojo-cerrado{stroke-width:2.4}
.mascota-arpa .ma-pupila,.mascota-arpa .ma-hueco,.mascota-arpa .ma-b-hmm,.mascota-arpa .ma-b-o{fill:var(--ma-tinta)}
.mascota-arpa .ma-tapas{fill:#6a52e0;stroke:var(--ma-tinta);stroke-width:1.8;stroke-linejoin:round}
.mascota-arpa .ma-pagina{fill:#fffaf0;stroke:var(--ma-tinta);stroke-width:1.5;stroke-linejoin:round}
.mascota-arpa .ma-renglones{fill:none;stroke:#b7aee0;stroke-width:.9;stroke-linecap:round}
.mascota-arpa .ma-luz{fill:#fff}
.mascota-arpa .ma-lengua{fill:#ff7f9f}
.mascota-arpa .ma-joya{fill:#fff6d6;stroke:#e9a82c;stroke-width:.9;stroke-linejoin:round}
.mascota-arpa .ma-pose,.mascota-arpa .ma-cara-pose,.mascota-arpa .ma-ojo-pose,.mascota-arpa .ma-ceja,.mascota-arpa .ma-brazo-pose{transform-box:view-box;transition:transform .36s var(--sale,cubic-bezier(.22,1,.36,1))}
.mascota-arpa .ma-pose{transform-origin:70px 111px}
.mascota-arpa .ma-brazo-pose{transform-origin:110.4px 70px}
.mascota-arpa .ma-ojo.ma-i .ma-ojo-pose{transform-origin:72px 80px}
.mascota-arpa .ma-ojo.ma-d .ma-ojo-pose{transform-origin:93px 80px}
.mascota-arpa .ma-ceja.ma-i{transform-origin:71.6px 69.4px}
.mascota-arpa .ma-ceja.ma-d{transform-origin:93.4px 69.4px}
.mascota-arpa .ma-ojo-feliz,.mascota-arpa .ma-ojo-cerrado,.mascota-arpa .ma-boca,.mascota-arpa .ma-libro{opacity:0}
.mascota-arpa .ma-b-sonrisa{opacity:1}
${CARAS_CSS}
.mascota-arpa .ma-boca,.mascota-arpa .ma-ojo-feliz,.mascota-arpa .ma-ojo-cerrado,.mascota-arpa .ma-ojo-abierto,.mascota-arpa .ma-libro,.mascota-arpa .ma-mejillas ellipse{transition:opacity .18s linear}
.mascota-arpa .ma-nota{pointer-events:none}
:root[data-tema=oscuro] .mascota-arpa{--ma-borde:#6A5CB8}
@media (prefers-color-scheme:dark){:root:not([data-tema=claro]) .mascota-arpa{--ma-borde:#6A5CB8}}
@media (prefers-reduced-motion:reduce){.mascota-arpa *{transition:none!important}}
`;
