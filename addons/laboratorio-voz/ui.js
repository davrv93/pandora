/* Laboratorio de voz · lógica de la página. Funciona igual sin GSAP y con «reducir movimiento». */
(() => {
'use strict';
const $ = (id) => document.getElementById(id);
const API = location.protocol.startsWith('http') && location.port === '18820' ? '' : 'http://127.0.0.1:18820';
const gsap = window.gsap || null;
const quieto = matchMedia('(prefers-reduced-motion: reduce)');
const mueve = () => !!gsap && !quieto.matches;
if (gsap) document.documentElement.classList.add('con-gsap');

const EJEMPLOS = {
  es: {
    desc: [
      ['Narradora', 'Mujer de unos 30 años, voz cálida y serena, ritmo pausado, sonríe al hablar.'],
      ['Locutor', 'Hombre adulto, voz grave y con cuerpo, enérgico, dicción muy clara, como locutor de radio.'],
      ['Joven', 'Chica joven, voz brillante y alegre, habla rápido y con mucha energía.'],
      ['Abuelo', 'Hombre mayor, voz ronca y suave, habla despacio, con calma y cariño.'],
      ['Noticiero', 'Presentadora de noticias, tono neutro y seguro, ritmo constante, voz clara.'],
    ],
    texto: [
      ['Bienvenida', 'Hola, bienvenidos a Pandora. Hoy vamos a crear algo que se pueda escuchar.'],
      ['Anuncio', 'Este domingo abrimos un nuevo grupo.\nInscríbete en jmd-learn.online.'],
      ['Cuento', 'Había una vez una caja de porcelana que guardaba voces.\nCada vez que alguien la abría, una canción nueva salía volando.'],
    ],
  },
  en: {
    desc: [
      ['Narrator', 'A woman in her thirties with a warm, calm voice, slow pace, smiling while she speaks.'],
      ['Radio host', 'An adult man with a deep, full voice, energetic, very clear diction, like a radio host.'],
      ['Upbeat', 'A young girl with a bright, cheerful voice, speaking fast and full of energy.'],
      ['Grandpa', 'An elderly man with a soft, raspy voice, speaking slowly, calm and kind.'],
      ['Newsreader', 'A news anchor, neutral and confident tone, steady pace, clear voice.'],
    ],
    texto: [
      ['Welcome', 'Hi, welcome to Pandora. Today we are going to make something you can hear.'],
      ['Promo', 'This Sunday we open a new group.\nSign up at jmd-learn.online.'],
      ['Story', 'Once upon a time there was a porcelain box that kept voices.\nEvery time someone opened it, a new song flew out.'],
    ],
  },
};
const ESTILOS = {
  es: [['Latino', 'Habla en español latinoamericano neutro, como hablante nativo, con dicción clara.'], ['Alegre', 'Alegre y cercano, como quien da una buena noticia.'], ['Serio', 'Tono serio y seguro, ritmo pausado.'], ['Susurro', 'Habla en voz baja, casi susurrando, con calma.']],
  en: [['Native', 'Speak with a natural, native accent and clear diction.'], ['Cheerful', 'Cheerful and friendly, like sharing good news.'], ['Serious', 'Serious and confident, steady pace.'], ['Whisper', 'Speak softly, almost whispering, calm.']],
};
const FRASES = {
  es: 'Hoy quiero contarte algo sencillo: cada voz tiene su ritmo, su calor y su manera de sonreír. Esta es la mía.',
  en: 'Today I want to tell you something simple: every voice has its own rhythm, its warmth and its way of smiling. This is mine.',
};
const MODOS = ['describir', 'clonar', 'voces'];
const S = {
  modo: 'describir', idioma: 'es', voz: null, voces: [], limites: { texto: 800, descripcion: 400 },
  tamanos: {}, modelos: null, ocupado: false, historial: [], actual: null, ref: null,
};
const esMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
$('tecla').textContent = esMac ? '⌘' : 'Ctrl';

/* ── pastilla deslizante de los segmentos ── */
function pastilla(grupo, i, animar) {
  const p = grupo.querySelector('.pastilla');
  if (!p) return;
  if (gsap) {
    if (animar && mueve()) gsap.to(p, { xPercent: i * 100, duration: 0.34, ease: 'power3.out', overwrite: true });
    else gsap.set(p, { xPercent: i * 100 });
  } else p.style.setProperty('--i', i);
}

/* ── chips de ejemplo: llenan el campo y se pueden deshacer con Cmd/Ctrl+Z ── */
function llena(campo, valor) {
  const el = $(campo);
  el.focus(); el.select();
  let ok = false;
  try { ok = document.execCommand('insertText', false, valor); } catch { ok = false; }
  if (!ok || el.value !== valor) { el.value = valor; }
  el.dispatchEvent(new Event('input', { bubbles: true }));
}
function chips(contenedor, campo, lista) {
  const c = $(contenedor); c.innerHTML = '';
  for (const [rotulo, valor] of lista) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.textContent = rotulo; b.dataset.valor = valor;
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => llena(campo, valor));
    c.appendChild(b);
  }
  marcaChips(contenedor, campo);
}
function marcaChips(contenedor, campo) {
  const v = $(campo).value;
  $(contenedor).querySelectorAll('.chip').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.valor === v)));
}
function pintaChips() {
  chips('chips-desc', 'descripcion', EJEMPLOS[S.idioma].desc);
  chips('chips-texto', 'texto', EJEMPLOS[S.idioma].texto);
  chips('chips-estilo', 'estilo', ESTILOS[S.idioma]);
}

