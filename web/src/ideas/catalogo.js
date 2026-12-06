// El catálogo se descarga al abrir la pantalla; el filtrado no requiere librerías.
export const TAM_PAGINA = 24;
export const normalizar = (texto = '') => String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export function filtrarIdeas(ideas, busqueda = '', tema = '') {
  const palabras = normalizar(busqueda).split(/\s+/).filter(Boolean);
  return ideas.filter((idea) => (!tema || idea.tema === tema) && palabras.every((p) => normalizar(idea.titulo + ' ' + idea.prompt).includes(p)));
}
export const parametrosIdea = (idea) => ({ tipo: 'video', categoria: idea.categoria, texto: idea.prompt });
