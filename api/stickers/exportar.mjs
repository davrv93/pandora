// Copia los stickers del editor (web/src/editor/stickers.js) a stickers.json para que la API los rasterice.
// Uso, desde la carpeta api/: node stickers/exportar.mjs
import { STICKERS } from '../../web/src/editor/stickers.js';
import fs from 'node:fs';

fs.writeFileSync(new URL('./stickers.json', import.meta.url), JSON.stringify({
  nota: 'Copia de web/src/editor/stickers.js (SVG viewBox 0 0 100 100, trazo exterior #24162F de 4). Regenerar: node stickers/exportar.mjs',
  trazo: '#24162F', ancho_trazo: 4,
  stickers: Object.fromEntries(STICKERS.map((s) => [s.id, s.svg])),
}, null, 1));
