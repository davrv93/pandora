/* Laboratorio de voz · lógica de la página. Funciona igual sin GSAP y con «reducir movimiento». */
(() => {
'use strict';
const $ = (id) => document.getElementById(id);
const API = location.protocol.startsWith('http') ? '' : 'http://127.0.0.1:18820';   // la app de escritorio usa otro puerto
const gsap = window.gsap || null;
const quieto = matchMedia('(prefers-reduced-motion: reduce)');
const mueve = () => !!gsap && !quieto.matches;
if (gsap) document.documentElement.classList.add('con-gsap');

const SR = 24000;            // todo se arma a 24 kHz mono
const INTRO_VOZ = 1.6;       // la voz entra sobre la cola del arpa
const MAX_ESCENAS = 12;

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
/* Frase para leer en cada ánimo: el modelo copia la entonación de la toma. */
const ANIMOS = ['Neutra', 'Alegre', 'Seria', 'Susurro'];
const FRASES = {
  es: {
    Neutra: 'Hoy quiero contarte algo sencillo: cada voz tiene su ritmo, su calor y su manera de sonreír. Esta es la mía.',
    Alegre: 'Qué buena noticia: por fin abrimos el nuevo grupo y ya quiero contarte todo lo que vamos a hacer juntos.',
    Seria: 'Antes de empezar, te pido un momento de atención. Lo que voy a explicarte es importante y conviene hacerlo con calma.',
    Susurro: 'Acércate un poco, que te cuento un secreto: las mejores ideas llegan cuando todo está en silencio.',
  },
  en: {
    Neutra: 'Today I want to tell you something simple: every voice has its own rhythm, its warmth and its way of smiling. This is mine.',
    Alegre: 'What great news: we are finally opening the new group, and I cannot wait to tell you everything we will do together.',
    Seria: 'Before we begin, I need a moment of your attention. What I am about to explain matters, and it is worth taking slowly.',
    Susurro: 'Come a little closer, I will tell you a secret: the best ideas arrive when everything is quiet.',
  },
};
const MODOS = ['describir', 'clonar', 'voces', 'cantar'];
const MODELO = { describir: 'describir', clonar: 'clon', voces: 'voces', cantar: 'Seed-VC' };
const S = {
  modo: 'describir', idioma: 'es', idiomaElegido: false, voz: null, voces: [], limites: { texto: 800, descripcion: 400 },
  tamanos: {}, modelos: null, ocupado: false, historial: [], actual: null, nid: 1,
  vista: 'una', escenas: [], enCurso: null, tomas: [], tomaSel: null, animo: 'Neutra',
  intro: false, introDur: 2.6, arpa: null, una: null, mezcla: null, paraEn: null, caidaDesde: 0,
  canto: { cancion: null, musica: null, muestra: null, base: 0, fino: 0, mezcla: 'solo', tramos: [], pasos: 30, id: null, ajeno: false },
};
const esMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
$('tecla').textContent = esMac ? '⌘' : 'Ctrl';

/* ── utilidades ── */
const coma = (x) => (+x).toFixed(1).replace('.', ',');
const segs = (x) => `${coma(x)} s`;
const fmt = (s) => { s = Math.max(0, s || 0); return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const limita = (x, a, b) => Math.min(b, Math.max(a, x));
const redondea = (x, d) => Math.round(x * 10 ** d) / 10 ** d;
function el(tag, cls, txt) { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }
const SVG = {
  play: '<svg width="11" height="13" viewBox="0 0 14 16" fill="currentColor" aria-hidden="true"><path d="M2.5 1.8v12.4c0 .6.6.9 1.1.6l9.6-6.2c.5-.3.5-.9 0-1.2L3.6 1.2c-.5-.3-1.1 0-1.1.6z"/></svg>',
  regen: '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.6-3.7M13.2 2.6v3.1h-3.1"/></svg>',
  subir: '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10l4-4 4 4"/></svg>',
  bajar: '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>',
  quitar: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/></svg>',
  menos: '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3.5 8h9"/></svg>',
  mas: '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3.5 8h9M8 3.5v9"/></svg>',
};
function icono(svg, etiqueta, fn, apagado, cls) {
  const b = el('button', 'icono' + (cls ? ' ' + cls : ''));
  b.type = 'button'; b.innerHTML = svg; b.setAttribute('aria-label', etiqueta); b.title = etiqueta; b.disabled = !!apagado;
  b.addEventListener('click', fn);
  return b;
}
class Aviso extends Error {}
const msg = (e) => (e instanceof Aviso ? e.message : 'No se pudo generar el audio. Vuelve a intentar.');

/* ── aviso y estado ── */
const atajo = $('atajo'), atajoVerbo = $('atajo-verbo'); // el aviso los saca del DOM: se guardan aquí
function aviso(txt, error, etiqueta) {
  const a = $('aviso');
  a.classList.toggle('error', !!(txt && error));
  a.dataset.red = etiqueta === 'red' ? '1' : '';
  if (txt === null) a.textContent = ''; else if (!txt) a.replaceChildren(atajo); else a.textContent = txt;
}
function quitaAvisoRed() { if ($('aviso').dataset.red) aviso(S.ocupado ? null : ''); }
function estado(txt, tono, extra) { $('estado-txt').textContent = txt; $('estado-extra').textContent = extra || ''; $('estado').dataset.tono = tono || ''; }

/* ── red: si el laboratorio se reinicia, se reintenta en silencio hasta 30 s ── */
async function pide(url, opts = {}, alReconectar) {
  const t0 = performance.now();
  for (;;) {
    try { return await fetch(API + url, opts); } catch {
      if (performance.now() - t0 > 30000) throw new Aviso('No pude conectar con el laboratorio. Revisa que siga abierto en esta Mac y vuelve a intentar.');
      if (alReconectar) alReconectar();
      await espera(2000);
    }
  }
}
function reconectando() { aviso('Reconectando con el laboratorio…', false, 'red'); cargaEstado(); }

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
  const n = $(campo);
  n.focus(); n.select();
  let ok = false;
  try { ok = document.execCommand('insertText', false, valor); } catch { ok = false; }
  if (!ok || n.value !== valor) n.value = valor;
  n.dispatchEvent(new Event('input', { bubbles: true }));
}
function chips(contenedor, campo, lista) {
  const c = $(contenedor); c.innerHTML = '';
  for (const [rotulo, valor] of lista) {
    const b = el('button', 'chip', rotulo);
    b.type = 'button'; b.dataset.valor = valor; b.setAttribute('aria-pressed', 'false');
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
    const b = el('button', 'voz');
    b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.id = v.id;
    const sel = v.id === S.voz;
    b.setAttribute('aria-checked', String(sel)); b.tabIndex = sel ? 0 : -1;
    const n = el('span', 'nombre', v.nombre);
    if (v.genero) n.append(el('em', '', v.genero));
    b.title = [v.nombre, v.genero, v.tono].filter(Boolean).join(' · ');
    b.append(n, el('small', '', v.tono || ''));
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
  refrescaEstados();
}
$('voces').addEventListener('keydown', (e) => {
  const ids = S.voces.map((v) => v.id), i = ids.indexOf(S.voz);
  const paso = { ArrowRight: 1, ArrowDown: 3, ArrowLeft: -1, ArrowUp: -3 }[e.key];
  if (paso === undefined || i < 0) return;
  e.preventDefault();
  eligeVoz(ids[(i + paso + ids.length) % ids.length], true);
});
const nombreVoz = () => (S.modo === 'describir' ? 'Voz descrita' : S.modo === 'clonar' ? 'Tu voz' : (S.voces.find((v) => v.id === S.voz)?.nombre || S.voz));

function cuentas() {
  for (const [campo, cuenta, max] of [['descripcion', 'cuenta-desc', S.limites.descripcion], ['texto', 'cuenta-texto', S.limites.texto]]) {
    const n = $(campo).value.length;
    $(cuenta).textContent = `${n} / ${max}`;
    $(cuenta).classList.toggle('pasado', n > max);
  }
}

/* ── modo, idioma y vista ── */
function ponModo(m, animar) {
  const cambio = m !== S.modo;
  S.modo = m;
  document.querySelectorAll('[data-modo]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.modo === m)));
  pastilla(document.querySelector('.modos'), MODOS.indexOf(m), animar);
  $('campo-descripcion').classList.toggle('oculto', m !== 'describir');
  $('campo-voces').classList.toggle('oculto', m !== 'voces');
  $('campo-clonar').classList.toggle('oculto', m !== 'clonar');
  $('campo-cantar').classList.toggle('oculto', m !== 'cantar');
  if (S.vista === 'una') $('rotulo-texto').textContent = rotuloTexto();
  $('campo-texto').classList.toggle('oculto', m === 'cantar');
  document.querySelector('.intro-caja').classList.toggle('oculto', m === 'cantar');
  atajoVerbo.textContent = m === 'cantar' ? 'convierte' : 'genera';
  if (!S.ocupado) $('generar').textContent = textoBoton();
  if (m === 'cantar') requestAnimationFrame(dibujaCancion);
  disponible();
  if (cambio && S.vista === 'escenas' && m !== 'cantar') pintaEscenas();
  if (animar && cambio && mueve()) {
    gsap.fromTo('#panel', { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: 0.28, ease: 'power3.out', overwrite: true, clearProps: 'transform,opacity,visibility' });
  }
}
const esFraseConocida = (t) => Object.values(FRASES).some((f) => Object.values(f).includes(t));
function ponIdioma(i, animar) {
  S.idioma = i;
  document.querySelectorAll('[data-idioma]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.idioma === i)));
  pastilla(document.querySelector('.idioma'), i === 'es' ? 0 : 1, animar);
  pintaChips();
  const ref = $('ref-texto');
  if (!ref.value.trim() || esFraseConocida(ref.value)) ref.value = FRASES[i][ANIMOS.includes(S.animo) ? S.animo : 'Neutra'];
  pintaFrase();
  for (const n of document.querySelectorAll('#texto, #descripcion, #ref-texto, #estilo, .escena textarea')) n.lang = i; // la interfaz sigue en español
  refrescaEstados();
}
const rotuloTexto = () => (S.modo === 'clonar' ? 'Qué quieres que diga' : 'Texto');
function ponVista(v, animar) {
  if (v === S.vista) return;
  S.vista = v;
  document.querySelectorAll('[data-vista]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.vista === v)));
  pastilla(document.querySelector('.vista'), v === 'una' ? 0 : 1, animar);
  $('vista-una').classList.toggle('oculto', v !== 'una');
  $('vista-escenas').classList.toggle('oculto', v !== 'escenas');
  const r = $('rotulo-texto');
  if (v === 'escenas') {
    r.textContent = 'Escenas'; r.removeAttribute('for');
    if (!S.escenas.length) {
      const partes = $('texto').value.split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean);
      S.escenas = (partes.length ? partes.slice(0, MAX_ESCENAS) : ['']).map(nuevaEscena);
    }
    pintaEscenas();
  } else { r.textContent = rotuloTexto(); r.setAttribute('for', 'texto'); }
  revisaIdioma();
  if (animar && mueve()) gsap.fromTo(v === 'una' ? '#vista-una' : '#vista-escenas', { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: 0.28, ease: 'power3.out', clearProps: 'transform,opacity,visibility' });
}

/* el idioma sigue al texto mientras la persona no lo elija; si lo eligió, solo avisa */
function idiomaDe(t) {
  const s = ' ' + t.toLowerCase().replace(/[^a-záéíóúüñ¿¡' ]+/g, ' ').replace(/\s+/g, ' ') + ' ';
  if (s.trim().split(' ').length < 4) return null;
  let es = (s.match(/[áéíóúñ¿¡]/g) || []).length * 2, en = 0;
  for (const w of ['el', 'la', 'de', 'que', 'y', 'en', 'los', 'las', 'por', 'con', 'para', 'una', 'es', 'un', 'se', 'del', 'mi', 'tu', 'su', 'hoy', 'este', 'esta', 'muy']) es += s.split(` ${w} `).length - 1;
  for (const w of ['the', 'and', 'is', 'are', 'you', 'to', 'of', 'this', 'that', 'with', 'for', 'it', 'we', 'i', 'my', 'your', 'was', 'have', 'be', 'on', 'our', 'will']) en += s.split(` ${w} `).length - 1;
  if (es >= 2 && es > en * 1.5) return 'es';
  if (en >= 2 && en > es * 1.5) return 'en';
  return null;
}
const textoActual = () => (S.vista === 'una' ? $('texto').value : S.escenas.map((e) => e.texto).join('\n'));
let tIdioma = 0;
function revisaIdioma() {
  clearTimeout(tIdioma);
  tIdioma = setTimeout(() => {
    const det = idiomaDe(textoActual()), n = $('nota-idioma');
    if (!det || det === S.idioma) { n.classList.add('oculto'); return; }
    if (!S.idiomaElegido) { ponIdioma(det, true); n.classList.add('oculto'); return; }
    $('nota-idioma-txt').textContent = det === 'en' ? 'Este texto parece estar en inglés.' : 'Este texto parece estar en español.';
    $('cambiar-idioma').textContent = det === 'en' ? 'Cambiar a English' : 'Cambiar a Español';
    $('cambiar-idioma').dataset.idioma = det;
    n.classList.remove('oculto');
  }, 400);
}
$('cambiar-idioma').addEventListener('click', (e) => { S.idiomaElegido = true; ponIdioma(e.currentTarget.dataset.idioma, true); $('nota-idioma').classList.add('oculto'); });

/* el modo elegido, ¿ya está en esta Mac? */
function disponible() {
  const info = S.modelos?.[S.modo];
  const bajando = !!info && !info.instalado;
  $('descarga').classList.toggle('oculto', !bajando);
  if (bajando) {
    $('descarga-txt').textContent = `${S.modo === 'cantar' ? 'Descargando el modo Cantar (~2,5 GB)' : 'Descargando en esta Mac'} · ${info.avance || 0} %`;
    $('descarga-barra').style.setProperty('--avance', (info.avance || 0) / 100);
    $('ir-voces').classList.toggle('oculto', S.modo === 'voces' || !S.modelos?.voces?.instalado);
  }
  if (!S.ocupado) $('generar').disabled = bajando || (S.modo === 'cantar' && S.canto.ajeno);
  if (bajando !== S.bajando && !S.ocupado && !$('aviso').classList.contains('error')) {
    aviso(bajando ? 'Podrás generar cuando termine la descarga.' : '');
  }
  S.bajando = bajando;
}
$('ir-voces').addEventListener('click', () => ponModo('voces', true));

let tEstado = 0;
async function cargaEstado() {
  clearTimeout(tEstado);
  try {
    const r = await fetch(API + '/api/estado', { cache: 'no-store' });
    const d = await r.json();
    const primera = !S.modelos;
    S.caidaDesde = 0;
    S.voces = d.voces || []; S.limites = d.limites || S.limites; S.tamanos = d.tamanos || {}; S.modelos = d.modelos || {};
    // La app de escritorio no trae el modo Cantar: se oculta la pestaña.
    const sinCantar = !d.cantar || d.cantar.disponible === false;
    const tabCantar = document.querySelector('[data-modo="cantar"]');
    if (tabCantar) tabCantar.hidden = sinCantar;
    if (sinCantar && S.modo === 'cantar') ponModo('describir', false);
    if (d.cantar && !sinCantar) {
      S.modelos.cantar = { instalado: !!d.cantar.instalado, avance: d.cantar.avance || 0, cargado: false };
      pintaModelosCanto(d.cantar.modelos || []);
      const antes = S.canto.ajeno;
      S.canto.ajeno = !!d.cantar.trabajando && !S.canto.id;
      if (S.canto.ajeno && S.modo === 'cantar' && !S.ocupado) aviso('Ya hay una canción en proceso en esta Mac. Espera a que termine.');
      else if (antes && !S.canto.ajeno && !S.ocupado) aviso('');
    }
    if (primera) pintaVoces();
    cuentas();
    const claves = Object.keys(S.modelos), listos = claves.filter((k) => S.modelos[k].instalado);
    for (const k of claves) {
      const b = document.querySelector(`[data-modo="${k}"]`); if (!b) continue;
      const sub = b.querySelector('small'), v = S.modelos[k];
      if (v.instalado) { b.removeAttribute('data-bajando'); sub.textContent = k === 'voces' && S.voces.length ? `${S.voces.length} voces` : sub.dataset.sub; }
      else { b.dataset.bajando = ''; sub.replaceChildren(el('span', 'largo', 'descargando '), `${v.avance || 0} %`); b.querySelector('.baja').style.setProperty('--avance', (v.avance || 0) / 100); }
    }
    if (primera && !S.modelos[S.modo]?.instalado) {
      const lista = MODOS.find((k) => S.modelos[k]?.instalado);
      if (lista) ponModo(lista, false);
    }
    if ($('aviso').dataset.red && !S.ocupado) aviso('');
    disponible();
    if (listos.length === claves.length) estado('Listo en esta Mac', 'ok');
    else if (listos.length) estado(`${listos.length} de ${claves.length} modos listos`, 'baja', '· el resto se descarga');
    else estado('Descargando los modelos', 'baja');
    if (listos.length < claves.length || S.canto.ajeno) tEstado = setTimeout(cargaEstado, S.canto.ajeno ? 5000 : 10000);
  } catch {
    if (!S.caidaDesde) S.caidaDesde = performance.now();
    const larga = performance.now() - S.caidaDesde > 30000;
    estado(larga ? 'Sin conexión con el laboratorio' : 'Reconectando con el laboratorio…', larga ? 'error' : 'baja');
    if (larga && !S.ocupado) aviso('El laboratorio no responde. Ciérralo y vuelve a abrirlo.', true, 'red');
    tEstado = setTimeout(cargaEstado, larga ? 5000 : 2000);
  }
}
async function refrescaCargado() {
  try { const e = await (await fetch(API + '/api/estado', { cache: 'no-store' })).json(); if (e.modelos) S.modelos = e.modelos; } catch { /* se usa el último estado */ }
}
const marcaCargado = (m) => { if (S.modelos?.[m]) S.modelos[m].cargado = true; };

/* ── tomas para clonar: varias, cada una con su ánimo y su texto ── */
function pintaAnimos() {
  const c = $('animos'), otro = $('animo-otro');
  c.querySelectorAll('.chip').forEach((b) => b.remove());
  for (const a of ANIMOS) {
    const b = el('button', 'chip', a);
    b.type = 'button'; b.setAttribute('aria-pressed', String(S.animo === a));
    b.addEventListener('click', () => eligeAnimo(a));
    c.insertBefore(b, otro);
  }
}
function eligeAnimo(a) {
  S.animo = a; $('animo-otro').value = ANIMOS.includes(a) ? '' : a;
  pintaAnimos();
  const ref = $('ref-texto');
  if (FRASES[S.idioma][a] && (!ref.value.trim() || esFraseConocida(ref.value))) ref.value = FRASES[S.idioma][a];
  pintaFrase();
}
function pintaFrase() { $('frase').textContent = $('ref-texto').value.trim() || 'Escribe una frase para leer.'; }
$('ref-texto').addEventListener('input', pintaFrase);
$('cambiar-frase').addEventListener('click', () => {
  const ta = $('ref-texto'), abre = ta.classList.contains('oculto');
  ta.classList.toggle('oculto', !abre); $('frase').classList.toggle('oculto', abre);
  $('cambiar-frase').textContent = abre ? 'Listo' : 'Cambiar frase';
  $('cambiar-frase').setAttribute('aria-expanded', String(abre));
  if (abre) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } else pintaFrase();
});
$('animo-otro').addEventListener('input', (e) => { S.animo = e.target.value.trim() || 'Neutra'; pintaAnimos(); });

const tomaSel = () => S.tomas.find((t) => t.id === S.tomaSel) || S.tomas[0] || null;
const tomaDe = (e) => S.tomas.find((t) => t.id === e.toma) || tomaSel();
function pintaTomas() {
  const ul = $('tomas'); ul.innerHTML = '';
  $('bloque-tomas').classList.toggle('oculto', !S.tomas.length);
  S.tomas.forEach((t, i) => {
    const li = el('li', 'toma');
    if (t.id === tomaSel()?.id && S.tomas.length > 1) li.setAttribute('aria-current', 'true');
    const play = el('button', 'escuchar'); play.type = 'button'; play.innerHTML = SVG.play;
    play.setAttribute('aria-label', `Escuchar la toma ${i + 1}`);
    play.addEventListener('click', () => toca(t.url, `toma-${t.id}`));
    const animo = el('input', 'animo-in'); animo.type = 'text'; animo.value = t.animo; animo.setAttribute('list', 'lista-animos');
    animo.setAttribute('aria-label', `Ánimo de la toma ${i + 1}`); animo.maxLength = 24;
    animo.addEventListener('input', () => { t.animo = animo.value.trim() || 'Neutra'; if (S.vista === 'escenas') pintaEscenas(); });
    const dur = el('span', 'dur', segs(t.dur));
    li.append(play, animo, dur);
    if (S.tomas.length > 1) {
      const usar = el('button', 'usar', t.id === tomaSel()?.id ? 'En uso' : 'Usar');
      usar.type = 'button'; usar.setAttribute('aria-pressed', String(t.id === tomaSel()?.id));
      usar.title = 'Toma para «Una toma» y para escenas nuevas';
      usar.addEventListener('click', () => { S.tomaSel = t.id; pintaTomas(); refrescaEstados(); });
      li.append(usar);
    }
    li.append(icono(SVG.quitar, `Quitar la toma ${i + 1}`, () => quitaToma(t), false, 'quitar'));
    const texto = el('textarea', 'toma-texto'); texto.rows = 1; texto.value = t.texto; texto.lang = S.idioma;
    texto.placeholder = 'Lo que se oye en la toma, palabra por palabra';
    texto.setAttribute('aria-label', `Lo que se dice en la toma ${i + 1}`);
    texto.addEventListener('input', () => { t.texto = texto.value; refrescaEstados(); });
    li.append(texto);
    if (t.fuente) li.append(filaTramo(t, i));
    if (t.preparando) li.dataset.preparando = '';
    ul.appendChild(li);
  });
}
function quitaToma(t) {
  S.tomas = S.tomas.filter((x) => x !== t);
  URL.revokeObjectURL(t.url);
  if (S.tomaSel === t.id) S.tomaSel = S.tomas[0]?.id ?? null;
  for (const e of S.escenas) if (e.toma === t.id) e.toma = null;
  pintaTomas();
  if (S.vista === 'escenas') pintaEscenas();
}

/* ── escenas ── */
function nuevaEscena(texto = '') {
  const prev = S.escenas[S.escenas.length - 1];
  return { id: S.nid++, texto, estilo: '', toma: prev?.toma ?? null, velocidad: 1, tono: 0, pausa: prev ? prev.pausa : 0.4, objetivo: null, audio: null, estado: '', error: '' };
}
function firmaEscena(e) { // todo lo que cambia el audio de la escena (la pausa no: se aplica al armar)
  const base = S.modo === 'voces' ? [S.voz, $('estilo').value.trim()] : S.modo === 'describir' ? [$('descripcion').value.trim()] : [tomaDe(e)?.id, tomaDe(e)?.texto];
  return JSON.stringify([S.modo, S.idioma, e.texto.trim(), e.estilo.trim(), base, e.velocidad, e.tono, e.objetivo]);
}
const durEst = (e) => e.objetivo || Math.max(1, e.texto.trim().length / 14) / e.velocidad;
const durDe = (e) => (e.audio ? e.audio.dur : durEst(e));

function paso(etiqueta, valor, cambia, { apagado, editable } = {}) {
  const caja = el('div', 'ajuste');
  caja.append(el('span', '', etiqueta));
  const g = el('div', 'paso'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', etiqueta);
  const menos = el('button'); menos.type = 'button'; menos.innerHTML = SVG.menos; menos.setAttribute('aria-label', `${etiqueta}: menos`);
  const mas = el('button'); mas.type = 'button'; mas.innerHTML = SVG.mas; mas.setAttribute('aria-label', `${etiqueta}: más`);
  let vista;
  if (editable) {
    vista = el('input'); vista.type = 'text'; vista.inputMode = 'decimal'; vista.placeholder = 'auto'; vista.setAttribute('aria-label', `${etiqueta} en segundos`);
    vista.addEventListener('change', () => editable(vista.value));
    vista.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); vista.blur(); } });
  } else { vista = el('output'); vista.setAttribute('aria-live', 'polite'); }
  const refresca = () => {
    const v = valor();
    if (editable) { if (document.activeElement !== vista) vista.value = v; } else vista.textContent = v;
    const off = apagado?.();
    menos.disabled = mas.disabled = !!off;
    g.toggleAttribute('data-apagado', !!off);
  };
  menos.addEventListener('click', () => cambia(-1));
  mas.addEventListener('click', () => cambia(1));
  g.append(menos, vista, mas); caja.append(g);
  refresca();
  return { caja, refresca };
}
function tarjetaEscena(e, i) {
  const n = S.escenas.length;
  const li = el('li', 'escena'); li.dataset.id = e.id; li.setAttribute('aria-label', `Escena ${i + 1}`);
  if (e.estado) li.dataset.estado = e.estado;
  const cab = el('div', 'escena-cabeza');
  const num = el('span', 'escena-num', String(i + 1)); num.setAttribute('aria-hidden', 'true');
  const dur = el('span', 'escena-dur'); dur.id = `dur-${e.id}`;
  cab.append(num, dur,
    icono(SVG.regen, `Generar de nuevo la escena ${i + 1}`, () => generaSola(e), S.ocupado, 'regen'),
    icono(SVG.subir, `Subir la escena ${i + 1}`, () => cambiaOrden(i, -1), i === 0 || S.ocupado),
    icono(SVG.bajar, `Bajar la escena ${i + 1}`, () => cambiaOrden(i, 1), i === n - 1 || S.ocupado),
    icono(SVG.quitar, `Quitar la escena ${i + 1}`, () => quitaEscena(i), n === 1 || S.ocupado));
  const ta = el('textarea'); ta.rows = 2; ta.value = e.texto; ta.lang = S.idioma; ta.maxLength = S.limites.texto;
  ta.placeholder = i === 0 ? 'Lo que dice esta escena' : 'Lo que dice la escena siguiente';
  ta.setAttribute('aria-label', `Texto de la escena ${i + 1}`);
  ta.addEventListener('input', () => { e.texto = ta.value; estadoEscena(e); pintaLinea(); revisaIdioma(); });
  li.append(cab, ta);
  if (S.modo === 'clonar') {
    const sel = el('select'); sel.setAttribute('aria-label', `Toma de voz para la escena ${i + 1}`);
    if (!S.tomas.length) { const o = el('option', '', 'Graba o sube una toma arriba'); o.disabled = true; o.selected = true; sel.append(o); sel.disabled = true; }
    for (const t of S.tomas) { const o = el('option', '', `Toma ${S.tomas.indexOf(t) + 1} · ${t.animo} · ${segs(t.dur)}`); o.value = t.id; o.selected = t.id === tomaDe(e)?.id; sel.append(o); }
    sel.addEventListener('change', () => { e.toma = +sel.value; estadoEscena(e); });
    li.append(sel);
  } else {
    const inp = el('input'); inp.type = 'text'; inp.value = e.estilo; inp.autocomplete = 'off'; inp.maxLength = 200;
    inp.placeholder = S.modo === 'voces' ? 'Estilo de esta escena, opcional' : 'Matiz para esta escena, opcional: más alegre, susurrando';
    inp.setAttribute('aria-label', `${S.modo === 'voces' ? 'Estilo' : 'Matiz'} de la escena ${i + 1}`);
    inp.addEventListener('input', () => { e.estilo = inp.value; estadoEscena(e); });
    li.append(inp);
  }
  const ajustes = el('div', 'ajustes');
  const ps = [];
  const cambio = (fn) => (d) => { fn(d); ps.forEach((p) => p.refresca()); estadoEscena(e); pintaLinea(); programaMezcla(); };
  ps.push(paso('Velocidad', () => (e.objetivo ? 'auto' : `${e.velocidad.toFixed(2).replace('.', ',')}×`),
    cambio((d) => { e.velocidad = limita(redondea(e.velocidad + d * 0.05, 2), 0.7, 1.4); }), { apagado: () => !!e.objetivo }));
  ps.push(paso('Tono', () => (e.tono > 0 ? `+${e.tono}` : e.tono < 0 ? `−${-e.tono}` : '0'),
    cambio((d) => { e.tono = limita(e.tono + d, -4, 4); })));
  ps.push(paso('Pausa después', () => segs(e.pausa), cambio((d) => { e.pausa = limita(redondea(e.pausa + d * 0.1, 1), 0, 2); })));
  const durP = paso('Duración', () => (e.objetivo ? coma(e.objetivo) : ''),
    cambio((d) => { const base = e.objetivo ?? redondea(durDe(e), 1); e.objetivo = limita(redondea(base + d * 0.2, 1), 0.5, 60); }),
    { editable: (v) => { const x = parseFloat(String(v).replace(',', '.')); e.objetivo = Number.isFinite(x) && x > 0 ? limita(redondea(x, 1), 0.5, 60) : null; ps.forEach((p) => p.refresca()); estadoEscena(e); pintaLinea(); } });
  ps.push(durP);
  ps.forEach((p) => ajustes.append(p.caja));
  ajustes.lastChild.title = 'Segundos que debe durar la escena. Se ajusta entre 0,7× y 1,4×. Vacío: automático.';
  li.append(ajustes);
  return li;
}
function estadoEscena(e) {
  const d = $(`dur-${e.id}`), li = d?.closest('.escena');
  if (!d) return;
  if (e.estado) li.dataset.estado = e.estado; else li.removeAttribute('data-estado');
  d.removeAttribute('data-real'); d.title = '';
  if (e.estado === 'generando') d.textContent = `Generando${e.seg ? ' · ' + e.seg + ' s' : ''}`;
  else if (e.estado === 'error') { d.textContent = `No salió: ${e.error}`; d.title = e.error; }
  else if (e.audio) {
    d.dataset.real = ''; d.textContent = segs(e.audio.dur);
    if (e.audio.firma !== firmaEscena(e)) d.append(el('span', 'cambio', ' · cambió, vuelve a generar'));
    else if (e.objetivo && Math.abs(e.audio.dur - e.objetivo) > 0.15) d.append(el('span', 'tope', ` · pediste ${segs(e.objetivo)}, el ajuste llega hasta ${e.audio.dur < e.objetivo ? '0,7×' : '1,4×'}`));
  } else d.textContent = e.texto.trim() ? `≈ ${segs(durEst(e))}` : 'Sin texto';
}
function refrescaEstados() { if (S.vista === 'escenas') { S.escenas.forEach(estadoEscena); pintaLinea(); } }
function pintaEscenas(nuevaId) {
  const ol = $('escenas'); ol.innerHTML = '';
  S.escenas.forEach((e, i) => ol.appendChild(tarjetaEscena(e, i)));
  S.escenas.forEach(estadoEscena);
  $('cuenta-escenas').textContent = `${S.escenas.length} de ${MAX_ESCENAS}`;
  $('anadir-escena').disabled = S.escenas.length >= MAX_ESCENAS || S.ocupado;
  pintaLinea();
  if (nuevaId) {
    const li = ol.querySelector(`[data-id="${nuevaId}"]`);
    li?.querySelector('textarea')?.focus();
    if (li && mueve()) gsap.from(li, { autoAlpha: 0, y: 8, duration: 0.32, ease: 'power3.out', clearProps: 'transform,opacity,visibility' });
  }
}
function cambiaOrden(i, d) {
  const j = i + d; if (j < 0 || j >= S.escenas.length) return;
  [S.escenas[i], S.escenas[j]] = [S.escenas[j], S.escenas[i]];
  pintaEscenas();
  const boton = $('escenas').children[j]?.querySelectorAll('.icono')[d < 0 ? 1 : 2];
  (boton && !boton.disabled ? boton : $('escenas').children[j]?.querySelector('textarea'))?.focus();
  programaMezcla();
}
function quitaEscena(i) {
  const [e] = S.escenas.splice(i, 1);
  if (e?.audio) URL.revokeObjectURL(e.audio.url);
  pintaEscenas();
  $('escenas').children[Math.min(i, S.escenas.length - 1)]?.querySelector('textarea')?.focus();
  programaMezcla();
}
$('anadir-escena').addEventListener('click', () => {
  if (S.escenas.length >= MAX_ESCENAS) return;
  const e = nuevaEscena(); S.escenas.push(e); pintaEscenas(e.id);
});
$('pegar-btn').addEventListener('click', () => {
  const abierto = $('pegar').classList.toggle('oculto') === false;
  $('pegar-btn').setAttribute('aria-expanded', String(abierto));
  if (abierto) $('guion').focus();
});
$('cancelar-pegar').addEventListener('click', () => { $('pegar').classList.add('oculto'); $('pegar-btn').setAttribute('aria-expanded', 'false'); });
$('dividir').addEventListener('click', () => {
  const partes = $('guion').value.split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean);
  if (!partes.length) { aviso('Pega un guion con al menos una escena.', true); $('guion').focus(); return; }
  S.escenas.forEach((e) => e.audio && URL.revokeObjectURL(e.audio.url));
  S.escenas = [];
  for (const t of partes.slice(0, MAX_ESCENAS)) S.escenas.push(nuevaEscena(t));
  $('guion').value = ''; $('pegar').classList.add('oculto'); $('pegar-btn').setAttribute('aria-expanded', 'false');
  pintaEscenas();
  aviso(partes.length > MAX_ESCENAS ? `Usé las primeras ${MAX_ESCENAS} de ${partes.length} escenas.` : `${partes.length} escena${partes.length > 1 ? 's' : ''} lista${partes.length > 1 ? 's' : ''}.`);
  revisaIdioma();
});

/* ── línea de tiempo: cada escena ocupa lo que dura ── */
function partesLinea() {
  const p = []; let t = 0;
  if (S.intro) { p.push({ tipo: 'arpa', ini: 0, dur: INTRO_VOZ }); t = INTRO_VOZ; }
  S.escenas.forEach((e, i) => {
    const d = durDe(e);
    p.push({ tipo: 'escena', e, i, ini: t, dur: d, aprox: !e.audio });
    t += d;
    if (e.pausa > 0) { p.push({ tipo: 'hueco', ini: t, dur: e.pausa }); t += e.pausa; }
  });
  const total = Math.max(t, S.intro ? S.introDur : 0);
  if (total > t + 0.001) p.push({ tipo: 'hueco', ini: t, dur: total - t });
  return { p, total };
}
function pintaLinea() {
  const { p, total } = partesLinea(), c = $('segs');
  c.innerHTML = '';
  for (const x of p) {
    if (x.tipo === 'hueco') { const h = el('span', 'hueco'); h.style.flexGrow = x.dur; h.title = `Pausa de ${segs(x.dur)}`; c.append(h); continue; }
    const b = el('button', 'seg' + (x.tipo === 'arpa' ? ' arpa' : ''), x.tipo === 'arpa' ? 'Arpa' : String(x.i + 1));
    b.type = 'button'; b.style.flexGrow = x.dur;
    const nombre = x.tipo === 'arpa' ? 'Intro de arpa' : `Escena ${x.i + 1}`;
    b.setAttribute('aria-label', `${nombre}, ${x.aprox ? 'unos ' : ''}${segs(x.dur)}`); b.title = b.getAttribute('aria-label');
    if (x.aprox) b.dataset.aprox = '';
    if (x.e?.estado === 'generando') b.dataset.estado = 'generando';
    b.addEventListener('click', () => oyeTramo(x));
    c.append(b);
  }
  const t = $('total');
  t.textContent = fmt(total); t.dataset.total = total.toFixed(3);
  t.toggleAttribute('data-aprox', p.some((x) => x.aprox));
  t.title = `${segs(total)} en total`;
  cabezal();
}
const firmaMezcla = () => JSON.stringify([S.intro, S.escenas.map((e) => [e.audio?.id ?? null, e.pausa])]);
const mezclaVigente = () => !!(S.mezcla && S.actual === S.mezcla.item && S.mezcla.firma === firmaMezcla());
function oyeTramo(x) {
  if (mezclaVigente() && audio.duration) {
    audio.currentTime = x.ini; S.paraEn = x.ini + x.dur; audio.play().catch(() => {});
  } else if (x.tipo === 'arpa') oyeIntro();
  else if (x.e?.audio) toca(x.e.audio.url, `escena-${x.e.id}`);
  else aviso('Esa escena todavía no tiene audio. Genera para escucharla.');
}

/* ── audio en el navegador: decodificar, mezclar y volver a WAV ── */
async function decodifica(blob) {
  const ctx = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, SR);
  try { return await ctx.decodeAudioData(await blob.arrayBuffer()); } catch { throw new Aviso('El audio llegó dañado. Vuelve a intentar.'); }
}
function wav(pcm, sr, g = 1) {
  const dv = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const w = (o, t) => [...t].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); dv.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVEfmt ');
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, sr, true); dv.setUint32(28, sr * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
  w(36, 'data'); dv.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) dv.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i] * g)) * 0x7fff, true);
  return new Blob([dv], { type: 'audio/wav' });
}
async function arpa() {
  if (!S.arpa) {
    const r = await pide('/api/intro', {}, reconectando);
    if (!r.ok) throw new Aviso('No pude traer la intro de arpa.');
    const blob = await r.blob();
    const buffer = await decodifica(blob);
    S.arpa = { blob, url: URL.createObjectURL(blob), buffer };
    S.introDur = buffer.duration;
    quitaAvisoRed();
  }
  return S.arpa;
}
async function mezcla(pistas, total, conArpa) {
  const off = new OfflineAudioContext(1, Math.max(1, Math.round(total * SR)), SR);
  if (conArpa) {
    const a = await arpa();
    const src = off.createBufferSource(), g = off.createGain();
    src.buffer = a.buffer;
    g.gain.setValueAtTime(1, 0); g.gain.setValueAtTime(1, INTRO_VOZ - 0.2); g.gain.linearRampToValueAtTime(0.28, INTRO_VOZ + 0.25); // el arpa se agacha bajo la voz
    src.connect(g).connect(off.destination); src.start(0);
  }
  for (const p of pistas) { const s = off.createBufferSource(); s.buffer = p.buffer; s.connect(off.destination); s.start(p.ini); }
  const pcm = (await off.startRendering()).getChannelData(0);
  let pico = 0; for (let i = 0; i < pcm.length; i++) { const v = Math.abs(pcm[i]); if (v > pico) pico = v; }
  return wav(pcm, SR, pico > 0.98 ? 0.98 / pico : 1);
}
const nombreArchivo = () => `voz-${new Date().toTimeString().slice(0, 8).replace(/:/g, '')}.wav`;
const etiquetaModelo = (m) => `${S.tamanos[m] || ''} ${MODELO[m]}`.trim();
async function itemUna() {
  const u = S.una;
  let blob = u.blob, dur = u.dur;
  if (S.intro) { await arpa(); dur = Math.max(INTRO_VOZ + u.buffer.duration, S.introDur); blob = await mezcla([{ buffer: u.buffer, ini: INTRO_VOZ }], dur, true); }
  const espera = u.carga >= 0.5 ? ` (${segs(u.carga)} de espera)` : '';
  return {
    id: S.nid++, de: 'una', blob, url: URL.createObjectURL(blob), texto: u.texto, voz: u.voz, modo: u.modo, idioma: u.idioma, dur, nombre: nombreArchivo(),
    dato: `${segs(dur)} de audio · listo en ${segs(u.seg)}${espera} · ${etiquetaModelo(u.modo)}${S.intro ? ' · con arpa' : ''}`,
  };
}
async function mezclaEscenas({ nuevo = false, seg = 0 } = {}) {
  if (!S.escenas.length || S.escenas.some((e) => !e.audio)) return null;
  if (S.intro) await arpa();
  const { p, total } = partesLinea();
  const pistas = p.filter((x) => x.tipo === 'escena').map((x) => ({ buffer: x.e.audio.buffer, ini: x.ini }));
  const blob = await mezcla(pistas, total, S.intro);
  const n = S.escenas.length, firma = firmaMezcla();
  const item = {
    id: S.nid++, de: 'escenas', blob, url: URL.createObjectURL(blob), texto: `${n} escena${n > 1 ? 's' : ''} · ${S.escenas[0].texto.trim().replace(/\n/g, ' ')}`,
    voz: nombreVoz(), modo: S.modo, idioma: S.idioma, dur: total, total, nombre: nombreArchivo(),
    dato: `${fmt(total)} en total · ${n} escena${n > 1 ? 's' : ''}${S.intro ? ' · con arpa' : ''}${seg ? ` · generado en ${segs(seg)}` : ''} · ${etiquetaModelo(S.modo)}`,
  };
  const previa = S.mezcla?.item;
  if (previa && previa !== item && !S.historial.includes(previa)) URL.revokeObjectURL(previa.url);
  S.mezcla = { firma, item };
  if (nuevo) S.historial.unshift(item);
  await muestra(item, nuevo, nuevo);
  if (nuevo && mueve()) {
    const hijos = [...$('segs').children];
    gsap.from(hijos, { scaleX: 0, duration: 0.5, ease: 'power3.out', stagger: hijos.length <= 6 ? 0.04 : 0, clearProps: 'transform' });
  }
  return item;
}
let tMezcla = 0;
function programaMezcla() {
  clearTimeout(tMezcla);
  tMezcla = setTimeout(async () => {
    if (S.ocupado || S.vista !== 'escenas' || !S.escenas.length || S.escenas.some((e) => !e.audio)) return;
    if (S.mezcla && S.mezcla.firma === firmaMezcla()) return;
    try { await mezclaEscenas(); } catch (e) { aviso(msg(e), true); }
  }, 250);
}

