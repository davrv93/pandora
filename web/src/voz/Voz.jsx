// Voz de Pandora: grabar, probar efectos al instante, comparar con el original y usar la voz.
// Contrato con el shell: <Voz onListo={({ blob, preset, duracion }) => ...} modo="nube|mixto|equipo">{ranura de Mime}</Voz>
// En «mixto» y «equipo» el blob que entrega es el WAV ya renderizado aqui (local: true, original: Blob).
import { useState, useRef, useEffect, useCallback } from 'preact/hooks';
import './voz.css';
import { PRESETS, ORDEN, decodificar, renderizar, aWav, SR, pico as picoDe } from './efectos.js';
import { pedirMicro, grabadora, errorMicro, puedeGrabar } from './grabar.js';

const EFECTOS = ORDEN.filter((id) => id !== 'natural');
const fmt = (s) => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const esIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const Ico = ({ d, fill }) => (
  <svg class="vz-ico" viewBox="0 0 24 24" aria-hidden="true" fill={fill ? 'currentColor' : 'none'} stroke={fill ? 'none' : 'currentColor'} stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d={d} /></svg>
);
const D = {
  mic: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21',
  stop: 'M7 7h10v10H7z', play: 'M8 5.5v13l11-6.5z', pausa: 'M8 5h3v14H8zM13 5h3v14h-3z',
  otra: 'M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5', alerta: 'M12 3.5l9.5 16.5h-19zM12 10v4.5M12 17.2v.1',
  subir: 'M12 16V5M7.5 9.5L12 5l4.5 4.5M5 19h14',
};

