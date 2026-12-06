// Carga perezosa de los componentes de otros agentes (mime, caja, editor, voz). Si el archivo real existe, se usa;
// si no, el sustituto de pantallas/_sustitutos/. import.meta.glob no falla cuando no hay coincidencias.
import { useState, useEffect } from 'preact/hooks';
import { CajaSvg } from './CajaSvg.jsx';

const real = import.meta.glob(['../mime/Mime.jsx', '../caja/Caja.jsx', '../editor/Editor.jsx', '../voz/Voz.jsx']);
const sust = {
  mime: () => import('../pantallas/_sustitutos/Mime.jsx'), caja: () => import('../pantallas/_sustitutos/Caja.jsx'),
  editor: () => import('../pantallas/_sustitutos/Editor.jsx'), voz: () => import('../pantallas/_sustitutos/Voz.jsx'),
};
const RUTA = { mime: '../mime/Mime.jsx', caja: '../caja/Caja.jsx', editor: '../editor/Editor.jsx', voz: '../voz/Voz.jsx' };
const NOMBRE = { mime: 'Mime', caja: 'Caja', editor: 'Editor', voz: 'Voz' };
const cache = {};

function cargar(k) {
  return (cache[k] ||= (real[RUTA[k]] ? real[RUTA[k]]().catch(() => sust[k]()) : sust[k]()).then((m) => m[NOMBRE[k]] || m.default));
}
function useModulo(k) {
  const [C, setC] = useState(() => null);
  useEffect(() => { let vivo = true; cargar(k).then((c) => vivo && setC(() => c)); return () => { vivo = false; }; }, [k]);
  return C;
}
export const hayReal = (k) => !!real[RUTA[k]];

// Mime se oculta con el teclado abierto o en pantallas bajas (UX §4: nunca tapa el campo ni el botón).
function usePocoAlto() {
  const [bajo, setBajo] = useState(false);
  useEffect(() => {
    const f = () => setBajo(Math.min(window.innerHeight, (window.visualViewport || {}).height || 9999) < 560);
    f(); window.addEventListener('resize', f); const v = window.visualViewport; v && v.addEventListener('resize', f);
    return () => { window.removeEventListener('resize', f); v && v.removeEventListener('resize', f); };
  }, []);
  return bajo;
}
export function MimeV({ estado = 'reposo', tam = 72, clase = '' }) {
  const M = useModulo('mime'), bajo = usePocoAlto();
  if (bajo) return null;
  return <span class={'mime ' + clase} style={{ width: tam + 'px', height: tam + 'px' }} aria-hidden="true">{M ? <M estado={estado} tam={tam} /> : null}</span>;
}
export function CajaV({ progreso = 0, estado = 'cerrada' }) {
  const C = useModulo('caja');
  return <div class="caja" aria-hidden="true">{C ? <C progreso={progreso} estado={estado} /> : <CajaSvg ang={0} luz={0} />}</div>;
}
export function ModuloV({ k, ...props }) {
  const C = useModulo(k);
  return C ? <C {...props} /> : <p class="etq cargando-mod" role="status">Cargando…</p>;
}
