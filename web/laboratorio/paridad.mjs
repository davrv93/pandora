// Encuadre con arrastre y zoom + paridad vista previa ↔ exportación (mismo cuadro, comparado con ffmpeg SSIM).
import { abrir } from './cdp.mjs';
import { writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
const muxer = process.argv[2], CAP = new URL('../capturas/editor/', import.meta.url).pathname;
let fallos = 0; const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'FALLA'} ${m}`); if (!c) fallos++; };
const b = await abrir({ w: 360, h: 740, dpr: 2 });
const P = () => b.ev('JSON.parse(JSON.stringify(window.__editor.proyecto||null))');
try {
  await b.ir(`http://127.0.0.1:5193/laboratorio/editor.html?formato=16:9&muxer=${encodeURIComponent('/@fs' + muxer)}`); await b.esperar(2500);
  const fit = (await b.rect('.tl-li')).w; ok(fit > 330, `la línea se ajusta al ancho al abrir (${Math.round(fit)} px)`);
  await b.clic('.bl-clip', 1); await b.clicTexto('.bt', 'Encuadre');
  await b.clicTexto('.bt', 'Filtros'); await b.clic('.fil', 4);    // Vintage
  // cabezal a t=7 con teclado: Mayús+flechas
  for (let i = 0; i < 1; i++) { await b.enviar('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', windowsVirtualKeyCode: 39, modifiers: 8 }); await b.enviar('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', windowsVirtualKeyCode: 39 }); }
  await b.esperar(800); const pv = await b.rect('.pv');
  await b.foto('/private/tmp/pandora-prev.png', { x: pv.x, y: pv.y, width: pv.w, height: pv.h });
  await b.clicTexto('.btn-listo', 'Listo'); await b.clicTexto('.btn-listo', 'Crear video');
  for (let i = 0; i < 120; i++) { await b.esperar(1000); if ((await b.ev('window.__editor.eventos.length')) > 0) break; }
  const b64 = await b.ev(`(async()=>{const ab=new Uint8Array(await window.__editor.exportado.blob.arrayBuffer());let s='';for(let i=0;i<ab.length;i+=32768)s+=String.fromCharCode.apply(null,ab.subarray(i,i+32768));return btoa(s)})()`);
  writeFileSync('/private/tmp/pandora-paridad.mp4', Buffer.from(b64, 'base64'));
  const w = Math.round(pv.w * 2), h = Math.round(pv.h * 2);
  const cm = (await import('../src/editor/filtros.js')).colorchannelmixer('vintage');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', '1', '-i', new URL('./medios/b.mp4', import.meta.url).pathname, '-frames:v', '1', '-vf', `scale=${Math.round(pv.w * 2)}:${Math.round(pv.h * 2)}:flags=lanczos,colorchannelmixer=${cm}`, '/private/tmp/pandora-ref.png']);
  const m1 = (a, c, f) => spawnSync('ffmpeg', ['-i', a, '-i', c, '-lavfi', `[0:v]crop=in_w*0.9:in_h*0.7[a];[1:v]crop=in_w*0.9:in_h*0.7[b];[a][b]${f}`, '-f', 'null', '-'], { encoding: 'utf8' }).stderr.split('\n').filter((l) => /SSIM|PSNR/.test(l)).map((l) => l.replace(/\[Parsed[^\]]*\] /, '')).join(' ');
  const cmp = (a, c) => m1(a, c, 'ssim') + ' | ' + m1(a, c, 'psnr');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', '/private/tmp/pandora-paridad.mp4', '-vf', `select=eq(n\\,210),scale=${w}:${h}:flags=lanczos`, '-frames:v', '1', '/private/tmp/pandora-export.png']);
  console.log('previa vs ffmpeg  :', cmp('/private/tmp/pandora-prev.png', '/private/tmp/pandora-ref.png'));
  console.log('export vs ffmpeg  :', cmp('/private/tmp/pandora-export.png', '/private/tmp/pandora-ref.png'));
  console.log('previa vs export  :', cmp('/private/tmp/pandora-prev.png', '/private/tmp/pandora-export.png'));
  const r = cmp('/private/tmp/pandora-prev.png', '/private/tmp/pandora-export.png');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', '/private/tmp/pandora-prev.png', '-i', '/private/tmp/pandora-export.png', '-i', '/private/tmp/pandora-ref.png', '-filter_complex', 'hstack=inputs=3', CAP + 'e16-paridad-previa-vs-export.png']);
  const ss = /All:([0-9.]+)/.exec(r); ok(ss && +ss[1] > 0.9, `SSIM vista previa vs. exportación = ${ss && ss[1]}`);
} finally { await b.cerrar(); }
process.exit(fallos ? 1 : 0);
