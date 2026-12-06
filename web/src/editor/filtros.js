// Filtros de color del editor: se definen UNA vez, aquí, como matrices 4×5 (filas R, G, B, A; columnas R, G, B, A, desplazamiento).
// La vista previa usa SVG feColorMatrix (con color-interpolation-filters="sRGB") y la exportación local aplica la misma
// matriz por píxel. El servidor usa api/pandora/filtros.json (lo genera generar_filtros.mjs) con ffmpeg `colorchannelmixer`,
// que NO tiene desplazamiento: por eso la columna 5 vale 0 en todos los filtros y la equivalencia es exacta.
const R4 = (n) => Math.round(n * 1e4) / 1e4;
const LUMA = [0.299, 0.587, 0.114];
const mat3 = (f) => f.map((fila) => fila.map(R4));
const aMatriz = (m3) => [...m3.flatMap((f) => [f[0], f[1], f[2], 0, 0]), 0, 0, 0, 1, 0];
const identidad = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const escalar = (m, g) => m.map((f) => f.map((v) => v * g));
const mezclar = (a, b, k) => a.map((f, i) => f.map((v, j) => v * (1 - k) + b[i][j] * k));
const gris = [LUMA, LUMA, LUMA];
const sepia = [[0.393, 0.769, 0.189], [0.349, 0.686, 0.168], [0.272, 0.534, 0.131]];

export const FILTROS = {
  natural: { nombre: 'Natural', m3: mat3(identidad) },
  calido:  { nombre: 'Cálido',  m3: mat3([[1.1, 0.04, 0], [0.02, 1.0, 0], [0, 0, 0.84]]) },
  frio:    { nombre: 'Frío',    m3: mat3([[0.88, 0, 0.02], [0, 0.98, 0.04], [0, 0.02, 1.14]]) },
  pastel:  { nombre: 'Pastel',  m3: mat3(escalar(mezclar(identidad, gris, 0.4), 1.12)) },
  vintage: { nombre: 'Vintage', m3: mat3(escalar(mezclar(identidad, sepia, 0.6), 0.96)) },
  bn:      { nombre: 'B/N',     m3: mat3(gris) },
};
export const FILTRO_IDS = Object.keys(FILTROS);
for (const k of FILTRO_IDS) FILTROS[k].matriz = aMatriz(FILTROS[k].m3);

/** Valores de feColorMatrix (20 números, desplazamiento 0..1). */
export const valoresSvg = (id) => FILTROS[id].matriz.join(' ');

/** Argumentos de ffmpeg `colorchannelmixer` equivalentes a la matriz. */
export function colorchannelmixer(id) {
  const m = FILTROS[id].matriz, n = ['rr', 'rg', 'rb', 'ra', 'gr', 'gg', 'gb', 'ga', 'br', 'bg', 'bb', 'ba', 'ar', 'ag', 'ab', 'aa'];
  const v = [0, 1, 2, 3, 5, 6, 7, 8, 10, 11, 12, 13, 15, 16, 17, 18].map((i) => m[i]);
  return n.map((k, i) => `${k}=${v[i]}`).join(':');
}

/** Aplica la matriz a un píxel [r,g,b] 0..255 (con recorte), igual que SVG y ffmpeg. */
export function aplicarMatriz(id, [r, g, b]) {
  const m = FILTROS[id].matriz, c = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return [c(m[0] * r + m[1] * g + m[2] * b + m[4] * 255), c(m[5] * r + m[6] * g + m[7] * b + m[9] * 255), c(m[10] * r + m[11] * g + m[12] * b + m[14] * 255)];
}