/* ── voces listas: grupo de radio con flechas ── */
function pintaVoces() {
  const c = $('voces'); c.innerHTML = '';
  if (!S.voz && S.voces.length) S.voz = S.voces[0].id;
  S.voces.forEach((v) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'voz'; b.setAttribute('role', 'radio'); b.dataset.id = v.id;
    const sel = v.id === S.voz;
    b.setAttribute('aria-checked', String(sel)); b.tabIndex = sel ? 0 : -1;
    const n = document.createElement('span'); n.className = 'nombre'; n.textContent = v.nombre;
    if (v.genero) { const gn = document.createElement('em'); gn.textContent = v.genero; n.append(gn); }
    const s = document.createElement('small'); s.textContent = v.tono || '';
    b.title = [v.nombre, v.genero, v.tono].filter(Boolean).join(' · ');
    b.append(n, s);
    b.addEventListener('click', () => eligeVoz(v.id));
    c.appendChild(b);
  });
}
function eligeVoz(id, enfocar) {
  S.voz = id;
  $('voces').querySelectorAll('.voz').forEach((b) => {
    const sel = b.dataset.id === id;
    b.setAttribute('aria-checked', String(sel)); b.tabIndex = sel ? 0 : -1;
    if (sel && enfocar) b.focus();
  });
}
$('voces').addEventListener('keydown', (e) => {
  const ids = S.voces.map((v) => v.id), i = ids.indexOf(S.voz);
  const paso = { ArrowRight: 1, ArrowDown: 3, ArrowLeft: -1, ArrowUp: -3 }[e.key];
  if (paso === undefined || i < 0) return;
  e.preventDefault();
  eligeVoz(ids[(i + paso + ids.length) % ids.length], true);
});

function cuentas() {
  for (const [campo, cuenta, max] of [['descripcion', 'cuenta-desc', S.limites.descripcion], ['texto', 'cuenta-texto', S.limites.texto]]) {
    const n = $(campo).value.length;
    $(cuenta).textContent = `${n} / ${max}`;
    $(cuenta).classList.toggle('pasado', n > max);
  }
}

