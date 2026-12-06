import { render } from 'preact';
import '../src/ui/tokens.css';
import '../src/ui/base.css';
import Voz from '../src/voz/Voz.jsx';
import { medirTodo, medirSintetica } from './medir.js';
import { ORDEN, decodificar, renderizar, aWav } from '../src/voz/efectos.js';

const q = new URLSearchParams(location.search);
if (q.get('tema')) document.documentElement.dataset.tema = q.get('tema');

if (location.hash.startsWith('#exportar=')) {
  // Muestras: render de la vista previa (OfflineAudioContext) de cada preset, como WAV en base64.
  window.__fin = false;
  (async () => {
    const x = await decodificar(await (await fetch('./' + location.hash.split('=')[1] + '.wav')).blob()), r = {};
    for (const id of ORDEN) {
      const b = new Uint8Array(await aWav(await renderizar(x, id)).arrayBuffer());
      let s = '';
      for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192));
      r[id] = btoa(s);
    }
    window.__exportado = r; window.__fin = true;
  })();
} else if (location.hash.startsWith('#medir')) {
  document.body.innerHTML = '<pre id="resultado" style="padding:16px;font:12px/1.4 monospace;white-space:pre-wrap">midiendo…</pre>';
  const pre = document.getElementById('resultado');
  window.__fin = false;
  const muestra = location.hash.split('=')[1] || 'prueba_paulina';
  (muestra === 'sintetica' ? medirSintetica() : medirTodo('./', muestra, (l) => { pre.textContent += '\n' + l; }))
    .then((f) => { window.__medidas = f; pre.textContent = JSON.stringify(f, null, 1); window.__fin = true; })
    .catch((e) => { pre.textContent = 'ERROR ' + e.stack; window.__fin = true; });
} else {
  window.__listo = [];
  const Mime = () => <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28" fill="#F5BD55" /><circle cx="22" cy="28" r="3" fill="#24162F" /><circle cx="42" cy="28" r="3" fill="#24162F" /><path d="M24 40q8 7 16 0" stroke="#24162F" stroke-width="3" fill="none" stroke-linecap="round" /></svg>;
  render(
    <Voz modo={q.get('modo') || 'nube'} onListo={(r) => { window.__listo.push({ preset: r.preset, duracion: r.duracion, tipo: r.blob.type, bytes: r.blob.size, local: !!r.local }); }}>
      {q.get('mime') === '0' ? null : <Mime />}
    </Voz>,
    document.getElementById('app'),
  );
}
