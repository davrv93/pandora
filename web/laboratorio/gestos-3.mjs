// Reproducción sincronizada, guardado local, exportación a la nube, teclado y rendimiento con CPU 4×.
import { abrir } from './cdp.mjs';
const CAP = new URL('../capturas/editor/', import.meta.url).pathname, URL_ = 'http://127.0.0.1:5193/laboratorio/editor.html';
let fallos = 0; const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'FALLA'} ${m}`); if (!c) fallos++; };
const b = await abrir({ w: 360, h: 740 });
const P = () => b.ev('JSON.parse(JSON.stringify(window.__editor.proyecto||null))');
const tiempo = () => b.ev(`parseFloat(document.querySelector('.ed-t').textContent.split(':')[0])*60+parseFloat(document.querySelector('.ed-t').textContent.split(':')[1])`);
try {
  await b.ir(URL_); await b.esperar(2200);
  // texto y sticker al inicio para verlos durante la reproducción
  await b.clicTexto('.bt', 'Texto'); await b.clicTexto('.btn-sec', 'Añadir texto'); await b.clicTexto('.chip', 'Título');
  await b.clicTexto('.bt', 'Stickers'); await b.clic('.stk', 1);
  await b.clic('[aria-label=Reproducir]'); await b.esperar(1700);
  const est = await b.ev(`(()=>{const v=document.querySelector('video');return {t:v.currentTime,paused:v.paused,rate:v.playbackRate,rs:v.readyState,reloj:document.querySelector('.ed-t').textContent}})()`);
  ok(!est.paused && est.t > 1 && est.t < 2.6, `reproduce: video en ${est.t.toFixed(2)} s, reloj ${est.reloj}`);
  await b.foto(CAP + 'e13-reproduciendo.png');
  await b.clic('[aria-label=Pausar]'); const tp = await tiempo(); await b.esperar(500); ok(Math.abs((await tiempo()) - tp) < 0.2, 'pausa detiene el reloj');
  // cruzar al clip 2 (5 s) y comprobar que cambia el video
  const sc = await b.rect('.tl-regla'); const pps = (await b.rect('.bl-clip', 0)).w / 6, r0 = await b.rect('.bl-clip', 0);
  await b.arrastre(sc.x + 20, sc.y + 14, r0.x + pps * 7, sc.y + 14);
  await b.esperar(400); const s2 = await b.ev(`document.querySelector('video').src.split('/').pop()`);
  ok(s2 === 'b.mp4', `al cruzar al clip 2 el video activo es ${s2}`);
  ok((await b.ev(`document.querySelectorAll('video').length`)) === 1, 'un solo <video> en la vista previa');

  // atajos de teclado
  const t0 = await tiempo(); await b.enviar('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', windowsVirtualKeyCode: 39, modifiers: 8 }); await b.enviar('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', windowsVirtualKeyCode: 39 });
  await b.esperar(150); ok((await tiempo()) > t0, 'Mayús+flecha derecha avanza 1 s');
  // guardado: recargar con ?guardado recupera el proyecto
  const antes = await P(); await b.esperar(500);
  await b.ir(URL_ + '?guardado=1'); await b.esperar(2200);
  const despues = await P(); ok(despues && JSON.stringify(despues.pistas.texto) === JSON.stringify(antes.pistas.texto) && despues.pistas.stickers.length === 1, 'el proyecto se recupera de localStorage tras recargar');
  await b.ev('localStorage.getItem("pandora.editor.proyecto.v1").length').then((n) => ok(n > 200, `guardado en localStorage (${n} bytes)`));

  // exportar a la nube (donde=nube)
  await b.ir(URL_ + '?donde=nube'); await b.esperar(2200);
  await b.clicTexto('.btn-listo', 'Listo'); await b.esperar(300);
  ok((await b.ev(`document.querySelector('.hoja-d').textContent`)).includes('en la nube'), 'la hoja dice «en la nube»');
  await b.foto(CAP + 'e14-exportar-nube.png');
  await b.clicTexto('.btn-listo', 'Crear video'); await b.esperar(200);
  const ev = await b.ev('window.__editor.eventos'); ok(ev.length === 1 && ev[0].modo === 'nube', 'onExportar({modo:"nube", proyecto})');
  // archivo caducado
  await b.ir(URL_ + '?sinmedios=1'); await b.esperar(2200);
  await b.foto(CAP + 'e15-archivo-caducado.png');

  // rendimiento con CPU 4× durante 3 s de reproducción
  await b.ir(URL_); await b.esperar(2200); await b.enviar('Emulation.setCPUThrottlingRate', { rate: 4 });
  await b.ev(`window.__lt=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>window.__lt.push(Math.round(e.duration)))).observe({entryTypes:['longtask']});window.__fr=[];let u=performance.now();(function f(){const n=performance.now();window.__fr.push(n-u);u=n;requestAnimationFrame(f)})()`);
  await b.clic('[aria-label=Reproducir]'); await b.esperar(3500);
  const m = await b.ev(`({lt:window.__lt,fps:Math.round(1000/(window.__fr.slice(5).reduce((a,x)=>a+x,0)/Math.max(1,window.__fr.length-5)))})`);
  ok(m.fps >= 30, `CPU 4×, reproduciendo: ${m.fps} fps, tareas largas: [${m.lt.join(', ')}] ms`);
  // desplazar la línea de tiempo
  await b.clic('[aria-label=Pausar]'); const sc2 = await b.rect('.tl-sc'); await b.ev('window.__fr=[]');
  await b.arrastre(sc2.x + 250, sc2.y + 140, sc2.x + 60, sc2.y + 140, { pasos: 20 });
  const fr = await b.ev(`Math.round(1000/(window.__fr.reduce((a,x)=>a+x,0)/Math.max(1,window.__fr.length)))`); console.log(`INFO  CPU 4×, desplazando/arrastrando la línea: ${fr} fps medidos`);
  console.log(b.logs.filter((l) => !l.startsWith('debug')).join('\n'));
} finally { await b.cerrar(); }
console.log(fallos ? `${fallos} FALLOS` : 'todo bien'); process.exit(fallos ? 1 : 0);
