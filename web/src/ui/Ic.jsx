// Iconos de línea (trazo 1.75), copiados del prototipo. Sin logos de marca.
const D = {
  video: <><rect x="3" y="5" width="18" height="14" rx="3.5"/><path d="M10.5 9.4v5.2l4.3-2.6z"/></>,
  imagen: <><rect x="3" y="4" width="18" height="16" rx="3.5"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M4 17l4.8-4.8 3.7 3.7 2.8-2.8L20 16.5"/></>,
  animar: <><rect x="3" y="6" width="13" height="13" rx="3.5"/><circle cx="7.6" cy="10.4" r="1.2"/><path d="M4 17l3.6-3.6 2.6 2.6 2-2 2.2 2.2"/><path d="M19 8.6c1.2 2.2 1.2 4.8 0 7M21.6 6.4c2 3.6 2 7.6 0 11.2"/></>,
  der: <path d="M9 6l6 6-6 6"/>, atras: <path d="M15 6l-6 6 6 6"/>, caret: <path d="M7 10l5 5 5-5"/>,
  nube: <path d="M7.5 18.5a4.5 4.5 0 0 1-.4-8.98 6 6 0 0 1 11.3 1.6 3.7 3.7 0 0 1-.9 7.38z"/>,
  equipo: <><rect x="3" y="5" width="18" height="12" rx="2.5"/><path d="M8 20h8M12 17v3"/></>,
  mixto: <><path d="M7 17.5a3.6 3.6 0 0 1-.3-7.2 5 5 0 0 1 9.4 1.3A3.1 3.1 0 0 1 15.5 17.5z"/><path d="M9 21h6"/></>,
  editar: <><path d="M4 20h4L19.2 8.8a2.1 2.1 0 0 0-3-3L5 17z"/><path d="M14.5 7.5l3 3"/></>,
  voz: <><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></>,
  otra: <><path d="M19.5 11a7.5 7.5 0 1 0-2.2 5.6"/><path d="M19.5 5v6h-6"/></>,
  ok: <path d="M5 12.5l4.5 4.5L19 7"/>,
  play: <path d="M8.5 5.5v13l10-6.5z" fill="currentColor" stroke="none"/>,
  ajustes: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/></>,
  descargar: <path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 20h14"/>,
  copiar: <><rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5V6.5a2.5 2.5 0 0 0-2.5-2.5H6.5A2.5 2.5 0 0 0 4 6.5V13a2.5 2.5 0 0 0 2.5 2.5h2"/></>,
  enlace: <><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></>,
  subir: <path d="M12 15V4M7.5 8L12 3.5 16.5 8M5 20h14"/>,
  camara: <><path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.2l1.3-2h6l1.3 2h1.2A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5z"/><circle cx="12" cy="12.5" r="3.3"/></>,
  alerta: <><path d="M12 4l9 16H3z"/><path d="M12 10v4.5M12 17.4v.2"/></>,
  cerrar: <path d="M6 6l12 12M18 6L6 18"/>,
  candado: <><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/><path d="M12 14.5v2"/></>,
  caja: <><path d="M4.5 10h15v8.5a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2z"/><path d="M3.5 6.5h17V10h-17z"/><path d="M12 6.5v14"/><path d="M12 6.5C10.6 3.6 7.4 3.6 7.6 5.4c.2 1.4 2.7 1.1 4.4 1.1zM12 6.5c1.4-2.9 4.6-2.9 4.4-1.1-.2 1.4-2.7 1.1-4.4 1.1z"/></>,
  ruta: <><circle cx="6" cy="6" r="2"/><circle cx="18" cy="18" r="2"/><path d="M8 6h7.5a3 3 0 0 1 0 6h-7a3 3 0 0 0 0 6H16"/></>,
};
export const Ic = ({ n, t = 24 }) => (
  <svg class="ic" width={t} height={t} viewBox="0 0 24 24" aria-hidden="true" focusable="false">{D[n]}</svg>
);
