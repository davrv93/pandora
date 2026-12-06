// Capturas de iPad horizontal (1080×810) y vertical (810×1080), tema oscuro y «reducir movimiento».
import { abrir } from './cdp.mjs';
const CAP = new URL('../capturas/editor/', import.meta.url).pathname, URL_ = 'http://127.0.0.1:5193/laboratorio/editor.html';
for (const [w, h, nombre, extra] of [[1080, 810, 'ipad-h', {}], [810, 1080, 'ipad-v', {}], [360, 740, 'oscuro', { tema: 'dark' }], [360, 740, 'reducido', { reducido: true }]]) {
  const b = await abrir({ w, h, dpr: w > 700 ? 1 : 2, tactil: w < 700, ...extra });
  try {
    await b.ir(URL_ + (nombre === 'oscuro' ? '' : '')); await b.esperar(2200);
    await b.clic('.bl-clip', 0); await b.clicTexto('.bt', 'Filtros'); await b.clic('.fil', 3);
    await b.clicTexto('.bt', 'Texto'); await b.clicTexto('.btn-sec', 'Añadir texto'); await b.clicTexto('.chip', 'Globo');
    await b.clicTexto('.bt', 'Música'); await b.clicTexto('.chip', 'Usar');
    await b.clic('.bl-clip', 0); await b.clicTexto('.bt', 'Filtros');
    await b.esperar(900);
    await b.foto(`${CAP}x-${nombre}.png`);
    if (nombre === 'reducido') { console.log('movimiento reducido: transición', await b.ev(`getComputedStyle(document.querySelector('.aviso')).transitionDuration`)); }
    console.log(nombre, 'ok', b.logs.filter((l) => !l.startsWith('debug')).join('|'));
  } finally { await b.cerrar(); }
}
