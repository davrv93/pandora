import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { FILTROS, FILTRO_IDS, aplicarMatriz, colorchannelmixer, valoresSvg } from '../filtros.js';

const JSON_RUTA = new URL('../../../../api/pandora/filtros.json', import.meta.url);

test('hay 6 filtros 4×5 con alfa intacto y sin desplazamiento (colorchannelmixer no lo tiene)', () => {
  assert.deepEqual(FILTRO_IDS, ['natural', 'calido', 'frio', 'pastel', 'vintage', 'bn']);
  for (const id of FILTRO_IDS) {
    const m = FILTROS[id].matriz;
    assert.equal(m.length, 20);
    assert.deepEqual([m[3], m[4], m[8], m[9], m[13], m[14], m[15], m[16], m[17], m[18], m[19]], [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0]);
    assert.equal(valoresSvg(id).split(' ').length, 20);
  }
  assert.deepEqual(aplicarMatriz('natural', [12, 99, 250]), [12, 99, 250]);
  const [r, g, b] = aplicarMatriz('bn', [200, 100, 50]); assert.ok(r === g && g === b);
});
test('filtros.json (generado) coincide con filtros.js', { skip: !existsSync(JSON_RUTA) }, () => {
  const j = JSON.parse(readFileSync(JSON_RUTA, 'utf8'));
  for (const id of FILTRO_IDS) {
    assert.deepEqual(j.filtros[id].matriz, FILTROS[id].matriz);
    assert.equal(j.filtros[id].colorchannelmixer, colorchannelmixer(id));
    assert.equal(j.filtros[id].ffmpeg, id === "natural" ? "null" : `colorchannelmixer=${colorchannelmixer(id)}`);
  }
});

// Comprueba contra ffmpeg real: la matriz de JS (vista previa y exportación local) y `colorchannelmixer` (servidor)
// dan el mismo color con diferencia ≤ 3/255 en promedio y en cada canal.
const hayFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;
test('JS y ffmpeg colorchannelmixer coinciden (≤ 3/255)', { skip: !hayFfmpeg }, () => {
  const W = 64, H = 48;
  const fuente = spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', `testsrc2=s=${W}x${H}:d=1,format=rgb24`, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 24 }).stdout;
  assert.equal(fuente.length, W * H * 3);
  for (const id of FILTRO_IDS) {
    const sal = spawnSync('ffmpeg', ['-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-i', '-', '-vf', `format=rgb24,colorchannelmixer=${colorchannelmixer(id)}`, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { input: fuente, maxBuffer: 1 << 24 }).stdout;
    assert.equal(sal.length, fuente.length);
    let suma = 0, max = 0;
    for (let i = 0; i < fuente.length; i += 3) {
      const e = aplicarMatriz(id, [fuente[i], fuente[i + 1], fuente[i + 2]]);
      for (let k = 0; k < 3; k++) { const d = Math.abs(e[k] - sal[i + k]); suma += d; if (d > max) max = d; }
    }
    const prom = suma / fuente.length;
    assert.ok(prom <= 3 && max <= 3, `${id}: promedio ${prom.toFixed(3)}, máximo ${max}`);
  }
});
