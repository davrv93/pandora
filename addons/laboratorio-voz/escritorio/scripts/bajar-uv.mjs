// Baja el binario de uv (astral-sh/uv) para cada plataforma a uv/<plataforma>/.
// Uso: node scripts/bajar-uv.mjs [mac|win|linux|todos]   (por defecto, la plataforma actual)
// UV_VERSION=0.x.y fija una versión; por defecto, la última publicada.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OBJETIVOS = {
  mac: { triple: 'aarch64-apple-darwin', ext: 'tar.gz', bin: 'uv' },
  win: { triple: 'x86_64-pc-windows-msvc', ext: 'zip', bin: 'uv.exe' },
  linux: { triple: 'x86_64-unknown-linux-gnu', ext: 'tar.gz', bin: 'uv' },
};
const ACTUAL = { darwin: 'mac', win32: 'win', linux: 'linux' }[process.platform];
const pedido = process.argv[2] || ACTUAL;
const lista = pedido === 'todos' ? Object.keys(OBJETIVOS) : [pedido];
const version = process.env.UV_VERSION;
const base = version
  ? `https://github.com/astral-sh/uv/releases/download/${version}`
  : 'https://github.com/astral-sh/uv/releases/latest/download';

async function bajar(url) {
  const r = await fetch(url, { redirect: 'follow' });
  if (!r.ok) throw new Error(`${r.status} ${r.statusText} · ${url}`);
  return Buffer.from(await r.arrayBuffer());
}

function buscar(dir, nombre) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { const h = buscar(p, nombre); if (h) return h; }
    else if (e.name === nombre) return p;
  }
  return null;
}

for (const plat of lista) {
  const o = OBJETIVOS[plat];
  if (!o) { console.error(`Plataforma desconocida: ${plat}`); process.exit(1); }
  const archivo = `uv-${o.triple}.${o.ext}`;
  console.log(`uv ${version || 'última'} · ${plat} · ${archivo}`);
  const datos = await bajar(`${base}/${archivo}`);
  const esperado = (await bajar(`${base}/${archivo}.sha256`)).toString().trim().split(/\s+/)[0];
  const real = createHash('sha256').update(datos).digest('hex');
  if (esperado !== real) throw new Error(`SHA-256 no coincide para ${archivo}: ${real} ≠ ${esperado}`);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'uv-'));
  const comprimido = path.join(tmp, archivo);
  fs.writeFileSync(comprimido, datos);
  const extraido = path.join(tmp, 'x');
  fs.mkdirSync(extraido);
  // bsdtar (macOS y el tar.exe de Windows) también abre .zip; en Windows se evita el tar de Git Bash.
  const winTar = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe');
  const tar = process.platform === 'win32' && fs.existsSync(winTar) ? winTar : 'tar';
  execFileSync(tar, ['-xf', comprimido, '-C', extraido]);
  const bin = buscar(extraido, o.bin);
  if (!bin) throw new Error(`No se encontró ${o.bin} dentro de ${archivo}`);

  const destino = path.join(RAIZ, 'uv', plat);
  fs.rmSync(destino, { recursive: true, force: true });
  fs.mkdirSync(destino, { recursive: true });
  fs.copyFileSync(bin, path.join(destino, o.bin));
  fs.chmodSync(path.join(destino, o.bin), 0o755);
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`  listo: uv/${plat}/${o.bin} (${(fs.statSync(path.join(destino, o.bin)).size / 1e6).toFixed(1)} MB)`);
}
