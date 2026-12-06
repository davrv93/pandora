// Genera api/pandora/filtros.json desde filtros.js (única fuente). Uso: node src/editor/generar_filtros.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { FILTROS, FILTRO_IDS, colorchannelmixer } from './filtros.js';
import { STICKERS, svgSticker } from './stickers.js';

const salida = new URL('../../../api/pandora/filtros.json', import.meta.url);
const filtros = {};
for (const id of FILTRO_IDS) {
  const cm = colorchannelmixer(id);
  filtros[id] = { nombre: FILTROS[id].nombre, matriz: FILTROS[id].matriz, colorchannelmixer: cm, ffmpeg: id === 'natural' ? 'null' : `colorchannelmixer=${cm}` };
}
const json = {
  version: 1,
  generado_desde: 'web/src/editor/filtros.js (no editar a mano: node web/src/editor/generar_filtros.mjs)',
  notas: [
    'matriz: 4×5 en orden de filas R,G,B,A (20 números); columnas R,G,B,A y desplazamiento (siempre 0, porque colorchannelmixer no lo tiene).',
    'Se aplica sobre los valores RGB codificados (sRGB, 0..255), igual que feColorMatrix con color-interpolation-filters=sRGB. Con el clip ya escalado/encuadrado y antes de texto y stickers.',
    'Diferencia medida entre la matriz en JS (vista previa) y ffmpeg: ≤ 3/255 (web/src/editor/pruebas/filtros.test.mjs).',
  ],
  filtros,
  encuadre: {
    nota: 'encuadre {x,y,zoom}: x,y = centro (0..1) de la ventana visible dentro del archivo fuente; zoom 1 = «cubrir» el cuadro (recorte centrado), hasta 3. fa = ancho/alto de la fuente, fo = ancho/alto de la salida.',
    formulas: 'w1 = fo<fa ? fo/fa : 1; h1 = fo<fa ? 1 : fa/fo; w = w1/zoom; h = h1/zoom; cx = clamp(x, w/2, 1-w/2); cy = clamp(y, h/2, 1-h/2); ventana de la fuente = [cx-w/2, cy-h/2, w, h] en fracciones; se escala esa ventana al cuadro de salida.',
    ken_burns: 'de→a se interpola con k = smoothstep(t/duración_del_clip_en_pantalla) para x, y y zoom; después se aplica la fórmula anterior en cada cuadro.',
  },
  tiempos: 'clip en pantalla dura (hasta-desde)/velocidad; en = suma de las duraciones anteriores (sin huecos). Audio del clip: atempo=velocidad y volume=volumen. Música: volume=volumen con fundido de entrada y de salida de `fundido` s (afade), cortada en la duración del proyecto.',
  transiciones: {
    nota: 'Se aplican a la ENTRADA del clip, durante `duracion` s, con k=(t-en)/duracion y e=1-(1-k)^3. Parten de negro (no hay solape con el clip anterior).',
    fundido: 'opacidad = e (ffmpeg: fade=t=in:st=en:d=duracion)',
    deslizar: 'el clip entra desde la derecha: desplazamiento horizontal = (1-e)*ancho',
    zoom: 'escala = 1.25-0.25*e y opacidad = e, centrado',
  },
  texto: {
    nota: 'tam = tamaño de letra en px sobre un lado corto de 1080 px (se escala con el formato). x,y = centro del texto (0..1 del cuadro). Máx. 86 % del ancho, centrado, con saltos de línea por palabras.',
    estilos: { limpio: 'blanco, sombra suave', globo: 'blanco sobre píldora oscura rgba(20,18,43,.78)', titulo: 'blanco, peso 800, contorno oscuro de 0.09*tam' },
    animaciones: { aparecer: 'opacidad 0→1 en 0.35 s', subir: 'opacidad 0→1 en 0.4 s y sube 44 px (a 1080) en 0.5 s', maquina: 'revela letras de 0 a 100 % en min(1.8, max(0.4, 0.6*duración)) s' },
  },
  stickers: Object.fromEntries(STICKERS.map((s) => [s.id, { nombre: s.nombre, svg: svgSticker(s.id) }])),
  stickers_nota: 'escala 1 = 25 % del lado corto del cuadro (cuadrado, centrado en x,y); giro en grados, sentido horario.',
};
mkdirSync(new URL('./', salida), { recursive: true });
writeFileSync(salida, JSON.stringify(json, null, 1) + '\n');
console.log('escrito', salida.pathname, `(${FILTRO_IDS.length} filtros, ${STICKERS.length} stickers)`);
