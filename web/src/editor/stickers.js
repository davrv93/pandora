// 24 stickers propios: SVG de línea y color plano (viewBox 0 0 100 100), sin marcas ni personajes.
const T = '#24162F', V = '#5A43D1', O = '#F5BD55', R = '#FF8FB6', G = '#2FA39A', B = '#fff';
const f = (c, d, extra = '') => `<path fill="${c}" d="${d}"${extra}/>`;
const l = (c, d, w = 7) => `<path fill="none" stroke="${c}" stroke-width="${w}" d="${d}"/>`;
const ESTRELLA = 'M50 8l11 30h32L67 57l10 32-27-20-27 20 10-32L7 38h32z';

export const STICKERS = [
  { id: 'estrella', nombre: 'Estrella', svg: f(O, ESTRELLA) },
  { id: 'corazon', nombre: 'Corazón', svg: f(R, 'M50 86C20 62 10 44 10 30a20 20 0 0 1 40-6 20 20 0 0 1 40 6c0 14-10 32-40 56z') },
  { id: 'destello', nombre: 'Destello', svg: f(O, 'M50 8C54 34 66 46 92 50 66 54 54 66 50 92 46 66 34 54 8 50 34 46 46 34 50 8z') },
  { id: 'flecha', nombre: 'Flecha', svg: f(V, 'M10 40h46V20l34 30-34 30V60H10z') },
  { id: 'listo', nombre: 'Listo', svg: `<circle cx="50" cy="50" r="40" fill="${G}"/>` + l(B, 'M30 52l14 14 28-30', 9) },
  { id: 'rayo', nombre: 'Rayo', svg: f(O, 'M58 6L22 56h24l-6 38 38-54H54z') },
  { id: 'luna', nombre: 'Luna', svg: f(O, 'M62 10A40 40 0 1 0 90 66 32 32 0 0 1 62 10z') },
  { id: 'sol', nombre: 'Sol', svg: `<circle cx="50" cy="50" r="20" fill="${O}"/>` + l(T, 'M50 8v14M50 78v14M8 50h14M78 50h14M20 20l10 10M70 70l10 10M80 20L70 30M30 70L20 80', 5) },
  { id: 'nube', nombre: 'Nube', svg: f(B, 'M26 74a18 18 0 0 1-2-36 22 22 0 0 1 42-6 20 20 0 0 1 10 42z') },
  { id: 'gota', nombre: 'Gota', svg: f(G, 'M50 8C34 34 22 48 22 64a28 28 0 0 0 56 0C78 48 66 34 50 8z') },
  { id: 'hoja', nombre: 'Hoja', svg: f(G, 'M14 86C10 40 40 12 88 12 90 60 62 90 14 86z') + l(T, 'M14 86L58 42', 4) },
  { id: 'llama', nombre: 'Llama', svg: f(R, 'M50 6C58 28 80 40 80 62a30 30 0 0 1-60 0c0-14 8-22 14-30 2 10 6 14 10 14C42 34 44 20 50 6z') },
  { id: 'corona', nombre: 'Corona', svg: f(O, 'M12 76L8 30l24 20 18-34 18 34 24-20-4 46z') },
  { id: 'dialogo', nombre: 'Globo', svg: f(B, 'M12 14h76a6 6 0 0 1 6 6v46a6 6 0 0 1-6 6H44L24 90V72H12a6 6 0 0 1-6-6V20a6 6 0 0 1 6-6z') },
  { id: 'marco', nombre: 'Marco', svg: l(V, 'M10 34V10h24M66 10h24v24M90 66v24H66M34 90H10V66', 9) },
  { id: 'onda', nombre: 'Subrayado', svg: l(R, 'M8 56q10-16 21 0t21 0 21 0 21 0', 9) },
  { id: 'circulo', nombre: 'Marcador', svg: l(R, 'M50 20C80 18 94 36 88 54 80 76 34 84 16 62 4 44 24 22 62 22', 7) },
  { id: 'mas', nombre: 'Más', svg: f(V, 'M40 10h20v30h30v20H60v30H40V60H10V40h30z') },
  { id: 'lugar', nombre: 'Lugar', svg: f(R, 'M50 94C30 66 22 54 22 38a28 28 0 0 1 56 0c0 16-8 28-28 56z') + `<circle cx="50" cy="38" r="10" fill="${B}"/>` },
  { id: 'campana', nombre: 'Campana', svg: f(O, 'M50 10c-18 0-26 14-26 32v14L14 70h72L76 56V42C76 24 68 10 50 10zM40 78a10 10 0 0 0 20 0z') },
  { id: 'reloj', nombre: 'Reloj', svg: `<circle cx="50" cy="50" r="40" fill="${B}"/>` + l(T, 'M50 26v26l16 10', 6) },
  { id: 'altavoz', nombre: 'Anuncio', svg: f(V, 'M14 38h22l40-22v68L36 62H14z') + f(O, 'M24 62l6 26h14l-6-26z') },
  { id: 'estrella-linea', nombre: 'Estrella lineal', svg: l(O, ESTRELLA, 7) },
  { id: 'flecha-curva', nombre: 'Flecha curva', svg: l(V, 'M16 80C16 44 40 28 74 30M62 12l20 18-22 16', 8) },
];
export const STICKER_POR_ID = Object.fromEntries(STICKERS.map((s) => [s.id, s]));
export const svgSticker = (id) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" stroke="${T}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">${STICKER_POR_ID[id]?.svg || ''}</svg>`;
