// Ejecutar con Vite recién iniciado (sin módulos HMR anteriores), y un preview del build en el puerto indicado.
// node laboratorio/qa-ui.mjs final 5195 [directorio-de-evidencia]
import {abrir} from './cdp.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const phase=process.argv[2]||'final',port=process.argv[3]||5195;
const dir=process.argv[4] || '/private/tmp/pandora-qa-ui/'+phase;mkdirSync(dir,{recursive:true});
const c=await abrir({w:390,h:844,dpr:1,puerto:9337,extra:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-compositing']});
const checks=[],metrics={},captures=[];
const ev=c.ev,delay=c.esperar;
async function check(n,fn){const value=await fn();assert.ok(value,n);checks.push({name:n,pass:true});console.log('OK',n)}
async function go(path){await ev(`history.pushState({},'', '/pandora/${path}');dispatchEvent(new PopStateEvent('popstate'))`);await delay(350)}
async function set(p){await ev(`import('/pandora/src/estado.js').then(m=>m.set(${JSON.stringify(p)}))`)}
async function snap(n){await delay(400);await c.foto(dir+'/'+n+'.png');captures.push(n);await check(n+' sin overflow',()=>ev('document.documentElement.scrollWidth<=innerWidth'))}
async function key(k,shift=false){const x={key:k,code:k,windowsVirtualKeyCode:k==='Tab'?9:k==='Enter'?13:k==='Escape'?27:0,modifiers:shift?8:0};await c.enviar('Input.dispatchKeyEvent',{type:'keyDown',...x});await c.enviar('Input.dispatchKeyEvent',{type:'keyUp',...x});await delay(50)}
async function cadence(ms=3000){return ev(`new Promise(resolve=>{const start=performance.now();let last=start,ds=[];function step(t){ds.push(t-last);last=t;if(t-start<${ms})requestAnimationFrame(step);else resolve({fps:ds.length*1000/(t-start),p95_ms:ds.sort((a,b)=>a-b)[Math.floor(ds.length*.95)]})}requestAnimationFrame(step)})`)}
try{
 await c.enviar('Emulation.setCPUThrottlingRate',{rate:4});
 await c.enviar('Page.addScriptToEvaluateOnNewDocument',{source:`sessionStorage.removeItem('pandora.falla');sessionStorage.removeItem('pandora.sim.usados');localStorage.setItem('pandora.tema','"claro"');localStorage.setItem('pandora.anim','"auto"');Object.defineProperty(navigator,'deviceMemory',{get:()=>4});Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>4});`});
 await c.ir('http://127.0.0.1:5191/pandora/?simulado=1&lento=0.2');await snap('celular-inicio');
 const row=await ev('document.querySelector(".fila").getBoundingClientRect().height');
 await ev(`document.querySelector('.modo').focus()`);await c.clic('.modo');await snap('celular-modos');
 for(let i=0;i<8;i++){await key('Tab');await check('Tab contenido '+i,()=>ev(`!!document.activeElement.closest('[role=dialog]')`))}
 await key('Tab',true);await check('Shift Tab contenido',()=>ev(`!!document.activeElement.closest('[role=dialog]')`));await key('Escape');
 await check('Escape devuelve foco',()=>ev(`document.activeElement.matches('.modo')`));
 await set({tipo:'video',categoria:'paisaje',texto:'Un lago entre montañas'});await go('categoria');await snap('celular-categoria');await go('describir');await check('Idea presente en formulario',()=>ev("document.querySelector('#idea')?.value==='Un lago entre montañas'"));await snap('celular-describir');
 const id=await ev(`import('/pandora/src/ui/tareas.js').then(m=>m.iniciarTrabajo({tipo:'video',categoria:'paisaje',texto:'Un lago entre montañas',formato:'9:16'}))`);
 await go('espera/'+id);await snap('celular-espera');metrics.waitRenderer=await ev("document.querySelector('.pj-caja')?.dataset.modo");metrics.wait=await cadence(2000);await delay(2500);await go('resultado/'+id);await snap('celular-resultado');
 await go('editar/'+id);await snap('celular-editor');
 await ev(`document.querySelector('.bl').focus()`);await key('Enter');await check('Clip seleccionable con Enter',()=>ev(`document.querySelector('.bl').getAttribute('aria-pressed')==='true' && document.querySelector('.ed-panel').innerText.includes('clip dura')`));
 const before=await ev(`document.querySelector('.ed-t').innerText`);await c.clic('.ed-play');metrics.editorPlaying=await cadence(2000);await c.clic('.ed-play');await check('Reproducción avanza',()=>ev(`document.querySelector('.ed-t').innerText!==${JSON.stringify(before)}`));
 const r=await c.rect('.tl-regla');await c.arrastre(r.x+35,r.y+15,r.x+90,r.y+15);await check('Cabezal responde a arrastre táctil',()=>ev(`!document.querySelector('.ed-t').innerText.startsWith('0:00 /')`));
 await c.clic('.btn-listo');await snap('celular-exportar');for(let i=0;i<5;i++){await key('Tab');await check('Exportar contiene foco '+i,()=>ev(`!!document.activeElement.closest('[role=dialog]')`))}await key('Escape');
 await go('');await check('Inicio estable tras editor',()=>ev(`document.querySelector('.fila').getBoundingClientRect().height===${row}`));await snap('celular-inicio-tras-editor');
 await c.clic('.modo');await snap('celular-modos-tras-editor');await key('Escape');
 await c.vista(1440,1000);await snap('escritorio-inicio');await go('editar/'+id);await snap('escritorio-editor');await go('publicar/'+id);await snap('escritorio-publicar');await go('ajustes');await snap('escritorio-ajustes');
 await c.vista(390,844);await go('ajustes');await snap('celular-ajustes');
 await set({anim:'completas'});await c.enviar('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'},{name:'prefers-color-scheme',value:'dark'}]});
 await check('Reducir movimiento gana a Completas',()=>ev(`import('/pandora/src/ui/mov.js').then(m=>m.reducido())`));
 await set({tema:'oscuro'});await go('');await check('Tema oscuro aplicado',()=>ev("getComputedStyle(document.body).backgroundColor==='rgb(19, 17, 42)'"));await snap('celular-oscuro-reducido');
 await c.enviar('Emulation.setEmulatedMedia',{features:[]});
 await c.enviar('Network.enable');await c.enviar('Network.setCacheDisabled',{cacheDisabled:true});
 await c.enviar('Page.addScriptToEvaluateOnNewDocument',{source:`window.__lcp=0;window.__long=[];new PerformanceObserver(l=>{for(const e of l.getEntries())window.__lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true});new PerformanceObserver(l=>window.__long.push(...l.getEntries().map(e=>e.duration))).observe({type:'longtask',buffered:true});`});
 await c.enviar('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:93750});
 await c.ir(`http://127.0.0.1:${port}/pandora/?simulado=1&lento=0.2`);await delay(6000);
 metrics.load=await ev(`({paint:performance.getEntriesByType('paint').map(e=>({name:e.name,ms:e.startTime})),lcp_ms:__lcp,longtasks:__long,resources:performance.getEntriesByType('resource').map(e=>({url:e.name.split('/').pop(),transfer:e.transferSize,decoded:e.decodedBodySize}))})`);metrics.home=await cadence();await snap('celular-build');
 console.log(JSON.stringify(metrics));
}catch(e){checks.push({pass:false,error:e.stack});console.error(e);process.exitCode=1}
finally{writeFileSync(dir+'/verificacion.json',JSON.stringify({phase,conditions:{cpu:4,gpu:'SwiftShader',network:'1.6 Mbps,150 ms',viewports:['390×844','1440×1000'],fps:'requestAnimationFrame callback cadence, not GPU presented frames'},checks,metrics,captures,logs:c.logs},null,2));await c.cerrar()}
