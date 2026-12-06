// SUSTITUTO de web/src/caja/Caja.jsx (OGL con respaldo SVG). Contrato: <Caja progreso={0..1} estado="cerrada|abriendo|abierta" />.
import { CajaSvg } from '../../ui/CajaSvg.jsx';

export function Caja({ progreso = 0, estado = 'cerrada' }) {
  const p = estado === 'cerrada' ? 0 : estado === 'abierta' ? 1 : Math.max(0.12, progreso);
  return <CajaSvg ang={p === 0 ? 0 : 8 + 62 * p} luz={Math.min(1, p * 1.15)} chispeando={estado === 'abriendo' && p > 0.3} />;
}
export default Caja;
