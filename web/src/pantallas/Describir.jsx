// Describir (UX §3.4): campo de idea, ejemplos tocables, «Más opciones» plegado; en «animar», elegir una imagen.
import { useEffect, useRef, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { Pantalla, ruta } from '../ui/Pantalla.jsx';
import { CajaSvg } from '../ui/CajaSvg.jsx';
import { MimeV } from '../ui/modulos.jsx';
import { Ic } from '../ui/Ic.jsx';
import { api } from '../api/index.js';
import { useStore, set, ls } from '../estado.js';
import { catPorId, CATEGORIAS, MOVIMIENTOS, TIPOS } from '../ui/textos.js';
import { aprox } from '../ui/eta.js';
import { iniciarTrabajo } from '../ui/tareas.js';
import { detectar, idle } from '../ui/equipo.js';
import { momento } from '../ui/mov.js';
import { abierta, cuandoAbre, marcarEjercicio, siBloqueada } from '../ui/curso.js';
import { PanelBloqueado } from '../ui/HojaBloqueo.jsx';

const FORMATOS = [['9:16', 'Reels, TikTok y estados'], ['1:1', 'Publicación cuadrada'], ['16:9', 'Horizontal']];

// La imagen se reduce en el celular a 1280 px de lado largo (JPEG .85) antes de subir, para ahorrar datos.
async function reducir(archivo) {
  try {
    const b = await createImageBitmap(archivo), k = Math.min(1, 1280 / Math.max(b.width, b.height));
    const c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
    c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85));
    return blob ? new File([blob], 'imagen.jpg', { type: 'image/jpeg' }) : archivo;
  } catch { return archivo; }
}