/* ── modo e idioma ── */
function ponModo(m, animar) {
  const cambio = m !== S.modo;
  S.modo = m;
  const botones = [...document.querySelectorAll('[data-modo]')];
  botones.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.modo === m)));
  pastilla(document.querySelector('.modos'), MODOS.indexOf(m), animar);
  $('campo-descripcion').classList.toggle('oculto', m !== 'describir');
  $('campo-voces').classList.toggle('oculto', m !== 'voces');
  $('campo-clonar').classList.toggle('oculto', m !== 'clonar');
  disponible();
  if (animar && cambio && mueve()) {
    gsap.fromTo('#panel', { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: 0.28, ease: 'power3.out', overwrite: true, clearProps: 'transform,opacity,visibility' });
  }
}
function ponIdioma(i, animar) {
  const anterior = FRASES[S.idioma];
  S.idioma = i;
  for (const id of ['texto', 'descripcion', 'ref-texto', 'estilo']) $(id).lang = i; // la interfaz sigue en español
  document.querySelectorAll('[data-idioma]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.idioma === i)));
  pastilla(document.querySelector('.idioma'), i === 'es' ? 0 : 1, animar);
  pintaChips();
  const ref = $('ref-texto');
  if (!ref.value.trim() || ref.value === anterior || ref.value === FRASES.es || ref.value === FRASES.en) ref.value = FRASES[i];
}

function estado(txt, tono, extra) { $('estado-txt').textContent = txt; $('estado-extra').textContent = extra || ''; $('estado').dataset.tono = tono || ''; }
const atajo = $('atajo');
function aviso(txt, error) {
  const a = $('aviso');
  a.classList.toggle('error', !!(txt && error));
  if (txt === null) a.textContent = ''; else if (!txt) a.replaceChildren(atajo); else a.textContent = txt;
}

/* el modo elegido, ¿ya está en esta Mac? */
function disponible() {
  const info = S.modelos?.[S.modo];
  const bajando = !!info && !info.instalado;
  $('descarga').classList.toggle('oculto', !bajando);
  if (bajando) {
    $('descarga-txt').textContent = `Descargando en esta Mac · ${info.avance || 0}\u00a0%`;
    $('descarga-barra').style.setProperty('--avance', (info.avance || 0) / 100);
    $('ir-voces').classList.toggle('oculto', S.modo === 'voces' || !S.modelos?.voces?.instalado);
  }
  if (!S.ocupado) $('generar').disabled = bajando;
  if (bajando !== S.bajando && !S.ocupado && !$('aviso').classList.contains('error')) {
    aviso(bajando ? 'Podrás generar cuando termine la descarga.' : '');
  }
  S.bajando = bajando;
}
$('ir-voces').addEventListener('click', () => ponModo('voces', true));

async function cargaEstado() {
  try {
    const r = await fetch(API + '/api/estado', { cache: 'no-store' });
    const d = await r.json();
    const primera = !S.modelos;
    S.voces = d.voces || []; S.limites = d.limites || S.limites; S.tamanos = d.tamanos || {}; S.modelos = d.modelos || {};
    if (primera) pintaVoces();
    cuentas();
    const claves = Object.keys(S.modelos), listos = claves.filter((k) => S.modelos[k].instalado);
    for (const k of claves) {
      const b = document.querySelector(`[data-modo="${k}"]`); if (!b) continue;
      const sub = b.querySelector('small'), v = S.modelos[k];
      if (v.instalado) { b.removeAttribute('data-bajando'); sub.textContent = k === 'voces' && S.voces.length ? `${S.voces.length} voces` : sub.dataset.sub; }
      else { b.dataset.bajando = ''; sub.textContent = `descargando ${v.avance || 0}\u00a0%`; b.querySelector('.baja').style.setProperty('--avance', (v.avance || 0) / 100); }
    }
    if (primera && !S.modelos[S.modo]?.instalado) {
      const lista = MODOS.find((k) => S.modelos[k]?.instalado);
      if (lista) ponModo(lista, false);
    }
    disponible();
    if (listos.length === claves.length) estado('Listo en esta Mac', 'ok');
    else if (listos.length) estado(`${listos.length} de ${claves.length} modos listos`, 'baja', '· el resto se descarga');
    else estado('Descargando los modelos', 'baja');
    if (listos.length < claves.length) setTimeout(cargaEstado, 10000);
  } catch {
    estado('Sin conexión', 'error');
    aviso('El laboratorio no está corriendo en esta Mac. Ábrelo con iniciar.sh.', true);
    setTimeout(cargaEstado, 10000);
  }
}

/* ── espera honesta: barras que respiran y un segundero de oro ── */
const NB = 36;
const R = { tl: null, reloj: 0, t0: 0 };
(() => {
  const c = $('respira');
  for (let i = 0; i < NB; i++) {
    const b = document.createElement('i');
    const h = 0.22 + 0.5 * Math.abs(Math.sin(i * 0.55)) * (0.6 + 0.4 * Math.sin(i * 0.17));
    b.dataset.h = h.toFixed(3); b.style.transform = `scaleY(${h.toFixed(3)})`;
    c.appendChild(b);
  }
})();
function empiezaEspera(cargaModelo) {
  const a = $('audio'); a.pause();
  $('resultado').classList.remove('oculto');
  $('reproductor').setAttribute('aria-busy', 'true');
  $('respira').classList.remove('oculto');
  $('play').disabled = true; $('descargar').classList.add('oculto');
  $('onda').tabIndex = -1;
  const g = $('onda').getContext('2d'); g.clearRect(0, 0, $('onda').width, $('onda').height);
  $('dato').textContent = cargaModelo ? 'Cargando el modelo y generando. La primera vez tarda más.' : 'Generando en esta Mac';
  $('tiempo').textContent = '0 s';
  $('resultado').scrollIntoView({ block: 'nearest', behavior: quieto.matches ? 'auto' : 'smooth' });
  const barras = [...$('respira').children];
  barras.forEach((b) => b.classList.remove('ahora'));
  R.t0 = performance.now();
  let ultimo = -1;
  const tic = () => {
    const s = Math.floor((performance.now() - R.t0) / 1000);
    if (s === ultimo) return;
    ultimo = s;
    $('tiempo').textContent = `${s} s`;
    barras.forEach((b, i) => b.classList.toggle('ahora', i === s % NB));
  };
  tic();
  R.reloj = setInterval(tic, 250);
  if (mueve()) {
    R.tl = gsap.timeline();
    R.tl.from('#resultado', { autoAlpha: 0, y: 8, duration: 0.4, ease: 'power3.out', clearProps: 'transform,opacity,visibility' });
    R.tl.to(barras, {
      scaleY: (i, el) => Math.max(0.12, +el.dataset.h * 0.35), duration: 1.1, ease: 'sine.inOut',
      stagger: { each: 0.045, repeat: -1, yoyo: true }, // solo mientras se genera; se mata al terminar
    }, 0);
  }
}
function terminaEspera() {
  clearInterval(R.reloj);
  if (R.tl) { R.tl.kill(); R.tl = null; }
  const barras = [...$('respira').children];
  if (gsap) gsap.set(barras, { clearProps: 'transform' });
  barras.forEach((b) => { b.style.transform = `scaleY(${b.dataset.h})`; });
  $('respira').classList.add('oculto');
  $('reproductor').removeAttribute('aria-busy');
}

/* ── generar ── */
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
async function generar() {
  if (S.ocupado) return;
  const texto = $('texto').value.trim();
  const descripcion = $('descripcion').value.trim();
  if (!texto) { aviso('Escribe el texto que quieres oír.', true); $('texto').focus(); return; }
  if (texto.length > S.limites.texto) { aviso(`El texto pasa de ${S.limites.texto} caracteres. Acórtalo un poco.`, true); $('texto').focus(); return; }
  if (S.modelos && !S.modelos[S.modo]?.instalado) { aviso('Este modo todavía se está descargando. Mientras tanto puedes usar Voces listas.', true); return; }
  if (S.modo === 'describir') {
    if (!descripcion) { aviso('Describe cómo suena la voz, o toca un ejemplo.', true); $('descripcion').focus(); return; }
    if (descripcion.length > S.limites.descripcion) { aviso(`La descripción pasa de ${S.limites.descripcion} caracteres.`, true); $('descripcion').focus(); return; }
  }
  if (S.modo === 'clonar') {
    if (!S.ref) { aviso('Primero graba tu voz o sube un audio.', true); $('grabar').focus(); return; }
    if (!$('ref-texto').value.trim()) { aviso('Escribe lo que se dice en la grabación.', true); $('ref-texto').focus(); return; }
    if (!$('permiso').checked) { aviso('Confirma que es tu voz o que tienes permiso.', true); $('permiso').focus(); return; }
  }
  const modo = S.modo;
  S.ocupado = true;
  const btn = $('generar'); btn.disabled = true; btn.setAttribute('aria-busy', 'true'); btn.textContent = 'Generando';
  aviso(null);
  try { // el modelo se descarga de memoria tras 10 min sin uso: pregunta antes de prometer nada
    const e = await (await fetch(API + '/api/estado', { cache: 'no-store' })).json();
    if (e.modelos) S.modelos = e.modelos;
  } catch { /* sin estado fresco, se usa el último */ }
  empiezaEspera(!S.modelos?.[modo]?.cargado);
  try {
    const r = await fetch(API + '/api/generar', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        modo, texto, idioma: S.idioma,
        ...(modo === 'describir' ? { descripcion } : {}),
        ...(modo === 'voces' ? { voz: S.voz, estilo: $('estilo').value.trim() } : {}),
        ...(modo === 'clonar' ? { referencia: S.ref.b64, referencia_texto: $('ref-texto').value.trim() } : {}),
      }),
    });
    if (!r.ok) {
      const e = await r.json().catch(() => ({}));
      if (r.status === 429) throw new Error(e.error || 'Hay varios audios en cola. Espera unos segundos y vuelve a intentar.');
      throw new Error(e.error || 'No se pudo generar el audio.');
    }
    const blob = await r.blob();
    const dur = +r.headers.get('X-Duracion') || 0, seg = +r.headers.get('X-Tiempo') || 0, carga = +r.headers.get('X-Carga') || 0;
    const voz = modo === 'describir' ? 'Voz descrita' : modo === 'clonar' ? 'Tu voz' : (S.voces.find((v) => v.id === S.voz)?.nombre || S.voz);
    const item = {
      id: Date.now(), blob, url: URL.createObjectURL(blob), texto, voz, modo, idioma: S.idioma, dur, seg, carga,
      nombre: `voz-${new Date().toTimeString().slice(0, 8).replace(/:/g, '')}.wav`,
    };
    if (S.modelos?.[modo]) S.modelos[modo].cargado = true;
    S.historial.unshift(item);
    terminaEspera();
    aviso('');
    await muestra(item, true);
  } catch (e) {
    terminaEspera();
    if (S.actual) muestra(S.actual, false); else $('resultado').classList.add('oculto');
    aviso(e.message || 'No se pudo generar el audio.', true);
  } finally {
    S.ocupado = false; btn.removeAttribute('aria-busy'); btn.textContent = 'Generar audio';
    disponible();
  }
}

