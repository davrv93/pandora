// Cliente de la API de Pandora según docs/CONTRATO_API.md. fetch + SSE con respaldo a sondeo cada 2 s.
const BASE = (import.meta.env.BASE_URL || '/pandora/') + 'api';

export class ApiError extends Error {
  constructor(codigo, mensaje, status = 0, extra = {}) { super(mensaje); this.codigo = codigo; this.mensaje = mensaje; this.status = status; Object.assign(this, extra); }
}

async function pedir(ruta, opc = {}) {
  let r;
  try { r = await fetch(BASE + ruta, { credentials: 'same-origin', ...opc }); }
  catch { throw new ApiError('sin_red', 'Sin conexión. Tu avance sigue aquí; vuelve a intentarlo cuando regrese la red.'); }
  if (r.ok) return r.status === 204 ? null : r.json();
  let c = {}; try { c = await r.json(); } catch { /* cuerpo no JSON */ }
  throw new ApiError(c.error || 'falla', c.mensaje || 'Algo se desafinó por aquí. Tu texto sigue guardado.', r.status, { entrar: c.entrar, funcion: c.funcion, clase: c.clase });
}
const json = (m, cuerpo) => ({ method: m, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });

const TERMINAL = (t) => t && (t.estado === 'listo' || t.estado === 'error');

export const clienteReal = {
  simulado: false,
  salud: () => pedir('/salud'),
  yo: () => pedir('/yo'),
  categorias: () => pedir('/categorias'),
  curso: () => pedir('/curso'),
  musica: () => pedir('/musica'),
  crearTrabajo: (d) => pedir('/trabajos', json('POST', d)),
  crearVoz: (d) => pedir('/voz', json('POST', d)),
  crearRender: (proyecto) => pedir('/render', json('POST', { proyecto })),
  trabajo: (id) => pedir('/trabajos/' + encodeURIComponent(id)),
  mis: () => pedir('/mis'),
  // El contrato aún no define cancelar: se intenta y, si la API no lo conoce, solo se deja de seguir el trabajo.
  cancelar: (id) => pedir('/trabajos/' + encodeURIComponent(id), { method: 'DELETE' }).catch(() => null),
  urlArchivo: (id) => BASE + '/archivo/' + encodeURIComponent(id),

  // Subida con progreso real en bytes (XHR; fetch no lo da).
  subir(archivo, { onProgreso } = {}) {
    return new Promise((ok, fallo) => {
      const x = new XMLHttpRequest(), f = new FormData();
      f.append('archivo', archivo, archivo.name || 'archivo');
      x.open('POST', BASE + '/subir');
      x.upload.onprogress = (e) => { if (e.lengthComputable && onProgreso) onProgreso(e.loaded / e.total); };
      x.onerror = () => fallo(new ApiError('sin_red', 'Sin conexión. Tu imagen sigue aquí; vuelve a intentarlo cuando regrese la red.'));
      x.onload = () => {
        let c = {}; try { c = JSON.parse(x.responseText); } catch { /* vacío */ }
        if (x.status >= 200 && x.status < 300) ok(c);
        else fallo(new ApiError(c.error || 'falla', c.mensaje || 'No se pudo subir el archivo.', x.status, { entrar: c.entrar, funcion: c.funcion, clase: c.clase }));
      };
      x.send(f);
    });
  },

  // Sigue un trabajo: SSE y, si falla o no existe, sondeo cada 2 s. Devuelve la función que deja de seguir.
  seguir(id, onCambio, onFalla) {
    let vivo = true, es = null, timer = null, ultimo = '';
    const emitir = (t) => {
      const k = t.estado + '|' + t.posicion + '|' + t.progreso + '|' + t.etapa;
      if (k !== ultimo) { ultimo = k; onCambio(t); }
      if (TERMINAL(t)) parar();
    };
    const sondear = async () => {
      if (!vivo) return;
      try { emitir(await this.trabajo(id)); } catch (e) { if (e.codigo === 'no_existe' || e.codigo === 'sin_sesion') { parar(); onFalla && onFalla(e); return; } }
      if (vivo) timer = setTimeout(sondear, 2000);
    };
    const parar = () => { vivo = false; if (es) es.close(); clearTimeout(timer); };
    if ('EventSource' in window) {
      es = new EventSource(BASE + '/trabajos/' + encodeURIComponent(id) + '/eventos');
      es.addEventListener('trabajo', (e) => { try { emitir(JSON.parse(e.data)); } catch { /* evento mal formado */ } });
      es.onerror = () => { if (es) { es.close(); es = null; } if (vivo && !timer) sondear(); };
    } else sondear();
    this.trabajo(id).then((t) => vivo && emitir(t)).catch(() => {});
    return parar;
  },
};