/* ── intro de arpa ── */
$('intro').addEventListener('click', async () => {
  S.intro = !S.intro;
  $('intro').setAttribute('aria-checked', String(S.intro));
  if (S.intro) { try { await arpa(); } catch (e) { aviso(msg(e), true); } }
  pintaLinea();
  if (S.vista === 'escenas') programaMezcla();
  else if (S.una && S.actual?.de === 'una' && !S.ocupado) { try { await muestra(await itemUna(), false, false); } catch (e) { aviso(msg(e), true); } }
});
async function oyeIntro() {
  try {
    const a = await arpa();
    if (!aux.paused && aux.dataset.que === 'arpa') { aux.pause(); return; }
    toca(a.url, 'arpa');
  } catch (e) { aviso(msg(e), true); }
}
$('oir-intro').addEventListener('click', oyeIntro);

/* ── espera honesta: barras que respiran y un segundero de oro ── */
const NB = 36;
const R = { tl: null, reloj: 0, t0: 0, avance: null };
(() => {
  const c = $('respira');
  for (let i = 0; i < NB; i++) {
    const b = document.createElement('i');
    const h = 0.22 + 0.5 * Math.abs(Math.sin(i * 0.55)) * (0.6 + 0.4 * Math.sin(i * 0.17));
    b.dataset.h = h.toFixed(3); b.style.transform = `scaleY(${h.toFixed(3)})`;
    c.appendChild(b);
  }
})();
function empiezaEspera(texto) {
  audio.pause(); aux.pause();
  $('resultado').classList.remove('oculto');
  $('reproductor').setAttribute('aria-busy', 'true');
  $('respira').classList.remove('oculto');
  $('play').disabled = true; ['descargar', 'descargar-voz', 'descargar-musica'].forEach((k) => $(k).classList.add('oculto'));
  $('onda').tabIndex = -1;
  const g = $('onda').getContext('2d'); g.clearRect(0, 0, $('onda').width, $('onda').height);
  $('dato').textContent = texto;
  $('tiempo').textContent = '0 s';
  $('cabezal').classList.add('oculto');
  $('resultado').scrollIntoView({ block: 'nearest', behavior: quieto.matches ? 'auto' : 'smooth' });
  const barras = [...$('respira').children];
  barras.forEach((b) => b.classList.remove('ahora', 'hecho'));
  R.t0 = performance.now();
  let ultimo = -1;
  const tic = () => {
    const s = Math.floor((performance.now() - R.t0) / 1000);
    if (s === ultimo && R.avance == null) return;
    ultimo = s;
    if (R.avance != null) {          // avance real: las barras se llenan y la punta es de oro
      $('tiempo').textContent = fmt(s);
      const k = Math.min(NB - 1, Math.floor(R.avance * NB));
      barras.forEach((b, i) => { b.classList.toggle('hecho', i < k); b.classList.toggle('ahora', i === k); });
      return;
    }
    $('tiempo').textContent = `${s} s`;
    barras.forEach((b, i) => b.classList.toggle('ahora', i === s % NB));
    if (S.enCurso) { S.enCurso.seg = Math.floor((performance.now() - S.enCurso.t0) / 1000); estadoEscena(S.enCurso); }
  };
  tic();
  R.reloj = setInterval(tic, 250);
  if (mueve()) {
    R.tl = gsap.timeline();
    R.tl.from('#resultado', { autoAlpha: 0, y: 8, duration: 0.4, ease: 'power3.out', clearProps: 'transform,opacity,visibility' });
    R.tl.to(barras, {
      scaleY: (i, n) => Math.max(0.12, +n.dataset.h * 0.35), duration: 1.1, ease: 'sine.inOut',
      stagger: { each: 0.045, repeat: -1, yoyo: true }, // solo mientras se genera; se mata al terminar
    }, 0);
  }
}
function terminaEspera() {
  clearInterval(R.reloj); R.avance = null;
  if (R.tl) { R.tl.kill(); R.tl = null; }
  const barras = [...$('respira').children];
  if (gsap) gsap.set(barras, { clearProps: 'transform' });
  barras.forEach((b) => { b.style.transform = `scaleY(${b.dataset.h})`; });
  $('respira').classList.add('oculto');
  $('reproductor').removeAttribute('aria-busy');
}
function restaura() { if (S.actual) muestra(S.actual, false, false); else $('resultado').classList.add('oculto'); }
function ocupa(si) {
  S.ocupado = si;
  const b = $('generar');
  b.disabled = si; b.toggleAttribute('aria-busy', si); b.textContent = textoBoton();
  document.querySelectorAll('.escena .icono').forEach((x) => { if (si) x.disabled = true; });
  if (!si) { if (S.vista === 'escenas') pintaEscenas(); disponible(); }
}
function textoBoton() {
  if (S.ocupado) return S.cantando ? 'Convirtiendo' : 'Generando';
  return S.modo === 'cantar' ? 'Convertir canción' : 'Generar audio';
}
const cargaMsg = (m) => (!S.modelos?.[m]?.cargado ? 'Cargando el modelo y generando. La primera vez tarda más.' : 'Generando en esta Mac');

