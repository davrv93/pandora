import {abrir} from '/Users/david.roncal/Downloads/pandora/web/laboratorio/cdp.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
const out='/private/tmp/pandora-mejoras/comparaciones';mkdirSync(out,{recursive:true});
const c=await abrir({w:390,h:844,dpr:1,puerto:9340,extra:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-compositing']});
const captures=[];
async function pair(prefix,name){for(const [label,w,h]of [['celular',390,844],['escritorio',1440,1000]]){await c.vista(w,h);await c.esperar(350);const file=`${prefix}-${name}-${label}.png`;await c.foto(out+'/'+file);captures.push({file,path:await c.ev('location.pathname')});console.log(file)}await c.vista(390,844);await c.esperar(450)}
const go=async path=>{await c.ev(`history.pushState({},'', '/pandora/${path}');dispatchEvent(new PopStateEvent('popstate'))`);await c.esperar(500)};
try{
await c.enviar('Emulation.setCPUThrottlingRate',{rate:4});
await c.enviar('Page.addScriptToEvaluateOnNewDocument',{source:`sessionStorage.removeItem('pandora.falla');sessionStorage.removeItem('pandora.sim.usados');localStorage.setItem('pandora.tema','"claro"');localStorage.setItem('pandora.anim','"auto"');Object.defineProperty(navigator,'deviceMemory',{get:()=>4});Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>4});`});
for(const[prefix,port]of[['antes',5192],['despues',5195]]){
await c.ir(`http://127.0.0.1:${port}/pandora/?simulado=1&lento=0.5`);await pair(prefix,'inicio');
await c.clic('.modo');await pair(prefix,'modos');await c.clicTexto('button','Listo');await c.esperar(450);
await c.clic('.fila',1);await pair(prefix,'categoria');await c.clicTexto('.chip','Paisaje');await c.clic('.pie button');await pair(prefix,'describir');
await c.ev(`document.querySelector('#idea').value='Un lago entre montañas';document.querySelector('#idea').dispatchEvent(new Event('input',{bubbles:true}))`);await c.clic('.pie button');await pair(prefix,'espera');await c.esperar(7000);
const id=await c.ev(`location.pathname.split('/').pop()`);await go('resultado/'+id);await pair(prefix,'resultado');
await c.clicTexto('button','Editar');await pair(prefix,'editor');await c.clic('.btn-listo');await pair(prefix,'exportar');
await c.enviar('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await c.enviar('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
await go('voz/'+id);await pair(prefix,'voz');await go('publicar/'+id);await pair(prefix,'compartir');await go('mis');await pair(prefix,'mis');await go('ajustes');await pair(prefix,'ajustes');
await c.clicTexto('button','Cambiar dónde se procesa');await pair(prefix,'modos-tras-editor');
}
}finally{writeFileSync(out+'/capturas.json',JSON.stringify({conditions:'Build original y final; mismos pasos por botones, imagen simulada, CPU4x y SwiftShader; ambos tamaños',captures,logs:c.logs},null,2));await c.cerrar()}