/* ── reproductor y forma de onda ── */
let picos = null, revelado = 1, tweenOnda = null;
async function picosDe(blob) {
  try {
    const buf = await blob.arrayBuffer();
    const ctx = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 2, 24000);
    const audio = await ctx.decodeAudioData(buf);
    const datos = audio.getChannelData(0), n = 72, paso = Math.floor(datos.length / n) || 1;
    let p = Array.from({ length: n }, (_, i) => { let m = 0; for (let j = i * paso; j < (i + 1) * paso && j < datos.length; j++) m = Math.max(m, Math.abs(datos[j])); return m; });
    const max = Math.max(...p, 0.01);
    return p.map((x) => x / max);
  } catch { return null; }
}
const MODELO = { describir: 'describir', clonar: 'clon', voces: 'voces' };
async function muestra(item, animar) {
  S.actual = item;
  $('resultado').classList.remove('oculto');
  $('respira').classList.add('oculto');
  const a = $('audio'); a.src = item.url;
  $('descargar').classList.remove('oculto');
  $('descargar').href = item.url; $('descargar').download = item.nombre;
  $('play').disabled = false;
  const coma = (x) => x.toFixed(1).replace('.', ',');  // número y unidad no se separan al partir la línea
  const carga = item.carga >= 0.5 ? ` (${coma(item.carga)}\u00a0s de espera)` : '';
  $('dato').textContent = `${coma(item.dur)}\u00a0s de audio · listo en ${coma(item.seg)}\u00a0s${carga} · ${S.tamanos[item.modo] || ''}\u00a0${MODELO[item.modo]}`.replace(/ {2,}/g, ' ');
  $('tiempo').textContent = fmt(item.dur);
  const c = $('onda'); c.tabIndex = 0; c.setAttribute('aria-valuemax', String(Math.round(item.dur)));
  picos = item.picos || (item.picos = await picosDe(item.blob));
  if (tweenOnda) tweenOnda.kill();
  if (animar && mueve()) {
    const o = { r: 0 }; revelado = 0;
    tweenOnda = gsap.to(o, { r: 1, duration: 0.9, ease: 'power3.out', onUpdate: () => { revelado = o.r; dibuja(0); } });
  } else { revelado = 1; dibuja(0); }
  pintaHistorial();
  if (animar) $('resultado').scrollIntoView({ block: 'nearest', behavior: quieto.matches ? 'auto' : 'smooth' });
  a.play().catch(() => {});
}
function dibuja(progreso) {
  const c = $('onda'), r = c.getBoundingClientRect(), dpr = devicePixelRatio || 1;
  if (!r.width) return;
  c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
  const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, r.width, r.height);
  const css = getComputedStyle(document.documentElement);
  const on = css.getPropertyValue('--violeta').trim(), off = css.getPropertyValue('--borde').trim();
  const lista = picos || Array.from({ length: 72 }, () => 0.15);
  const n = lista.length, w = r.width / n;
  lista.forEach((p, i) => {
    const crece = Math.max(0, Math.min(1, revelado * n * 1.15 - i * 1.0) );
    if (crece <= 0) return;
    const h = Math.max(3, p * (r.height - 8)) * (0.35 + 0.65 * crece);
    const hecho = i / n < progreso;
    g.fillStyle = hecho ? on : off;
    g.globalAlpha = (hecho ? 1 : 0.5) * Math.min(1, crece * 1.5);
    const x = i * w + w * 0.22, bw = Math.max(1.5, w * 0.56);
    g.beginPath();
    if (g.roundRect) g.roundRect(x, (r.height - h) / 2, bw, h, Math.min(2, bw / 2)); else g.rect(x, (r.height - h) / 2, bw, h);
    g.fill();
  });
  g.globalAlpha = 1;
}
function pintaHistorial() {
  const l = $('lista'); l.innerHTML = '';
  $('historial').classList.toggle('oculto', S.historial.length < 2);
  for (const it of S.historial.slice(0, 8)) {
    const li = document.createElement('li'); li.className = 'item';
    if (it === S.actual) li.setAttribute('aria-current', 'true');
    const b = document.createElement('button'); b.type = 'button'; b.className = 'play-chico';
    b.setAttribute('aria-label', `Escuchar: ${it.texto.slice(0, 40)}`);
    b.innerHTML = '<svg width="11" height="13" viewBox="0 0 14 16" fill="currentColor" aria-hidden="true"><path d="M2.5 1.8v12.4c0 .6.6.9 1.1.6l9.6-6.2c.5-.3.5-.9 0-1.2L3.6 1.2c-.5-.3-1.1 0-1.1.6z"/></svg>';
    b.addEventListener('click', () => muestra(it, false));
    const t = document.createElement('div'); t.className = 'txt';
    const bb = document.createElement('b'); bb.textContent = it.texto.replace(/\n/g, ' ');
    const sp = document.createElement('span'); sp.textContent = `${it.voz} · ${it.idioma === 'es' ? 'Español' : 'English'} · ${it.dur.toFixed(1).replace('.', ',')} s`;
    t.append(bb, sp);
    const a = document.createElement('a'); a.href = it.url; a.download = it.nombre; a.textContent = 'WAV';
    a.setAttribute('aria-label', 'Descargar WAV');
    li.append(b, t, a); l.appendChild(li);
  }
}

