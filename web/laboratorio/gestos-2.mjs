// Herramientas: filtros, texto, stickers, música, voz, formato, transición, velocidad, exportar. Táctil 360×740.
import { abrir } from './cdp.mjs';
const CAP = new URL('../capturas/editor/', import.meta.url).pathname, URL_ = 'http://127.0.0.1:5193/laboratorio/editor.html';
let fallos = 0; const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'FALLA'} ${m}`); if (!c) fallos++; };
const b = await abrir({ w: 360, h: 740 });
const P = () => b.ev('JSON.parse(JSON.stringify(window.__editor.proyecto||null))');
try {
  await b.ir(URL_); await b.esperar(2500);
  await b.clicTexto('.bt', 'Filtros');
  const f = await b.rect('.fil', 1); await b.toque(f.cx, f.cy);
  let p = await P(); ok(p.pistas.clips[0].filtro === 'calido', 'filtro Cálido aplicado al clip 1');
  ok((await b.ev(`document.querySelector('.pv-med:not([style*=none])').style.filter`)).includes('pnd-f-calido'), 'la vista previa usa el filtro (SVG feColorMatrix)');
  await b.foto(CAP + 'e5-filtros.png');

  await b.clicTexto('.bt', 'Velocidad'); await b.clicTexto('.chip', '2×');
  p = await P(); ok(p.pistas.clips[0].velocidad === 2 && p.duracion === 12, `velocidad 2× → duración ${p.duracion}`);
  await b.clicTexto('.chip', '1×');

  await b.clic('.bl-clip', 1); await b.clicTexto('.bt', 'Transición'); await b.clicTexto('.chip', 'Zoom');
  p = await P(); ok(p.pistas.clips[1].transicion_entrada && p.pistas.clips[1].transicion_entrada.tipo === 'zoom', 'transición de zoom');
  await b.foto(CAP + 'e6-transicion.png');

  await b.clic('.bl-clip', 0); await b.clicTexto('.bt', 'Movimiento'); await b.clicTexto('.chip', 'Acercar');
  p = await P(); ok(p.pistas.clips[0].ken_burns && p.pistas.clips[0].ken_burns.a.zoom === 1.3, 'Ken Burns «Acercar»');

  // texto
  await b.clicTexto('.bt', 'Texto'); await b.clicTexto('.btn-sec', 'Añadir texto');
  p = await P(); ok(p.pistas.texto.length === 1, 'texto añadido en el cabezal');
  await b.ev(`(()=>{const i=document.querySelector('.campo');i.value='Mi viaje a Cusco';i.dispatchEvent(new Event('input',{bubbles:true}))})()`);
  await b.clicTexto('.chip', 'Globo'); await b.clicTexto('.chip', 'Subir');
  p = await P(); ok(p.pistas.texto[0].texto === 'Mi viaje a Cusco' && p.pistas.texto[0].estilo === 'globo' && p.pistas.texto[0].animacion === 'subir', 'texto, estilo y animación editables');
  await b.esperar(600); await b.foto(CAP + 'e7-texto.png');
  // arrastrar el texto sobre la vista previa
  const tx = await b.rect('.pv-tx'); const pv = await b.rect('.pv');
  await b.arrastre(tx.cx, tx.cy, tx.cx, pv.y + pv.h * 0.2); p = await P();
  ok(p.pistas.texto[0].y < 0.4, `arrastrar el texto en la vista previa (y=${p.pistas.texto[0].y})`);

  // stickers
  await b.clicTexto('.bt', 'Stickers'); await b.clic('.stk', 0); await b.clic('.stk', 3);
  p = await P(); ok(p.pistas.stickers.length === 2, '2 stickers añadidos');
  await b.foto(CAP + 'e8-stickers.png');

  // música y voz
  await b.clicTexto('.bt', 'Música'); await b.clicTexto('.chip', 'Usar');
  p = await P(); ok(p.pistas.musica.length === 1 && p.pistas.musica[0].pista_id === 'pista-01', 'música añadida');
  await b.clicTexto('.bt', 'Voz'); await b.clic('.fila');
  p = await P(); ok(p.pistas.voz.length === 1 && p.pistas.voz[0].archivo_id === 'voz-01', 'voz añadida');
  await b.esperar(800); await b.foto(CAP + 'e9-voz-musica.png');

  // formato y encuadre
  await b.clic('.tl-sc'); // deselecciona
  await b.clicTexto('.bt', 'Encuadre'); await b.clicTexto('.fmt', '1:1');
  p = await P(); ok(p.formato === '1:1', 'formato 1:1');
  await b.foto(CAP + 'e10-formato.png');
  await b.clicTexto('.fmt', '16:9'); p = await P(); ok(p.formato === '16:9', 'formato 16:9');
  await b.foto(CAP + 'e11-formato-169.png');
  await b.clicTexto('.fmt', '9:16');
  const { validarProyecto } = { validarProyecto: null };
  const v = await b.ev(`import('/src/editor/proyecto.js').then(m=>m.validarProyecto(window.__editor.proyecto, window.__editor.medios))`);
  ok(v.ok, 'el proyecto final valida contra el contrato: ' + JSON.stringify(v.errores));

  // exportar
  await b.clicTexto('.btn-listo', 'Listo'); await b.esperar(300); await b.foto(CAP + 'e12-exportar.png');
  console.log(b.logs.filter((l) => !l.startsWith('debug')).join('\n'));
} finally { await b.cerrar(); }
console.log(fallos ? `${fallos} FALLOS` : 'todo bien'); process.exit(fallos ? 1 : 0);
