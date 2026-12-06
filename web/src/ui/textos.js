// Textos del producto (UX_DIRECCION §3.4 y §7). Español neutro, de tú, sin exclamaciones.
export const CATEGORIAS = [
  { id: 'paisaje', nombre: 'Paisaje', ej: ['Amanecer sobre los Andes con neblina', 'Una laguna turquesa entre montañas', 'Un campo de lavanda al atardecer'] },
  { id: 'animalitos', nombre: 'Animalitos', ej: ['Un colibrí sobre una flor roja', 'Un gatito dormido sobre un libro', 'Una llama con bufanda en la nieve'] },
  { id: 'personas', nombre: 'Personas', ej: ['Una abuela tejiendo en el patio al atardecer', 'Un panadero sacando pan del horno', 'Dos amigos conversando en una feria'] },
  { id: 'vehiculos', nombre: 'Vehículos', ej: ['Un tren bajando la sierra entre nubes', 'Una bicicleta roja frente a una pared azul', 'Un barquito en el lago Titicaca'] },
  { id: 'lugares', nombre: 'Lugares', ej: ['Una plaza colonial al amanecer', 'Una cafetería acogedora con lluvia afuera', 'El malecón de Miraflores al atardecer'] },
  { id: 'personajes', nombre: 'Personajes animados', ej: ['Un zorro astronauta con bufanda', 'Un robot jardinero regando tomates', 'Una nube sonriente que reparte lluvia'] },
  { id: 'anime', nombre: 'Anime', ej: ['Un joven viajero con mochila en un campo de flores', 'Una calle de pueblo bajo la lluvia con paraguas de colores', 'Un faro sobre un acantilado al amanecer'] },
  { id: 'boceto', nombre: 'Boceto', ej: ['Un perro dormido, boceto a lápiz', 'Una casa de campo a tinta', 'Dos manos sosteniendo una taza, boceto'] },
  { id: 'doodles', nombre: 'Doodles', ej: ['Estrellas y nubes dibujadas a mano', 'Un gato hecho de garabatos', 'Plantas y macetas en garabatos'] },
];
export const catPorId = (id) => CATEGORIAS.find((c) => c.id === id) || null;
export const MOVIMIENTOS = ['Que las nubes pasen despacio', 'Que el agua se mueva suave', 'Que caiga una lluvia ligera', 'Que la cámara se acerque despacio', 'Que el viento mueva las hojas', 'Que parpadee y sonría un poco'];

export const TIPOS = {
  video: { titulo: 'Video', fila: 'Video desde texto', sub: 'Una escena corta', icono: 'video', verbo: 'Crear video', cab: 'Creando el video', tu: 'Tu video' },
  imagen: { titulo: 'Imagen', fila: 'Imagen desde texto', sub: 'Una imagen nueva', icono: 'imagen', verbo: 'Crear imagen', cab: 'Creando la imagen', tu: 'Tu imagen' },
  animar: { titulo: 'Animar', fila: 'Animar una imagen', sub: 'Dale movimiento a tu foto', icono: 'animar', verbo: 'Animar imagen', cab: 'Animando tu imagen', tu: 'Tu video' },
};

export const MODOS = [
  { id: 'nube', chip: 'En la nube', titulo: 'Nube', icono: 'nube', txt: 'Las creaciones y el video final se procesan en la nube. Recomendado para usar menos recursos de tu equipo.' },
  { id: 'mixto', chip: 'Mixto', titulo: 'Mixto', icono: 'mixto', txt: 'Tu equipo aplica los efectos de voz y prepara el video final si tu navegador lo permite. Las imágenes y los videos se generan en la nube.' },
  { id: 'equipo', chip: 'En tu equipo', titulo: 'Mi equipo', icono: 'equipo', txt: 'En esta versión funciona como Mixto: voz y video final en tu equipo; generación en la nube. Puede consumir más batería.' },
];
export const modoPorId = (id) => MODOS.find((m) => m.id === id) || MODOS[0];
export const lugarTxt = (modo) => (modo === 'nube' ? 'En la nube' : 'En tu equipo');

// Etapas visibles (UX §3.5). El servidor manda estado, posición y progreso; aquí se traducen a una etapa de 0 a 4.
export function etapaDe(t) {
  if (!t) return 0;
  if (t.estado === 'listo') return 4;
  if (t.estado === 'en_fila' || t.posicion > 0) return 0;
  const p = t.progreso || 0;
  return p < 0.2 ? 1 : p < 0.72 ? 2 : 3;
}