export default function Voz({ onListo, modo = 'nube', maxSegundos = 60, children }) {
  const [fase, setFase] = useState('inicio'); // inicio | pidiendo | grabando | procesando | listo
  const [err, setErr] = useState(null);
  const [ms, setMs] = useState(0);
  const [orig, setOrig] = useState(null); // { blob, x, dur, silencio }
  const [preset, setPreset] = useState('natural');
  const [intensidad, setIntensidad] = useState(1);
  const [lado, setLado] = useState('original');
  const [preparando, setPreparando] = useState(false);
  const [suena, setSuena] = useState(false);
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(0);
  const [ocupado, setOcupado] = useState(false);
  const raiz = useRef(); const barras = useRef([]); const audio = useRef();
  const gr = useRef(null); const cache = useRef(new Map()); const urlOrig = useRef('');
  const abort = useRef(null); const cuenta = useRef(0);

  const limpiar = useCallback(() => {
    cache.current.forEach((v) => URL.revokeObjectURL(v.url));
    cache.current = new Map();
    if (urlOrig.current) URL.revokeObjectURL(urlOrig.current);
    urlOrig.current = '';
    if (abort.current) abort.current.abort();
  }, []);
  useEffect(() => () => { limpiar(); if (gr.current) gr.current.cancelar(); }, [limpiar]);

  const pintarNivel = useCallback((h) => {
    for (let i = 0; i < 12; i++) { const b = barras.current[i]; if (b) b.style.transform = 'scaleY(' + (0.1 + 0.9 * h[i]).toFixed(3) + ')'; }
    if (raiz.current) raiz.current.style.setProperty('--nivel', ((h[11] + h[10] + h[9]) / 3).toFixed(3));
  }, []);
  const apagarBarras = useCallback(() => pintarNivel(new Array(12).fill(0)), [pintarNivel]);

  // ---------- grabar ----------
  const empezar = async () => {
    setErr(null); setFase('pidiendo');
    let stream;
    try { stream = await pedirMicro(); } catch (e) { setErr(errorMicro(e)); setFase('inicio'); return; }
    try {
      gr.current = grabadora(stream, { max: maxSegundos, onNivel: pintarNivel, onTick: setMs });
      setMs(0); gr.current.empezar(); setFase('grabando');
      gr.current.promesa.then((r) => { if (r && gr.current) terminar(r); });
    } catch (e) { stream.getTracks().forEach((x) => x.stop()); setErr(errorMicro(e)); setFase('inicio'); }
  };
  const parar = () => { if (gr.current) gr.current.parar(); };
  const cancelar = async () => { if (gr.current) await gr.current.cancelar(); gr.current = null; apagarBarras(); setFase('inicio'); };

  const terminar = async ({ blob, pico }) => {
    gr.current = null; apagarBarras();
    await cargar(blob, pico < 0.004);
  };
  const cargar = async (blob, silencio) => {
    setFase('procesando'); setErr(null);
    try {
      const x = await decodificar(blob);
      if (!x.length) throw new Error('vacio');
      if (x.length > (maxSegundos + 1) * SR) {
        setErr({ codigo: 'largo', titulo: 'El audio es muy largo', texto: 'Pandora acepta hasta ' + fmt(maxSegundos) + ' de voz. Recórtalo y vuelve a subirlo.' });
        setFase('inicio'); return;
      }
      limpiar();
      abort.current = null;
      const url = URL.createObjectURL(aWav(x));
      urlOrig.current = url;
      setOrig({ blob, x, dur: x.length / SR, silencio: silencio || picoDe(x) < 0.004 });
      setPreset('natural'); setLado('original'); setT(0); setSuena(false);
      fuente(url, 0, false);
      setFase('listo');
    } catch (e) {
      setErr({ codigo: 'lectura', titulo: 'No pudimos leer ese audio', texto: 'Prueba con otro archivo (mp3, m4a, wav u ogg) o vuelve a grabar.' });
      setFase('inicio');
    }
  };
  const subir = (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) cargar(f, false); };

  // ---------- reproducir ----------
  const fuente = (url, desde, tocar) => {
    const a = audio.current; if (!a) return;
    a.src = url;
    const ir = () => { a.removeEventListener('loadedmetadata', ir); try { a.currentTime = Math.min(desde, a.duration || desde); } catch (_) {} setDur(a.duration || 0); if (tocar) a.play().catch(() => setSuena(false)); };
    a.addEventListener('loadedmetadata', ir);
    a.load();
  };
  const alternar = () => { const a = audio.current; if (!a) return; if (a.paused) a.play().catch(() => {}); else a.pause(); };

  const renderDe = async (id, k = intensidad) => {
    const clave = id + '|' + k;
    if (cache.current.has(clave)) return cache.current.get(clave);
    if (abort.current) abort.current.abort();
    const ac = new AbortController(); abort.current = ac;
    const y = await renderizar(orig.x, id, { intensidad: k, senal: ac.signal });
    const v = { y, url: URL.createObjectURL(aWav(y)) };
    cache.current.set(clave, v);
    return v;
  };
  const elegir = async (id, k = intensidad) => {
    if (!orig) return;
    const nro = ++cuenta.current;
    setPreset(id); setPreparando(true); setErr(null);
    const a = audio.current, quedaba = a ? a.currentTime : 0, sonaba = a && !a.paused;
    try {
      const v = await renderDe(id, k);
      if (nro !== cuenta.current) return;
      setLado('efecto');
      fuente(v.url, quedaba > 0.05 && sonaba ? quedaba : 0, true);
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      setErr({ codigo: 'efecto', titulo: 'No se pudo aplicar el efecto', texto: 'Prueba con otro o vuelve a grabar.' });
    }
    if (nro === cuenta.current) setPreparando(false);
  };
  const cambiarLado = async (nuevo) => {
    if (nuevo === lado || !orig) return;
    const a = audio.current, desde = a.currentTime, sonaba = !a.paused;
    if (nuevo === 'original') { setLado('original'); fuente(urlOrig.current, desde, sonaba); }
    else if (preset !== 'natural') { const v = await renderDe(preset); setLado('efecto'); fuente(v.url, desde, sonaba); }
  };
  const nuevaIntensidad = (k) => { setIntensidad(k); if (preset !== 'natural') elegir(preset, k); };

  const volver = () => { if (audio.current) { audio.current.pause(); audio.current.removeAttribute('src'); } limpiar(); setOrig(null); setPreset('natural'); setSuena(false); setErr(null); setFase('inicio'); };

  const usar = async () => {
    if (ocupado || !orig) return;
    setOcupado(true);
    try {
      let salida = { blob: orig.blob, preset, duracion: orig.dur };
      if (modo !== 'nube') {
        const v = preset === 'natural' ? { y: orig.x } : await renderDe(preset);
        salida = { blob: aWav(v.y), preset, duracion: v.y.length / SR, local: true, original: orig.blob };
      }
      if (intensidad !== 1) salida.intensidad = intensidad;
      if (onListo) await onListo(salida);
    } catch (e) {
      setErr({ codigo: 'usar', titulo: 'No se pudo usar la voz', texto: 'Vuelve a intentar.' });
    }
    setOcupado(false);
  };

  // ---------- vista ----------
  const grabando = fase === 'grabando';
  const p = PRESETS[preset];
  const nuevoOk = puedeGrabar();
  const estado = grabando ? 'Grabando ' + fmt(ms / 1000) : fase === 'listo' ? 'Grabación lista, ' + fmt(orig ? orig.dur : 0) : '';

  return (
    <section class="vz" ref={raiz} data-fase={fase} aria-label="Voz">
      <audio ref={audio} preload="auto" onplay={() => setSuena(true)} onpause={() => setSuena(false)} onended={() => { setSuena(false); setT(0); }}
        ontimeupdate={(e) => setT(e.target.currentTime)} onloadedmetadata={(e) => setDur(e.target.duration || 0)} />
      <div class="vz-cab">
        <div class="vz-mime">{children}</div>
        <div>
          <h1 class="vz-tit">{fase === 'listo' ? 'Elige cómo suena' : grabando ? 'Te escucho' : 'Graba tu voz'}</h1>
          <p class="vz-sub">{fase === 'listo' ? 'Toca un efecto y compáralo.' : grabando ? 'Toca otra vez para terminar.' : 'Hasta ' + fmt(maxSegundos) + '. Después eliges el efecto.'}</p>
        </div>
      </div>
      <p class="so" role="status" aria-live="polite">{estado}</p>

      {err && (
        <div class="vz-err" role="alert">
          <Ico d={D.alerta} />
          <div><strong>{err.titulo}</strong><span>{err.texto}</span></div>
        </div>
      )}

      {fase !== 'listo' && fase !== 'procesando' && (
        <div class="vz-grabar">
          <div class="vz-medidor" aria-hidden="true">
            {Array.from({ length: 12 }, (_, i) => <i key={i} ref={(el) => (barras.current[i] = el)} />)}
          </div>
          <p class={'vz-reloj' + (grabando ? ' vz-on' : '')} aria-hidden="true">
            {grabando && <span class="vz-punto" />}{fmt(ms / 1000)} / {fmt(maxSegundos)}
          </p>
          {fase === 'inicio' && !err && nuevoOk && <p class="vz-aviso">Pandora usa el micrófono solo mientras grabas. No se guarda nada hasta que tú uses la voz.</p>}
          <button type="button" class={'vz-rec' + (grabando ? ' vz-rec-on' : '')} onClick={grabando ? parar : empezar} disabled={fase === 'pidiendo' || !nuevoOk}
            aria-label={grabando ? 'Detener la grabación' : 'Grabar'}>
            <Ico d={grabando ? D.stop : D.mic} fill={grabando} />
          </button>
          <p class="vz-rec-et">{fase === 'pidiendo' ? 'Esperando permiso…' : grabando ? 'Detener' : 'Grabar'}</p>
          {grabando
            ? <button type="button" class="vz-link" onClick={cancelar}>Cancelar</button>
            : <label class="vz-link"><Ico d={D.subir} /> Subir un audio<input type="file" accept="audio/*" onChange={subir} class="so" /></label>}
        </div>
      )}

      {fase === 'procesando' && <p class="vz-espera" role="status">Preparando tu audio…</p>}

      {fase === 'listo' && orig && (
        <div class="vz-lista">
          {orig.silencio && (
            <div class="vz-err vz-aviso-caja" role="status"><Ico d={D.alerta} /><div><strong>Casi no se oyó nada</strong><span>Revisa que el micrófono no esté tapado ni silenciado, o vuelve a grabar.</span></div></div>
          )}
          <div class="vz-player">
            <button type="button" class="vz-play" onClick={alternar} aria-label={suena ? 'Pausar' : 'Escuchar'}><Ico d={suena ? D.pausa : D.play} fill /></button>
            <div class="vz-barra">
              <input type="range" min="0" max={dur || 1} step="0.01" value={Math.min(t, dur || 0)} aria-label="Posición del audio"
                onInput={(e) => { audio.current.currentTime = +e.target.value; setT(+e.target.value); }} />
              <span class="vz-t">{fmt(t)} / {fmt(dur || orig.dur)}</span>
            </div>
          </div>
          <div class="vz-ab" role="radiogroup" aria-label="Qué escuchar">
            <button type="button" role="radio" aria-checked={lado === 'original'} onClick={() => cambiarLado('original')}>Original</button>
            <button type="button" role="radio" aria-checked={lado === 'efecto'} disabled={preset === 'natural'} onClick={() => cambiarLado('efecto')}>Con efecto</button>
          </div>
          <p class="vz-et" id="vz-efectos">Efecto de voz</p>
          <div class="vz-chips" role="group" aria-labelledby="vz-efectos">
            {EFECTOS.map((id) => (
              <button type="button" key={id} class="vz-chip" aria-pressed={preset === id} onClick={() => elegir(id)}>{PRESETS[id].nombre}</button>
            ))}
          </div>
          <p class="vz-desc" aria-live="polite">{preparando ? 'Preparando el efecto…' : preset === 'natural' ? 'Estás oyendo tu voz tal como se grabó.' : p.descripcion}</p>
          <details class="vz-aj">
            <summary>Ajustes</summary>
            {p && p.tono ? (
              <label class="vz-rango">Intensidad <b>{Math.round(intensidad * 100)} %</b>
                <input type="range" min="0.5" max="1.5" step="0.1" value={intensidad} onChange={(e) => nuevaIntensidad(+e.target.value)} />
              </label>
            ) : <p class="vz-desc">{preset === 'natural' ? 'Elige un efecto para ajustarlo.' : 'Este efecto no tiene ajustes.'}</p>}
          </details>
          {esIOS() && <p class="vz-desc">¿No oyes nada? Sube el volumen del teléfono.</p>}
          <div class="vz-pie">
            <button type="button" class="vz-sec" onClick={volver}><Ico d={D.otra} /> Volver a grabar</button>
            <button type="button" class="vz-prim" onClick={usar} disabled={ocupado || preparando}>{ocupado ? 'Preparando…' : 'Usar esta voz'}</button>
          </div>
        </div>
      )}
    </section>
  );
}
