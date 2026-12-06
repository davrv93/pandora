import {abrir} from '/Users/david.roncal/Downloads/pandora/web/laboratorio/cdp.mjs';
import {writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const out='/private/tmp/pandora-mejoras/casos-finales';mkdirSync(out,{recursive:true});
const c=await abrir({w:390,h:844,dpr:1,puerto:9338,extra:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const checks=[];
const check=async(n,expr)=>{assert.ok(await c.ev(expr),n);checks.push(n);console.log('OK',n)};
const go=async path=>{await c.ev(`history.pushState({},'', '/pandora/${path}');dispatchEvent(new PopStateEvent('popstate'))`);await c.esperar(500)};
const set=async p=>c.ev(`import('/pandora/src/estado.js').then(m=>m.set(${JSON.stringify(p)}))`);
const photo=async n=>{await c.esperar(400);await c.foto(out+'/'+n+'.png')};
try{
await c.enviar('Emulation.setCPUThrottlingRate',{rate:4});
await c.enviar('Page.addScriptToEvaluateOnNewDocument',{source:`sessionStorage.removeItem('pandora.falla');sessionStorage.removeItem('pandora.sim.usados');localStorage.setItem('pandora.tema','"claro"');localStorage.setItem('pandora.anim','"auto"');Object.defineProperty(navigator,'deviceMemory',{get:()=>4});Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>4});`});
for(const f of ['cupo','moderacion','501','error']){
 await c.ir('http://127.0.0.1:5191/pandora/?simulado=1&lento=0.2&falla='+f);
 await set({tipo:'imagen',categoria:'paisaje',texto:'Un lago entre montañas'});await go('describir');await c.clic('.pie button');await c.esperar(f==='error'?3000:500);
 await photo('celular-error-'+f);
 if(f==='cupo'||f==='501'){
  await check(f+' no invalida la idea',`document.querySelector('#idea').getAttribute('aria-invalid')==='false'`);
  await check(f+' conserva texto',`document.querySelector('#idea').value==='Un lago entre montañas'`);
  await check(f+' acción alternativa',`!![...document.querySelectorAll('button')].find(e=>e.textContent.includes(${JSON.stringify(f==='cupo'?'Ver mis creaciones':'Elegir otra categoría')}))`);
  await check(f+' evita reenvío inútil',`document.querySelector('.pie button').disabled`);
 }else if(f==='moderacion')await check('Moderación identifica campo',`document.querySelector('#idea').getAttribute('aria-invalid')==='true'`);
 else await check('Fallo de trabajo ofrece reintento',`document.body.innerText.includes('Probar otra vez')`);
 await c.vista(1440,1000);await photo('escritorio-error-'+f);await c.vista(390,844);
}
await c.ir('http://127.0.0.1:5191/pandora/?simulado=1');
await c.ev(`import('/pandora/src/api/index.js').then(({api})=>{window.__mis=api.mis;api.mis=async()=>{throw {mensaje:'No se pudo conectar'}}})`);
await go('ajustes');await go('');await photo('celular-error-inicio');await check('Inicio no simula lista vacía al fallar',`document.body.innerText.includes('No se pudieron cargar')&&!document.body.innerText.includes('Aún no tienes piezas')`);
await c.ev(`import('/pandora/src/api/index.js').then(({api})=>api.mis=window.__mis)`);await c.clicTexto('button','Reintentar');await check('Reintento de Inicio recupera lista',`document.body.innerText.includes('Aún no tienes piezas')`);
await c.ev(`import('/pandora/src/api/index.js').then(({api})=>{window.__cats=api.categorias;api.categorias=async()=>{throw Error('offline')}})`);
await set({tipo:'video',categoria:'paisaje'});await go('categoria');await photo('celular-error-categorias');await check('No avanza sin categorías',`document.querySelector('.pie button').disabled`);
await c.ev(`import('/pandora/src/api/index.js').then(({api})=>api.categorias=window.__cats)`);await c.clicTexto('button','Reintentar');await check('Reintento recupera categoría seleccionada',`!document.querySelector('.pie button').disabled`);
await go('mis');await check('Mis creaciones tiene h1 único',`document.querySelectorAll('h1').length===1`);
await go('ajustes');await check('Ajustes tiene h1 único',`document.querySelectorAll('h1').length===1`);await check('Diagnóstico plegado',`!document.querySelector('.detalles-equipo').open`);await c.clic('.detalles-equipo summary');await photo('celular-diagnostico');await check('Diagnóstico accesible',`document.querySelector('.detalles-equipo').open&&document.body.innerText.includes('Núcleos')`);
await go('publicar/no-existe');await photo('celular-pieza-caducada');await check('Archivo inexistente ofrece salida',`document.body.innerText.includes('Ver mis creaciones')&&!document.body.innerText.includes('Preparando el archivo…')`);
await c.ir('http://127.0.0.1:5191/pandora/?simulado=1&lento=0.2');await set({tipo:'imagen',categoria:'paisaje',texto:'Un lago entre montañas'});
const id=await c.ev(`import('/pandora/src/ui/tareas.js').then(m=>m.iniciarTrabajo({tipo:'imagen',categoria:'paisaje',texto:'Un lago entre montañas',formato:'9:16'}))`);await c.esperar(3500);
await go('resultado/'+id);await check('Resultado tiene h1 único',`document.querySelectorAll('h1').length===1`);await check('Acción indica destino',`document.querySelector('.pie button').textContent.includes('Continuar para compartir')`);
await go('publicar/'+id);await check('Caducidad disponible',`document.querySelector('.caducidad').textContent.includes('vence el')`);await photo('celular-publicar');
await go('editar/'+id);await check('Editor tiene h1 único',`document.querySelectorAll('h1').length===1`);
await check('Controles caben en su panel',`[...document.querySelectorAll('.ed-ctl button')].every(b=>b.getBoundingClientRect().right<=document.querySelector('.ed-lado').getBoundingClientRect().right+1)`);
await check('Objetivos táctiles controles >=44',`[...document.querySelectorAll('.ed-ctl button')].every(b=>{const r=b.getBoundingClientRect();return r.width>=43.99&&r.height>=43.99})`);
await c.clicTexto('.bt','Texto');await c.clicTexto('button','Añadir texto');await photo('celular-editor-texto');await check('Texto añadido',`document.querySelectorAll('.bl-texto').length===1`);
await c.clic('button[aria-label="Deshacer"]');await check('Deshacer funciona',`document.querySelectorAll('.bl-texto').length===0`);await c.clic('button[aria-label="Rehacer"]');await check('Rehacer funciona',`document.querySelectorAll('.bl-texto').length===1`);
for(const [w,h] of [[360,740],[810,1080]]){await c.vista(w,h);await photo('editor-'+w);await check('Editor sin overflow '+w,`document.documentElement.scrollWidth<=innerWidth`)}
await c.vista(390,844);await go('voz/'+id);await photo('celular-voz');await check('Voz tiene h1 único',`document.querySelectorAll('h1').length===1`);
await c.enviar('Browser.setPermission',{permission:{name:'microphone'},setting:'denied',origin:'http://127.0.0.1:5191'});await c.clic('.vz-rec');await c.esperar(600);await photo('celular-voz-permiso-denegado');await check('Permiso denegado explica recuperación',`document.querySelector('[role=alert]')?.textContent.length>15`);
await c.ir('http://127.0.0.1:5191/pandora/?simulado=1&falla=sin_sesion');await photo('celular-sesion');await check('Enlace de sesión intacto',`document.querySelector('.pie a').getAttribute('href')==='/?next=%2Fpandora%2F'`);
console.log('CASOS OK',checks.length);
}catch(e){console.error(e);checks.push({error:e.stack});process.exitCode=1}
finally{writeFileSync(out+'/casos.json',JSON.stringify({checks,logs:c.logs},null,2));await c.cerrar()}
