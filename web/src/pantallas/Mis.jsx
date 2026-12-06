// Mis creaciones: lo de las últimas 24 horas (la API borra después).
import { useEffect, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { Pantalla, ruta } from '../ui/Pantalla.jsx';
import { MimeV } from '../ui/modulos.jsx';
import { api } from '../api/index.js';

const horas = (iso) => { const h = Math.max(0, Math.round((new Date(iso) - Date.now()) / 36e5)); return h <= 1 ? 'menos de 1 h' : h + ' h'; };

export default function Mis() {
  const { route } = useLocation(), [l, setL] = useState(null), [err, setErr] = useState(null);
  const cargar = () => { setErr(null); setL(null); api.mis().then(setL).catch((e) => { setErr(e); setL([]); }); };
  useEffect(cargar, []);
  return (
    <Pantalla titulo="Mis creaciones" tituloPrincipal atras={ruta('')} chip={false} clase="ancha"
      pie={<button type="button" class="btn btn-pri" onClick={() => route(ruta(''))}>Crear algo nuevo</button>}>
      <p class="sub-t" style={{ margin: '4px 0 16px' }}>Se guardan 24 horas. Si algo te gusta, descárgalo desde Publicar.</p>
      {l === null ? <p class="vacio" role="status">Buscando tus piezas…</p>
        : err ? <div class="error-recuperable"><p role="alert">{err.mensaje || 'No se pudieron cargar tus creaciones.'}</p><button type="button" class="btn btn-sec" onClick={cargar}>Reintentar</button></div>
        : l.length === 0 ? <div class="centrado" style={{ paddingTop: '24px' }}><MimeV estado="reposo" tam={72} /><p class="vacio"><b>Aún no tienes piezas.</b>Lo que crees aparece aquí.</p></div>
        : <div class="rejilla-g">{l.map((j) => {
            const r = j.resultado, v = r && r.mime.startsWith('video');
            return (
              <div key={j.id}>
                <button type="button" class="mini" onClick={() => route(ruta('resultado/' + j.id))} aria-label={(v ? 'Video' : 'Imagen') + ', abrir'}>
                  {v ? <video src={r.url + '#t=0.1'} preload="metadata" muted playsInline tabIndex={-1} /> : <img src={r.url} alt="" loading="lazy" decoding="async" />}
                  <span class="tipo">{v ? 'Video' : 'Imagen'}</span>
                </button>
                <p class="etq" style={{ marginTop: '4px', fontSize: '13px' }}>Caduca en {horas(j.caduca)}</p>
              </div>
            );
          })}</div>}
    </Pantalla>
  );
}