export default function Describir() {
  const S = useStore(), { route } = useLocation(), campo = useRef(null);
  const tipo = TIPOS[S.tipo] ? S.tipo : 'video', animar = tipo === 'animar', cat = catPorId(S.categoria);
  const [codigo, setCodigo] = useState(null);
  const [error, setError] = useState(null), [envio, setEnvio] = useState(null), [archivo, setArchivo] = useState(null);
  const [vista, setVista] = useState(null), [descarta, setDescarta] = useState(false), [mime, setMime] = useState('reposo');

  useEffect(() => { if (!animar && !S.categoria) route(ruta('categoria'), true); }, []);
  useEffect(() => { idle(() => detectar().then((r) => set({ equipo: r }))); }, []);
  useEffect(() => momento((G) => G.from('.ejemplo', { opacity: 0, y: 8, duration: 0.32, ease: 'power3.out', stagger: 0.04, delay: 0.1 })), []);
  useEffect(() => () => vista && URL.revokeObjectURL(vista), [vista]);

  const eq = S.equipo, clave = 'sug.' + (eq ? eq.clase : '');
  const sugiere = eq && eq.clase !== 'modesto' && S.modo === 'nube' && !descarta && !ls.get(clave, false);

  function escoger(e) {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    if (!/^image\//.test(f.type)) { setCodigo('imagen'); setError('Ese archivo no es una imagen. Elige una foto o imagen (JPG, PNG o WebP).'); return; }
    if (codigo === 'imagen') { setError(null); setCodigo(null); }
    setArchivo(f); setVista(URL.createObjectURL(f)); setMime('reposo');
  }
  async function crear() {
    setError(null); setCodigo(null);
    const texto = S.texto.trim();
    if (animar && !archivo) { setCodigo('imagen'); setError('Elige primero la imagen que quieres animar.'); return; }
    if (texto.length < 3) { setCodigo('texto'); setError(animar ? 'Cuéntame cómo quieres que se mueva, aunque sea en pocas palabras.' : 'Cuéntame un poco más para poder crearlo.'); if (campo.current) campo.current.focus(); return; }
    try {
      let imagen_id;
      if (animar) {
        setEnvio('Subiendo imagen · 0 %');
        const r = await api.subir(await reducir(archivo), { onProgreso: (p) => setEnvio('Subiendo imagen · ' + Math.round(p * 100) + ' %') });
        imagen_id = r.id;
      }
      setEnvio('Enviando…');
      const id = await iniciarTrabajo({ tipo, categoria: animar ? 'paisaje' : S.categoria, texto, imagen_id, formato: S.formato });
      if (S.ejercicio) marcarEjercicio(S.ejercicio, id);
      route(ruta('espera/' + id));
    } catch (e) {
      setCodigo(e.codigo || 'servicio');
      setEnvio(null); setMime(e.codigo === 'moderacion' || e.codigo === 'cupo' || e.codigo === 'no_disponible' ? 'duda' : 'error');
      if (e.codigo === 'sin_sesion') { set({ sinSesion: { entrar: e.entrar || '/?next=%2Fpandora%2F' } }); return; }
      if (siBloqueada(e)) setMime('reposo');
      setError(e.mensaje || 'Algo se desafinó por aquí. Tu texto sigue guardado.');
    }
  }
  const ejemplos = animar ? MOVIMIENTOS.slice(0, 6) : cat ? cat.ej : CATEGORIAS[0].ej;
  const verbo = TIPOS[tipo].verbo + ' · ' + aprox(tipo);
  const ej = S.ejercicio && S.curso && S.curso.clases ? S.curso.clases.find((c) => c.n === S.ejercicio && c.ejercicio) : null;

  if (!abierta(tipo)) return (
    <Pantalla titulo={TIPOS[tipo].titulo} atras={ruta('')}><PanelBloqueado f={tipo} /></Pantalla>
  );

  return (
    <Pantalla titulo={TIPOS[tipo].titulo} atras={animar ? ruta('') : ruta('categoria')} pasos={2}
      izqSoloAncho izq={<div class="e-inicio"><span class="plato" aria-hidden="true" /><div class="caja"><CajaSvg ang={4} luz={0.4} /></div></div>}
      pie={<button type="button" class="btn btn-pri" disabled={!!envio || codigo === 'cupo' || codigo === 'no_disponible' || codigo === 'bloqueada'} aria-busy={!!envio} onClick={crear}>{envio || (codigo === 'cupo' ? 'Cupo de hoy agotado' : codigo === 'no_disponible' ? 'Categoría no disponible' : codigo === 'bloqueada' ? cuandoAbre(tipo) : verbo)}</button>}>
      <div class="fila-mime">
        <MimeV estado={mime} tam={40} />
        <h1 class="titulo">{animar ? 'Elige la imagen y cómo se mueve' : 'Cuéntame tu idea'}</h1>
      </div>

      {ej ? (
        <div class="ej-banner" role="note">
          <p>Clase {ej.n} · Ejercicio</p>
          <b>{ej.ejercicio.titulo}</b>
          <p>La descripción ya está escrita. Cámbiala si quieres y toca «{TIPOS[tipo].verbo}».</p>
        </div>
      ) : null}

      {!animar && cat ? (
        <p class="etq" style={{ marginBottom: '8px' }}>De qué trata: <b style={{ color: 'var(--tinta)' }}>{cat.nombre}</b> · <button type="button" class="btn-texto" style={{ minHeight: '44px', padding: '0 6px' }} onClick={() => route(ruta('categoria'))}>Cambiar</button></p>
      ) : null}

      {animar ? (
        <>
          <p class="etq" id="e-img">Tu imagen</p>
          {vista ? (
            <div class="imagen-sel"><img src={vista} alt="La imagen que elegiste" /><div><p class="etq">Lista para animar</p><p style={{ fontSize: '15px' }}>{archivo.name}</p></div></div>
          ) : null}
          <div class="elige-img" role="group" aria-labelledby="e-img" aria-describedby={error && codigo === 'imagen' ? 'err-idea' : undefined}>
            <label><input type="file" accept="image/*" onChange={escoger} aria-label="Elegir una imagen de la galería" /><span><Ic n="imagen" />{vista ? 'Cambiar imagen' : 'Elegir de la galería'}</span></label>
            <label><input type="file" accept="image/*" capture="environment" onChange={escoger} aria-label="Tomar una foto con la cámara" /><span><Ic n="camara" />Tomar una foto</span></label>
          </div>
        </>
      ) : null}

      <label class="etq" for="idea">{animar ? '¿Cómo se mueve?' : 'Tu idea'}</label>
      <textarea id="idea" class="campo" ref={campo} rows={3} value={S.texto} aria-invalid={!!error && ['texto', 'moderacion'].includes(codigo)} aria-describedby={error && ['texto', 'moderacion'].includes(codigo) ? 'err-idea' : undefined}
        placeholder={animar ? 'Que las nubes pasen despacio' : cat ? cat.ej[0] : ''}
        onInput={(e) => { set({ texto: e.currentTarget.value }); if (['texto', 'moderacion'].includes(codigo)) setError(null); setMime('reposo'); }} />
      {error ? <div class="error-recuperable" role="alert"><p class="err-campo" id="err-idea"><Ic n="alerta" />{error}</p>
        {!['texto', 'moderacion', 'imagen', 'bloqueada'].includes(codigo) ? <><p>Tu idea sigue aquí.</p>
          <button type="button" class="btn btn-sec" onClick={() => codigo === 'cupo' ? route(ruta('mis')) : codigo === 'no_disponible' ? route(ruta('categoria')) : crear()}>{codigo === 'cupo' ? 'Ver mis creaciones' : codigo === 'no_disponible' ? 'Elegir otra categoría' : 'Reintentar'}</button></> : null}
      </div> : null}

      <p class="etq" id="e-ej">{animar ? 'Ejemplos de movimiento' : 'Ejemplos de ' + (cat ? cat.nombre.toLowerCase() : 'ideas')}</p>
      <div class="ejemplos" role="group" aria-labelledby="e-ej">
        {ejemplos.map((t) => (
          <button type="button" class="ejemplo" key={t} onClick={() => { set({ texto: t }); if (['texto', 'moderacion'].includes(codigo)) setError(null); const c = campo.current; if (c) { c.focus(); setTimeout(() => c.setSelectionRange(t.length, t.length), 0); } }}>{t}</button>
        ))}
      </div>

      {sugiere ? (
        <div class="sugerencia">
          <p>Tu equipo puede hacer parte del trabajo.</p>
          <div class="fila-btn">
            <button type="button" class="btn btn-texto" onClick={() => { set({ modo: 'mixto' }); }}>Probar Mixto</button>
            <button type="button" class="btn btn-texto" onClick={() => { ls.set(clave, true); setDescarta(true); }}>Ahora no</button>
          </div>
        </div>
      ) : null}

      <details class="mas">
        <summary>Más opciones</summary>
        <p class="etq" id="e-fmt">Formato</p>
        <div class="formatos" role="group" aria-labelledby="e-fmt">
          {FORMATOS.map(([f, uso]) => <button type="button" class="chip" aria-pressed={S.formato === f} key={f} onClick={() => set({ formato: f })}>{f} · {uso}</button>)}
        </div>
      </details>
    </Pantalla>
  );
}
