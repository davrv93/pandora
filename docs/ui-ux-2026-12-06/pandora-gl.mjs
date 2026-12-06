import {abrir} from '/Users/david.roncal/Downloads/pandora/web/laboratorio/cdp.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
const out='/private/tmp/pandora-mejoras/webgl-software';mkdirSync(out,{recursive:true});
const c=await abrir({w:390,h:844,dpr:1,puerto:9342,extra:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-compositing']});
try{
await c.enviar('Emulation.setCPUThrottlingRate',{rate:4});
await c.enviar('Page.addScriptToEvaluateOnNewDocument',{source:`Object.defineProperty(navigator,'deviceMemory',{get:()=>4});Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>4});localStorage.setItem('pandora.anim','"auto"');localStorage.setItem('pandora.tema','"claro"');window.__glDraw=[];let frame=0;const raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=fn=>raf(t=>{frame=t;fn(t)});for(const Type of [window.WebGLRenderingContext,window.WebGL2RenderingContext])if(Type)for(const name of ['drawElements','drawArrays']){const native=Type.prototype[name];Type.prototype[name]=function(...args){window.__glDraw.push({t:performance.now(),frame});return native.apply(this,args)}}`});
await c.ir('http://127.0.0.1:5191/pandora/?simulado=1');
await c.ev(`import('/pandora/src/estado.js').then(m=>m.set({tarea:{id:'qa-gl',tipo:'video',texto:'Prueba de interfaz',inicio:Date.now(),trabajo:{id:'qa-gl',tipo:'video',estado:'creando',progreso:0.86,posicion:0,etapa:'Ajustando el resultado',donde:'nube'}}}))`);
await c.ev(`history.pushState({},'', '/pandora/espera/qa-gl');dispatchEvent(new PopStateEvent('popstate'))`);await c.esperar(2500);
const data=await c.ev(`new Promise(resolve=>{const start=performance.now();window.__glDraw=[];setTimeout(()=>{const end=performance.now(),calls=window.__glDraw,frames=[...new Set(calls.map(d=>d.frame))].sort((a,b)=>a-b),intervals=frames.slice(1).map((t,i)=>t-frames[i]).sort((a,b)=>a-b);resolve({renderer:document.querySelector('.pj-caja')?.dataset.modo,elapsed_ms:end-start,drawCalls:calls.length,framesWithDraw:frames.length,draw_fps:frames.length*1000/(end-start),median_interval_ms:intervals[Math.floor(intervals.length/2)],p95_interval_ms:intervals[Math.floor(intervals.length*.95)]})},5000)})`);
await c.foto(out+'/webgl.png');
await c.enviar('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await c.esperar(500);
data.afterReduced=await c.ev(`({renderer:document.querySelector('.pj-caja')?.dataset.modo,canvasCount:document.querySelectorAll('.pj-caja canvas').length})`);await c.foto(out+'/reducido.png');
writeFileSync(out+'/medicion.json',JSON.stringify({conditions:'Estado de trabajo preparado en memoria; CPU4x, SwiftShader, sin composición GPU; frames con draw GL contados por timestamp de rAF, no frames presentados',...data,logs:c.logs},null,2));console.log(JSON.stringify(data));
}finally{await c.cerrar()}
