// Mini piloto de Chrome por CDP (sin dependencias) para probar el editor con gestos reales. Un solo navegador a la vez.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

export async function abrir({ w = 360, h = 740, dpr = 2, tactil = true, tema, reducido, puerto = 9333, extra = [] } = {}) {
  const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${puerto}`, '--user-data-dir=/private/tmp/pandora-ed-chrome', '--no-first-run', '--no-default-browser-check', '--autoplay-policy=no-user-gesture-required', '--enable-features=WebCodecs', ...extra, 'about:blank'], { stdio: 'ignore' });
  let info; for (let i = 0; i < 60 && !info; i++) { try { info = await (await fetch(`http://127.0.0.1:${puerto}/json/list`)).json(); info = info.find((x) => x.type === 'page'); } catch { await esperar(250); } }
  if (!info) { proc.kill(); throw new Error('Chrome no arrancó'); }
  const ws = new WebSocket(info.webSocketDebuggerUrl); await new Promise((ok) => (ws.onopen = ok));
  let id = 0; const esp = new Map(), logs = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && esp.has(d.id)) { const { ok, no } = esp.get(d.id); esp.delete(d.id); d.error ? no(new Error(d.error.message)) : ok(d.result); }
    else if (d.method === 'Runtime.consoleAPICalled') logs.push(`${d.params.type}: ${d.params.args.map((a) => a.value ?? a.description).join(' ')}`);
    else if (d.method === 'Runtime.exceptionThrown') logs.push('EXC: ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text));
  };
  const enviar = (method, params = {}) => new Promise((ok, no) => { const i = ++id; esp.set(i, { ok, no }); ws.send(JSON.stringify({ id: i, method, params })); });
  await enviar('Page.enable'); await enviar('Runtime.enable');
  const vista = (ww, hh) => enviar('Emulation.setDeviceMetricsOverride', { width: ww, height: hh, deviceScaleFactor: dpr, mobile: tactil && ww < 700 });
  await vista(w, h);
  if (tactil) await enviar('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const feats = []; if (tema) feats.push({ name: 'prefers-color-scheme', value: tema }); if (reducido) feats.push({ name: 'prefers-reduced-motion', value: 'reduce' });
  if (feats.length) await enviar('Emulation.setEmulatedMedia', { features: feats });

  const api = {
    logs, enviar, vista,
    async ir(url) { await enviar('Page.navigate', { url }); await esperar(1500); },
    async ev(expr) { const r = await enviar('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; },
    async foto(ruta, clip) { const r = await enviar('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { ...clip, scale: 1 } } : {}) }); mkdirSync(ruta.replace(/\/[^/]*$/, ''), { recursive: true }); writeFileSync(ruta, Buffer.from(r.data, 'base64')); },
    esperar,
    rect: (sel, i = 0) => api.ev(`(()=>{const e=document.querySelectorAll(${JSON.stringify(sel)})[${i}];if(!e)return null;const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,cx:r.x+r.width/2,cy:r.y+r.height/2}})()`),
    async toque(x, y) { await enviar('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await esperar(40); await enviar('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await esperar(120); },
    async clic(sel, i = 0) { await api.ev(`document.querySelectorAll(${JSON.stringify(sel)})[${i}]&&document.querySelectorAll(${JSON.stringify(sel)})[${i}].scrollIntoView({inline:'center',block:'nearest'})`); const r = await api.rect(sel, i); if (!r) throw new Error('no existe ' + sel); await api.toque(r.cx, r.cy); },
    async clicTexto(sel, texto) { const r = await api.ev(`(()=>{const e=[...document.querySelectorAll(${JSON.stringify(sel)})].find(x=>x.textContent.trim().startsWith(${JSON.stringify(texto)}));if(!e)return null;e.scrollIntoView({inline:'center',block:'nearest'});const r=e.getBoundingClientRect();return {cx:r.x+r.width/2,cy:r.y+r.height/2}})()`); if (!r) throw new Error('no hay ' + texto); await esperar(80); await api.toque(r.cx, r.cy); },
    /** Arrastre con un dedo: de (x0,y0) a (x1,y1), con pausa inicial opcional (pulsación larga). */
    async arrastre(x0, y0, x1, y1, { pausa = 0, pasos = 8 } = {}) {
      await enviar('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
      if (pausa) await esperar(pausa);
      for (let i = 1; i <= pasos; i++) { await enviar('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / pasos, y: y0 + (y1 - y0) * i / pasos }] }); await esperar(16); }
      await enviar('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await esperar(150);
    },
    async pellizco(cx, cy, d0, d1, pasos = 8) {
      const pts = (d) => [{ x: cx - d / 2, y: cy, id: 1 }, { x: cx + d / 2, y: cy, id: 2 }];
      await enviar('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts(d0) });
      for (let i = 1; i <= pasos; i++) { await enviar('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts(d0 + (d1 - d0) * i / pasos) }); await esperar(16); }
      await enviar('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await esperar(150);
    },
    async rueda(x, y, dy, ctrl = false) { await enviar('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: dy, modifiers: ctrl ? 2 : 0 }); await esperar(150); },
    async cerrar() { try { ws.close(); } catch {} proc.kill('SIGKILL'); await esperar(300); },
  };
  return api;
}
