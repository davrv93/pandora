// Foto viva: una foto real que se mueve (agua, y en la cascada de la clase también nubes, pasto y rocío).
// Es lo mismo que la demo de la cascada (jmd-learn.online/cinemagrafia/), dentro de Pandora:
// - «La cascada de la clase»: foto CC0 con su campo y sus capas ya preparados; se ve viva al instante.
// - «Mi foto»: la persona pinta con el dedo por dónde corre el agua y hacia dónde.
// Todo corre en el equipo (WebGL2): no gasta creaciones del día ni usa el servidor.
import { useEffect, useRef, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { Pantalla, ruta } from '../ui/Pantalla.jsx';
import { Ic } from '../ui/Ic.jsx';
import { abierta, verBloqueo } from '../ui/curso.js';
import { crearMotor, cargarDatos, FPS } from '../fotoviva/motor.js';
import { crearPincel } from '../fotoviva/pincel.js';
import { grabar } from '../fotoviva/video.js';
import '../fotoviva/foto-viva.css';

const BASE = import.meta.env.BASE_URL + 'foto-viva/';
const LADO = 1280;           // lado largo de trabajo
const RAPIDEZ = { calma: 1.2, normal: 2.2, rapida: 3.4 };   // px por cuadro a 24 cps en una foto de 720 de alto

function aLienzo(img) {
  const w0 = img.width, h0 = img.height, k = Math.min(1, LADO / Math.max(w0, h0));
  const W = Math.max(16, Math.round((w0 * k) / 2) * 2), H = Math.max(16, Math.round((h0 * k) / 2) * 2);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  c.getContext('2d').drawImage(img, 0, 0, W, H);
  return c;
}

export default function FotoViva() {
  const { route } = useLocation();
  const lienzo = useRef(null), motor = useRef(null), pincel = useRef(null), raf = useRef(0), entrada = useRef(null);
  const [fase, setFase] = useState('elegir');         // elegir | cargando | viva | grabando | listo | error
  const [fuente, setFuente] = useState(null);         // 'cascada' | 'mia'
  const [herr, setHerr] = useState('pintar');         // pintar | borrar
  const [rapidez, setRapidez] = useState('normal');
  const [capas, setCapas] = useState(true);
  const [ver, setVer] = useState(false);
  const [trazos, setTrazos] = useState(0);
  const [prog, setProg] = useState(0);
  const [video, setVideo] = useState(null);           // { url, blob, tipo }
  const [error, setError] = useState('');
  const [aspecto, setAspecto] = useState('16 / 9');

  useEffect(() => { if (!abierta('video')) { verBloqueo('video'); route(ruta()); } }, []);
  useEffect(() => () => { cancelAnimationFrame(raf.current); motor.current?.destruir(); if (video) URL.revokeObjectURL(video.url); }, []);

  const animar = () => {
    cancelAnimationFrame(raf.current);
    const c = lienzo.current, t0 = performance.now();
    const paso = (ahora) => {
      if (!motor.current) return;
      const r = c.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 1.5);
      const w = Math.max(2, Math.round(r.width * dpr)), h = Math.max(2, Math.round(r.height * dpr));
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      motor.current.dibujar(((ahora - t0) / 1000) * FPS);
      raf.current = requestAnimationFrame(paso);
    };
    raf.current = requestAnimationFrame(paso);
  };

  const preparar = async (cual, archivo) => {
    setFuente(cual); setFase('cargando'); setError(''); setTrazos(0); setVer(cual === 'mia');
    try {
      const img = cual === 'cascada'
        ? await createImageBitmap(await (await fetch(BASE + 'cascada.jpg')).blob())
        : await createImageBitmap(archivo, { imageOrientation: 'from-image' });
      const foto = aLienzo(img);
      setAspecto(foto.width + ' / ' + foto.height);
      await new Promise((r) => requestAnimationFrame(r));     // el lienzo ya tiene su proporción
      if (!motor.current) motor.current = crearMotor(lienzo.current);
      if (!motor.current) throw new Error('Tu equipo no tiene WebGL 2. Prueba en otro navegador o en otro equipo.');
      const m = motor.current;
      m.foto(foto, foto.width, foto.height);
      if (cual === 'cascada') {
        const [campo, cp, pr, ru] = await Promise.all(['campo.png', 'capas.png', 'prof.png', 'ruido.png'].map((n) => cargarDatos(BASE + n)));
        m.campo(campo, 0, 0, 4.0); m.capas(cp, pr, ru); m.usarCapas(true); setCapas(true); m.ver(false);
        pincel.current = null;
      } else {
        pincel.current = crearPincel(foto.width, foto.height);
        m.sinCapas(); m.ver(true);
        aplicarCampo('normal');
      }
      setFase('viva'); animar();
    } catch (e) {
      setError(e.message || 'No se pudo abrir la foto.'); setFase('error');
    }
  };

  const aplicarCampo = (rp = rapidez) => {
    const p = pincel.current, m = motor.current; if (!p || !m) return;
    const [, H] = m.tam, { datos, escala } = p.campo(RAPIDEZ[rp] * (H / 720));
    m.campo(datos, p.gw, p.gh, escala);
  };

  // Pintar: coordenadas del dedo → píxeles de la foto.
  const enFoto = (e) => {
    const r = lienzo.current.getBoundingClientRect(), [W, H] = motor.current.tam;
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
  };
  const radio = () => { const [W, H] = motor.current.tam; return Math.min(W, H) * (herr === 'borrar' ? 0.09 : 0.06); };
  const abajo = (e) => {
    if (!pincel.current || fase !== 'viva') return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const [x, y] = enFoto(e); pincel.current.empezar(x, y, radio(), herr === 'borrar');
  };
  const mover = (e) => {
    if (!pincel.current) return;
    const [x, y] = enFoto(e);
    if (pincel.current.seguir(x, y)) aplicarCampo();
  };
  const arriba = () => {
    if (!pincel.current) return;
    pincel.current.terminar(); aplicarCampo(); setTrazos(pincel.current.cuantos);
  };

  const crear = async () => {
    if (pincel.current && pincel.current.vacio) { setError('Primero pinta el agua: desliza el dedo en la dirección en que corre.'); return; }
    setError(''); cancelAnimationFrame(raf.current);
    const m = motor.current, verAntes = ver;
    m.ver(false); setFase('grabando'); setProg(0);
    try {
      const blob = await grabar(m, lienzo.current, setProg);
      if (video) URL.revokeObjectURL(video.url);
      setVideo({ url: URL.createObjectURL(blob), blob, tipo: blob.type });
      setFase('listo');
    } catch (e) {
      setError(e.message || 'No se pudo crear el video.'); setFase('viva'); animar();
    } finally {
      m.ver(verAntes);
    }
  };

  const nombre = () => 'foto-viva.' + (video && video.tipo.includes('webm') ? 'webm' : 'mp4');
  const compartir = async () => {
    if (!abierta('publicar')) { verBloqueo('publicar'); return; }
    const f = new File([video.blob], nombre(), { type: video.tipo });
    try { await navigator.share({ files: [f], title: 'Foto viva' }); } catch { /* canceló */ }
  };
  const puedeCompartir = typeof navigator !== 'undefined' && navigator.canShare && video && navigator.canShare({ files: [new File([video.blob], nombre(), { type: video.tipo })] });

  const volverAElegir = () => { cancelAnimationFrame(raf.current); setFase('elegir'); setVideo(null); setError(''); };
  const esMia = fuente === 'mia';
  const ar = (() => { const [w, h] = aspecto.split('/').map(Number); return w / h || 16 / 9; })();

  return (
    <Pantalla titulo="Foto viva" atras={ruta()} clase="foto-viva">
      {fase === 'elegir' || fase === 'error' ? (
        <div class="fv-elegir">
          <h1 class="fv-tit">Dale vida a una foto</h1>
          <p class="fv-sub">El agua corre, las nubes pasan y el pasto se mece. La foto sigue siendo la foto: nada se inventa.</p>
          <button type="button" class="fv-op" onClick={() => preparar('cascada')}>
            <img src={BASE + 'cascada.jpg'} alt="" loading="lazy" decoding="async" />
            <span><b>La cascada de la clase</b><small>Ya viene preparada, con nubes, pasto y rocío</small></span>
            <Ic n="der" />
          </button>
          <button type="button" class="fv-op" onClick={() => entrada.current.click()}>
            <span class="fv-ficha"><Ic n="subir" /></span>
            <span><b>Mi foto</b><small>Tú pintas con el dedo por dónde corre el agua</small></span>
            <Ic n="der" />
          </button>
          <input ref={entrada} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) preparar('mia', f); }} />
          {error ? <p class="fv-error" role="alert">{error}</p> : null}
          <p class="fv-nota">Se hace en tu celular: no gasta tus creaciones del día.</p>
        </div>
      ) : null}

      <div class="fv-escena" hidden={fase === 'elegir' || fase === 'error' || fase === 'listo'}>
        <div class={'fv-marco' + (esMia && fase === 'viva' ? ' pinta' : '')} style={{ aspectRatio: aspecto, '--ar': ar }}>
          <canvas ref={lienzo} onPointerDown={abajo} onPointerMove={mover} onPointerUp={arriba} onPointerCancel={arriba}
            aria-label={esMia ? 'Tu foto. Desliza el dedo sobre el agua en la dirección en que corre.' : 'La cascada de la clase, en movimiento'} role="img" />
          {fase === 'cargando' ? <p class="fv-velo" role="status">Preparando la foto…</p> : null}
          {fase === 'grabando' ? <p class="fv-velo" role="status">Creando tu video · {Math.round(prog * 100)} %</p> : null}
          {esMia && fase === 'viva' && trazos === 0 ? <p class="fv-pista" aria-hidden="true">Desliza el dedo sobre el agua,<br />en la dirección en que corre</p> : null}
        </div>

        {fase === 'viva' && esMia ? (
          <div class="fv-herr">
            <div class="fv-seg" role="radiogroup" aria-label="Pincel">
              {[['pintar', 'Pintar agua'], ['borrar', 'Borrar']].map(([id, t]) => (
                <button type="button" role="radio" aria-checked={herr === id} class={herr === id ? 'on' : ''} onClick={() => setHerr(id)}>{t}</button>
              ))}
            </div>
            <button type="button" class="btn btn-suave" disabled={!trazos} onClick={() => { pincel.current.deshacer(); aplicarCampo(); setTrazos(pincel.current.cuantos); }}><Ic n="otra" t={18} />Deshacer</button>
            <div class="fv-seg" role="radiogroup" aria-label="Rapidez del agua">
              {[['calma', 'Calma'], ['normal', 'Normal'], ['rapida', 'Rápida']].map(([id, t]) => (
                <button type="button" role="radio" aria-checked={rapidez === id} class={rapidez === id ? 'on' : ''} onClick={() => { setRapidez(id); aplicarCampo(id); }}>{t}</button>
              ))}
            </div>
            <label class="fv-chk"><input type="checkbox" checked={ver} onChange={(e) => { setVer(e.target.checked); motor.current.ver(e.target.checked); }} />Ver lo pintado</label>
          </div>
        ) : null}
        {fase === 'viva' && !esMia ? (
          <div class="fv-herr">
            <label class="fv-chk"><input type="checkbox" checked={capas} onChange={(e) => { setCapas(e.target.checked); motor.current.usarCapas(e.target.checked); }} />Nubes, pasto y rocío</label>
            <label class="fv-chk"><input type="checkbox" checked={ver} onChange={(e) => { setVer(e.target.checked); motor.current.ver(e.target.checked); }} />Ver por dónde corre el agua</label>
            <p class="fv-cred">Foto: NicolasPerrault, Wikimedia Commons (CC0)</p>
          </div>
        ) : null}
        {error && fase === 'viva' ? <p class="fv-error" role="alert">{error}</p> : null}
        {fase === 'viva' ? (
          <div class="fv-pie">
            <button type="button" class="btn btn-pri" onClick={crear}>Crear video de 5 s</button>
            <button type="button" class="btn btn-texto" onClick={volverAElegir}>Elegir otra foto</button>
          </div>
        ) : null}
      </div>

      {fase === 'listo' && video ? (
        <div class="fv-listo">
          <video src={video.url} autoplay loop muted playsInline controls class="fv-video" style={{ aspectRatio: aspecto, '--ar': ar }} />
          <p class="fv-ok"><Ic n="ok" t={18} />Tu foto viva está lista. Se repite sin cortes.</p>
          <a class="btn btn-pri" href={video.url} download={nombre()}><Ic n="descargar" t={20} />Descargar</a>
          {puedeCompartir ? (
            <button type="button" class={'btn btn-sec' + (abierta('publicar') ? '' : ' bloq')} onClick={compartir}>
              <Ic n={abierta('publicar') ? 'enlace' : 'candado'} t={18} />Compartir
            </button>
          ) : null}
          <button type="button" class="btn btn-texto" onClick={() => { setFase('viva'); animar(); }}>Seguir editando</button>
          <button type="button" class="btn btn-texto" onClick={volverAElegir}>Hacer otra</button>
        </div>
      ) : null}
    </Pantalla>
  );
}