/* ── generar ── */
function validaModo() {
  if (S.modelos && !S.modelos[S.modo]?.instalado) { aviso('Este modo todavía se está descargando. Mientras tanto puedes usar Voces listas.', true); return false; }
  if (S.modo === 'describir') {
    const d = $('descripcion').value.trim();
    if (!d) { aviso('Describe cómo suena la voz, o toca un ejemplo.', true); $('descripcion').focus(); return false; }
    if (d.length > S.limites.descripcion) { aviso(`La descripción pasa de ${S.limites.descripcion} caracteres.`, true); $('descripcion').focus(); return false; }
  }
  if (S.modo === 'clonar') {
    if (!S.tomas.length) { aviso('Primero graba una toma o sube un audio.', true); $('grabar').focus(); return false; }
    const sin = S.tomas.findIndex((t) => !t.texto.trim());
    if (sin >= 0) { aviso(`Escribe lo que se dice en la toma ${sin + 1}.`, true); $('tomas').querySelectorAll('.toma-texto')[sin]?.focus(); return false; }
    if (!$('permiso').checked) { aviso('Confirma que es tu voz o que tienes permiso.', true); $('permiso').focus(); return false; }
  }
  return true;
}
function cuerpo({ texto, matiz = '', toma = null, velocidad = 1, tono = 0, objetivo = null }) {
  const b = { modo: S.modo, texto, idioma: S.idioma };
  if (S.modo === 'describir') b.descripcion = [$('descripcion').value.trim().replace(/[.\s]+$/, ''), matiz.trim()].filter(Boolean).join('. ').slice(0, S.limites.descripcion);
  if (S.modo === 'voces') { b.voz = S.voz; b.estilo = matiz.trim() || $('estilo').value.trim(); }
  if (S.modo === 'clonar') { const t = toma || tomaSel(); b.referencia = t.b64; b.referencia_texto = t.texto.trim(); }
  if (Math.abs(velocidad - 1) > 0.001) b.velocidad = velocidad;
  if (tono) b.tono = tono;
  if (objetivo) b.duracion_objetivo = objetivo;
  return b;
}
async function pideAudio(b) {
  const r = await pide('/api/generar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }, reconectando);
  if (!r.ok) {
    const e = await r.json().catch(() => ({}));
    if (r.status === 429) throw new Aviso(e.error || 'Hay varios audios en cola. Espera unos segundos y vuelve a intentar.');
    throw new Aviso(e.error || 'No se pudo generar el audio.');
  }
  const blob = await r.blob();
  quitaAvisoRed();
  return { blob, dur: +r.headers.get('X-Duracion') || 0, seg: +r.headers.get('X-Tiempo') || 0, carga: +r.headers.get('X-Carga') || 0 };
}
function generar() { if (!S.ocupado) return S.modo === 'cantar' ? convierte() : S.vista === 'escenas' ? generaEscenas() : generaUna(); }
async function generaUna() {
  const texto = $('texto').value.trim();
  if (!texto) { aviso('Escribe el texto que quieres oír.', true); $('texto').focus(); return; }
  if (texto.length > S.limites.texto) { aviso(`El texto pasa de ${S.limites.texto} caracteres. Acórtalo o usa Por escenas.`, true); $('texto').focus(); return; }
  if (!validaModo()) return;
  const modo = S.modo;
  ocupa(true); aviso(null);
  await refrescaCargado();
  empiezaEspera(cargaMsg(modo));
  try {
    const r = await pideAudio(cuerpo({ texto }));
    const buffer = await decodifica(r.blob);
    S.una = { blob: r.blob, buffer, dur: buffer.duration, seg: r.seg, carga: r.carga, texto, voz: nombreVoz(), modo, idioma: S.idioma };
    marcaCargado(modo);
    const item = await itemUna();
    S.historial.unshift(item);
    terminaEspera(); aviso('');
    await muestra(item, true, true);
  } catch (e) {
    terminaEspera(); restaura(); aviso(msg(e), true);
  } finally { ocupa(false); }
}
async function generaEscenas() {
  if (!S.escenas.length) { aviso('Añade al menos una escena.', true); return; }
  const vacia = S.escenas.findIndex((e) => !e.texto.trim());
  if (vacia >= 0) { aviso(`La escena ${vacia + 1} no tiene texto. Escribe algo o quítala.`, true); $('escenas').children[vacia]?.querySelector('textarea')?.focus(); return; }
  const larga = S.escenas.findIndex((e) => e.texto.length > S.limites.texto);
  if (larga >= 0) { aviso(`La escena ${larga + 1} pasa de ${S.limites.texto} caracteres.`, true); return; }
  if (!validaModo()) return;
  let lista = S.escenas.filter((e) => !e.audio || e.audio.firma !== firmaEscena(e));
  if (!lista.length) lista = [...S.escenas];
  await corre(lista);
}
async function generaSola(e) {
  if (S.ocupado) return;
  if (!e.texto.trim()) { aviso('Esta escena no tiene texto.', true); return; }
  if (!validaModo()) return;
  await corre([e]);
}
async function corre(lista) {
  ocupa(true); aviso(null);
  await refrescaCargado();
  empiezaEspera(cargaMsg(S.modo));
  let ok = true, segTotal = 0;
  for (const [k, e] of lista.entries()) {
    const idx = S.escenas.indexOf(e);
    S.enCurso = e; e.estado = 'generando'; e.error = ''; e.t0 = performance.now(); e.seg = 0;
    estadoEscena(e); pintaLinea();
    $('dato').textContent = `Escena ${idx + 1}${lista.length > 1 ? ` · ${k + 1} de ${lista.length}` : ''} · ${cargaMsg(S.modo).split('.')[0]}`;
    try {
      const firma = firmaEscena(e);
      const r = await pideAudio(cuerpo({ texto: e.texto.trim(), matiz: e.estilo, toma: tomaDe(e), velocidad: e.velocidad, tono: e.tono, objetivo: e.objetivo }));
      const buffer = await decodifica(r.blob);
      if (e.audio) URL.revokeObjectURL(e.audio.url);
      e.audio = { id: S.nid++, blob: r.blob, url: URL.createObjectURL(r.blob), buffer, dur: buffer.duration, firma };
      e.estado = ''; segTotal += r.seg; marcaCargado(S.modo);
    } catch (err) {
      e.estado = 'error'; e.error = msg(err); ok = false;
      aviso(`Escena ${idx + 1}: ${e.error}`, true);
    }
    estadoEscena(e); pintaLinea();
    if (!ok) break;
  }
  S.enCurso = null;
  terminaEspera();
  try {
    if (ok && S.escenas.every((e) => e.audio)) { aviso(''); await mezclaEscenas({ nuevo: true, seg: segTotal }); }
    else { restaura(); if (ok) aviso('Escena lista. Faltan otras por generar para armar el audio completo.'); }
  } catch (err) { restaura(); aviso(msg(err), true); }
  ocupa(false);
}

/* ── reproductor, forma de onda y cabezal ── */
let picos = null, revelado = 1, tweenOnda = null;
async function picosDe(blob) {
  try {
    const a = await decodifica(blob);
    const datos = a.getChannelData(0), n = 72, paso = Math.floor(datos.length / n) || 1;
    const p = Array.from({ length: n }, (_, i) => { let m = 0; for (let j = i * paso; j < (i + 1) * paso && j < datos.length; j++) m = Math.max(m, Math.abs(datos[j])); return m; });
    const max = Math.max(...p, 0.01);
    return p.map((x) => x / max);
  } catch { return null; }
}
async function muestra(item, animar, sonar) {
  S.actual = item;
  $('resultado').classList.remove('oculto');
  $('respira').classList.add('oculto');
  audio.src = item.url; S.paraEn = null;
  $('descargar').classList.remove('oculto');
  $('descargar').href = item.url; $('descargar').download = item.nombre;
  $('descargar-txt').textContent = item.extras ? 'Canción' : 'Descargar WAV';
  $('resultado').classList.toggle('con-extras', !!item.extras);
  for (const k of ['voz', 'musica']) {
    const a = $(`descargar-${k}`), x = item.extras?.[k];
    a.classList.toggle('oculto', !x);
    if (x) { a.href = x.url; a.download = x.nombre; }
  }
  $('play').disabled = false;
  $('dato').textContent = item.dato || `${segs(item.dur)} de audio`;
  $('tiempo').textContent = fmt(item.dur);
  const c = $('onda'); c.tabIndex = 0; c.setAttribute('aria-valuemax', String(Math.round(item.dur)));
  picos = item.picos || (item.picos = await picosDe(item.blob));
  if (tweenOnda) tweenOnda.kill();
  if (animar && mueve()) {
    const o = { r: 0 }; revelado = 0;
    tweenOnda = gsap.to(o, { r: 1, duration: 0.9, ease: 'power3.out', onUpdate: () => { revelado = o.r; dibuja(0); } });
  } else { revelado = 1; dibuja(0); }
  pintaHistorial();
  cabezal();
  if (animar) $('resultado').scrollIntoView({ block: 'nearest', behavior: quieto.matches ? 'auto' : 'smooth' });
  if (sonar) audio.play().catch(() => {});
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
    const crece = Math.max(0, Math.min(1, revelado * n * 1.15 - i));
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
function cabezal() {
  const c = $('cabezal');
  if (S.vista !== 'escenas' || !mezclaVigente() || !audio.duration || (audio.paused && !audio.currentTime)) { c.classList.add('oculto'); return; }
  c.classList.remove('oculto');
  const w = $('barra-tiempo').clientWidth;
  c.style.transform = `translateX(${Math.min(w - 2, (audio.currentTime / S.actual.total) * w)}px)`;
}
let rafCab = 0;
function bucle() {
  cabezal();
  if (S.paraEn != null && audio.currentTime >= S.paraEn) { audio.pause(); S.paraEn = null; }
  if (!audio.paused) rafCab = requestAnimationFrame(bucle);
}
function pintaHistorial() {
  const l = $('lista'); l.innerHTML = '';
  $('historial').classList.toggle('oculto', S.historial.length < 2);
  $('cuenta-historial').textContent = `${S.historial.length} audios`;
  for (const it of S.historial.slice(0, 40)) {
    const li = el('li', 'item');
    if (it === S.actual) li.setAttribute('aria-current', 'true');
    const b = el('button', 'play-chico'); b.type = 'button'; b.innerHTML = SVG.play;
    b.setAttribute('aria-label', `Escuchar: ${it.texto.slice(0, 40)}`);
    b.addEventListener('click', () => muestra(it, false, true));
    const t = el('div', 'txt');
    t.append(el('b', '', it.texto.replace(/\n/g, ' ')), el('span', '', it.meta || `${it.voz} · ${it.idioma === 'es' ? 'Español' : 'English'} · ${segs(it.dur)}`));
    const a = el('a', '', 'WAV'); a.href = it.url; a.download = it.nombre; a.setAttribute('aria-label', 'Descargar WAV');
    li.append(b, t, a); l.appendChild(li);
  }
}

const audio = $('audio');
const aux = new Audio();       // escuchar una toma, una escena o la intro sin tocar el resultado
const refAudio = aux;
function toca(url, que) { audio.pause(); aux.pause(); aux.src = url; aux.dataset.que = que; aux.play().catch(() => {}); }
aux.addEventListener('play', () => $('oir-intro').setAttribute('aria-pressed', String(aux.dataset.que === 'arpa')));
for (const ev of ['pause', 'ended']) aux.addEventListener(ev, () => $('oir-intro').setAttribute('aria-pressed', 'false'));
const progreso = () => (audio.duration ? audio.currentTime / audio.duration : 0);
audio.addEventListener('timeupdate', () => {
  if (!audio.duration) return;
  dibuja(progreso()); $('tiempo').textContent = fmt(audio.currentTime);
  $('onda').setAttribute('aria-valuenow', String(Math.round(audio.currentTime)));
  $('onda').setAttribute('aria-valuetext', `${fmt(audio.currentTime)} de ${fmt(audio.duration)}`);
});
audio.addEventListener('play', () => { aux.pause(); $('ico-play').classList.add('oculto'); $('ico-pausa').classList.remove('oculto'); $('play').setAttribute('aria-label', 'Pausar'); cancelAnimationFrame(rafCab); bucle(); });
audio.addEventListener('pause', () => { $('ico-play').classList.remove('oculto'); $('ico-pausa').classList.add('oculto'); $('play').setAttribute('aria-label', 'Reproducir'); cancelAnimationFrame(rafCab); cabezal(); });
audio.addEventListener('ended', () => { dibuja(1); $('tiempo').textContent = fmt(audio.duration); });
$('play').addEventListener('click', () => { S.paraEn = null; return audio.paused ? audio.play() : audio.pause(); });
$('onda').addEventListener('click', (e) => {
  if (!audio.duration || S.ocupado) return;
  const r = e.currentTarget.getBoundingClientRect();
  S.paraEn = null; audio.currentTime = ((e.clientX - r.left) / r.width) * audio.duration; audio.play();
});
$('onda').addEventListener('keydown', (e) => {
  if (!audio.duration) return;
  const d = { ArrowRight: 2, ArrowLeft: -2, ArrowUp: 2, ArrowDown: -2 }[e.key];
  if (d !== undefined) audio.currentTime = Math.max(0, Math.min(audio.duration, audio.currentTime + d));
  else if (e.key === 'Home') audio.currentTime = 0;
  else if (e.key === 'End') audio.currentTime = audio.duration;
  else if (e.key === ' ') (audio.paused ? audio.play() : audio.pause());
  else return;
  e.preventDefault(); dibuja(progreso());
});
let rz = 0;
addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { if (S.actual) dibuja(progreso()); cabezal(); }); });

