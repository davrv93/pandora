import { useEffect, useMemo, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { Pantalla, ruta } from '../ui/Pantalla.jsx';
import { set } from '../estado.js';
import { filtrarIdeas, parametrosIdea, TAM_PAGINA } from '../ideas/catalogo.js';
import './ideas.css';

export default function Ideas() {
  const { route } = useLocation();
  const [datos, setDatos] = useState(null), [error, setError] = useState(false);
  const [busqueda, setBusqueda] = useState(() => new URLSearchParams(location.search).get('q') || '');
  const [tema, setTema] = useState(() => new URLSearchParams(location.search).get('tema') || '');
  const [limite, setLimite] = useState(TAM_PAGINA);
  function cargar() {
    setError(false);
    import('../ideas/ideas-video.json').then((m) => setDatos(m.default)).catch(() => setError(true));
  }
  useEffect(cargar, []);
  useEffect(() => {
    setLimite(TAM_PAGINA);
    const url = new URL(location.href);
    if (busqueda) url.searchParams.set('q', busqueda); else url.searchParams.delete('q');
    if (tema) url.searchParams.set('tema', tema); else url.searchParams.delete('tema');
    history.replaceState(history.state, '', url.pathname + url.search);
  }, [busqueda, tema]);
  const resultados = useMemo(() => datos ? filtrarIdeas(datos.ideas, busqueda, tema) : [], [datos, busqueda, tema]);
  const mostrar = resultados.slice(0, limite);
  const elegir = (idea) => { set({ ...parametrosIdea(idea), ejercicio: null }); route(ruta('describir')); };
  return (
    <Pantalla titulo="Ideas de video" atras={ruta('')} clase="ideas" chip={false}>
      <h1 class="titulo">{datos ? datos.ideas.length + ' ideas para tu video' : 'Ideas para tu video'}</h1>
      <p class="ideas-intro">Paisajes y naturaleza. Elige una descripción y ajústala antes de crear el video.</p>
      {error ? <div class="error-recuperable"><p role="alert">No se pudieron cargar las ideas.</p><button type="button" class="btn btn-sec" onClick={cargar}>Reintentar</button></div>
        : !datos ? <p class="vacio" role="status">Cargando ideas…</p> : <>
          <div class="ideas-filtros">
            <label class="ideas-filtro"><span>Buscar una idea</span><input type="search" maxLength={120} value={busqueda} placeholder="Por ejemplo: lago, flores, lluvia" onInput={(e) => setBusqueda(e.currentTarget.value)} /></label>
            <label class="ideas-filtro"><span>Tema</span><select value={tema} onChange={(e) => setTema(e.currentTarget.value)}><option value="">Todos los temas</option>{datos.temas.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}</select></label>
          </div>
          <div class="ideas-resumen"><p role="status">{resultados.length} {resultados.length === 1 ? 'idea encontrada' : 'ideas encontradas'}</p>
            {busqueda || tema ? <button type="button" class="btn btn-texto" onClick={() => { setBusqueda(''); setTema(''); }}>Limpiar filtros</button> : null}</div>
          {resultados.length ? <ol class="ideas-lista">{mostrar.map((idea) => <li key={idea.id} class="idea" data-idea={idea.id}>
            <h2>{idea.titulo}</h2><p>{idea.prompt}</p>
            <button type="button" class="btn btn-suave idea-elegir" onClick={() => elegir(idea)} aria-label={'Usar la idea: ' + idea.titulo}>Usar esta idea</button>
          </li>)}</ol> : <div class="ideas-vacio"><h2>No encontramos esa idea</h2><p>Prueba con otra palabra o elige otro tema.</p></div>}
          {limite < resultados.length ? <button type="button" class="btn btn-sec ideas-mas" onClick={() => setLimite((n) => n + TAM_PAGINA)}>Ver {Math.min(TAM_PAGINA, resultados.length - limite)} ideas más</button> : null}
          {mostrar.length ? <p class="ideas-final">Mostrando {mostrar.length} de {resultados.length}. También puedes escribir tu propia idea al crear un video.</p> : null}
        </>}
    </Pantalla>
  );
}
