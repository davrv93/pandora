// Publicar (E8-A1, UX §3.9): un solo botón primario. En celular abre la hoja de compartir del sistema con el archivo
// (Web Share Level 2); respaldos: descargar, enlace de 24 h, QR, WhatsApp. El archivo se prepara al abrir la pantalla.
import { useEffect, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { Pantalla, ruta } from '../ui/Pantalla.jsx';
import { MimeV } from '../ui/modulos.jsx';
import { Ic } from '../ui/Ic.jsx';
import { api } from '../api/index.js';
import { useStore, set, ls, avisar, ideas } from '../estado.js';
import { useTrabajo, formatoDe } from './Resultado.jsx';
import { proyectoGuardado } from './Editar.jsx';
import { esperarTrabajo } from '../ui/tareas.js';
import { abierta, cuandoAbre, nombreDe, siBloqueada, verBloqueo } from '../ui/curso.js';
import { bajarArchivo, capacidad, compartir, copiar, descargar, dentroDeRed, enlaceAbsoluto, extension, REDES, waMe } from '../ui/compartir.js';

const POR_RED = { '9:16': 'Reels, TikTok y estados de WhatsApp', '1:1': 'Publicación cuadrada de Instagram y Facebook', '16:9': 'Videos horizontales de Facebook' };

export default function Publicar({ id }) {
  const S = useStore(), { route } = useLocation(), [t, errorTrabajo] = useTrabajo(id);
  const [vence, setVence] = useState(null);
  const [est, setEst] = useState('preparando'), [arch, setArch] = useState(null), [donde, setDonde] = useState('nube'), [nota, setNota] = useState('');
  const [src, setSrc] = useState(null), [archId, setArchId] = useState(null), [qr, setQr] = useState(null), [texto, setTexto] = useState(''), [mime, setMime] = useState('trabaja');
  const meta = ideas.leer(id) || {};

  useEffect(() => { if (!arch) return; const u = URL.createObjectURL(arch); setSrc(u); return () => URL.revokeObjectURL(u); }, [arch]);
  useEffect(() => { setTexto((ideas.leer(id) || {}).texto ? (ideas.leer(id).texto + '. Hecho con Pandora.') : 'Hecho con Pandora.'); }, [id]);
  useEffect(() => {
    if (!t || !t.resultado) return;
    setVence(t.caduca);
    let vivo = true;
    (async () => {
      try {
        const ex = S.exportado && S.exportado.id === id ? S.exportado : null, proy = ex ? proyectoGuardado(id) : null;
        let r = t.resultado, d = 'nube';
        if (ex && ex.blob) { setArch(new File([ex.blob], 'pandora-' + id + '.mp4', { type: ex.blob.type || 'video/mp4' })); setDonde('equipo'); setArchId(r.archivo_id); setEst('listo'); setMime('reposo'); return; }
        if (proy) {
          if (S.modo !== 'nube') setNota('El video final se armó en la nube porque tu equipo no pudo hacerlo aquí. Tu trabajo está a salvo.');
          const j = await api.crearRender(proy), fin = await esperarTrabajo(j.id);
          r = fin.resultado;
          if (vivo) setVence(fin.caduca);
        }
        const f = await bajarArchivo(r.url, 'pandora-' + id + '.' + extension(r.mime), r.mime);
        if (!vivo) return;
        setArch(f); setDonde(d); setArchId(r.archivo_id); setEst('listo'); setMime('reposo');
      } catch (e) { siBloqueada(e); if (vivo) { setEst('error'); setMime('error'); setNota(e.mensaje || 'No se pudo preparar el archivo. Tu pieza sigue guardada.'); } }
    })();
    return () => { vivo = false; };
  }, [t && t.id]);

  const cap = arch ? capacidad(arch) : 'no', enlace = archId ? enlaceAbsoluto(api.urlArchivo(archId)) : '';
  const primera = !ls.get('publico', false), r = t && t.resultado, f = r ? formatoDe(r.ancho, r.alto) : '9:16', esVideo = r && r.mime.startsWith('video');
  const nombre = arch ? arch.name : 'pandora';
  // Mientras la clase de «Compartir» no se abre, la pieza se puede descargar (es tuya); compartir se ve con candado.
  const bloq = !abierta('publicar');

  function listoPublicar() { if (primera) { ls.set('publico', true); setMime('celebra'); setTimeout(() => setMime('reposo'), 4800); } else avisar('Listo. Buen trabajo.'); }
  async function accionPrincipal() {
    if (!arch) return;
    if (bloq) { descargar(arch, nombre); avisar('Se descargó tu archivo.'); return; }
    if (cap === 'archivo') {
      try { if (await compartir(arch, texto)) listoPublicar(); } catch { avisar('No se pudo abrir la hoja de compartir. Prueba descargar el archivo.', 'error'); }
    } else { descargar(arch, nombre); listoPublicar(); }
  }
  async function copiarEnlace() { avisar((await copiar(enlace)) ? 'Enlace copiado. Funciona por 24 horas.' : 'No se pudo copiar. Selecciona el enlace y cópialo.', 'info'); }
  async function copiarTexto() { avisar((await copiar(texto)) ? 'Texto copiado.' : 'No se pudo copiar el texto.'); }
  async function red(r) {
    if (r.id === 'whatsapp') { window.open(waMe(texto, enlace), '_blank', 'noopener'); return; }
    if (arch) descargar(arch, nombre);
    avisar('Se descargó tu archivo. Ahora súbelo en ' + r.nombre + '.');
    setTimeout(() => window.open(r.url, '_blank', 'noopener'), 700);
  }
  async function abrirQr(e) {
    if (!e.currentTarget.open || qr) return;
    try { const { qrSvgPath } = await import('../ui/qr.js'); setQr(qrSvgPath(enlace)); } catch { setQr(false); }
  }

  if (errorTrabajo) return <Pantalla titulo="Compartir" tituloPrincipal atras={ruta('mis')}><div class="error-recuperable"><p role="alert">{errorTrabajo.mensaje || 'No se pudo abrir esta pieza.'}</p><button type="button" class="btn btn-sec" onClick={() => route(ruta('mis'))}>Ver mis creaciones</button></div></Pantalla>;

  const pieza = r ? (
    <div class="pieza-pub"><div class="pieza" style={{ '--ar': r.ancho + '/' + r.alto }}>
      {esVideo ? <video class="medio" src={src || r.url} muted playsInline controls preload="metadata" aria-label="Tu pieza final" /> : <img class="medio" src={r.url} alt="Tu pieza final" />}
    </div></div>
  ) : null;

  return (
    <Pantalla titulo={bloq ? 'Guardar' : 'Compartir'} atras={ruta('resultado/' + id)} izq={pieza}
      pie={<button type="button" class="btn btn-pri" disabled={est !== 'listo'} onClick={accionPrincipal}>
        {est === 'preparando' ? 'Preparando el archivo…' : cap === 'archivo' && !bloq ? 'Compartir' : 'Descargar el archivo'}</button>}>
      <div class="fila-mime"><MimeV estado={mime} tam={56} /><div>
        <h1 class="titulo">{mime === 'celebra' ? 'Lo hiciste tú' : est === 'preparando' ? 'Preparando el archivo' : bloq ? 'Listo para guardar' : 'Listo para compartir'}</h1>
        <p class="sub-t">{bloq ? (est === 'listo' ? 'Descárgalo para tenerlo en tu equipo.' : '') : mime === 'celebra' ? 'Tu archivo está listo para guardarlo o compartirlo.' : est === 'listo' ? (cap === 'archivo' ? 'Elige la app en la hoja que se abre y termina la publicación allí.' : 'Descárgalo o ábrelo en tu celular con el QR.') : ''}</p>
      </div></div>

      <p class="listo" role="status">{est === 'listo' ? <><Ic n="ok" />Archivo listo <span>· preparado {donde === 'nube' ? 'en la nube' : 'en tu equipo'}</span></> : est === 'error' ? <span style={{ color: 'var(--error)' }}>No se pudo preparar el archivo</span> : <span>Preparando el archivo… en {donde === 'nube' ? 'la nube' : 'tu equipo'}</span>}</p>
      {nota ? <p class="banner" role={est === 'error' ? 'alert' : 'status'}><Ic n="alerta" />{nota}</p> : null}
      {!bloq && dentroDeRed() ? <p class="banner" role="status"><Ic n="alerta" />Estás dentro de otra app. Abre esta página en tu navegador para compartir con un toque; mientras tanto puedes descargar el archivo.</p> : null}

      {bloq ? <>
        <p class="caducidad">{vence ? 'Guarda una copia. El archivo vence el ' + new Date(vence).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + '.' : 'Guarda una copia para conservar tu creación.'}</p>
        <button type="button" class="fila-bloq" aria-label={nombreDe('publicar') + '. ' + cuandoAbre('publicar')} onClick={() => verBloqueo('publicar')}>
          <Ic n="candado" /><span><b>{nombreDe('publicar')}</b><small>{cuandoAbre('publicar')}: Instagram, TikTok, WhatsApp, enlace y QR.</small></span>
        </button>
      </> : <>
      <label class="etq" for="tp">Texto de la publicación</label>
      <textarea id="tp" class="campo texto-pub" rows={3} value={texto} onInput={(e) => setTexto(e.currentTarget.value)} />
      <button type="button" class="btn btn-texto" style={{ paddingLeft: 0 }} onClick={copiarTexto}><Ic n="copiar" t={18} />Copiar texto</button>
      <p class="caducidad">{vence ? 'Guarda una copia. El enlace vence el ' + new Date(vence).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + '.' : 'Guarda una copia para conservar tu creación.'}</p>
      <p class="formatos-red">Tu pieza es {f}: sirve para {POR_RED[f]}.</p>

      <details class="otras" open={cap !== 'archivo'} onToggle={abrirQr}>
        <summary class="btn btn-texto" style={{ paddingLeft: 0, listStyle: 'none', cursor: 'pointer' }}>Más opciones para compartir</summary>
        <div class="btns">
          <button type="button" class="btn btn-red" disabled={!arch} onClick={() => { descargar(arch, nombre); listoPublicar(); }}><Ic n="descargar" t={20} />Descargar</button>
          <button type="button" class="btn btn-red" disabled={!archId} onClick={copiarEnlace}><Ic n="enlace" t={20} />Copiar enlace</button>
        </div>
        <p class="etq">Por red: se descarga tu archivo y se abre la red para que lo subas (WhatsApp usa un mensaje con el enlace).</p>
        <div class="btns">{REDES.map((r) => <button type="button" class="btn btn-red" key={r.id} disabled={!archId} onClick={() => red(r)}>{r.id === 'whatsapp' ? 'Enviar por WhatsApp' : 'Abrir ' + r.nombre}</button>)}</div>
        <div class="qr-bloque">
          {qr ? <svg viewBox={`0 0 ${qr.tam} ${qr.tam}`} role="img" aria-label="Código QR que abre tu pieza en el celular" shape-rendering="crispEdges"><rect width={qr.tam} height={qr.tam} fill="#fff" /><path d={qr.d} fill="#24162F" /></svg> : <svg viewBox="0 0 10 10" aria-hidden="true"><rect width="10" height="10" fill="#fff" /></svg>}
          <p>{qr === false ? 'No se pudo armar el QR. Usa el enlace.' : 'Apunta la cámara de tu celular a este código para abrir la pieza ahí y compartirla desde tu teléfono.'}{api.simulado ? ' (Modo de prueba: el enlace es de ejemplo.)' : ''}</p>
        </div>
        {archId ? <p class="etq" style={{ marginTop: '10px' }}>Enlace (dura 24 horas)</p> : null}
        {archId ? <code class="caja-url">{enlace}</code> : null}
      </details>
      </>}
    </Pantalla>
  );
}