/* ── eventos ── */
document.querySelectorAll('[data-modo]').forEach((b) => b.addEventListener('click', () => ponModo(b.dataset.modo, true)));
document.querySelectorAll('[data-idioma]').forEach((b) => b.addEventListener('click', () => { S.idiomaElegido = true; ponIdioma(b.dataset.idioma, true); revisaIdioma(); }));
document.querySelectorAll('[data-vista]').forEach((b) => b.addEventListener('click', () => ponVista(b.dataset.vista, true)));
for (const [campo, cont] of [['descripcion', 'chips-desc'], ['texto', 'chips-texto'], ['estilo', 'chips-estilo']]) {
  $(campo).addEventListener('input', () => {
    cuentas(); marcaChips(cont, campo);
    if ($('aviso').classList.contains('error')) { S.bajando = null; aviso(''); disponible(); }
    if (campo === 'texto') revisaIdioma(); else refrescaEstados();
  });
}
document.addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); generar(); } });
$('generar').addEventListener('click', generar);

/* ── grabación para clonar: sin filtros del navegador, WAV 24 kHz mono normalizado ── */
async function aWav(blob, sr = SR) {
  const buf = await blob.arrayBuffer();
  const tmp = new (window.AudioContext || window.webkitAudioContext)();
  const dec = await tmp.decodeAudioData(buf); tmp.close();
  const n = Math.ceil(dec.duration * sr);
  const off = new OfflineAudioContext(1, n, sr);
  const src = off.createBufferSource(); src.buffer = dec; src.connect(off.destination); src.start();
  const pcm = (await off.startRendering()).getChannelData(0);
  let pico = 0; for (let i = 0; i < pcm.length; i++) pico = Math.max(pico, Math.abs(pcm[i]));
  const g = pico > 0 ? Math.min(0.9 / pico, 3) : 1;          // pico a 0,9, sin subir más de 3 veces
  const wv = wav(pcm, sr, g);
  const b64 = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.readAsDataURL(wv); });
  return { wav: wv, b64, dur: dec.duration };
}
async function usaReferencia(blob) {
  preparando(true, 'grabacion');
  try {
    let ref;
    try { ref = await aWav(blob); } catch { throw new Aviso('No pude leer la grabación. Prueba otra vez.'); }
    if (ref.dur < 3) throw new Aviso(`La grabación dura ${segs(ref.dur)}. Necesito al menos 3 s; mejor 10 a 15.`);
    const d = await pideReferencia({ audio: ref.b64, idioma: S.idioma });
    const t = nuevaToma(d, null);
    $('crono').textContent = segs(ref.dur);
    aviso(`Toma ${S.tomas.length} lista: ${segs(t.dur)}. Revisa que el texto diga exactamente lo que se oye.`);
  } catch (e) { aviso(msg(e), true); }
  finally { preparando(false); }
}
/* la toma usa el audio normalizado y lo que Whisper oyó; si no oyó nada, la frase del apuntador */
function nuevaToma(d, fuente) {
  const texto = (d.texto || '').trim() || $('ref-texto').value.trim();
  const t = { id: S.nid++, animo: S.animo, texto, b64: d.referencia, url: URL.createObjectURL(wavDeBase64(d.referencia)), dur: (d.fin - d.inicio) || 0, fuente };
  S.tomas.push(t); S.tomaSel = t.id;
  pintaTomas();
  if (S.vista === 'escenas') pintaEscenas();
  const ta = $('tomas').lastElementChild?.querySelector('.toma-texto');
  if (ta && mueve()) gsap.from($('tomas').lastElementChild, { autoAlpha: 0, y: 6, duration: 0.3, ease: 'power3.out', clearProps: 'transform,opacity,visibility' });
  return t;
}
/* grabadora reutilizable: la de clonar (20 s) y la de cantar (60 s) */
const SIN_MIC = 'No llegó sonido del micrófono. Si estás en el navegador de VS Code, abre http://127.0.0.1:18820 en Chrome o Safari, o usa «Subir grabación».';
function grabadora(c) {
  const G = { rec: null, t0: 0, raf: 0, stream: null };
  return async function () {
    if (G.rec) { G.rec.stop(); return; }
    aux.pause();
    try {
      // los filtros del navegador cambian el timbre y el clon lo copia: se graban en crudo
      G.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
    } catch { aviso('No tengo permiso para usar el micrófono.', true); return; }
    const partes = [];
    G.rec = new MediaRecorder(G.stream);
    G.rec.ondataavailable = (e) => e.data.size && partes.push(e.data);
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const an = ctx.createAnalyser(); an.fftSize = 512; ctx.createMediaStreamSource(G.stream).connect(an);
    const datos = new Uint8Array(an.fftSize);
    G.rec.onstop = async () => {
      cancelAnimationFrame(G.raf); ctx.close(); G.stream.getTracks().forEach((t) => t.stop());
      G.rec = null; $(c.btn).dataset.grabando = 'false'; $(c.caja).dataset.grabando = 'false';
      $(c.txt).textContent = c.otra; $(c.nivel).style.transform = 'scaleX(0)';
      const blob = new Blob(partes, { type: partes[0]?.type || 'audio/webm' });
      const info = { seg: (performance.now() - G.t0) / 1000, pico: G.pico };
      // Sin sonido: el navegador no dejó usar el micrófono (pasa en el navegador interno de VS Code).
      if (blob.size < 2000 || G.pico < 3) { aviso(SIN_MIC, true); return; }
      await c.listo(blob, info);
    };
    G.rec.start(); G.t0 = performance.now(); delete $(c.crono).dataset.basta; G.pico = 0;
    $(c.btn).dataset.grabando = 'true'; $(c.caja).dataset.grabando = 'true';
    $(c.txt).textContent = 'Detener'; aviso(c.inicio);
    const tick = () => {
      const s = (performance.now() - G.t0) / 1000;
      $(c.crono).textContent = `${coma(s)} / ${c.max} s`;
      if (c.basta && s >= c.basta && !$(c.crono).dataset.basta) { $(c.crono).dataset.basta = '1'; aviso('Con 10 a 15 s basta. Detén al terminar la frase.'); }
      an.getByteTimeDomainData(datos); let m = 0; for (const v of datos) m = Math.max(m, Math.abs(v - 128));
      G.pico = Math.max(G.pico, m);
      $(c.nivel).style.transform = `scaleX(${Math.min(1, m / 128 * 1.6)})`;
      if (s >= c.max) { G.rec.stop(); return; }
      G.raf = requestAnimationFrame(tick);
    };
    tick();
  };
}
const grabar = grabadora({ btn: 'grabar', caja: 'grabadora', txt: 'grabar-txt', nivel: 'nivel', crono: 'crono', max: 25, basta: 10, otra: 'Grabar otra toma', inicio: 'Grabando. Lee la frase con calma y pulsa Detener.', listo: usaReferencia });
$('grabar').addEventListener('click', grabar);
$('subir-btn').addEventListener('click', () => $('subir').click());
$('subir').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) subeArchivo(f); e.target.value = ''; });

