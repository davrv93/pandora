// Genera build/icon.png (1024×1024): barras de onda sobre un cuadrado violeta redondeado.
// electron-builder deriva de este PNG los íconos de macOS (.icns), Windows (.ico) y Linux.
// Uso: CHROME=/ruta/a/chrome-headless-shell node scripts/icono.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = process.env.CHROME || path.join(os.homedir(),
  '.cache/hyperframes/chrome/chrome-headless-shell/mac_arm-158.0.8127.88/chrome-headless-shell-mac-arm64/chrome-headless-shell');

// Barras: alturas simétricas, como el ícono del laboratorio (M2 6v2 M5.5 4v6 M9 1.5v11…).
const alturas = [150, 300, 470, 300, 150];
const ancho = 64, paso = 118, cx = 512, cy = 528;
const barras = alturas.map((h, i) => {
  const x = cx + (i - 2) * paso - ancho / 2;
  return `<rect x="${x}" y="${cy - h / 2}" width="${ancho}" height="${h}" rx="${ancho / 2}" fill="#FFFFFF"/>`;
}).join('');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#6E58E6"/><stop offset="1" stop-color="#4A33C0"/>
    </linearGradient>
  </defs>
  <rect x="100" y="100" width="824" height="824" rx="186" fill="url(#g)"/>
  <rect x="360" y="226" width="304" height="20" rx="10" fill="#F5BD55"/>
  ${barras}
</svg>`;

fs.mkdirSync(path.join(RAIZ, 'build'), { recursive: true });
fs.writeFileSync(path.join(RAIZ, 'build/icon.svg'), svg);
const html = path.join(os.tmpdir(), 'icono-laboratorio.html');
fs.writeFileSync(html, `<!doctype html><html><body style="margin:0;background:transparent">${svg}</body></html>`);
execFileSync(CHROME, ['--headless', '--disable-gpu', '--hide-scrollbars', '--default-background-color=00000000',
  '--window-size=1024,1024', `--screenshot=${path.join(RAIZ, 'build/icon.png')}`, `file://${html}`], { stdio: 'inherit' });
console.log('build/icon.png listo');
