// Foco protegido para los diálogos propios, sin dependencias.
let anteriorGuardado = null;
export const recordarFoco = () => { anteriorGuardado = document.activeElement; };
export const focoGuardado = () => anteriorGuardado;

export function protegerFoco(panel, cerrar, anterior = document.activeElement) {
  const controles = () => [...panel.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]')].filter(e => e.tabIndex >= 0 && e.getClientRects().length && !e.closest('[inert]'));
  const enfocar = () => (panel.querySelector('[aria-checked="true"]') || controles()[0] || panel).focus({ preventScroll: true });
  enfocar();
  const tecla = e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrar(); }
    if (e.key !== 'Tab') return;
    const lista = controles(), i = lista.indexOf(document.activeElement);
    if (!lista.length) { e.preventDefault(); panel.focus(); return; }
    if (i < 0 || (e.shiftKey ? i === 0 : i === lista.length - 1)) {
      e.preventDefault(); lista[e.shiftKey ? lista.length - 1 : 0].focus();
    }
  };
  const foco = e => { if (!panel.contains(e.target)) enfocar(); };
  document.addEventListener('keydown', tecla, true);
  document.addEventListener('focusin', foco);
  return () => {
    document.removeEventListener('keydown', tecla, true);
    document.removeEventListener('focusin', foco);
    if (anterior?.isConnected) anterior.focus({ preventScroll: true });
  };
}
