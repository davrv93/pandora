// Prueba las 300 selecciones sin pulsar Crear. Usa el helper CDP existente (Chrome en macOS).
// node laboratorio/qa-ideas.mjs http://127.0.0.1:5197 /private/tmp/pandora-qa-ideas
import { abrir } from './cdp.mjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const base = process.argv[2] || 'http://127.0.0.1:5191';
const out=process.argv[3] || '/private/tmp/pandora-qa-ideas';mkdirSync(out,{recursive:true});
const catalogo=JSON.parse(readFileSync(new URL('../src/ideas/ideas-video.json', import.meta.url)));
const c=await abrir({w:390,h:844,dpr:1,puerto:9343,extra:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-compositing','--disable-ipc-flooding-protection']});
const checks=[];let seleccion;
const check=async(name,expr)=>{assert.ok(await c.ev(expr),name);checks.push(name);console.log('OK',name)};
const snap=async name=>{await c.esperar(400);await c.foto(out+'/'+name+'.png')};
try{
await c.enviar('Emulation.setCPUThrottlingRate',{rate:4});await c.enviar('Network.enable');await c.enviar('Network.setCacheDisabled',{cacheDisabled:true});
await c.enviar('Page.addScriptToEvaluateOnNewDocument',{source:`sessionStorage.removeItem('pandora.falla');sessionStorage.removeItem('pandora.sim.usados');localStorage.setItem('pandora.tema','"claro"');localStorage.setItem('pandora.anim','"reducidas"');`});
await c.ir(base + '/pandora/?simulado=1');await snap('celular-inicio');
await check('El catálogo no se descarga en Inicio',`!performance.getEntriesByType('resource').some(e=>e.name.includes('ideas-video-'))`);
await c.clic('.ideas-acceso');await snap('celular-ideas');await check('Primeros 24 resultados',`document.querySelectorAll('.idea').length===24`);
await check('Total de 300 visible',`document.querySelector('h1').textContent.includes('300')`);
await check('Controles táctiles >=44px',`[...document.querySelectorAll('.ideas-filtros input,.ideas-filtros select,.idea-elegir')].every(e=>{const r=e.getBoundingClientRect();return r.height>=43.99&&r.width>=43.99})`);
await c.clic('.ideas-mas');await check('Carga progresiva a 48',`document.querySelectorAll('.idea').length===48`);
await c.ev(`const sel=document.querySelector('.ideas-filtro select');sel.value='playas';sel.dispatchEvent(new Event('change',{bubbles:true}))`);await c.esperar(200);await snap('celular-filtro-playas');await check('15 ideas del tema',`document.querySelectorAll('.idea').length===15`);
await c.ev(`const input=document.querySelector('.ideas-filtro input');input.value='zzzzinexistente';input.dispatchEvent(new Event('input',{bubbles:true}))`);await c.esperar(200);await snap('celular-sin-resultados');await check('Estado vacío útil',`document.querySelector('.ideas-vacio').innerText.includes('Prueba con otra palabra')`);
await c.clicTexto('button','Limpiar filtros');await check('Limpiar recupera 24',`document.querySelectorAll('.idea').length===24`);
await c.clic('.idea-elegir');await c.esperar(400);await check('Selección táctil completa la descripción',`document.querySelector('#idea').value===${JSON.stringify(catalogo.ideas[0].prompt)}`);await snap('celular-idea-elegida');
await c.enviar('Page.navigate',{url:base + '/pandora/ideas'});await c.esperar(1200);await c.vista(1440,1000);await c.esperar(400);await snap('escritorio-ideas');await check('Escritorio sin overflow',`document.documentElement.scrollWidth<=innerWidth`);
await c.vista(390,844);await c.esperar(300);
// Selección por los controles reales, sin pulsar Crear ni consumir cupos.
seleccion=await c.ev(`(async()=>{
 const ideas=${JSON.stringify(catalogo.ideas)};const out=[];
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 async function until(fn){const start=performance.now();while(!fn()){if(performance.now()-start>5000)throw Error('Tiempo agotado en '+location.pathname);await wait(15)}}
 for(const idea of ideas){
  try{
   await until(()=>document.querySelector('.ideas-filtro input'));
   const input=document.querySelector('.ideas-filtro input');input.value=idea.titulo;input.dispatchEvent(new Event('input',{bubbles:true}));
   await until(()=>document.querySelector('[data-idea="'+idea.id+'"] .idea-elegir'));
   document.querySelector('[data-idea="'+idea.id+'"] .idea-elegir').click();
   await until(()=>document.querySelector('#idea'));
   const actual=document.querySelector('#idea').value;
   if(actual!==idea.prompt)throw Error('Descripción distinta');
   if(!document.body.innerText.includes('Paisaje'))throw Error('Categoría distinta');
   out.push({id:idea.id,ok:true});
   history.back();await until(()=>document.querySelector('.ideas-filtro input'));await wait(60);
  }catch(e){out.push({id:idea.id,ok:false,error:e.message});break}
 }
 return out;
})()`);
assert.equal(seleccion.length,300);assert.ok(seleccion.every(x=>x.ok));checks.push('300 selecciones entregan la descripción exacta en Paisaje');console.log('OK 300 selecciones');
await c.enviar('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'dark'},{name:'prefers-reduced-motion',value:'reduce'}]});
await c.ev(`localStorage.setItem('pandora.tema','"oscuro"')`);await c.ir(base + '/pandora/ideas');await c.ev(`document.documentElement.setAttribute('data-tema','oscuro')`);await snap('celular-oscuro');await check('Móvil sin overflow',`document.documentElement.scrollWidth<=innerWidth`);
console.log('VERIFICACION UI OK',checks.length);
}catch(e){await c.foto(out+'/fallo.png');console.error(e);checks.push({error:e.stack});process.exitCode=1}
finally{writeFileSync(out+'/resultado.json',JSON.stringify({condiciones:'Build aislado cf32c7b + catálogo; protección de navegación masiva desactivada solo en Chrome de pruebas; celular 390×844 táctil y escritorio 1440×1000; CPU4x, SwiftShader; modo de API simulado solo para navegar, sin crear trabajos',checks,seleccion,logs:c.logs},null,2));await c.cerrar()}