/* ── subir audio o video: el servidor transcribe y elige el mejor tramo ── */
const MAX_ARCHIVO = 45 * 1024 * 1024;
const aBase64 = (blob) => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => mal(new Aviso('No pude leer ese archivo.')); r.readAsDataURL(blob); });
function wavDeBase64(b64) { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: 'audio/wav' }); }
async function pideReferencia(cuerpoRef) {
  const r = await pide('/api/referencia', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpoRef) }, reconectando);
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.error || !d.referencia) throw new Aviso(d.error || (r.status === 413 ? 'El archivo es demasiado grande. Prueba con uno de menos de 45 MB.' : 'No pude preparar ese audio. Prueba con otro.'));
  quitaAvisoRed();
  return d;
}
function preparando(si, de) {
  const b = $('subir-btn');
  b.disabled = si; $('grabar').disabled = si;
  b.lastChild.textContent = si && de !== 'grabacion' ? ' Preparando audio…' : ' Subir audio';
  $('grabadora').toggleAttribute('data-preparando', si);
  if (si) aviso(de === 'grabacion' ? 'Transcribiendo la toma… Escucho lo que dijiste para copiarlo tal cual.' : 'Preparando audio… Busco el mejor tramo y lo transcribo.');
}
async function subeArchivo(f) {
  if (f.size > MAX_ARCHIVO) { aviso('El archivo pesa más de 45 MB. Recórtalo o súbelo en un formato más liviano.', true); return; }
  preparando(true);
  try {
    const b64 = await aBase64(f);
    const d = await pideReferencia({ audio: b64, idioma: S.idioma });
    nuevaToma(d, { b64, total: d.total, picos: d.picos || [], inicio: d.inicio, fin: d.fin, nombre: f.name });
    aviso(`Toma ${S.tomas.length} lista: tramo ${fmt(d.inicio)} a ${fmt(d.fin)}. Revisa que el texto diga exactamente lo que se oye.`);
  } catch (e) { aviso(msg(e), true); }
  finally { preparando(false); }
}
/* tramo: se arrastra sobre la mini onda (3 a 25 s) o se mueve de a 1 s; al soltar se vuelve a pedir */
function filaTramo(t, i) {
  const f = t.fuente;
  const caja = el('div', 'tramo');
  const lienzo = el('canvas', 'tramo-onda');
  lienzo.setAttribute('role', 'img');
  const rot = el('span', 'tramo-txt');
  const ponTxt = () => { rot.textContent = `Tramo ${fmt(f.inicio)}–${fmt(f.fin)} · ${segs(f.fin - f.inicio)} de ${fmt(f.total)}`; lienzo.setAttribute('aria-label', `Toma ${i + 1}: ${rot.textContent}`); };
  const dibujaTramo = () => {
    const r = lienzo.getBoundingClientRect(), dpr = devicePixelRatio || 1;
    if (!r.width) return;
    lienzo.width = Math.round(r.width * dpr); lienzo.height = Math.round(r.height * dpr);
    const g = lienzo.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const css = getComputedStyle(document.documentElement);
    const on = css.getPropertyValue('--violeta').trim(), off = css.getPropertyValue('--borde').trim();
    const x0 = (f.inicio / f.total) * r.width, x1 = (f.fin / f.total) * r.width;
    g.globalAlpha = 0.14; g.fillStyle = on; g.beginPath();
    if (g.roundRect) g.roundRect(x0, 0, x1 - x0, r.height, 6); else g.rect(x0, 0, x1 - x0, r.height);
    g.fill(); g.globalAlpha = 1;
    const p = f.picos.length ? f.picos : [0.1], max = Math.max(...p, 0.01), w = r.width / p.length;
    p.forEach((v, k) => {
      const h = Math.max(2, (v / max) * (r.height - 8)), x = k * w + w * 0.2, dentro = x >= x0 && x <= x1;
      g.fillStyle = dentro ? on : off; g.globalAlpha = dentro ? 1 : 0.45;
      g.fillRect(x, (r.height - h) / 2, Math.max(1, w * 0.6), h);
    });
    g.globalAlpha = 1; g.fillStyle = on;
    g.fillRect(x0, 0, 2, r.height); g.fillRect(Math.max(0, x1 - 2), 0, 2, r.height);
  };
  let tPedir = 0;
  const pedir = () => { clearTimeout(tPedir); tPedir = setTimeout(() => recorta(t), 500); };
  const fija = (ini, fin) => {
    const largo = limita(fin - ini, 3, Math.min(25, f.total));
    ini = limita(ini, 0, Math.max(0, f.total - largo));
    f.inicio = redondea(ini, 1); f.fin = redondea(Math.min(f.total, ini + largo), 1);
    ponTxt(); dibujaTramo();
  };
  let arrastre = null;
  lienzo.addEventListener('pointerdown', (e) => {
    if (t.preparando) return;
    const r = lienzo.getBoundingClientRect(), x = e.clientX - r.left, seg = (x / r.width) * f.total;
    const x0 = (f.inicio / f.total) * r.width, x1 = (f.fin / f.total) * r.width;
    const modo = Math.abs(x - x0) < 10 ? 'ini' : Math.abs(x - x1) < 10 ? 'fin' : (x > x0 && x < x1) ? 'mover' : 'centrar';
    if (modo === 'centrar') { const largo = f.fin - f.inicio; fija(seg - largo / 2, seg + largo / 2); }
    arrastre = { modo: modo === 'centrar' ? 'mover' : modo, x, ini: f.inicio, fin: f.fin, ancho: r.width };
    lienzo.setPointerCapture(e.pointerId);
  });
  lienzo.addEventListener('pointermove', (e) => {
    if (!arrastre) return;
    const r = lienzo.getBoundingClientRect(), d = ((e.clientX - r.left - arrastre.x) / arrastre.ancho) * f.total;
    if (arrastre.modo === 'mover') fija(arrastre.ini + d, arrastre.fin + d);
    else if (arrastre.modo === 'ini') fija(Math.min(arrastre.ini + d, arrastre.fin - 3), arrastre.fin);
    else fija(arrastre.ini, Math.max(arrastre.fin + d, arrastre.ini + 3));
  });
  const suelta = () => { if (!arrastre) return; arrastre = null; pedir(); };
  lienzo.addEventListener('pointerup', suelta); lienzo.addEventListener('pointercancel', suelta);
  const mover = (d) => { fija(f.inicio + d, f.fin + d); pedir(); };
  const controles = el('div', 'tramo-botones');
  for (const [txt, d, et] of [['−1 s', -1, 'Mover el tramo 1 s antes'], ['+1 s', 1, 'Mover el tramo 1 s después']]) {
    const b = el('button', 'paso-txt', txt); b.type = 'button'; b.setAttribute('aria-label', et); b.title = et;
    b.addEventListener('click', () => mover(d)); controles.append(b);
  }
  const pie = el('div', 'tramo-pie'); pie.append(rot, controles);
  caja.append(lienzo, pie);
  ponTxt();
  requestAnimationFrame(dibujaTramo);
  return caja;
}
async function recorta(t) {
  const f = t.fuente;
  t.preparando = true; pintaTomas();
  aviso('Preparando audio… Transcribo el tramo nuevo.');
  try {
    const d = await pideReferencia({ audio: f.b64, idioma: S.idioma, inicio: f.inicio, fin: f.fin });
    URL.revokeObjectURL(t.url);
    t.b64 = d.referencia; t.url = URL.createObjectURL(wavDeBase64(d.referencia));
    f.inicio = d.inicio; f.fin = d.fin; t.dur = d.fin - d.inicio;
    if (d.texto) t.texto = d.texto.trim();
    aviso(`Tramo ${fmt(d.inicio)} a ${fmt(d.fin)}. Revisa el texto: debe decir exactamente lo del audio.`);
  } catch (e) { aviso(msg(e), true); }
  finally { t.preparando = false; pintaTomas(); refrescaEstados(); }
}

