import {abrir} from '/Users/david.roncal/Downloads/pandora/web/laboratorio/cdp.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
const out='/private/tmp/pandora-mejoras/medicion-comparable';mkdirSync(out,{recursive:true});
const c=await abrir({w:390,h:844,dpr:1,puerto:9339,extra:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-compositing','--user-data-dir=/private/tmp/pandora-perf-'+Date.now()]});
const data=[];
try{
await c.enviar('Emulation.setCPUThrottlingRate',{rate:4});await c.enviar('Network.enable');await c.enviar('Network.setCacheDisabled',{cacheDisabled:true});
await c.enviar('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:93750});
await c.enviar('Page.addScriptToEvaluateOnNewDocument',{source:`sessionStorage.clear();localStorage.setItem('pandora.anim','"auto"');localStorage.setItem('pandora.tema','"claro"');Object.defineProperty(navigator,'deviceMemory',{get:()=>4});Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>4});window.__lcp=0;window.__long=[];new PerformanceObserver(l=>{for(const e of l.getEntries())__lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true});new PerformanceObserver(l=>__long.push(...l.getEntries().map(e=>e.duration))).observe({type:'longtask',buffered:true});`});
for(let run=1;run<=3;run++)for(const [phase,port] of [['original',5192],['final',5195]]){
await c.ir(`http://127.0.0.1:${port}/pandora/?simulado=1`);await c.esperar(5000);
const d=await c.ev(`({fcp_ms:performance.getEntriesByType('paint').find(e=>e.name==='first-contentful-paint')?.startTime,lcp_ms:__lcp,longtasks:__long,bytes_transfer:performance.getEntriesByType('resource').reduce((a,e)=>a+e.transferSize,0),resources:performance.getEntriesByType('resource').map(e=>({name:e.name.split('/').pop(),bytes:e.transferSize}))})`);
data.push({phase,run,...d});console.log(JSON.stringify({phase,run,fcp:d.fcp_ms,lcp:d.lcp_ms}));if(run===1)await c.foto(`${out}/${phase}.png`);
}
}finally{writeFileSync(out+'/cargas.json',JSON.stringify({conditions:{viewport:'390×844 táctil',deviceMemory:4,cores:4,cpu:4,gpu:'SwiftShader',network:'1.6Mbps,150ms',httpCache:false,method:'3 navegaciones alternadas por versión, 5 segundos de observación tras navegación; API simulada explícita'},runs:data,logs:c.logs},null,2));await c.cerrar()}
