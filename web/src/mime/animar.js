// Movimiento de Mime con GSAP (cargado de forma perezosa por Mime.jsx). Portado de lms/web/src/lib/mascota-anim.ts.
//
// Una animación por estado. La expresión fija de cada estado (ojos, cejas, boca, inclinación) ya la
// pone el CSS del componente; aquí solo va lo que se mueve: respirar, parpadear, cuerdas que vibran y
// notas que suben. Las notas son paths propios (corchea, corcheas y semicorcheas unidas, clave de sol,
// destellos de estrella y los signos de Mime: «!», «?» y «z» dibujados como notas), nunca emojis ni fuentes; suben con vaivén, giran un poco, se desvanecen y
// se borran solas. Pocas a la vez y solo transformaciones y opacidad, para que no pese.
//
// animarMascota devuelve la función que lo para todo y deja la mascota como la dibujó el SVG.


const NS = "http://www.w3.org/2000/svg";
const PIE = "70 111"; // punto de apoyo: ahí se mece, respira y aterriza
const CARA = "82.5 83";
const OJO_I = "72 80";
const OJO_D = "93 80";
const HOMBRO = "110.4 70";
const JOYA = "27 11.4";

// Formas dibujadas en un cuadro de ~18 de alto, con la cabeza de la nota en el origen.
// Cabeza ovalada e inclinada, en coordenadas relativas para poder moverla.
const cabeza = (dx = 0, dy = 0) => `M${+(dx - 4.3).toFixed(1)} ${+(dy + 1.3).toFixed(1)}c-.3-2.8 3-5 6-4.7c2.2.2 3.2 1.9 2.4 3.9c-.8 2.2-4 3.4-6.4 3c-1.2-.3-1.8-1.1-2-2.2z`;
const CABEZA = cabeza();
export const FORMAS = {
  corchea: `${CABEZA}M3.2-.2V-15.4H4.9V-.6ZM4.9-15.4C5.3-11.8 10.8-10.8 9.8-4.8C9.4-3 8.6-2.2 8.6-2.2C9.2-5.8 7.8-8.7 4.9-9.6Z`,
  corcheas: `${CABEZA}${cabeza(11, -3)}M3.2-.2V-15.4H4.9V-.6ZM14.2-3.2V-18.4H15.9V-3.6ZM3.2-15.4L15.9-18.9V-15.9L3.2-12.4Z`,
  semicorcheas: `${CABEZA}${cabeza(11, -3)}M3.2-.2V-15.4H4.9V-.6ZM14.2-3.2V-18.4H15.9V-3.6ZM3.2-15.4L15.9-18.9V-16.4L3.2-12.9ZM3.2-11L15.9-14.5V-12L3.2-8.5Z`,
  // De trazo: espiral, tallo y gancho con su punto.
  clave: "M1.7 3.9C1.6 6.1-2.3 6.2-2.6 3.4C-2.9.3.7-1.9 3.3-.5C6.5 1.3 5.6 7.1 1 7.4C-4.4 7.8-6.7 2.6-4 -1.7C-1.6-5.5 2.7-8.4 3.4-13.1C3.8-16.1 2.4-18.7.7-17.6C-1.3-16.3-.8-11 .2-5L1.9 9.7C2.2 12.4-.4 13.7-2.1 12.5",
  // «!»: una nota estirada (tallo largo con banderín) y su cabeza como punto.
  exclama: "M-1.7-15.6H1.7L.7 1.4H-.7ZM1.7-15.6C2.3-12.7 6.4-12 5.8-8C5.5-6.8 5-6.2 5-6.2C5.3-8.8 4-10.6 1.5-11.4ZM-2.6 6.4c-.2-1.7 1.8-3 3.6-2.8c1.4.1 2 1.1 1.5 2.3c-.5 1.3-2.4 2-3.9 1.8c-.7-.2-1.1-.7-1.2-1.3z",
  // De trazo: «?» enroscado como banderín, con su punto; «z» de sueño.
  pregunta: "M-3.8-9.6C-3.8-14 4-14.4 4-9.4C4-6 0-5.6 0-1.8V.6M-.9 5.6a.9.9 0 1 0 1.8 0a.9.9 0 1 0-1.8 0",
  zeta: "M-3.4-3.2H3.4L-3.4 3.2H3.4",
  destello: "M0-6.5C.6-1.7 1.7-.6 6.5 0C1.7.6.6 1.7 0 6.5C-.6 1.7-1.7.6-6.5 0C-1.7-.6-.6-1.7 0-6.5Z",
};
const TRAZO = { clave: "1.7", pregunta: "2.2", zeta: "1.9" };
const ORO = "var(--atlas-oro, #f2c14e)";
const TEAL = "var(--atlas-teal, #7fe0d2)";
const ESTRELLA = "var(--atlas-estrella, #f3f0ff)";
const TONOS = [ORO, TEAL, ESTRELLA];

