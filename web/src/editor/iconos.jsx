// Iconos de línea (24×24, trazo 1.75), propios del editor.
const P = {
  atras: 'M15 5l-7 7 7 7', izq: 'M15 5l-7 7 7 7', der: 'M9 5l7 7-7 7',
  deshacer: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3', rehacer: 'M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3',
  mas: 'M12 5v14M5 12h14', menos: 'M5 12h14', check: 'M5 12l5 5 9-10',
  dividir: 'M12 3v18M7 7H4v10h3M17 7h3v10h-3', recortar: 'M7 3v14h14M3 7h14v14',
  velocidad: 'M4 18a9 9 0 1116 0M12 18l4-6', volumen: 'M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11',
  filtros: 'M12 3a5 5 0 100 10 5 5 0 000-10zM7 11a5 5 0 100 10 5 5 0 000-10zM17 11a5 5 0 100 10 5 5 0 000-10z',
  transicion: 'M3 7h11v10H3zM10 7h11v10H10z', movimiento: 'M4 9V4h5M20 15v5h-5M4 4l6 6M20 20l-6-6',
  encuadre: 'M3 8V5a2 2 0 012-2h3M16 3h3a2 2 0 012 2v3M21 16v3a2 2 0 01-2 2h-3M8 21H5a2 2 0 01-2-2v-3M12 9v6M9 12h6',
  texto: 'M5 6V4h14v2M12 4v16M9 20h6', sticker: 'M20 12a8 8 0 11-8-8M12 4v5a3 3 0 003 3h5',
  voz: 'M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3zM5 11a7 7 0 0014 0M12 18v3',
  musica: 'M9 18V6l11-2v12M9 18a3 3 0 11-6 0 3 3 0 016 0zM20 16a3 3 0 11-6 0 3 3 0 016 0z',
  eliminar: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3', duplicar: 'M8 8h12v12H8zM4 16V4h12',
  nube: 'M7 18a4 4 0 01-.5-8 6 6 0 0111.5 1.5A3.5 3.5 0 0117.5 18z', equipo: 'M8 3h8a1 1 0 011 1v16a1 1 0 01-1 1H8a1 1 0 01-1-1V4a1 1 0 011-1zM11 18h2',
  zmas: 'M10 17a7 7 0 100-14 7 7 0 000 14zM21 21l-5-5M10 7v6M7 10h6', zmenos: 'M10 17a7 7 0 100-14 7 7 0 000 14zM21 21l-5-5M7 10h6',
  mover: 'M8 7l-4 5 4 5M16 7l4 5-4 5M4 12h16', pausa: 'M8 5v14M16 5v14', cerrar: 'M6 6l12 12M18 6L6 18',
};
export function Ic({ n, s = 24 }) {
  if (n === 'play') return <svg class="ic" width={s} height={s} viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" fill="currentColor" /></svg>;
  return <svg class="ic" width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={n === 'pausa' ? 3 : 1.75} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={P[n]} /></svg>;
}
