// Exporta en el navegador (WebCodecs + mp4-muxer) y comprueba con ffprobe. Uso: node laboratorio/exportar-prueba.mjs <ruta-mp4-muxer.mjs>
import { abrir } from './cdp.mjs';
import { writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const muxer = process.argv[2], salida = process.argv[3] || '/private/tmp/pandora-export-prueba.mp4';
const CAP = new URL('../capturas/editor/', import.meta.url).pathname;
const b = await abrir({ w: 360, h: 740, tactil: true });
try {
  await b.ir(`http://127.0.0.1:5193/laboratorio/editor.html?muxer=${encodeURIComponent('/@fs' + muxer)}`); await b.esperar(2500);
  console.log('VideoEncoder:', await b.ev('typeof VideoEncoder'), 'AudioEncoder:', await b.ev('typeof AudioEncoder'));
  // un poco de todo: filtro, texto, sticker, música y voz
  await b.clicTexto('.bt', 'Filtros'); await b.clic('.fil', 5);
  await b.clicTexto('.bt', 'Texto'); await b.clicTexto('.btn-sec', 'Añadir texto');
  await b.clicTexto('.chip', 'Título');
  await b.clicTexto('.bt', 'Stickers'); await b.clic('.stk', 0);
  await b.clicTexto('.bt', 'Música'); await b.clicTexto('.chip', 'Usar');
  await b.clicTexto('.bt', 'Voz'); await b.clic('.fila');
  await b.clicTexto('.btn-listo', 'Listo'); await b.clicTexto('.btn-listo', 'Crear video');
  const t0 = Date.now(); let ev = null;
  for (let i = 0; i < 240; i++) { await b.esperar(1000); ev = await b.ev('JSON.stringify({e:window.__editor.eventos, msg:(document.querySelector(".hoja-e")||{}).textContent, prog:(document.querySelector(".hoja-r:last-of-type")||{}).textContent})'); const j = JSON.parse(ev); if (j.e.length || j.msg) break; if (i % 10 === 0) console.log('...', j.prog); }
  console.log('tardó', Math.round((Date.now() - t0) / 1000), 's', ev);
  const j = JSON.parse(ev);
  if (j.e.length) {
    const b64 = await b.ev(`(async()=>{const r=window.__editor.exportado;const ab=new Uint8Array(await r.blob.arrayBuffer());let s='';for(let i=0;i<ab.length;i+=32768)s+=String.fromCharCode.apply(null,ab.subarray(i,i+32768));return btoa(s)})()`);
    writeFileSync(salida, Buffer.from(b64, 'base64'));
    console.log(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name,width,height,r_frame_rate,nb_frames,duration,profile', '-show_entries', 'format=duration,size', '-of', 'default=nw=1', salida]).toString());
  } else await b.foto(CAP + 'e13-exportar-error.png');
  console.log(b.logs.filter((l) => !l.startsWith('debug')).join('\n'));
} finally { await b.cerrar(); }