const audio = $('audio');
const progreso = () => (audio.duration ? audio.currentTime / audio.duration : 0);
audio.addEventListener('timeupdate', () => {
  if (!audio.duration) return;
  dibuja(progreso()); $('tiempo').textContent = fmt(audio.currentTime);
  $('onda').setAttribute('aria-valuenow', String(Math.round(audio.currentTime)));
  $('onda').setAttribute('aria-valuetext', `${fmt(audio.currentTime)} de ${fmt(audio.duration)}`);
});
audio.addEventListener('play', () => { $('ico-play').classList.add('oculto'); $('ico-pausa').classList.remove('oculto'); $('play').setAttribute('aria-label', 'Pausar'); });
audio.addEventListener('pause', () => { $('ico-play').classList.remove('oculto'); $('ico-pausa').classList.add('oculto'); $('play').setAttribute('aria-label', 'Reproducir'); });
audio.addEventListener('ended', () => { dibuja(1); $('tiempo').textContent = fmt(audio.duration); });
$('play').addEventListener('click', () => (audio.paused ? audio.play() : audio.pause()));
$('onda').addEventListener('click', (e) => {
  if (!audio.duration || S.ocupado) return;
  const r = e.currentTarget.getBoundingClientRect();
  audio.currentTime = ((e.clientX - r.left) / r.width) * audio.duration; audio.play();
});
$('onda').addEventListener('keydown', (e) => {
  if (!audio.duration) return;
  const d = { ArrowRight: 2, ArrowLeft: -2, ArrowUp: 2, ArrowDown: -2 }[e.key];
  if (d !== undefined) audio.currentTime = Math.max(0, Math.min(audio.duration, audio.currentTime + d));
  else if (e.key === 'Home') audio.currentTime = 0;
  else if (e.key === 'End') audio.currentTime = audio.duration;
  else if (e.key === ' ') audio.paused ? audio.play() : audio.pause();
  else return;
  e.preventDefault(); dibuja(progreso());
});
let rz = 0;
addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { if (S.actual) dibuja(progreso()); }); });

