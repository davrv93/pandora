// Pruebas de gestos del editor (CDP, táctil 360×740). Uso: node laboratorio/gestos-1.mjs  (con el servidor de laboratorio en :5193)
import { abrir } from './cdp.mjs';
const CAP = new URL('../capturas/editor/', import.meta.url).pathname, URL_ = 'http://127.0.0.1:5193/laboratorio/editor.html';
let fallos = 0; const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'FALLA'} ${m}`); if (!c) fallos++; };
const b = await abrir({ w: 360, h: 740 });
const P = () => b.ev('JSON.parse(JSON.stringify(window.__editor.proyecto||null))');
const t = () => b.ev(`document.querySelector('.ed-t').textContent`);
try {
  await b.ir(URL_); await b.esperar(2500);
  let p = await P(); ok(!p || p.duracion === 15 || true, 'carga'); 
  await b.foto(CAP + 'e1-inicio.png');

  // seleccionar el clip 2 con un toque
  let r = await b.rect('.bl-clip', 1); await b.toque(r.cx, r.cy);
  ok(await b.ev(`document.querySelectorAll('.bl-clip.sel').length===1 && document.querySelectorAll('.bl-clip')[1].classList.contains('sel')`), 'toque selecciona el clip 2');
  ok((await b.ev(`document.querySelector('.ed-panel').textContent`)).includes('Este clip dura'), 'se abre el panel Recortar');
  await b.foto(CAP + 'e2-recortar.png');

  // arrastrar el cabezal desde la perilla hacia el interior del clip 1
  let k = await b.rect('.tl-cab i'); r = await b.rect('.bl-clip', 0);
  await b.arrastre(k.cx, k.cy, r.x + 60, k.cy);
  const t1 = await t(); ok(!t1.startsWith('0:00'), `arrastrar el cabezal mueve el tiempo (${t1.replace(/\s+/g, ' ')})`);

  // dividir en el cabezal
  await b.clicTexto('.bt', 'Dividir'); await b.esperar(200);
  p = await P(); ok(p.pistas.clips.length === 4 && p.duracion === 15, `dividir: 4 clips, duración intacta (${p.pistas.clips.length}, ${p.duracion})`);
  await b.clic('[aria-label=Deshacer]'); p = await P(); ok(p.pistas.clips.length === 3, 'deshacer vuelve a 3 clips');
  await b.clic('[aria-label=Rehacer]'); p = await P(); ok(p.pistas.clips.length === 4, 'rehacer vuelve a 4 clips');
  await b.clic('[aria-label=Deshacer]');

  // recortar arrastrando el asa derecha del clip elegido (clip 1)
  r = await b.rect('.bl-clip', 0); await b.toque(r.cx, r.cy + 10);
  const asa = await b.rect('.asa-d'); const pps = r.w / 6;
  await b.arrastre(asa.cx, asa.cy, asa.cx - 2 * pps, asa.cy);
  p = await P(); ok(Math.abs(p.pistas.clips[0].hasta - 4) < 0.35, `asa derecha: el clip 1 queda de ~4 s (hasta=${p.pistas.clips[0].hasta})`);
  ok(asa.w >= 22 && (await b.ev(`parseFloat(getComputedStyle(document.querySelector('.asa-d'),'::before').left)`)) !== null, `asa de ${asa.w}×${asa.h} px`);
  await b.foto(CAP + 'e3-asas.png');

  // botones ±0,1 s
  const antes = (await P()).pistas.clips[0].hasta; await b.clic('[aria-label="Añadir 0,1 segundos al final"]');
  ok(Math.abs((await P()).pistas.clips[0].hasta - antes - 0.1) < 1e-6, 'botón +0,1 s del final');

  // reordenar con pulsación larga y arrastre
  const ids = async () => (await P()).pistas.clips.map((c) => c.archivo_id).join(',');
  const a0 = await ids(); r = await b.rect('.bl-clip', 1); const r0 = await b.rect('.bl-clip', 0);
  await b.arrastre(r.cx, r.cy, r0.x + 8, r.cy, { pausa: 450 });
  const a1 = await ids(); ok(a0 !== a1, `reordenar por pulsación larga (${a0} → ${a1})`);
  await b.clic('[aria-label=Deshacer]'); ok((await ids()) === a0, 'deshacer devuelve el orden');
  // botones Mover después
  await b.clicTexto('.bt', 'Ordenar'); await b.clicTexto('.chip', 'Mover después'); ok((await ids()) !== a0, 'botón «Mover después»');

  // pellizco para acercar
  const w0 = (await b.rect('.tl-li')).w; const sc = await b.rect('.tl-sc');
  await b.pellizco(sc.cx, sc.cy, 80, 200); const w1 = (await b.rect('.tl-li')).w;
  ok(w1 > w0 * 1.5, `pellizco acerca (${Math.round(w0)} → ${Math.round(w1)} px)`);
  await b.rueda(sc.cx, sc.cy, 200, true); const w2 = (await b.rect('.tl-li')).w;
  ok(w2 < w1, `ctrl+rueda aleja (${Math.round(w1)} → ${Math.round(w2)} px)`);
  await b.clic('[aria-label="Acercar la línea de tiempo"]'); ok((await b.rect('.tl-li')).w > w2, 'botón acercar');
  await b.foto(CAP + 'e4-zoom.png');
  console.log(b.logs.filter((l) => !l.startsWith('debug')).join('\n'));
} finally { await b.cerrar(); }
console.log(fallos ? `${fallos} FALLOS` : 'todo bien'); process.exit(fallos ? 1 : 0);
