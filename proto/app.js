/* Pandora · prototipo visual. JS plano. GSAP solo orquesta un momento por pantalla; sin GSAP todo queda en su estado final. */
(function () {
  'use strict';
  var Q = new URLSearchParams(location.search);
  var reducido = matchMedia('(prefers-reduced-motion: reduce)').matches || Q.get('mov') === '0';
  var G = null, uid = 0;
  var ORG = '160 88';
  var ANG = [0, 7, 22, 34, 46];          // ángulo de la tapa por etapa (grados)
  var LUZ = [0, 0.3, 0.75, 0.9, 1];      // luz dentro de la caja por etapa

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- Datos falsos ---------- */
  var MODOS = [
    { id: 'nube', chip: 'En la nube', titulo: 'Nube', txt: 'Todo se hace en nuestros servidores. Tu celular casi no trabaja ni se calienta.' },
    { id: 'mixto', chip: 'Mixto', titulo: 'Mixto', rec: 'Recomendado', txt: 'Tu equipo hace la vista previa, los efectos de voz y el video final; la nube crea las imágenes y los videos.' },
    { id: 'equipo', chip: 'En tu equipo', titulo: 'Mi equipo', txt: 'Todo lo que se pueda se hace aquí, sin cola. Gasta batería y puede calentar el celular.' }
  ];
  var CATS = [
    ['Paisaje', ['Amanecer sobre los Andes con neblina', 'Una laguna turquesa entre montañas', 'Un campo de lavanda al atardecer']],
    ['Animalitos', ['Un colibrí sobre una flor roja', 'Un gatito dormido sobre un libro', 'Una llama con bufanda en la nieve']],
    ['Personas', ['Una abuela tejiendo en el patio al atardecer', 'Un panadero sacando pan del horno', 'Dos amigos conversando en una feria']],
    ['Vehículos', ['Un tren bajando la sierra entre nubes', 'Una bicicleta roja frente a una pared azul', 'Un barquito en el lago Titicaca']],
    ['Lugares', ['Una plaza colonial al amanecer', 'Una cafetería acogedora con lluvia afuera', 'El malecón de Miraflores al atardecer']],
    ['Personajes animados', ['Un zorro astronauta con bufanda', 'Un robot jardinero regando tomates', 'Una nube sonriente que reparte lluvia']],
    ['Anime', ['Un joven viajero con mochila en un campo de flores', 'Una calle de pueblo bajo la lluvia con paraguas de colores', 'Un faro sobre un acantilado al amanecer']],
    ['Boceto', ['Un perro dormido, boceto a lápiz', 'Una casa de campo a tinta', 'Dos manos sosteniendo una taza, boceto']],
    ['Doodles', ['Estrellas y nubes dibujadas a mano', 'Un gato hecho de garabatos', 'Plantas y macetas en garabatos']]
  ];
  var ETAPAS = [
    { n: 'En cola', cab: 'En cola, posición 2 de 4', eta: 'Tarda unos 40 a 70 s', act: 'posición 2 de 4' },
    { n: 'Preparar la idea', cab: 'Preparando tu idea', eta: 'Tarda unos 40 a 70 s', act: 'en curso' },
    { n: 'Crear el video', cab: 'Creando el video', eta: 'Tarda unos 40 a 70 s', act: 'en curso' },
    { n: 'Ajustar el resultado', cab: 'Ajustando el resultado', eta: 'Faltan unos 10 a 20 s', act: 'en curso' },
    { n: 'Lista', cab: 'Lista', eta: 'Tu pieza está guardada', act: 'lista' }
  ];

  /* ---------- Dibujos ---------- */
  var CHISPA = 'M0-7C.7-1.8 1.8-.7 7 0C1.8.7.7 1.8 0 7C-.7 1.8-1.8.7-7 0C-1.8-.7-.7-1.8 0-7Z';
  function cajaSvg(id) {
    var s = [[66, 44, 1], [100, 16, 1.2], [136, 40, .9], [84, -6, .8], [122, -14, .85], [54, 8, .7]];
    var ch = s.map(function (p) { return '<g transform="translate(' + p[0] + ' ' + p[1] + ') scale(' + p[2] + ')"><path class="cj-chispa" d="' + CHISPA + '"/></g>'; }).join('');
    return '<svg class="caja-svg" viewBox="0 -30 200 190" aria-hidden="true" focusable="false"><defs>' +
      '<linearGradient id="cl' + id + '" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#FFE9A8" stop-opacity=".95"/><stop offset="1" stop-color="#F5BD55" stop-opacity="0"/></linearGradient>' +
      '<linearGradient id="cc' + id + '" x1=".1" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="#8F7CF5"/><stop offset="1" stop-color="#6A52E0"/></linearGradient>' +
      '<linearGradient id="ct' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#B2A5FF"/><stop offset="1" stop-color="#8F7CF5"/></linearGradient></defs>' +
      '<ellipse class="cj-sombra" cx="100" cy="150" rx="68" ry="7"/>' +
      '<ellipse class="cj-int" cx="100" cy="88" rx="60" ry="11"/>' +
      '<ellipse class="cj-fondo-luz cj-glow" cx="100" cy="90" rx="48" ry="6.5"/>' +
      '<g class="cj-luz"><path d="M52 91L148 91L172 -30L28 -30Z" fill="url(#cl' + id + ')"/></g>' +
      '<g class="cj-chispas">' + ch + '</g>' +
      '<path class="cj-cara" fill="url(#cc' + id + ')" d="M40 88A60 11 0 0 0 160 88V136Q160 148 148 148H52Q40 148 40 136Z"/>' +
      '<path class="cj-brillo" d="M49 106V132"/><path class="cj-banda" d="M41 120H159"/>' +
      '<path class="cj-estrella" d="M100 107c.6 5 1.6 6 6.6 6.6c-5 .6-6 1.6-6.6 6.6c-.6-5-1.6-6-6.6-6.6c5-.6 6-1.6 6.6-6.6Z"/>' +
      '<g class="cj-tapa"><path class="cj-tapa-f" fill="url(#ct' + id + ')" d="M38 88V76Q38 54 64 54H136Q162 54 162 76V88A62 11 0 0 1 38 88Z"/>' +
      '<path class="cj-borde" d="M40 87A60 9.5 0 0 0 160 87"/><path class="cj-tapa-b" d="M50 72Q54 63 68 62"/></g></svg>';
  }

  var estadoMime = {};
  function ponerMime(el) {
    el.classList.add('mascota-arpa');
    var px = +el.dataset.px;
    el.style.width = el.style.height = px + 'px';
    el.dataset.estado = el.dataset.mime;
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = window.Mime.svg('m' + (++uid));
  }
  function mimeEstado(el, estado, animar) {
    if (el._par) { el._par(); el._par = null; }
    el.dataset.estado = estado;
    if (animar && G) el._par = window.Mime.animar(G, el, estado);
  }
  function pararMimes(p) { $$('.mime', p).forEach(function (m) { if (m._par) { m._par(); m._par = null; } }); }

  function fijarCaja(box, ang, luz) {
    var tapa = $('.cj-tapa', box);
    if (G) G.set(tapa, { rotation: ang, svgOrigin: ORG });
    else tapa.setAttribute('transform', 'rotate(' + ang + ' 160 88)');
    $('.cj-luz', box).style.opacity = luz;
    $('.cj-glow', box).style.opacity = Math.min(1, luz * 1.1);
    $$('.cj-chispa', box).forEach(function (c, i) { c.style.opacity = luz > .5 ? (i < 3 ? 1 : .8) : 0; });
  }

  /* ---------- Hoja «Dónde se procesa» ---------- */
  function montarModo(p) {
    var actual = 0, btn = $$('[data-modo]', p), h = document.createElement('div');
    if (!btn.length) return;
    h.className = 'hoja'; h.setAttribute('role', 'dialog'); h.setAttribute('aria-modal', 'true'); h.setAttribute('aria-label', 'Dónde se procesa'); h.inert = true;
    h.innerHTML = '<div class="velo"></div><div class="panel"><h3>Dónde se procesa</h3><p class="sub">Se aplica a lo que viene.</p><div role="radiogroup" aria-label="Dónde se procesa">' +
      MODOS.map(function (m, i) {
        return '<button type="button" class="opcion" role="radio" aria-checked="' + (i === 0) + '" data-i="' + i + '"><span class="radio"></span><span><b>' + m.titulo + (m.rec ? '<span class="rec">' + m.rec + '</span>' : '') + '</b><small>' + m.txt + '</small></span></button>';
      }).join('') + '</div><button type="button" class="btn btn-pri">Listo</button></div>';
    p.appendChild(h);
    function pintar() {
      btn.forEach(function (b) {
        b.innerHTML = MODOS[actual].chip + '<svg class="ic" aria-hidden="true"><use href="#i-caret"/></svg>';
        b.setAttribute('aria-label', 'Dónde se procesa: ' + MODOS[actual].titulo);
      });
      $$('.opcion', h).forEach(function (o, i) { o.setAttribute('aria-checked', i === actual); });
    }
    function abrir(b) { h._ret = b; h.inert = false; h.classList.add('abierta'); var o = $$('.opcion', h)[actual]; if (o) o.focus({ preventScroll: true }); }
    function cerrar() { h.classList.remove('abierta'); h.inert = true; if (h._ret) h._ret.focus({ preventScroll: true }); }
    btn.forEach(function (b) { b.addEventListener('click', function () { abrir(b); }); });
    h.addEventListener('click', function (e) {
      var o = e.target.closest('.opcion');
      if (o) { actual = +o.dataset.i; pintar(); return; }
      if (e.target.closest('.btn') || e.target.classList.contains('velo')) cerrar();
    });
    h.addEventListener('keydown', function (e) { if (e.key === 'Escape') cerrar(); });
    pintar();
    p._abrirModo = function () { abrir(btn[0]); };
  }

  /* ---------- 2 · Describir ---------- */
  function montarDescribir(p) {
    var cont = $('#chips', p), ej = $('#ejemplos', p), idea = $('#idea', p), cat = 1;
    CATS.forEach(function (c, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'chip'; b.textContent = c[0]; b.setAttribute('aria-pressed', i === cat);
      b.addEventListener('click', function () { cat = i; pintar(); });
      cont.appendChild(b);
    });
    function pintar() {
      $$('.chip', cont).forEach(function (b, i) { b.setAttribute('aria-pressed', i === cat); });
      $('#e-ej', p).textContent = 'Ejemplos de ' + CATS[cat][0].toLowerCase();
      ej.innerHTML = '';
      CATS[cat][1].forEach(function (t) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'ejemplo'; b.textContent = t;
        b.addEventListener('click', function () { idea.value = t; idea.focus(); idea.setSelectionRange(t.length, t.length); });
        ej.appendChild(b);
      });
    }
    pintar();
  }

  /* ---------- 3 · Esperando ---------- */
  function montarEspera(p) {
    var ol = $('#etapas', p);
    ETAPAS.forEach(function (e) {
      var li = document.createElement('li');
      li.innerHTML = '<span class="m-e"></span><span class="n">' + e.n + '</span><span class="m"></span>';
      ol.appendChild(li);
    });
    p._etapa = -1;
  }
  function textoEtapa(p, n) {
    var e = ETAPAS[n];
    $('#cab3', p).textContent = e.cab;
    $('#eta3', p).textContent = e.eta;
    $$('#etapas li', p).forEach(function (li, i) {
      var s = i < n ? 'hecho' : i === n ? 'actual' : 'pendiente';
      li.dataset.s = s;
      $('.m', li).textContent = s === 'hecho' ? 'listo' : s === 'actual' ? ETAPAS[n].act : 'pendiente';
    });
  }
  function chispasEspera(p, n) {
    (p._chis || []).forEach(function (t) { t.kill(); });
    p._chis = [];
    var cs = $$('.cj-chispa', p);
    if (!G || n < 2 || n > 3) return;
    cs.forEach(function (c, i) {
      var tl = G.timeline({ repeat: -1, delay: i * 0.42 });
      tl.fromTo(c, { y: 8, opacity: 0, scale: 0.4, transformOrigin: '50% 50%' }, { y: -22, opacity: 1, scale: 1, duration: 0.7, ease: 'sine.out' })
        .to(c, { y: -52, opacity: 0, duration: 0.9, ease: 'sine.in' });
      p._chis.push(tl);
    });
  }
  function irEtapa(p, n, animar) {
    var box = $('.caja', p);
    textoEtapa(p, n);
    var corrida = p._etapa;
    p._etapa = n;
    if (G && animar && n >= corrida) {
      G.to($('.cj-tapa', box), { rotation: ANG[n], svgOrigin: ORG, duration: 0.9, ease: 'back.out(1.5)' });
      G.to($('.cj-luz', box), { opacity: LUZ[n], duration: 0.8, ease: 'power3.out' });
      G.to($('.cj-glow', box), { opacity: Math.min(1, LUZ[n] * 1.1), duration: 0.8 });
      if (n < 2) G.set($$('.cj-chispa', box), { opacity: 0 });
    } else {
      fijarCaja(box, ANG[n], LUZ[n]);
    }
    chispasEspera(p, n);
    var m = $('.mime', p);
    if (n === 4 && m.dataset.estado !== 'reposo') mimeEstado(m, 'reposo', true);
    else if (n < 4 && m.dataset.estado !== 'cargando') mimeEstado(m, 'cargando', true);
  }


  /* ---------- 5 · Editar ---------- */
  var PPS = 36, SEG = 15, PH0 = 4;
  var FILTROS = [['Natural', 'natural'], ['Cálido', 'calido'], ['Frío', 'frio'], ['Pastel', 'pastel'], ['Vintage', 'vintage'], ['B/N', 'bn']];
  var HERR = [
    ['Dividir', 'dividir', 'Corta el clip en el punto donde está el cursor.', ['Dividir en 0:04']],
    ['Recortar', 'recortar', 'Mueve las asas del clip o ajusta de a 0,1 s.', ['−0,1 s', '+0,1 s']],
    ['Velocidad', 'velocidad', 'Más lento o más rápido, solo en el clip elegido.', ['0,5×', '1×', '2×'], 1],
    ['Volumen', 'volumen', 'Volumen del clip elegido.', 'rango'],
    ['Filtros', 'filtros', '', 'filtros'],
    ['Transición', 'trans', 'Cómo pasa de un clip al siguiente.', ['Corte', 'Fundido', 'Deslizar'], 1],
    ['Texto', 'texto', 'Escribe sobre la pieza, con tres estilos.', ['Agregar texto']],
    ['Stickers', 'stickers', '24 dibujos de línea y color plano.', ['Elegir sticker']],
    ['Voz', 'voz', 'Graba tu voz o sube un audio.', ['Grabar']],
    ['Música', 'musica', '12 pistas ligeras, con volumen.', ['Elegir pista']],
    ['Formato', 'formato', 'Reels y TikTok, publicación o horizontal.', ['9:16', '1:1', '16:9'], 0]
  ];
  function fmt(t) { t = Math.max(0, Math.min(SEG, t)); var m = Math.floor(t / 60), s = Math.floor(t % 60); return m + ':' + (s < 10 ? '0' : '') + s; }
  function onda(w, h, sem) {
    var d = '', x = 2, i = 0, y = h / 2;
    while (x < w) {
      var a = Math.abs(Math.sin(i * 0.9 + sem) * 0.5 + Math.sin(i * 0.37 + sem * 2) * 0.3 + 0.45);
      a = Math.max(0.14, Math.min(1, a * 0.85));
      d += 'M' + x + ' ' + (y - a * y * 0.85).toFixed(1) + 'V' + (y + a * y * 0.85).toFixed(1);
      x += 4; i++;
    }
    return '<svg class="onda" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true"><path d="' + d + '"/></svg>';
  }
  var ESTRELLA = '<svg width="12" height="12" viewBox="-7 -7 14 14" aria-hidden="true"><path d="M0-6.5C.6-1.7 1.7-.6 6.5 0C1.7.6.6 1.7 0 6.5C-.6 1.7-1.7.6-6.5 0C-1.7-.6-.6-1.7 0-6.5Z" fill="#F5BD55" stroke="#E9A82C" stroke-width=".8"/></svg>';
  function montarEditor(p) {
    var L = $('#tl-lienzo', p), W = PPS * SEG;
    var ticks = '';
    for (var t = 0; t <= SEG; t++) ticks += '<i class="marca-t' + (t % 5 === 0 ? ' g' : '') + '" style="left:' + (t * PPS) + 'px"></i>' + (t % 5 === 0 ? '<span class="regla-n" style="left:' + (t * PPS) + 'px">' + fmt(t) + '</span>' : '');
    var vent = ['0 130 180 100', '0 150 180 100', '0 120 180 100', '0 160 180 100', '0 110 180 100', '0 140 180 100', '0 125 180 100', '0 155 180 100', '0 135 180 100'];
    var clips = '';
    for (var i = 0; i < 3; i++) {
      var th = '';
      for (var j = 0; j < 3; j++) th += '<svg viewBox="' + vent[i * 3 + j] + '" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><use href="#paisaje"/></svg>';
      clips += '<div class="clip' + (i === 0 ? ' sel' : '') + '" style="left:' + (i * 180 + 1) + 'px;width:178px"' + (i === 0 ? ' aria-label="Clip 1, seleccionado"' : '') + '><div class="mini">' + th + '</div>' + (i === 0 ? '<span class="asa i"></span><span class="asa d"></span>' : '') + '</div>';
    }
    L.innerHTML =
      '<div class="reg r-regla">' + ticks + '</div>' +
      '<div class="reg r-clips">' + clips + '</div>' +
      '<div class="reg r-txt"><span class="blq b-txt" style="left:' + (1 * PPS) + 'px;width:' + (5 * PPS) + 'px">Un colibrí en su flor</span></div>' +
      '<div class="reg r-stk"><span class="blq b-stk" style="left:' + (2 * PPS) + 'px;width:' + (3 * PPS) + 'px">' + ESTRELLA + 'Estrella</span><span class="blq b-stk" style="left:' + (11 * PPS) + 'px;width:' + (2 * PPS) + 'px">' + ESTRELLA + 'Flor</span></div>' +
      '<div class="reg r-voz"><span class="blq b-voz" style="left:' + (2 * PPS) + 'px;width:' + (8 * PPS) + 'px">' + onda(8 * PPS, 26, 1.3) + '</span></div>' +
      '<div class="reg r-mus"><span class="blq b-mus" style="left:0;width:' + W + 'px">' + onda(W, 26, 4.1) + '</span></div>' +
      '<i class="playhead" aria-hidden="true"></i>';

    var barra = $('#barra', p);
    HERR.forEach(function (h) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'herr'; b.dataset.h = h[1];
      b.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-' + h[1] + '"/></svg>' + h[0];
      b.setAttribute('aria-pressed', h[1] === 'filtros');
      b.addEventListener('click', function () { activa(h[1]); });
      barra.appendChild(b);
    });
    var panel = $('#ed-panel', p), foto = $('#foto', p), filtro = 'calido';
    function aplicar() { foto.dataset.filtro = filtro; }
    function activa(id) {
      $$('.herr', barra).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.h === id); });
      var h = HERR.filter(function (x) { return x[1] === id; })[0];
      if (G) G.fromTo(panel, { opacity: 0 }, { opacity: 1, duration: 0.2, clearProps: 'opacity' });
      if (h[3] === 'filtros') {
        panel.innerHTML = '<div class="filtros" role="group" aria-label="Filtros">' + FILTROS.map(function (f) {
          return '<button type="button" class="filt" data-f="' + f[1] + '" aria-pressed="' + (f[1] === filtro) + '"><span class="fcirc"><svg viewBox="40 110 100 100" preserveAspectRatio="xMidYMid slice" data-filtro="' + f[1] + '" aria-hidden="true"><use href="#paisaje"/></svg></span>' + f[0] + '</button>';
        }).join('') + '</div>';
        $$('.filt', panel).forEach(function (b) {
          b.addEventListener('click', function () { filtro = b.dataset.f; aplicar(); $$('.filt', panel).forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); });
        });
        return;
      }
      var ctrl = h[3] === 'rango'
        ? '<input class="rango" type="range" min="0" max="100" value="80" aria-label="Volumen del clip">'
        : '<div class="fila-ch">' + h[3].map(function (t, i) { return '<button type="button" class="chip"' + (h[4] !== undefined ? ' aria-pressed="' + (i === h[4]) + '"' : '') + '>' + t + '</button>'; }).join('') + '</div>';
      panel.innerHTML = '<p class="tx">' + h[2] + '</p>' + ctrl;
      if (h[4] !== undefined) $$('.chip', panel).forEach(function (c) { c.addEventListener('click', function () { $$('.chip', panel).forEach(function (x) { x.setAttribute('aria-pressed', x === c); }); }); });
    }
    p._ed = { activa: activa };
    activa('filtros'); aplicar();

    var play = $('#ed-play', p), ph = $('.playhead', p), tt = $('#ed-t', p), jugando = false;
    function hora(x) { tt.firstChild.nodeValue = fmt(x / PPS); }
    function icono() { play.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-' + (jugando ? 'pausa' : 'play') + '"/></svg>'; play.setAttribute('aria-label', jugando ? 'Pausar' : 'Reproducir'); }
    play.addEventListener('click', function () {
      jugando = !jugando; icono();
      if (!G) return;
      if (p._play) { p._play.kill(); p._play = null; }
      if (!jugando) return;
      var x0 = G.getProperty(ph, 'x'); if (x0 >= W - 2) x0 = 0;
      p._play = G.fromTo(ph, { x: x0 }, { x: W, duration: (W - x0) / PPS, ease: 'none', onUpdate: function () { hora(G.getProperty(ph, 'x')); }, onComplete: function () { jugando = false; icono(); } });
    });
  }

  /* ---------- Momentos GSAP (uno por pantalla) ---------- */
  var MOMENTOS = {
    1: function (p) {
      var box = $('.caja', p), tapa = $('.cj-tapa', box), luz = $('.cj-luz', box), glow = $('.cj-glow', box), ch = $$('.cj-chispa', box);
      var m = $('.mime', p);
      G.set(tapa, { rotation: 0, svgOrigin: ORG }); G.set([luz, glow], { opacity: 0 }); G.set(ch, { opacity: 0, scale: 0.3, transformOrigin: '50% 50%' });
      G.timeline()
        .to(tapa, { rotation: 8, svgOrigin: ORG, duration: 0.8, ease: 'back.out(1.6)' }, 0.1)
        .to([luz, glow], { opacity: 0.85, duration: 0.7, ease: 'power3.out' }, 0.2)
        .to(ch, { opacity: 1, scale: 1, y: 0, duration: 0.5, ease: 'back.out(1.6)', stagger: 0.04 }, 0.5)
        .fromTo(box, { y: 0 }, { y: -4, duration: 1.2, ease: 'sine.inOut', yoyo: true, repeat: 1 }, 0.4)
        .call(function () { mimeEstado(m, 'reposo', true); }, null, 2.4);
    },
    2: function (p) {
      var cs = $$('.chip', p);
      G.from(cs, { opacity: 0, y: 8, duration: 0.32, ease: 'power3.out', stagger: 0.04, delay: 0.05 });
      G.from($$('.ejemplo', p), { opacity: 0, y: 8, duration: 0.32, ease: 'power3.out', stagger: 0.04, delay: 0.5 });
    },
    3: function (p) {
      var n = p._etapaInicial, box = $('.caja', p);
      G.set($('.cj-tapa', box), { rotation: 0, svgOrigin: ORG }); G.set([$('.cj-luz', box), $('.cj-glow', box)], { opacity: 0 }); G.set($$('.cj-chispa', box), { opacity: 0 });
      p._etapa = 0; textoEtapa(p, 0);
      var tl = G.timeline();
      for (var i = 1; i <= n; i++) (function (k) { tl.call(function () { irEtapa(p, k, true); }, null, 0.25 + (k - 1) * 0.65); })(i);
      if (n === 0) irEtapa(p, 0, false);
    },
    5: function (p) {
      var ph = $('.playhead', p), tt = $('#ed-t', p), asas = $$('.asa', p);
      if (p._play) { p._play.kill(); p._play = null; }
      G.set(ph, { x: 0 }); G.set(asas, { opacity: 0, scaleY: 0.6, transformOrigin: '50% 50%' });
      tt.firstChild.nodeValue = '0:00';
      G.timeline()
        .to(ph, { x: PH0 * PPS, duration: 1.1, ease: 'power3.out', onUpdate: function () { tt.firstChild.nodeValue = fmt(G.getProperty(ph, 'x') / PPS); } }, 0.1)
        .to(asas, { opacity: 1, scaleY: 1, duration: 0.4, ease: 'back.out(1.6)', stagger: 0.08 }, 0.6);
    },
    4: function (p) {
      var pieza = $('.pieza svg', p), fondo = $('.luz-f', p), m = $('.mime', p);
      G.set(pieza, { opacity: 0, y: 18 });
      G.set(fondo, { opacity: 0, scale: 0.8 });
      G.timeline()
        .to(fondo, { opacity: 1, scale: 1.05, duration: 0.5, ease: 'power3.out' }, 0)
        .to(pieza, { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out' }, 0.15)
        .to(fondo, { opacity: 0, duration: 0.7, ease: 'sine.in' }, 0.7)
        .call(function () { mimeEstado(m, 'celebrando', true); }, null, 0.55)
        .call(function () { mimeEstado(m, 'reposo', true); }, null, 4.9);
    }
  };

  function reproducir(p) {
    var n = +p.dataset.n;
    if (!G) return;
    if (p._ctx) p._ctx.revert();
    (p._chis || []).forEach(function (t) { t.kill(); }); p._chis = [];
    pararMimes(p);
    var m = $('.mime', p);
    mimeEstado(m, m.dataset.mime, false);
    if (n === 3) { p._etapa = -1; }
    p._ctx = G.context(function () { MOMENTOS[n](p); }, p);
    mimeEstado(m, m.dataset.mime, n !== 1 && n !== 4);   // en 1 y 4 el estado lo mueve el momento
    if (n === 1) mimeEstado(m, 'saludando', true);
  }

  /* ---------- Arranque ---------- */
  function iniciar() {
    var css = document.createElement('style'); css.textContent = window.Mime.css; document.head.appendChild(css);
    $$('[data-caja]').forEach(function (c) { c.innerHTML = cajaSvg(++uid); });
    $$('[data-mime]').forEach(ponerMime);
    var inicial = Math.max(0, Math.min(4, +(Q.get('etapa') || 2)));
    $$('.pantalla').forEach(montarModo);
    montarDescribir($('#p2'));
    montarEditor($('#p5'));
    var p3 = $('#p3'); montarEspera(p3); p3._etapaInicial = inicial;

    // Estado final sin movimiento
    fijarCaja($('.caja', $('#p1')), 8, 0.85);
    irEtapa(p3, inicial, false);

    // Navegación de prueba (solo cuando una pantalla se abre sola)
    var solo = document.documentElement.dataset.solo;
    $$('[data-ir]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (!solo) return;
        var u = new URLSearchParams(location.search); u.set('pantalla', b.dataset.ir); u.delete('hoja'); location.search = u.toString();
      });
    });
    $$('[data-rep]').forEach(function (b) { b.addEventListener('click', function () { reproducir($('#p' + b.dataset.rep)); }); });
    $$('[data-etapa]').forEach(function (b) {
      b.addEventListener('click', function () {
        var n = +b.dataset.etapa;
        $$('[data-etapa]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
        if (n < p3._etapa) { p3._etapaInicial = n; reproducir(p3); } else irEtapa(p3, n, true);
      });
    });
    $$('[data-etapa]').forEach(function (x) { x.setAttribute('aria-pressed', +x.dataset.etapa === inicial); });
    if (solo === '3') $('.e-espera .caja', p3).addEventListener('click', function () {
      if (p3._etapa < 4) irEtapa(p3, p3._etapa + 1, true); else { var u = new URLSearchParams(location.search); u.set('pantalla', 4); location.search = u.toString(); }
    });

    if (Q.get('hoja') === 'modo' && solo) { var p = $('#p' + solo); setTimeout(function () { p._abrirModo(); }, 30); }

    // Mime con su expresión CSS (sin GSAP). Estados finales de pantalla en reposo.
    if (reducido) return;
    var s = document.createElement('script');
    s.src = 'gsap.min.js';
    s.onload = function () {
      G = window.gsap;
      document.addEventListener('visibilitychange', function () { G.globalTimeline.paused(document.hidden); });
      $$('.pantalla').forEach(function (p) {
        if (solo && p.dataset.n !== solo) return;
        if (Q.get('hoja')) return;
        reproducir(p);
      });
    };
    (window.requestIdleCallback || function (f) { setTimeout(f, 60); })(function () { document.head.appendChild(s); });
  }
  iniciar();
})();