const azar = (a, b) => a + Math.random() * (b - a);
const uno = (xs) => xs[Math.floor(Math.random() * xs.length)];


export function animarMascota(gsap, raiz, estado) {
  const $ = (s) => raiz.querySelector(s);
  const capa = $(".ma-notas");
  if (!capa) return () => {};
  const salto = $(".ma-salto"), mecer = $(".ma-mecer"), cara = $(".ma-cara"), cejas = $(".ma-cejas");
  const sombra = $(".ma-sombra"), joya = $(".ma-joya"), mejillas = $(".ma-mejillas");
  const ojoI = $(".ma-ojo.ma-i"), ojoD = $(".ma-ojo.ma-d"), canta = $(".ma-b-canta"), bocaO = $(".ma-b-o");
  const brazo = $(".ma-brazo"), hoja = $(".ma-hoja");
  const cuerdas = Array.from(raiz.querySelectorAll(".ma-cuerda"));
  const animados = [salto, mecer, cara, cejas, sombra, joya, mejillas, ojoI, ojoD, canta, bocaO, brazo, hoja].filter(Boolean);

  // Lo que corre: lo efímero sale solo de la lista al terminar; lo que se repite queda hasta parar.
  const vivas = new Set();
  const guarda = (a) => {
    vivas.add(a);
    a.then(() => vivas.delete(a));
    return a;
  };
  const siempre = (a) => (vivas.add(a), a);
  /** Repite `fn` cada [min, max] segundos (al azar), hasta que se pare todo. */
  const cada = (min, max, fn, primera = azar(min, max)) => {
    let t = gsap.delayedCall(primera, function paso() {
      fn();
      t = gsap.delayedCall(azar(min, max), paso);
    });
    siempre({ kill: () => t.kill() });
  };

  // ---- Piezas ----
  let notas = 0;
  const nota = (o, max) => {
    if (notas >= max) return;
    const forma = o.forma ?? "corchea";
    const g = document.createElementNS(NS, "g");
    const p = document.createElementNS(NS, "path");
    g.setAttribute("class", "ma-nota");
    p.setAttribute("d", FORMAS[forma]);
    const color = o.color ?? uno(TONOS);
    const trazo = TRAZO[forma];
    if (trazo) Object.assign(p.style, { fill: "none", stroke: color, strokeWidth: trazo, strokeLinecap: "round", strokeLinejoin: "round" });
    else p.style.fill = color;
    g.appendChild(p);
    capa.appendChild(g);
    notas++;
    const dur = o.dur ?? 2.2, escala = o.escala ?? 0.8, amp = o.amp ?? 3, giro = o.giro ?? 12;
    gsap.set(g, { x: o.x, y: o.y, scale: 0.2, opacity: 0, transformOrigin: "50% 50%" });
    const tl = gsap.timeline({ onComplete: () => { g.remove(); notas--; } });
    tl.to(g, { scale: escala, opacity: 1, duration: 0.4, ease: "back.out(2.2)" }, 0)
      .to(g, { y: o.y - (o.subida ?? 60), x: o.x + (o.deriva ?? 0), duration: dur, ease: "sine.out" }, 0)
      .to(g, { opacity: 0, duration: dur * 0.4, ease: "power1.in" }, dur * 0.6)
      // vaivén: tres medias ondas de seno, con un giro que acompaña
      .fromTo(p, { x: -amp, rotation: -giro }, { x: amp, rotation: giro, transformOrigin: "50% 50%", duration: dur / 3, ease: "sine.inOut", yoyo: true, repeat: 2 }, 0);
    // «gira»: se voltea como una moneda mientras sube
    if (o.voltea) tl.fromTo(p, { scaleX: 1 }, { scaleX: -1, transformOrigin: "50% 50%", duration: 0.6, ease: "sine.inOut", yoyo: true, repeat: Math.max(1, Math.round(dur / 0.6) - 1) }, 0);
    guarda(tl);
  };
  // Destello de estrella: aparece girando y se apaga casi en su sitio.
  const destello = (x, y, escala = 0.7, color = ORO) =>
    nota({ x, y, forma: "destello", color, escala, dur: 0.9, subida: 8, amp: 0, giro: 0 }, 14);

  const pulsar = (i, fuerza = 1) => {
    const c = cuerdas[i];
    if (!c) return;
    const [x, a, b] = (c.dataset.c ?? "").split(" ").map(Number);
    const m = ((a + b) / 2).toFixed(1);
    const d = (v) => `M${x} ${a}Q${+(x + v * fuerza).toFixed(2)} ${m} ${x} ${b}`;
    const tl = gsap.timeline();
    for (const v of [2.6, -2.1, 1.6, -1.15, 0.7, -0.35, 0]) tl.to(c, { attr: { d: d(v) }, duration: 0.045, ease: "sine.inOut" });
    tl.fromTo(c, { strokeWidth: 1.15 + 0.7 * fuerza, opacity: 1 }, { strokeWidth: 1.15, opacity: 0.9, duration: 0.32, ease: "power1.out", clearProps: "strokeWidth,opacity" }, 0);
    guarda(tl);
  };
  const glisando = (paso = 0.035) => cuerdas.forEach((_c, i) => guarda(gsap.delayedCall(i * paso, () => pulsar(i, 0.9))));

  const parpadeo = (lento = false) => {
    const ojos = [ojoI, ojoD].filter(Boolean);
    const tl = gsap.timeline();
    const cerrar = (t) => {
      ojos.forEach((o, i) => tl.to(o, { scaleY: 0.08, svgOrigin: i ? OJO_D : OJO_I, duration: lento ? 0.11 : 0.07, ease: "power2.in" }, t));
      ojos.forEach((o, i) => tl.to(o, { scaleY: 1, svgOrigin: i ? OJO_D : OJO_I, duration: lento ? 0.2 : 0.13, ease: "power2.out" }, t + (lento ? 0.13 : 0.08)));
    };
    cerrar(0);
    if (!lento && Math.random() < 0.25) cerrar(0.28); // a veces, doble
    guarda(tl);
  };
  const parpadear = (min = 2.4, max = 5.2, lento = false) => cada(min, max, () => parpadeo(lento));

  const respirar = (dur = 2.4, cuanto = 0.028) =>
    siempre(gsap.to(mecer, { scaleY: 1 + cuanto, scaleX: 1 - cuanto * 0.4, svgOrigin: PIE, duration: dur, ease: "sine.inOut", yoyo: true, repeat: -1 }));
  const mecerse = (grados, dur, el = mecer, origen = PIE) => {
    if (!el) return;
    gsap.set(el, { rotation: -grados, svgOrigin: origen });
    siempre(gsap.to(el, { rotation: grados, svgOrigin: origen, duration: dur, ease: "sine.inOut", yoyo: true, repeat: -1 }));
  };
  const brillo = () => guarda(gsap.timeline()
    .to(joya, { scale: 1.45, rotation: 45, svgOrigin: "27 11.4", duration: 0.32, ease: "back.out(3)" })
    .to(joya, { scale: 1, rotation: 90, svgOrigin: "27 11.4", duration: 0.5, ease: "sine.inOut" }));

  // Saludo con la mano: `veces` idas y vueltas desde el hombro y vuelta a la pose.
  const ola = (veces, paso = 0.16) => {
    const tl = gsap.timeline({ defaults: { svgOrigin: HOMBRO, ease: "sine.inOut", duration: paso } });
    for (let k = 0; k < veces; k++) tl.to(brazo, { rotation: 20 }).to(brazo, { rotation: -14 });
    guarda(tl.to(brazo, { rotation: 0, duration: 0.25 }));
  };
  const saltito = (alto) => guarda(gsap.timeline()
    .to(salto, { y: -alto, duration: 0.18, ease: "power2.out" })
    .to(salto, { y: 0, duration: 0.2, ease: "power2.in" })
    .to(mecer, { scaleY: 0.93, scaleX: 1.05, svgOrigin: PIE, duration: 0.07, ease: "power2.out" })
    .to(mecer, { scaleY: 1, scaleX: 1, svgOrigin: PIE, duration: 0.5, ease: "elastic.out(1, 0.45)" }));
  /** Llama a `fn` a pulso fijo (s) hasta que se pare todo. */
  const pulso = (periodo, fn) => {
    const t = gsap.delayedCall(periodo, function golpe() {
      fn();
      t.restart(true);
    });
    siempre(t);
  };
  const xCuerda = (i) => Number((cuerdas[i]?.dataset.c ?? "56").split(" ")[0]);

  // Las notas nacen entre las cuerdas.
  const desdeCuerdas = () => ({ x: azar(42, 70), y: azar(42, 66) });

  // ---- Un estado, una animación ----
  const estados = {
    reposo() {
      respirar();
      mecerse(1.6, 3.8, cara, CARA);
      parpadear();
      cada(4, 8, brillo, 2);
    },

    escuchando() {
      guarda(gsap.timeline()
        .from(ojoI, { scale: 0.8, svgOrigin: OJO_I, duration: 0.55, ease: "back.out(3)" }, 0)
        .from(ojoD, { scale: 0.8, svgOrigin: OJO_D, duration: 0.55, ease: "back.out(3)" }, 0)
        .from(cejas, { y: 2, duration: 0.45, ease: "back.out(3)" }, 0.05)
        .from(mecer, { rotation: 3, svgOrigin: PIE, duration: 0.7, ease: "back.out(2)" }, 0));
      respirar(2.2, 0.022);
      // «Ajá»: dos asentimientos cortos de vez en cuando.
      cada(2.4, 4.2, () => guarda(gsap.timeline()
        .to(cara, { y: 1.4, duration: 0.14, ease: "sine.inOut", yoyo: true, repeat: 3 })), 1.2);
      // Las cuerdas resuenan apenas con lo que oye.
      cada(1.6, 3, () => pulsar(Math.floor(azar(0, cuerdas.length)), 0.35));
      parpadear(2.8, 5.6);
    },

    pensando() {
      respirar(3, 0.02);
      mecerse(1.4, 3.2);
      siempre(gsap.to(cara, { x: 1.3, duration: 2.6, ease: "sine.inOut", yoyo: true, repeat: -1 }));
      cada(1.5, 2.3, () => nota({
        x: azar(44, 62), y: azar(30, 40), forma: Math.random() < 0.7 ? "corchea" : "corcheas",
        color: uno([ESTRELLA, TEAL]), escala: azar(0.5, 0.7), dur: 3.6, subida: azar(44, 58), deriva: azar(6, 14), amp: 2.2,
      }, 3), 0.4);
      cada(3, 6, brillo, 1.5);
      parpadear(3, 6);
    },

    hablando() {
      // Pulso de 0,5 s: en cada tiempo se pulsa una cuerda; cada dos, sale una nota.
      siempre(gsap.to(mecer, { y: -1.2, duration: 0.25, ease: "sine.inOut", yoyo: true, repeat: -1 }));
      mecerse(1.8, 2);
      let tiempo = 0;
      const pulso = gsap.delayedCall(0.5, function golpe() {
        pulsar(Math.floor(azar(0, cuerdas.length)), azar(0.6, 1));
        if (tiempo++ % 2 === 0) {
          const f = Math.random();
          nota({
            ...desdeCuerdas(), forma: f < 0.55 ? "corchea" : f < 0.85 ? "corcheas" : "semicorcheas",
            escala: azar(0.6, 0.95), dur: azar(2, 2.6), subida: azar(56, 76), deriva: azar(-16, 10), amp: azar(2.5, 4),
          }, 4);
        }
        pulso.restart(true);
      });
      siempre(pulso);
      // Sílabas: la boca abre y cierra a ritmo irregular, con pausas como entre frases.
      let silaba = null;
      const hablar = () => {
        const pausa = Math.random() < 0.12;
        silaba = gsap.to(canta, {
          scaleY: pausa ? 0.3 : azar(0.45, 1), scaleX: azar(0.92, 1.06), svgOrigin: "82.5 88.4",
          duration: pausa ? 0.28 : azar(0.09, 0.17), ease: "sine.inOut", onComplete: hablar,
        });
      };
      hablar();
      siempre({ kill: () => silaba?.kill() });
      parpadear(2.6, 4.8);
    },

    celebrando() {
      const saltar = (n) => {
        const grande = n === 0;
        const alto = grande ? 20 : 13;
        const tl = gsap.timeline();
        tl.to(mecer, { scaleY: 0.9, scaleX: 1.07, svgOrigin: PIE, duration: 0.14, ease: "power2.out" })
          .addLabel("arriba")
          .to(salto, { y: -alto, duration: 0.3, ease: "power2.out" }, "arriba")
          .to(mecer, { scaleY: 1.06, scaleX: 0.96, svgOrigin: PIE, duration: 0.18, ease: "power2.out" }, "arriba")
          .to(sombra, { scale: 0.62, opacity: 0.08, svgOrigin: "72 113.6", duration: 0.3, ease: "power2.out" }, "arriba")
          .to(mecer, { scaleY: 1, scaleX: 1, svgOrigin: PIE, duration: 0.2, ease: "sine.out" }, "arriba+=0.18")
          // En lo alto: guiño apretado, la joya brilla y las cuerdas hacen un glisando.
          .to(ojoD, { scale: 1.25, svgOrigin: OJO_D, duration: 0.12, ease: "power2.out", yoyo: true, repeat: 1 }, "arriba+=0.2")
          .call(() => {
            glisando();
            brillo();
            const cuantas = grande ? 6 : 3;
            for (let i = 0; i < cuantas; i++) {
              const f = Math.random();
              nota({
                x: azar(30, 96), y: azar(26, 60), forma: f < 0.4 ? "corchea" : f < 0.7 ? "corcheas" : f < 0.9 ? "semicorcheas" : "clave",
                escala: azar(0.6, 1), dur: azar(1.7, 2.4), subida: azar(60, 90), deriva: azar(-24, 24), amp: azar(3, 5),
              }, 9);
            }
            for (let i = 0; i < (grande ? 5 : 3); i++) destello(azar(8, 116), azar(-14, 50), azar(0.5, 0.95), i % 2 ? ESTRELLA : ORO);
          }, [], "arriba+=0.22")
          .to(salto, { y: 0, duration: 0.26, ease: "power2.in" }, "arriba+=0.3")
          .to(sombra, { scale: 1, opacity: 0.22, svgOrigin: "72 113.6", duration: 0.26, ease: "power2.in" }, "arriba+=0.3")
          .to(mecer, { scaleY: 0.92, scaleX: 1.06, svgOrigin: PIE, duration: 0.08, ease: "power2.out" }, "arriba+=0.56")
          .to(mecer, { scaleY: 1, scaleX: 1, svgOrigin: PIE, duration: 0.6, ease: "elastic.out(1, 0.4)" });
        guarda(tl);
        // Tres saltos (uno grande y dos de eco); después se queda contenta, meciéndose.
        if (n < 2) guarda(gsap.delayedCall(1.35, () => saltar(n + 1)));
        else guarda(gsap.delayedCall(1.6, () => {
          mecerse(3, 0.9);
          cada(1.2, 2, () => nota({ ...desdeCuerdas(), escala: azar(0.6, 0.85), subida: azar(50, 70), deriva: azar(-12, 12) }, 3), 0.3);
          cada(1.4, 2.6, () => destello(azar(10, 112), azar(-6, 40), azar(0.45, 0.7)), 0.6);
        }));
      };
      saltar(0);
      siempre(gsap.to(mejillas, { opacity: 0.85, duration: 0.8, ease: "sine.inOut", yoyo: true, repeat: -1 }));
    },

    animando() {
      // Se mece despacio, como quien acompaña; una sola nota suave, y otra mucho después.
      respirar(3.2, 0.024);
      mecerse(2, 2.6);
      siempre(gsap.to(mejillas, { opacity: 0.95, duration: 1.6, ease: "sine.inOut", yoyo: true, repeat: -1 }));
      const suave = () => {
        pulsar(1, 0.5);
        nota({ x: 50, y: 52, forma: "corchea", color: TEAL, escala: 1, dur: 4, subida: 74, deriva: 8, amp: 3.2, giro: 8 }, 1);
      };
      cada(7, 9, suave, 0.9);
      parpadear(3.4, 6, true);
    },

    saludando() {
      // Ojos que se abren, un saltito con nota alegre y la mano que saluda varias veces.
      guarda(gsap.timeline()
        .from(ojoI, { scale: 0.78, svgOrigin: OJO_I, duration: 0.5, ease: "back.out(3)" }, 0)
        .from(ojoD, { scale: 0.78, svgOrigin: OJO_D, duration: 0.5, ease: "back.out(3)" }, 0)
        .from(cejas, { y: 2, duration: 0.4, ease: "back.out(3)" }, 0.04));
      saltito(7);
      guarda(gsap.delayedCall(0.16, () => nota({ x: 58, y: 40, color: ORO, escala: 0.95, dur: 2.4, subida: 66, deriva: -6 }, 2)));
      ola(4);
      cada(2.8, 3.6, () => ola(3));
      respirar();
      parpadear(2.6, 5);
    },

    cantando() {
      // Arpegio: cada tiempo pulsa la cuerda siguiente y de ella sale una nota; las alturas dibujan
      // un arco melódico de siete notas, con un respiro entre frase y frase.
      mecerse(2.4, 1.6);
      respirar(3.2, 0.02);
      let i = 0, frase = 0;
      pulso(0.3, () => {
        const n = i % 9;
        i++;
        if (n > 6) return; // respiro
        if (n === 0) frase++;
        pulsar(n, 0.8);
        const arco = Math.sin((n / 6) * Math.PI);
        nota({
          x: xCuerda(n) - 2, y: 40 - arco * 12, forma: n === 3 && frase % 2 ? "corcheas" : "corchea", color: TONOS[(n + frase) % 3],
          escala: 0.6 + arco * 0.3, dur: 2.6, subida: 44, deriva: 8, amp: 2.4, giro: 8,
        }, 7);
        guarda(gsap.fromTo(bocaO, { scaleY: 0.55, scaleX: 1.12 }, { scaleY: 1.12, scaleX: 0.94, svgOrigin: "82.5 91.6", duration: 0.13, ease: "sine.out", yoyo: true, repeat: 1 }));
      });
    },

    bailando() {
      // A 130 pulsos por minuto: de lado a lado, rebote con aplaste y estirón, brazo arriba y nota en cada tiempo.
      const b = 0.46;
      const tl = gsap.timeline({ repeat: -1, defaults: { ease: "sine.inOut" } });
      gsap.set(mecer, { rotation: -6, svgOrigin: PIE });
      tl.to(mecer, { rotation: 6, svgOrigin: PIE, duration: b }, 0)
        .to(mecer, { rotation: -6, svgOrigin: PIE, duration: b }, b)
        .fromTo(salto, { y: 0 }, { y: -5, duration: b / 2, ease: "power2.out", yoyo: true, repeat: 3 }, 0)
        .fromTo(mecer, { scaleY: 0.94, scaleX: 1.04 }, { scaleY: 1.04, scaleX: 0.97, svgOrigin: PIE, duration: b / 2, ease: "power2.out", yoyo: true, repeat: 3 }, 0)
        .fromTo(sombra, { scale: 1 }, { scale: 0.8, svgOrigin: "72 113.6", duration: b / 2, ease: "power2.out", yoyo: true, repeat: 3 }, 0)
        .fromTo(brazo, { rotation: -14 }, { rotation: 14, svgOrigin: HOMBRO, duration: b / 2, yoyo: true, repeat: 3 }, 0);
      for (const t of [0, b]) tl.call(() => {
        pulsar(Math.floor(azar(0, cuerdas.length)), 0.8);
        nota({ ...desdeCuerdas(), escala: azar(0.6, 0.9), dur: 1.9, subida: azar(54, 70), deriva: azar(-14, 14), amp: 3.5 }, 4);
      }, [], t);
      siempre(tl);
    },

    sorprendida() {
      // Respingo hacia atrás, las cuerdas se erizan y sale un «!».
      guarda(gsap.timeline()
        .to(mecer, { rotation: 7, scaleY: 1.08, scaleX: 0.95, svgOrigin: PIE, duration: 0.1, ease: "power3.out" }, 0)
        .to(salto, { y: -5, duration: 0.1, ease: "power3.out" }, 0)
        .from(cejas, { y: 3, duration: 0.3, ease: "back.out(4)" }, 0)
        .to(salto, { y: 0, duration: 0.22, ease: "power2.in" }, 0.1)
        .to(mecer, { rotation: 0, scaleY: 1, scaleX: 1, svgOrigin: PIE, duration: 0.8, ease: "elastic.out(1, 0.4)" }, 0.12));
      glisando(0.012);
      const signo = (escala) => nota({ x: 106, y: 18, forma: "exclama", color: ORO, escala, dur: 1.9, subida: 12, deriva: 2, amp: 0.6, giro: 6 }, 1);
      guarda(gsap.delayedCall(0.06, () => signo(1.15)));
      cada(5, 7, () => {
        signo(0.85);
        guarda(gsap.fromTo(cejas, { y: 0 }, { y: -1.6, duration: 0.12, yoyo: true, repeat: 1 }));
      });
      parpadear(4, 7);
    },

    confundida() {
      // La cabeza va y viene y sube un «?» que gira como moneda.
      siempre(gsap.fromTo(mecer, { rotation: -1.5 }, { rotation: 2.5, svgOrigin: PIE, duration: 1.9, ease: "sine.inOut", yoyo: true, repeat: -1 }));
      const duda = () => nota({ x: 104, y: 22, forma: "pregunta", color: uno([ESTRELLA, TEAL]), escala: 1, dur: 3, subida: 26, deriva: 4, amp: 1, giro: 0, voltea: true }, 2);
      cada(3.2, 4.2, duda, 0.3);
      cada(2.6, 4, () => guarda(gsap.fromTo(cejas, { y: 0 }, { y: -1.2, duration: 0.14, yoyo: true, repeat: 1 })), 1.6);
      parpadear(2.4, 4.4);
    },

    dormida() {
      // Respira hondo y despacio; salen «z» que crecen y, de vez en cuando, una nota soñolienta.
      respirar(3.8, 0.045);
      mecerse(1, 3.8);
      let k = 0;
      cada(2, 2.8, () => {
        if (Math.random() < 0.8) nota({ x: 102, y: 44, forma: "zeta", color: ESTRELLA, escala: [1, 1.3, 1.6][k++ % 3], dur: 3.6, subida: 46, deriva: 16, amp: 2, giro: 10 }, 3);
        else nota({ x: 60, y: 44, color: TEAL, escala: 0.6, dur: 4.2, subida: 50, deriva: 6, amp: 2 }, 3);
      }, 0.6);
    },

    cargando() {
      // Glisando en bucle, como un indicador de carga; la mirada sigue el barrido y la estrella gira.
      const n = cuerdas.length;
      let i = 0;
      pulso(0.085, () => pulsar(i++ % n, 0.55));
      siempre(gsap.fromTo(cara, { x: -1 }, { x: 1, duration: 0.085 * n, ease: "none", repeat: -1 }));
      siempre(gsap.to(joya, { rotation: 360, svgOrigin: JOYA, duration: 1.6, ease: "none", repeat: -1 }));
      respirar(2.4, 0.015);
      parpadear(4, 7);
    },

    despidiendose() {
      // Saludo lento, sonrisa suave y una última nota que sube alto.
      ola(3, 0.42);
      cada(3.6, 4.6, () => ola(2, 0.42));
      respirar(3, 0.02);
      guarda(gsap.delayedCall(1, () => nota({ x: 58, y: 40, color: ORO, escala: 1.05, dur: 4.6, subida: 100, deriva: 12, amp: 3.4, giro: 8 }, 1)));
      parpadear(3.2, 5.6, true);
    },

    orgullosa() {
      // Pecho inflado, la estrella brilla y caen destellos de oro alrededor.
      siempre(gsap.to(mecer, { scaleY: 1.03, scaleX: 1.03, svgOrigin: PIE, duration: 1.6, ease: "sine.inOut", yoyo: true, repeat: -1 }));
      siempre(gsap.to(joya, { scale: 1.6, rotation: 45, svgOrigin: JOYA, duration: 1.2, ease: "sine.inOut", yoyo: true, repeat: -1 }));
      siempre(gsap.to(mejillas, { opacity: 0.9, duration: 1.2, ease: "sine.inOut", yoyo: true, repeat: -1 }));
      cada(0.9, 1.5, () => destello(azar(56, 120), azar(-8, 44), azar(0.45, 0.8), Math.random() < 0.7 ? ORO : ESTRELLA), 0.3);
      cada(3, 4, () => nota({ ...desdeCuerdas(), color: ORO, escala: 0.8, subida: 66, deriva: azar(-8, 8) }, 2), 1.2);
    },

    leyendo() {
      // Los ojos recorren los renglones y cada tanto pasa la página.
      siempre(gsap.timeline({ repeat: -1 })
        .fromTo(cara, { x: -1.4, y: 0 }, { x: 1.2, duration: 1.3, ease: "none" })
        .to(cara, { x: -1.4, y: 0.7, duration: 0.18, ease: "power2.inOut" })
        .to(cara, { x: 1.2, duration: 1.3, ease: "none" })
        .to(cara, { x: -1.4, y: 0, duration: 0.22, ease: "power2.inOut" }));
      let paginas = 0;
      cada(3.6, 5.2, () => {
        guarda(gsap.timeline()
          .to(hoja, { scaleX: -1, svgOrigin: "92 102", duration: 0.5, ease: "power2.inOut" })
          .set(hoja, { scaleX: 1 }));
        if (++paginas % 3 === 0) nota({ x: 96, y: 88, color: TEAL, escala: 0.6, dur: 2.4, subida: 50, deriva: -6, amp: 2 }, 1);
      }, 2);
      respirar(2.8, 0.02);
      parpadear(2.8, 5);
    },
  };

  (estados[estado] ?? estados.reposo)();

  const limpiar = () => {
    for (const a of vivas) a.kill();
    vivas.clear();
    gsap.killTweensOf(cuerdas);
    gsap.killTweensOf(capa);
    capa.replaceChildren();
    notas = 0;
    gsap.set([...animados, capa], { clearProps: "all" });
    for (const el of [...animados, capa]) el.removeAttribute("style");
    for (const c of cuerdas) {
      const [x, a, b] = (c.dataset.c ?? "").split(" ").map(Number);
      c.setAttribute("d", `M${x} ${a}Q${x} ${((a + b) / 2).toFixed(1)} ${x} ${b}`);
      c.removeAttribute("style");
    }
  };

  // Devuelve la función que lo para todo. Con `suave`, primero la lleva a su pose neutra en 0,2 s
  // (así el cambio de estado no da un tirón) y luego avisa con `fin`.
  return (suave, fin) => {
    if (!suave) {
      limpiar();
      fin?.();
      return;
    }
    for (const a of vivas) a.kill();
    vivas.clear();
    gsap.killTweensOf(cuerdas);
    gsap.to(capa, { opacity: 0, duration: 0.18 });
    gsap.to(animados, { x: 0, y: 0, rotation: 0, scale: 1, duration: 0.2, ease: "power2.out", onComplete: () => { limpiar(); fin?.(); } });
  };
}
