// Shell de Pandora. Rutas bajo /pandora/. Cada pantalla es perezosa para que la carga inicial quede ≤ 100 KB gz.
import { useEffect } from 'preact/hooks';
import { LocationProvider, Router, Route, lazy, ErrorBoundary } from 'preact-iso';
import { useStore, aplicarTema } from './estado.js';
import { HojaModo } from './ui/HojaModo.jsx';
import { HojaBloqueo } from './ui/HojaBloqueo.jsx';
import { cargarCurso } from './ui/curso.js';
import { Toast } from './ui/Toast.jsx';
import { yo } from './ui/tareas.js';

const Inicio = lazy(() => import('./pantallas/Inicio.jsx'));
const Ideas = lazy(() => import('./pantallas/Ideas.jsx'));
const FotoViva = lazy(() => import('./pantallas/FotoViva.jsx'));
const Categoria = lazy(() => import('./pantallas/Categoria.jsx'));
const Describir = lazy(() => import('./pantallas/Describir.jsx'));
const Esperando = lazy(() => import('./pantallas/Esperando.jsx'));
const Resultado = lazy(() => import('./pantallas/Resultado.jsx'));
const Editar = lazy(() => import('./pantallas/Editar.jsx'));
const Voz = lazy(() => import('./pantallas/Voz.jsx'));
const Publicar = lazy(() => import('./pantallas/Publicar.jsx'));
const Mis = lazy(() => import('./pantallas/Mis.jsx'));
const Ajustes = lazy(() => import('./pantallas/Ajustes.jsx'));
const Sesion = lazy(() => import('./pantallas/Sesion.jsx'));

export function App() {
  const S = useStore();
  useEffect(() => { aplicarTema(); document.documentElement.dataset.anim = S.anim; yo(); cargarCurso(); }, []);
  return (
    <LocationProvider scope="/pandora/">
      <div class="app" inert={S.hojaModo || S.bloqueo ? true : undefined}>
        <ErrorBoundary>
          {S.sinSesion ? <Sesion entrar={S.sinSesion.entrar} /> : (
            <Router>
              <Route path="/pandora/" component={Inicio} />
              <Route path="/pandora/ideas" component={Ideas} />
              <Route path="/pandora/foto-viva" component={FotoViva} />
              <Route path="/pandora/categoria" component={Categoria} />
              <Route path="/pandora/describir" component={Describir} />
              <Route path="/pandora/espera/:id" component={Esperando} />
              <Route path="/pandora/resultado/:id" component={Resultado} />
              <Route path="/pandora/editar/:id" component={Editar} />
              <Route path="/pandora/voz/:id" component={Voz} />
              <Route path="/pandora/publicar/:id" component={Publicar} />
              <Route path="/pandora/mis" component={Mis} />
              <Route path="/pandora/ajustes" component={Ajustes} />
              <Route default component={Inicio} />
            </Router>
          )}
        </ErrorBoundary>
      </div>
      <HojaModo />
      <HojaBloqueo />
      <Toast />
    </LocationProvider>
  );
}
