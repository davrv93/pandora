// Página de prueba de Mime y la caja (solo laboratorio, no entra al build de la app).
// Parámetros: ?vista=mime|caja  &tema=claro|oscuro  &modo=auto|svg|webgl  &estado=reposo (un solo Mime grande)
import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import '../ui/tokens.css';
import '../ui/base.css';
import { Mime, ESTADOS } from './Mime.jsx';
import { Caja } from '../caja/Caja.jsx';

const q = new URLSearchParams(location.search);
const tema = q.get('tema');
if (tema) document.documentElement.dataset.tema = tema;
const vista = q.get('vista') || 'todo';
const modo = q.get('modo') || 'auto';
const un = q.get('estado');
const medir = q.get('medir');
const perder = q.get('perder');
const ciclo = q.get('ciclo');

const css = document.createElement('style');
css.textContent = `
body{padding:16px 16px 32px}
h1{font:700 18px/24px var(--fuente-titulo);margin:0 0 12px}
.rej{display:grid;grid-template-columns:repeat(3,1fr);gap:12px 8px}
.cel{display:flex;flex-direction:column;align-items:center;gap:4px;padding:14px 0 6px;background:var(--lienzo);border-radius:16px;font:500 13px/18px var(--fuente-texto);color:var(--tinta-suave)}
.cajas{display:flex;flex-direction:column;gap:14px}
.fila{display:flex;align-items:center;gap:16px;background:var(--lienzo);border-radius:20px;padding:8px 16px}
.fila .pj-caja{width:150px;flex:none}
.fila b{font:700 16px/22px var(--fuente-titulo);color:var(--tinta)}
.grande{display:flex;justify-content:center;padding:40px 0}
.mini{display:flex;gap:18px;align-items:end;justify-content:center;padding:14px 0}
`;
document.head.appendChild(css);

function Medidor() {
  // Mide cuántos cuadros dibuja la escena en dos ventanas: tapa moviéndose y chispas flotando.
  const [p, setP] = useState(0);
  const [txt, setTxt] = useState('midiendo…');
  useEffect(() => {
    const cv = () => +(document.querySelector('canvas')?.dataset.cuadros || 0);
    const t0 = performance.now();
    let a0 = 0, a1 = 0, b0 = 0;
    const ids = [
      setTimeout(() => { setP(0.6); a0 = cv(); }, 600),
      setTimeout(() => { a1 = cv(); b0 = cv(); }, 1800),
      setTimeout(() => {
        const b1 = cv();
        setTxt(`moviendo: ${((a1 - a0) / 1.2).toFixed(1)} cuadros/s · chispas flotando: ${((b1 - b0) / 3).toFixed(1)} cuadros/s · total ${b1}`);
      }, 4800),
    ];
    return () => ids.forEach(clearTimeout);
  }, []);
  return (<div class="fila"><Caja progreso={p} estado="abriendo" modo={modo} /><b id="m">{txt}</b></div>);
}

function Perdedor() {
  // Pierde el contexto WebGL a propósito: la caja debe pasar al SVG sin romper.
  const [txt, setTxt] = useState('esperando…');
  useEffect(() => {
    const a = setTimeout(() => {
      const cv = document.querySelector('canvas');
      const caja = document.querySelector('.pj-caja');
      const antes = caja.dataset.modo + (cv ? ' (con canvas)' : ' (sin canvas)');
      cv?.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
      setTimeout(() => setTxt(`antes: ${antes} → después: ${caja.dataset.modo}, canvas: ${document.querySelector('canvas') ? 'sí' : 'no'}`), 600);
    }, 1500);
    return () => clearTimeout(a);
  }, []);
  return (<div class="fila"><Caja progreso={0.7} estado="abriendo" modo={modo} /><b style="font-size:13px;line-height:18px">{txt}</b></div>);
}

function Ciclo() {
  // Cambia de estado cada 1,2 s para probar las transiciones y que no queden notas ni estilos sueltos.
  const [i, setI] = useState(0);
  useEffect(() => { const t = setInterval(() => setI((x) => (x + 1) % ESTADOS.length), 1200); return () => clearInterval(t); }, []);
  return <div class="grande"><Mime estado={ESTADOS[i]} tam={200} /><b id="e">{ESTADOS[i]}</b></div>;
}

function Lab() {
  const [prog, setProg] = useState(0.5);
  if (ciclo) return <main><Ciclo /></main>;
  if (medir) return <main><Medidor /></main>;
  if (perder) return <main><Perdedor /></main>;
  return (
    <main>
      {un && <div class="grande"><Mime estado={un} tam={200} /></div>}
      {!un && vista !== 'caja' && (
        <>
          <h1>Mime, 16 estados</h1>
          <div class="rej">
            {ESTADOS.map((e) => (
              <div class="cel" key={e}><Mime estado={e} tam={80} etiqueta="" /><span>{e}</span></div>
            ))}
          </div>
          <div class="mini">{[32, 40, 56, 72, 96].map((t) => <Mime key={t} estado="reposo" tam={t} />)}</div>
        </>
      )}
      {vista !== 'mime' && !un && (
        <>
          <h1>La caja ({modo})</h1>
          <div class="cajas">
            {[[0, 'cerrada'], [0.5, 'abriendo'], [1, 'abierta']].map(([p, e]) => (
              <div class="fila" key={p}><Caja progreso={p} estado={e} modo={modo} /><b>{e}<br />{p}</b></div>
            ))}
          </div>
          {vista === 'todo' && (
            <p>
              <input type="range" min="0" max="1" step="0.01" value={prog} onInput={(ev) => setProg(+ev.target.value)} />
              <Caja progreso={prog} estado="abriendo" modo={modo} />
            </p>
          )}
        </>
      )}
    </main>
  );
}
render(<Lab />, document.getElementById('app'));