/* ── modo Cantar: tu canción, cantada con otra voz y con los mismos tiempos ── */
const MAX_CANTO = 110 * 1024 * 1024;
const MAX_TRAMOS = 12;
const MEZCLAS = { solo: 'Solo su voz', duo: 'Dúo', partes: 'Por partes' };
const C = S.canto;
let subiendoA = null;
const mb = (n) => `${coma(n / 1048576)} MB`;
const fmtT = (s) => { const m = Math.floor(s / 60), r = s - m * 60, e = Math.floor(r), d = Math.round((r - e) * 10); return d && d < 10 ? `${m}:${String(e).padStart(2, '0')},${d}` : `${m}:${String(Math.round(r)).padStart(2, '0')}`; };
function leeT(v) {
  const t = String(v).trim().replace(',', '.');
  if (!t) return null;
  const m = t.match(/^(\d{1,3}):([0-5]?\d(?:\.\d+)?)$/);
  if (m) return +m[1] * 60 + +m[2];
  return /^\d+(?:\.\d+)?$/.test(t) ? +t : NaN;
}
const semi = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
const SVG_SUBIR = '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 11V3M4.5 6.5 8 3l3.5 3.5M3 13.5h10"/></svg>';

/* duración y picos en el navegador, a 8 kHz para no gastar memoria; si el formato no se deja, solo el nombre */
async function leeLigero(blob) {
  const ctx = new OfflineAudioContext(1, 1, 8000);
  return ctx.decodeAudioData(await blob.arrayBuffer());
}
function picosLargos(buf, n) {
  const d = buf.getChannelData(0), paso = Math.max(1, Math.floor(d.length / n));
  const p = Array.from({ length: n }, (_, i) => { let m = 0; for (let j = i * paso, f = Math.min(d.length, j + paso); j < f; j++) { const v = Math.abs(d[j]); if (v > m) m = v; } return m; });
  const max = Math.max(...p, 0.01);
  return p.map((x) => x / max);
}