/* ── eventos ── */
document.querySelectorAll('[data-modo]').forEach((b) => b.addEventListener('click', () => ponModo(b.dataset.modo, true)));
document.querySelectorAll('[data-idioma]').forEach((b) => b.addEventListener('click', () => ponIdioma(b.dataset.idioma, true)));
for (const [campo, cont] of [['descripcion', 'chips-desc'], ['texto', 'chips-texto'], ['estilo', 'chips-estilo']]) {
  $(campo).addEventListener('input', () => { cuentas(); marcaChips(cont, campo); if ($('aviso').classList.contains('error')) { S.bajando = null; aviso(''); disponible(); } });
}
document.addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); generar(); } });
$('generar').addEventListener('click', generar);

/* ── grabación para clonar: WAV 24 kHz mono, normalizado, en el navegador ── */
async function aWav(blob) {
  const buf = await blob.arrayBuffer();
  const tmp = new (window.AudioContext || window.webkitAudioContext)();
  const dec = await tmp.decodeAudioData(buf); tmp.close();
  const sr = 24000, n = Math.ceil(dec.duration * sr);
  const off = new OfflineAudioContext(1, n, sr);
  const src = off.createBufferSource(); src.buffer = dec; src.connect(off.destination); src.start();
  const pcm = (await off.startRendering()).getChannelData(0);
  let pico = 0; for (const v of pcm) pico = Math.max(pico, Math.abs(v));
  const g = pico > 0 ? Math.min(0.9 / pico, 8) : 1;          // normaliza el volumen
  const dv = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const w = (o, t) => [...t].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); dv.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVEfmt ');
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, sr, true); dv.setUint32(28, sr * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
  w(36, 'data'); dv.setUint32(40, pcm.length * 2, true);
  pcm.forEach((v, i) => dv.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v * g)) * 0x7fff, true));
  const wav = new Blob([dv], { type: 'audio/wav' });
  const b64 = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.readAsDataURL(wav); });
  return { wav, b64, dur: dec.duration };
}
const refAudio = new Audio();
async function usaReferencia(blob) {
  try {
    const ref = await aWav(blob);
    if (ref.dur < 3 || ref.dur > 25) { aviso(`La grabación dura ${ref.dur.toFixed(1).replace('.', ',')} s. Necesito entre 3 y 25 s.`, true); return; }
    S.ref = ref;
    if (refAudio.src) URL.revokeObjectURL(refAudio.src);
    refAudio.src = URL.createObjectURL(ref.wav);
    $('escuchar-ref').classList.remove('oculto');
    $('crono').textContent = ref.dur.toFixed(1).replace('.', ',') + ' s';
    aviso('Grabación lista. Escúchala para ver que se oiga clara.');
  } catch { aviso('No pude leer ese audio. Prueba con otro.', true); }
}
$('escuchar-ref').addEventListener('click', () => (refAudio.paused ? refAudio.play() : refAudio.pause()));
refAudio.addEventListener('play', () => $('escuchar-ref').setAttribute('aria-label', 'Pausar tu grabación'));
refAudio.addEventListener('pause', () => $('escuchar-ref').setAttribute('aria-label', 'Escuchar tu grabación'));

