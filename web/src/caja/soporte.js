// Qué equipo puede con la caja en WebGL (UX_DIRECCION §5). Todo se decide una vez y se recuerda.
// Si algo falla o no se puede saber, la respuesta segura es «no»: la caja SVG hace el mismo trabajo.

export { sinMovimiento } from '../mime/movimiento.js';

const memo = {};

/**
 * ¿Hay WebGL de verdad? Con `estricto` (por defecto) un WebGL por software (SwiftShader, llvmpipe) cuenta
 * como «no»: dibujaría a 5 cuadros por segundo y calentaría el equipo. Se libera el contexto de prueba.
 */
export function puedeWebGL(estricto = true) {
  const k = estricto ? 's' : 'l';
  if (k in memo) return memo[k];
  let ok = false;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2', { failIfMajorPerformanceCaveat: estricto }) || c.getContext('webgl', { failIfMajorPerformanceCaveat: estricto });
    ok = !!gl;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch (e) {
    ok = false;
  }
  return (memo[k] = ok);
}

/**
 * Equipo modesto: poca memoria o pocos núcleos, ahorro de datos o red de 3G para abajo.
 * `deviceMemory` no existe en Safari ni Firefox: ahí no se supone nada (undefined no cuenta).
 */
export function equipoModesto() {
  if ('m' in memo) return memo.m;
  const n = typeof navigator === 'undefined' ? {} : navigator;
  const red = n.connection || {};
  return (memo.m =
    (n.deviceMemory !== undefined && n.deviceMemory <= 2) ||
    (n.hardwareConcurrency !== undefined && n.hardwareConcurrency <= 2) ||
    red.saveData === true ||
    /^(slow-2g|2g|3g)$/.test(red.effectiveType || ''));
}