function pintaArchivo(k) {
  const c = $(`archivo-${k}`), a = C[k];
  c.replaceChildren();
  c.classList.toggle('lleno', !!a);
  if (k === 'muestra') $('grabadora-canto').classList.toggle('oculto', !!a);
  if (!a) {
    if (k === 'muestra') { c.classList.add('oculto'); return; }
    c.classList.remove('oculto');
    const b = el('button', 'subir'); b.type = 'button'; b.id = `subir-${k}`;
    b.innerHTML = SVG_SUBIR; b.append(k === 'cancion' ? ' Elegir canción' : ' Elegir música');
    b.addEventListener('click', () => elige(k));
    c.append(b);
    if (k === 'cancion') c.append(el('span', 'cuenta', 'mp3, wav, m4a o video'));
    return;
  }
  c.classList.remove('oculto');
  const play = el('button', 'escuchar chico'); play.type = 'button'; play.innerHTML = SVG.play;
  play.setAttribute('aria-label', `Escuchar ${a.nombre}`); play.title = 'Escuchar';
  play.addEventListener('click', () => { if (!aux.paused && aux.dataset.que === `canto-${k}`) aux.pause(); else toca(a.url, `canto-${k}`); });
  const nombre = el('span', 'archivo-nombre', a.nombre); nombre.title = a.nombre;
  const dato = el('span', 'archivo-dato', a.leyendo ? 'leyendo…' : a.dur ? fmt(a.dur) : mb(a.blob.size));
  const cambiar = el('button', 'enlace', 'Cambiar'); cambiar.type = 'button';
  cambiar.setAttribute('aria-label', `Cambiar ${k === 'cancion' ? 'la canción' : k === 'musica' ? 'la pista' : 'la voz'}`);
  cambiar.addEventListener('click', () => (k === 'muestra' && a.grabada ? quitaArchivo(k) : elige(k)));
  if (k === 'muestra' && a.grabada) cambiar.textContent = 'Grabar otra';
  c.append(play, nombre, dato, cambiar, icono(SVG.quitar, `Quitar ${a.nombre}`, () => quitaArchivo(k), S.ocupado));
}
function quitaArchivo(k) {
  const a = C[k]; if (!a) return;
  if (aux.dataset.que === `canto-${k}`) aux.pause();
  URL.revokeObjectURL(a.url); C[k] = null;
  pintaArchivo(k);
  if (k === 'cancion') { pintaTramos(); dibujaCancion(); }
  (k === 'muestra' ? $('grabar-canto') : $(`subir-${k}`))?.focus();
}
function elige(k) { subiendoA = k; $('subir-canto').click(); }
$('subir-canto').addEventListener('change', (e) => { const f = e.target.files[0]; if (f && subiendoA) cargaArchivo(subiendoA, f, f.name); e.target.value = ''; });
$('subir-muestra').addEventListener('click', () => elige('muestra'));
async function cargaArchivo(k, blob, nombre, extra = {}) {
  const otros = ['cancion', 'musica', 'muestra'].filter((x) => x !== k).reduce((s, x) => s + (C[x]?.blob.size || 0), 0);
  if (blob.size + otros > MAX_CANTO) { aviso(`Entre los tres archivos pasan de 110 MB. Recorta ${k === 'cancion' ? 'la canción' : 'este archivo'} o usa un formato más liviano, como MP3.`, true); return; }
  if (C[k]) { if (aux.dataset.que === `canto-${k}`) aux.pause(); URL.revokeObjectURL(C[k].url); }
  const a = { nombre, blob, url: URL.createObjectURL(blob), dur: extra.dur || 0, grabada: !!extra.grabada, leyendo: !extra.dur };
  C[k] = a;
  if ($('aviso').classList.contains('error')) aviso('');
  pintaArchivo(k);
  if (!a.leyendo) return;
  try {
    const buf = await leeLigero(blob);
    a.dur = buf.duration;
    if (k === 'cancion') a.picos = picosLargos(buf, 480);
  } catch { a.dur = 0; }
  a.leyendo = false;
  if (C[k] !== a) return;
  pintaArchivo(k);
  if (k === 'cancion') {
    for (const t of C.tramos) { if (t.ini != null) t.ini = Math.min(t.ini, a.dur || t.ini); if (t.fin != null) t.fin = Math.min(t.fin, a.dur || t.fin); }
    pintaTramos(); dibujaCancion();
  }
  if (k === 'muestra' && a.dur && a.dur < 15) aviso(`La voz dura ${segs(a.dur)}. Con 30 a 60 s se parece más.`);
}
const grabarCanto = grabadora({
  btn: 'grabar-canto', caja: 'grabadora-canto', txt: 'grabar-canto-txt', nivel: 'nivel-canto', crono: 'crono-canto', max: 60, otra: 'Grabar',
  inicio: 'Grabando. Que cante o hable solo, de 30 a 60 s, y pulsa Detener.',
  listo: async (blob, info) => {
    let wavb = blob, dur = info.seg;
    try { const r = await aWav(blob, 44100); wavb = r.wav; dur = r.dur; }
    catch { /* el navegador no la decodifica: se manda tal cual y el servidor la convierte con ffmpeg */ }
    if (dur < 5) { aviso(`La grabación dura ${segs(dur)}. Necesito al menos 5 s; mejor 30 a 60.`, true); return; }
    const ext = wavb === blob ? (blob.type.includes('mp4') ? 'm4a' : 'webm') : 'wav';
    await cargaArchivo('muestra', wavb, `Grabación de ${segs(dur)}.${ext}`, { dur, grabada: true });
    aviso(dur < 20 ? `Grabación lista: ${segs(dur)}. Con 30 a 60 s se parece más.` : `Grabación lista: ${segs(dur)}. Escúchala para ver que se oiga clara.`);
  },
});
$('grabar-canto').addEventListener('click', grabarCanto);

/* tono: octava + ajuste fino */
const fino = paso('Ajuste fino', () => semi(C.fino), (d) => { C.fino = limita(C.fino + d, -6, 6); fino.refresca(); revisaTono(); });
fino.caja.title = 'Semitonos, además de la octava';
$('tono-fino').append(fino.caja);
function revisaTono() {
  const total = limita(C.base + C.fino, -24, 24), n = $('nota-tono');
  const choca = total % 12 !== 0;
  n.classList.toggle('ojo', choca);
  n.textContent = choca ? `Cambia la tonalidad: no calzará con la música (${semi(total)} semitonos).` : 'Para la voz de un niño sobre tu voz de adulto, prueba una octava arriba.';
}
function grupo(id, attr, alElegir) {
  const g = $(id), bs = [...g.querySelectorAll(`[${attr}]`)];
  const marca = (b, animar) => { bs.forEach((x) => x.setAttribute('aria-pressed', String(x === b))); pastilla(g, bs.indexOf(b), animar); };
  bs.forEach((b) => b.addEventListener('click', () => { marca(b, true); alElegir(b.getAttribute(attr)); }));
  marca(bs.find((b) => b.getAttribute('aria-pressed') === 'true') || bs[0], false);
}
grupo('tono-base', 'data-semitonos', (v) => { C.base = +v; revisaTono(); });
grupo('calidad', 'data-pasos', (v) => { C.pasos = +v; });
grupo('mezcla', 'data-mezcla', (v) => {
  C.mezcla = v;
  const p = $('partes'), abre = v === 'partes';
  p.classList.toggle('oculto', !abre);
  if (abre && !C.tramos.length) C.tramos.push({ ini: null, fin: null });
  if (abre) { pintaTramos(); requestAnimationFrame(dibujaCancion); if (mueve()) gsap.fromTo(p, { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: 0.28, ease: 'power3.out', clearProps: 'transform,opacity,visibility' }); }
});

/* tramos de «Por partes»: campos mm:ss y, si la canción se deja leer, su onda para marcarlos arrastrando */
const tramoListo = (t) => t.ini != null && t.fin != null && !Number.isNaN(t.ini) && !Number.isNaN(t.fin) && t.fin - t.ini >= 0.5;
function tramosValidos() {
  const v = C.tramos.filter(tramoListo).map((t) => [t.ini, t.fin]).sort((a, b) => a[0] - b[0]);
  const r = [];
  for (const [a, b] of v) { const u = r[r.length - 1]; if (u && a <= u[1]) u[1] = Math.max(u[1], b); else r.push([a, b]); }
  return r;
}
function pintaTramos(foco) {
  const ol = $('tramos'); ol.replaceChildren();
  const total = C.cancion?.dur || 0;
  C.tramos.forEach((t, i) => {
    const li = el('li', 'tramo-fila');
    const num = el('span', 'escena-num', String(i + 1)); num.setAttribute('aria-hidden', 'true');
    const campo = (clave, etiqueta) => {
      const inp = el('input'); inp.type = 'text'; inp.inputMode = 'decimal'; inp.autocomplete = 'off';
      inp.placeholder = clave === 'ini' ? '0:00' : '0:30'; inp.value = t[clave] == null || Number.isNaN(t[clave]) ? '' : fmtT(t[clave]);
      inp.setAttribute('aria-label', `${etiqueta} del tramo ${i + 1}, minutos y segundos`);
      inp.addEventListener('change', () => {
        const x = leeT(inp.value);
        t[clave] = x == null ? null : Number.isNaN(x) ? NaN : redondea(total ? Math.min(x, total) : x, 1);
        const mal = Number.isNaN(t[clave]) || (t.ini != null && t.fin != null && !(t.fin - t.ini >= 0.5));
        inp.setAttribute('aria-invalid', String(mal));
        if (Number.isNaN(t[clave])) aviso('Escribe el tiempo como 1:25 (minutos y segundos).', true);
        else if (mal) aviso(`En el tramo ${i + 1}, el final debe ir después del inicio.`, true);
        else { if ($('aviso').classList.contains('error')) aviso(''); if (!Number.isNaN(t[clave]) && t[clave] != null) inp.value = fmtT(t[clave]); }
        dur.textContent = tramoListo(t) ? segs(t.fin - t.ini) : '';
        dibujaCancion();
      });
      inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); inp.blur(); } });
      return inp;
    };
    const dur = el('span', 'tramo-dur', tramoListo(t) ? segs(t.fin - t.ini) : '');
    li.append(num, campo('ini', 'Inicio'), el('span', 'guion', '–'), campo('fin', 'Fin'), dur,
      icono(SVG.quitar, `Quitar el tramo ${i + 1}`, () => { C.tramos.splice(i, 1); pintaTramos(); dibujaCancion(); $('anadir-tramo').focus(); }, S.ocupado));
    ol.append(li);
  });
  $('anadir-tramo').disabled = C.tramos.length >= MAX_TRAMOS || S.ocupado;
  if (foco != null) ol.children[foco]?.querySelector('input')?.focus();
}
$('anadir-tramo').addEventListener('click', () => {
  if (C.tramos.length >= MAX_TRAMOS) return;
  const u = tramosValidos().at(-1), total = C.cancion?.dur || 0;
  const ini = u ? Math.min(u[1] + 5, total || u[1] + 5) : null;
  C.tramos.push(ini != null && (!total || ini + 1 <= total) ? { ini: redondea(ini, 1), fin: redondea(total ? Math.min(ini + 15, total) : ini + 15, 1) } : { ini: null, fin: null });
  pintaTramos(C.tramos.length - 1); dibujaCancion();
});