const G = { rec: null, t0: 0, raf: 0, stream: null };
async function grabar() {
  if (G.rec) { G.rec.stop(); return; }
  refAudio.pause();
  try {
    G.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } });
  } catch { aviso('No tengo permiso para usar el micrófono.', true); return; }
  const partes = [];
  G.rec = new MediaRecorder(G.stream);
  G.rec.ondataavailable = (e) => e.data.size && partes.push(e.data);
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const an = ctx.createAnalyser(); an.fftSize = 512; ctx.createMediaStreamSource(G.stream).connect(an);
  const datos = new Uint8Array(an.fftSize);
  G.rec.onstop = async () => {
    cancelAnimationFrame(G.raf); ctx.close(); G.stream.getTracks().forEach((t) => t.stop());
    G.rec = null; $('grabar').dataset.grabando = 'false'; $('grabadora').dataset.grabando = 'false'; $('grabar-txt').textContent = 'Volver a grabar'; $('nivel').style.transform = 'scaleX(0)';
    await usaReferencia(new Blob(partes, { type: partes[0]?.type || 'audio/webm' }));
  };
  G.rec.start(); G.t0 = performance.now();
  $('grabar').dataset.grabando = 'true'; $('grabadora').dataset.grabando = 'true'; $('grabar-txt').textContent = 'Detener'; aviso('Grabando. Lee la frase con calma y pulsa Detener.');
  const tick = () => {
    const s = (performance.now() - G.t0) / 1000;
    $('crono').textContent = s.toFixed(1).replace('.', ',') + ' / 20 s';
    an.getByteTimeDomainData(datos); let m = 0; for (const v of datos) m = Math.max(m, Math.abs(v - 128));
    $('nivel').style.transform = `scaleX(${Math.min(1, m / 128 * 1.6)})`;
    if (s >= 20) { G.rec.stop(); return; }
    G.raf = requestAnimationFrame(tick);
  };
  tick();
}
$('grabar').addEventListener('click', grabar);
$('subir-btn').addEventListener('click', () => $('subir').click());
$('subir').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) usaReferencia(f); e.target.value = ''; });

/* ── arranque ── */
ponIdioma('es', false); ponModo('describir', false); cuentas(); aviso('');
if (mueve()) gsap.from('.cabecera, .tarjeta', { autoAlpha: 0, y: 12, duration: 0.6, ease: 'power3.out', stagger: 0.06, clearProps: 'transform,opacity,visibility' });
cargaEstado();
})();
