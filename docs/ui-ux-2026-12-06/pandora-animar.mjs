import {abrir} from '/Users/david.roncal/Downloads/pandora/web/laboratorio/cdp.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
const out='/private/tmp/pandora-mejoras/animar-final';mkdirSync(out,{recursive:true});
const c=await abrir({w:390,h:844,dpr:1,puerto:9341,extra:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
await c.enviar('Emulation.setCPUThrottlingRate',{rate:4});await c.ir('http://127.0.0.1:5195/pandora/?simulado=1');
await c.clic('.fila',2);await c.foto(out+'/celular-animar-vacio.png');await c.clic('.pie button');await c.esperar(300);
await c.foto(out+'/celular-animar-sin-imagen.png');
await c.enviar('DOM.enable');const {root}=await c.enviar('DOM.getDocument');const {nodeId}=await c.enviar('DOM.querySelector',{nodeId:root.nodeId,selector:'input[type=file]'});
await c.enviar('DOM.setFileInputFiles',{nodeId,files:['/Users/david.roncal/Downloads/pandora/web/laboratorio/medios/c.jpg']});await c.esperar(600);
await c.ev(`document.querySelector('#idea').value='Que las nubes pasen despacio';document.querySelector('#idea').dispatchEvent(new Event('input',{bubbles:true}))`);
await c.foto(out+'/celular-animar-lista.png');await c.vista(1440,1000);await c.esperar(300);await c.foto(out+'/escritorio-animar-lista.png');
writeFileSync(out+'/resultado.json',JSON.stringify({imagePreview:await c.ev(`!!document.querySelector('.imagen-sel img')`),imageErrorCleared:await c.ev(`!document.querySelector('.error-recuperable')`),logs:c.logs},null,2));
}finally{await c.cerrar()}