function dibujaCancion() {
  const lienzo = $('cancion-onda'), a = C.cancion;
  const ver = S.modo === 'cantar' && C.mezcla === 'partes' && !!a?.picos;
  lienzo.classList.toggle('oculto', !ver);
  $('nota-partes').textContent = ver ? 'Arrastra sobre la onda para marcar dónde canta la voz nueva, o escribe los tiempos. Un toque la escucha desde ahí.' : 'La voz nueva canta en estos tramos; en el resto queda la tuya.';
  if (!ver) return;
  const r = lienzo.getBoundingClientRect(), dpr = devicePixelRatio || 1;
  if (!r.width) return;
  lienzo.width = Math.round(r.width * dpr); lienzo.height = Math.round(r.height * dpr);
  const g = lienzo.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const css = getComputedStyle(document.documentElement);
  const on = css.getPropertyValue('--violeta').trim(), off = css.getPropertyValue('--borde').trim(), tinta = css.getPropertyValue('--tinta').trim();
  const W = r.width, H = r.height, X = (s) => (s / a.dur) * W;
  const rangos = C.tramos.filter(tramoListo).map((t) => [X(t.ini), X(t.fin)]);
  if (arr?.nuevo) rangos.push([X(Math.min(arr.nuevo[0], arr.nuevo[1])), X(Math.max(arr.nuevo[0], arr.nuevo[1]))]);
  g.globalAlpha = 0.14; g.fillStyle = on;
  for (const [x0, x1] of rangos) { g.beginPath(); if (g.roundRect) g.roundRect(x0, 0, x1 - x0, H, 6); else g.rect(x0, 0, x1 - x0, H); g.fill(); }
  const p = a.picos, w = W / p.length;
  p.forEach((v, k) => {
    const x = k * w, h = Math.max(2, v * (H - 10)), dentro = rangos.some(([x0, x1]) => x + w / 2 >= x0 && x + w / 2 <= x1);
    g.globalAlpha = dentro ? 1 : 0.45; g.fillStyle = dentro ? on : off;
    g.fillRect(x + w * 0.15, (H - h) / 2, Math.max(1, w * 0.7), h);
  });
  g.globalAlpha = 1; g.fillStyle = on;
  for (const [x0, x1] of rangos) { g.fillRect(x0, 0, 2, H); g.fillRect(Math.max(0, x1 - 2), 0, 2, H); }
  if (aux.dataset.que === 'canto-cancion' && !aux.paused && aux.duration) { g.fillStyle = tinta; g.fillRect(Math.min(W - 2, (aux.currentTime / aux.duration) * W), 0, 2, H); }
}
let arr = null;
(() => {
  const lienzo = $('cancion-onda');
  const seg = (e) => { const r = lienzo.getBoundingClientRect(); return limita(((e.clientX - r.left) / r.width) * C.cancion.dur, 0, C.cancion.dur); };
  lienzo.addEventListener('pointerdown', (e) => {
    if (!C.cancion?.dur || S.ocupado) return;
    const r = lienzo.getBoundingClientRect(), x = e.clientX - r.left, s = seg(e), X = (v) => (v / C.cancion.dur) * r.width;
    const cerca = matchMedia('(pointer: coarse)').matches ? 14 : 8;
    let modo = 'nuevo', t = null;
    for (const u of C.tramos.filter(tramoListo)) {
      if (Math.abs(x - X(u.ini)) < cerca) { modo = 'ini'; t = u; break; }
      if (Math.abs(x - X(u.fin)) < cerca) { modo = 'fin'; t = u; break; }
      if (x > X(u.ini) && x < X(u.fin)) { modo = 'mover'; t = u; }
    }
    arr = { modo, t, x0: e.clientX, s0: s, ini: t?.ini, fin: t?.fin, nuevo: null, movio: false };
    lienzo.setPointerCapture(e.pointerId);
  });
  lienzo.addEventListener('pointermove', (e) => {
    if (!arr) return;
    if (Math.abs(e.clientX - arr.x0) > 4) arr.movio = true;
    if (!arr.movio) return;
    const s = seg(e), d = s - arr.s0, tot = C.cancion.dur;
    if (arr.modo === 'nuevo') arr.nuevo = [arr.s0, s];
    else if (arr.modo === 'mover') { const largo = arr.fin - arr.ini, ini = limita(arr.ini + d, 0, tot - largo); arr.t.ini = redondea(ini, 1); arr.t.fin = redondea(ini + largo, 1); }
    else if (arr.modo === 'ini') arr.t.ini = redondea(limita(s, 0, arr.t.fin - 0.5), 1);
    else arr.t.fin = redondea(limita(s, arr.t.ini + 0.5, tot), 1);
    dibujaCancion();
  });
  const suelta = (e) => {
    if (!arr) return;
    const a = arr; arr = null;
    if (!a.movio) { toca(C.cancion.url, 'canto-cancion'); aux.currentTime = a.s0; dibujaCancion(); return; }
    if (a.modo === 'nuevo' && a.nuevo) {
      const ini = Math.min(...a.nuevo), fin = Math.max(...a.nuevo);
      if (fin - ini >= 0.5) {
        const vacio = C.tramos.findIndex((t) => !tramoListo(t));
        const nuevo = { ini: redondea(ini, 1), fin: redondea(fin, 1) };
        if (vacio >= 0) C.tramos[vacio] = nuevo;
        else if (C.tramos.length < MAX_TRAMOS) C.tramos.push(nuevo);
        else aviso(`Ya hay ${MAX_TRAMOS} tramos. Quita uno para marcar otro.`, true);
      }
    }
    C.tramos.sort((x, y) => (x.ini ?? 1e9) - (y.ini ?? 1e9));
    pintaTramos(); dibujaCancion();
    if (e.type === 'pointerup' && $('aviso').classList.contains('error')) aviso('');
  };
  lienzo.addEventListener('pointerup', suelta); lienzo.addEventListener('pointercancel', suelta);
})();
let rafCancion = 0;
const sigueCancion = () => { dibujaCancion(); if (!aux.paused && aux.dataset.que === 'canto-cancion') rafCancion = requestAnimationFrame(sigueCancion); };
aux.addEventListener('play', () => { cancelAnimationFrame(rafCancion); if (aux.dataset.que === 'canto-cancion') sigueCancion(); });
aux.addEventListener('pause', () => { cancelAnimationFrame(rafCancion); if (aux.dataset.que === 'canto-cancion') dibujaCancion(); });

/* voz entrenada (seed-vc/runs/<nombre>): opcional; con muestra guardada, la grabación deja de ser obligatoria */
let modelosCanto = [];
function pintaModelosCanto(lista) {
  const clave = lista.map((m) => m.nombre + (m.con_muestra ? '+' : '')).join(',');
  if (clave === modelosCanto.map((m) => m.nombre + (m.con_muestra ? '+' : '')).join(',')) return;
  modelosCanto = lista;
  const sel = $('modelo-canto'), antes = sel.value;
  sel.replaceChildren(new Option('Ninguna: uso solo la grabación', ''), ...lista.map((m) => new Option(m.nombre, m.nombre)));
  sel.value = lista.some((m) => m.nombre === antes) ? antes : (lista.length === 1 && !C.muestra ? lista[0].nombre : '');
  $('modelo-canto-caja').classList.toggle('oculto', !lista.length);
  cambiaModeloCanto();
}
function cambiaModeloCanto() {
  const m = modelosCanto.find((x) => x.nombre === $('modelo-canto').value);
  C.modelo = m ? m.nombre : '';
  $('modelo-canto-nota').classList.toggle('oculto', !m);
  $('modelo-canto-nota').textContent = m && m.con_muestra
    ? 'Con la voz entrenada se parece mucho más. La grabación es opcional: si no subes una, uso la que guardé al entrenar.'
    : 'Con la voz entrenada se parece mucho más. Igual sube o graba una muestra de esa misma voz.';
}
$('modelo-canto').addEventListener('change', cambiaModeloCanto);
const muestraGuardada = () => !!modelosCanto.find((x) => x.nombre === C.modelo)?.con_muestra;

/* convertir: se suben los archivos y se sondea el avance cada 1,5 s */
function validaCanto() {
  if (S.modelos?.cantar && !S.modelos.cantar.instalado) { aviso('El modo Cantar todavía se está descargando en esta Mac. Podrás convertir cuando termine.', true); return false; }
  if (C.ajeno) { aviso('Ya hay una canción en proceso en esta Mac. Espera a que termine.', true); return false; }
  if (!C.cancion) { aviso('Falta el paso 1: elige la canción original.', true); $('subir-cancion')?.focus(); return false; }
  if (C.cancion.leyendo || C.muestra?.leyendo) { aviso('Espera un momento: estoy leyendo los archivos.', true); return false; }
  if (!C.muestra && !muestraGuardada()) { aviso('Graba o sube la voz que va a cantar, o elige una voz entrenada.', true); $('grabar-canto').focus(); return false; }
  if (C.mezcla === 'partes') {
    const mal = C.tramos.findIndex((t) => (t.ini != null || t.fin != null) && !tramoListo(t));
    if (mal >= 0) { aviso(`Revisa el tramo ${mal + 1}: necesita inicio y final, y que dure al menos medio segundo.`, true); $('tramos').children[mal]?.querySelector('input')?.focus(); return false; }
    if (!tramosValidos().length) { aviso('Marca al menos un tramo donde cante la voz nueva.', true); $('tramos').querySelector('input')?.focus(); return false; }
  }
  if (!$('permiso-canto').checked) { aviso('Confirma que tienes permiso de la persona dueña de esta voz.', true); $('permiso-canto').focus(); return false; }
  return true;
}
async function convierte() {
  if (S.ocupado || !validaCanto()) return;
  const conf = { mezcla: C.mezcla, semitonos: limita(C.base + C.fino, -24, 24), pasos: C.pasos, nombre: C.cancion.nombre };
  S.cantando = true; ocupa(true); aviso(null);
  empiezaEspera('Subiendo los archivos a esta Mac'); R.avance = 0;
  try {
    const [cancion, muestraB64, musica] = await Promise.all([aBase64(C.cancion.blob), C.muestra ? aBase64(C.muestra.blob) : null, C.musica ? aBase64(C.musica.blob) : null]);
    const b = { cancion, muestra: muestraB64, semitonos: conf.semitonos, mezcla: conf.mezcla, separar: musica ? 'no' : 'auto', limpiar_muestra: $('limpiar-muestra').checked, pasos: conf.pasos };
    if (musica) b.musica = musica;
    if (C.modelo) b.modelo = C.modelo;
    if (!muestraB64) delete b.muestra;
    if (conf.mezcla === 'partes') b.tramos = tramosValidos().map(([x, y]) => [redondea(x, 2), redondea(y, 2)]);
    const r = await pide('/api/cantar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }, reconectando);
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.error || !d.id) throw new Aviso(d.error || (r.status === 413 ? 'Los archivos pesan demasiado (máximo ~110 MB entre todos).' : 'No pude empezar la conversión.'));
    quitaAvisoRed();
    C.id = d.id;
    try { sessionStorage.setItem('lab-canto', JSON.stringify({ id: d.id, ...conf })); } catch { /* sin memoria de sesión */ }
    await sigueCanto(d.id, conf);
  } catch (e) {
    terminaEspera(); restaura(); aviso(msg(e), true);
  } finally {
    C.id = null; S.cantando = false;
    try { sessionStorage.removeItem('lab-canto'); } catch { /* nada */ }
    ocupa(false); pintaTramos(); ['cancion', 'musica', 'muestra'].forEach(pintaArchivo);
  }
}
async function sigueCanto(id, conf, retoma) {
  for (;;) {
    const r = await pide(`/api/cantar/${id}`, { cache: 'no-store' }, reconectando);
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Aviso(d.error || 'Perdí el rastro de la canción. Vuelve a convertirla.');
    quitaAvisoRed();
    if (d.estado === 'error') throw new Aviso(d.error || 'No se pudo convertir la canción.');
    if (retoma && d.segundos) { R.t0 = performance.now() - d.segundos * 1000; retoma = false; }
    R.avance = limita((d.avance || 0) / 100, 0, 1);
    $('dato').textContent = `${d.estado === 'cola' ? 'En espera' : d.texto || 'Convirtiendo'} · ${d.avance || 0} %`;
    if (d.estado === 'listo') return listoCanto(id, d, conf);
    await espera(1500);
  }
}
async function listoCanto(id, d, conf) {
  $('dato').textContent = 'Trayendo la canción';
  const r = await pide(`/api/cantar/${id}/mezcla.wav`, {}, reconectando);
  if (!r.ok) throw new Aviso('No pude traer la canción convertida. Vuelve a intentar.');
  const blob = await r.blob();
  const hora = new Date().toTimeString().slice(0, 8).replace(/:/g, '');
  const base = `${API}/api/cantar/${id}/`, archivos = d.archivos || ['mezcla'];
  const extras = {};
  if (archivos.includes('voz')) extras.voz = { url: base + 'voz.wav', nombre: `voz-nueva-${hora}.wav` };
  if (archivos.includes('musica')) extras.musica = { url: base + 'musica.wav', nombre: `musica-${hora}.wav` };
  const dur = d.duracion || 0;
  const item = {
    id: S.nid++, de: 'canto', blob, url: URL.createObjectURL(blob), texto: conf.nombre.replace(/\.[^.]+$/, ''), voz: 'Voz nueva', modo: 'cantar', idioma: S.idioma, dur,
    nombre: `cancion-${hora}.wav`, extras,
    meta: `${MEZCLAS[conf.mezcla]} · ${fmt(dur)}`,
    dato: `${fmt(dur)} de canción · ${MEZCLAS[conf.mezcla]}${conf.semitonos ? ` · ${semi(conf.semitonos)} semitonos` : ''} · lista en ${fmt(d.segundos)}`,
  };
  S.historial.unshift(item);
  terminaEspera();
  aviso('Canción lista. Las descargas quedan en esta Mac durante 3 horas.');
  await muestra(item, true, false);
}
/* si la página se recarga a mitad de una conversión, se retoma el sondeo */
async function retomaCanto() {
  let g = null;
  try { g = JSON.parse(sessionStorage.getItem('lab-canto') || 'null'); } catch { g = null; }
  if (!g?.id) return;
  ponModo('cantar', false);
  C.id = g.id; S.cantando = true; ocupa(true); aviso(null);
  empiezaEspera('Retomando la conversión'); R.avance = 0;
  try { await sigueCanto(g.id, g, true); } catch (e) { terminaEspera(); restaura(); aviso(msg(e), true); } finally {
    C.id = null; S.cantando = false;
    try { sessionStorage.removeItem('lab-canto'); } catch { /* nada */ }
    ocupa(false);
  }
}
['cancion', 'musica', 'muestra'].forEach(pintaArchivo);
revisaTono();

/* ── arranque ── */
pintaAnimos();
ponIdioma('es', false); pintaFrase(); ponModo('describir', false); cuentas(); aviso(''); pintaLinea();
if (mueve()) gsap.from('.cabecera, .tarjeta', { autoAlpha: 0, y: 12, duration: 0.6, ease: 'power3.out', stagger: 0.06, clearProps: 'transform,opacity,visibility' });
cargaEstado();
retomaCanto();
window.__lab = S; // para las pruebas automáticas: solo lectura
})();
