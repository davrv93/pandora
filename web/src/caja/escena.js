// La caja de Pandora en OGL (UX_DIRECCION §5). Se importa de forma perezosa desde Caja.jsx.
// Geometría procedimental (0 KB de modelos), sin matcap: una luz, colores de la paleta, contorno
// de tinta falso en el shader. ~600 triángulos, 7 llamadas de dibujo, sin texturas ni sombras ni postproceso.
// Dibuja solo cuando algo cambia (30 fps mientras se mueve, 15 con las chispas flotando) y duerme el resto.
import { Camera, Cylinder, Geometry, Mesh, Plane, Program, Renderer, Transform } from 'ogl';

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const C = {
  violeta: hex('#6A52E0'), violetaClaro: hex('#8F7CF5'), tapa: hex('#B2A5FF'), interior: hex('#33238A'),
  oro: hex('#F5BD55'), oroClaro: hex('#FFE9A8'), tinta: hex('#24162F'), crema: hex('#FFF6D6'),
};
const GRADOS = Math.PI / 180;
const ANG_MAX = 46; // misma apertura que la caja SVG
const R = 1.5; // radio del cuerpo
const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// Vértice común de los objetos con luz: normal en vista, posición de objeto y normal de objeto.
const VS = `
attribute vec3 position;attribute vec3 normal;attribute vec2 uv;
uniform mat4 modelViewMatrix,projectionMatrix;uniform mat3 normalMatrix;
varying vec3 vN,vO,vP;varying vec2 vUv;
void main(){vN=normalize(normalMatrix*normal);vO=normal;vP=position;vUv=uv;
gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

// Una luz fija en el espacio de la cámara + ambiente, degradado vertical, tapa con aro, brillo lateral
// y un contorno de tinta falso donde la superficie se vuelve de canto (sin segunda pasada).
const FS_LUZ = `
precision mediump float;
uniform vec3 uA,uB,uCap,uRimCol,uInk;uniform vec2 uYr;uniform float uRim,uEdge,uSheen,uR;
varying vec3 vN,vO,vP;
void main(){
  vec3 n=normalize(vN);
  float l=max(dot(n,normalize(vec3(-.45,.8,.55))),0.);
  float r=length(vP.xz);
  float cap=step(.9,vO.y);
  vec3 base=mix(uA,uB,clamp((vP.y-uYr.x)/(uYr.y-uYr.x),0.,1.));
  base=mix(base,mix(uCap,uRimCol,step(uRim,r)),cap);
  base*=.64+.46*l;
  base+=uSheen*smoothstep(.07,0.,abs(vP.x/uR+.8))*step(0.,vP.z)*(1.-cap)*.32;
  float borde=smoothstep(.0,.24,abs(n.z));
  float aro=cap*step(uEdge-.06,r);
  vec3 col=mix(uInk,base,min(borde,1.-aro));
  gl_FragColor=vec4(col,1.);
}`;

const VS_PLANO = `
attribute vec3 position;attribute vec2 uv;
uniform mat4 modelViewMatrix,projectionMatrix;varying vec2 vUv;
void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

// Mancha de suelo y resplandor de la boca: círculo con borde suave, color premultiplicado.
const FS_DISCO = `
precision mediump float;
uniform vec3 uCol;uniform float uA,uDuro;varying vec2 vUv;
void main(){float d=length(vUv-.5)*2.;float a=uA*smoothstep(1.,uDuro,d);gl_FragColor=vec4(uCol*a,a);}`;

// Estrella de cuatro puntas del frente de la caja (la misma del dibujo SVG).
const FS_ESTRELLA = `
precision mediump float;
uniform vec3 uCol,uBorde;varying vec2 vUv;
void main(){vec2 q=abs(vUv-.5)*2.;float d=pow(q.x,.55)+pow(q.y,.55);
float a=1.-smoothstep(.93,1.,d);float b=smoothstep(.62,.9,d);
vec3 c=mix(uCol,uBorde,b);gl_FragColor=vec4(c*a,a);}`;

// Haz de luz: cono abierto que se desvanece hacia arriba y por los costados.
const VS_HAZ = `
attribute vec3 position;attribute vec3 normal;
uniform mat4 modelViewMatrix,projectionMatrix;uniform mat3 normalMatrix;
varying float vT;varying float vF;
void main(){vT=position.y*.3846+.5;vF=abs(normalize(normalMatrix*normal).z);
gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const FS_HAZ = `
precision mediump float;
uniform vec3 uBajo,uAlto;uniform float uA;varying float vT;varying float vF;
void main(){float a=uA*pow(1.-vT,1.15)*smoothstep(.0,.55,vF);
gl_FragColor=vec4(mix(uBajo,uAlto,vT)*a,a);}`;

// Chispas de oro: estrellas de cuatro puntas que suben, se abren y se apagan. Se mueven en el vértice.
const VS_CHISPAS = `
attribute vec3 position;
uniform mat4 modelViewMatrix,projectionMatrix;uniform float uT,uPx,uAmt;varying float vA;
void main(){
  float t=fract(uT*(.16+.1*fract(position.y*7.3))+position.y);
  float f=sin(t*3.14159);
  vec3 p=vec3(position.x*(1.+t*.45)+sin(uT*1.1+position.y*30.)*.12,.8+t*2.6,position.z*(1.+t*.45));
  vec4 mv=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mv;
  vA=f*uAmt;
  gl_PointSize=uPx*(.55+.9*fract(position.y*13.1))*f*(10.5/-mv.z);
}`;
const FS_CHISPAS = `
precision mediump float;
uniform vec3 uCol;varying float vA;
void main(){vec2 q=abs(gl_PointCoord-.5)*2.;float d=pow(q.x,.55)+pow(q.y,.55);
float a=(1.-smoothstep(.85,1.,d))*vA;vec3 c=mix(vec3(1.,.97,.85),uCol,smoothstep(.0,.7,d));gl_FragColor=vec4(c*a,a);}`;

/**
 * Crea la escena en `canvas`. Devuelve { fijar, tamano, visible, oculta, destruir }.
 *  alListo()  tras el primer cuadro dibujado; alFallar()  si se pierde el contexto o el equipo no da.
 */
export function crearEscena(canvas, { alListo, alFallar } = {}) {
  const renderer = new Renderer({
    canvas, alpha: true, premultipliedAlpha: true, antialias: true, depth: true, powerPreference: 'low-power',
    dpr: Math.min(window.devicePixelRatio || 1, 1.5),
  });
  const gl = renderer.gl;
  if (!gl) throw new Error('sin WebGL');
  gl.clearColor(0, 0, 0, 0);

  const camara = new Camera(gl, { fov: 29, near: 1, far: 40 });
  camara.position.set(0, 3.3, 10.1);
  camara.lookAt([0, 0.8, 0]);
  const escena = new Transform();
  const geos = [];
  const progs = [];
  const prog = (o) => (progs.push(new Program(gl, o)), progs[progs.length - 1]);
  const geo = (g) => (geos.push(g), g);

  const luz = (uA, uB, uCap, uRimCol, uRim, uEdge, yr, sheen = 0) =>
    prog({
      vertex: VS, fragment: FS_LUZ,
      uniforms: { uA: { value: uA }, uB: { value: uB }, uCap: { value: uCap }, uRimCol: { value: uRimCol }, uInk: { value: C.tinta }, uYr: { value: yr }, uRim: { value: uRim }, uEdge: { value: uEdge }, uSheen: { value: sheen }, uR: { value: R } },
    });
  const alfa = (o) => prog({ transparent: true, depthWrite: false, ...o });

  // Suelo (mancha de sombra)
  const sombra = new Mesh(gl, {
    geometry: geo(new Plane(gl, { width: 4.6, height: 4.6 })),
    program: alfa({ vertex: VS_PLANO, fragment: FS_DISCO, uniforms: { uCol: { value: C.tinta }, uA: { value: 0.2 }, uDuro: { value: 0.35 } } }),
    renderOrder: 0,
  });
  sombra.rotation.x = -Math.PI / 2;
  sombra.position.set(0.1, -0.77, 0.1);
  sombra.setParent(escena);

  // Cuerpo: cilindro con la boca oscura y un aro claro
  const cuerpo = new Mesh(gl, {
    geometry: geo(new Cylinder(gl, { radiusTop: R, radiusBottom: R, height: 1.5, radialSegments: 36, heightSegments: 1 })),
    program: luz(C.violeta, C.violetaClaro, C.interior, C.violetaClaro, R - 0.13, R, [-0.75, 0.75], 1),
  });
  cuerpo.setParent(escena);

  // Estrella en el frente
  const estrella = new Mesh(gl, {
    geometry: geo(new Plane(gl, { width: 0.5, height: 0.5 })),
    program: alfa({ vertex: VS_PLANO, fragment: FS_ESTRELLA, uniforms: { uCol: { value: C.crema }, uBorde: { value: C.oro } } }),
    renderOrder: 2,
  });
  estrella.position.set(0, -0.14, R + 0.015);
  estrella.setParent(escena);

  // Resplandor sobre la boca
  const brilloBoca = new Mesh(gl, {
    geometry: geo(new Plane(gl, { width: 2.5, height: 2.5 })),
    program: alfa({ vertex: VS_PLANO, fragment: FS_DISCO, uniforms: { uCol: { value: C.oroClaro }, uA: { value: 0 }, uDuro: { value: 0.1 } } }),
    renderOrder: 1,
  });
  brilloBoca.rotation.x = -Math.PI / 2;
  brilloBoca.position.y = 0.76;
  brilloBoca.setParent(escena);

  // Tapa con bisagra en el borde derecho; aro de oro en su base
  const bisagra = new Transform();
  bisagra.position.set(R, 0.75, 0);
  bisagra.setParent(escena);
  const tapa = new Mesh(gl, {
    geometry: geo(new Cylinder(gl, { radiusTop: 1.3, radiusBottom: 1.56, height: 0.52, radialSegments: 36, heightSegments: 1 })),
    program: luz(C.violetaClaro, C.tapa, C.tapa, C.tapa, 9, 1.3, [0, 0.52], 1),
  });
  tapa.position.set(-R, 0.37, 0);
  tapa.setParent(bisagra);
  const aro = new Mesh(gl, {
    geometry: geo(new Cylinder(gl, { radiusTop: 1.6, radiusBottom: 1.6, height: 0.11, radialSegments: 36, heightSegments: 1 })),
    program: luz(C.oro, C.oroClaro, C.oro, C.oro, 9, 1.6, [0, 0.11], 0),
  });
  aro.position.set(-R, 0.055, 0);
  aro.setParent(bisagra);

  // Haz de luz
  const hazProg = alfa({ vertex: VS_HAZ, fragment: FS_HAZ, uniforms: { uBajo: { value: C.oroClaro }, uAlto: { value: C.oro }, uA: { value: 0 } } });
  const haz = new Mesh(gl, {
    geometry: geo(new Cylinder(gl, { radiusTop: 1.9, radiusBottom: 1.2, height: 2.6, radialSegments: 28, heightSegments: 1, openEnded: true })),
    program: hazProg,
    renderOrder: 3,
  });
  haz.position.y = 0.75 + 1.3;
  haz.setParent(escena);

  // Chispas (12 puntos): posición = (x, semilla, z) dentro de la boca
  const N = 12;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const a = i * 2.399963;
    const r = 0.25 + 0.85 * Math.sqrt((i + 0.5) / N);
    pos.set([Math.cos(a) * r, (i + 0.5) / N, Math.sin(a) * r], i * 3);
  }
  const chProg = alfa({ vertex: VS_CHISPAS, fragment: FS_CHISPAS, depthTest: false, uniforms: { uCol: { value: C.oro }, uT: { value: 0 }, uPx: { value: 14 }, uAmt: { value: 0 } } });
  const chispas = new Mesh(gl, {
    geometry: geo(new Geometry(gl, { position: { size: 3, data: pos } })),
    program: chProg, mode: gl.POINTS, frustumCulled: false, renderOrder: 4,
  });
  chispas.setParent(escena);

  // ---- Estado y bucle ----
  let objetivo = 0, cur = 0, vel = 0, abierta = false;
  let amt = 0, tCh = 0, tAmb = 0;
  let raf = 0, ultimo = 0, sucio = true, visible = true, oculta = document.hidden, muerta = false, listo = false;
  let lentos = 0, tras = 0;

  const aplicar = () => {
    const luzP = 1 - Math.pow(1 - lim(cur), 1.6);
    bisagra.rotation.z = -cur * ANG_MAX * GRADOS;
    brilloBoca.program.uniforms.uA.value = lim(luzP * 1.1);
    hazProg.uniforms.uA.value = 0.8 * lim(luzP * 1.05) * (cur > 0.02 ? 1 : 0);
    chProg.uniforms.uAmt.value = amt * lim((cur - 0.2) * 2.5);
    chProg.uniforms.uT.value = tCh;
  };
  let nCuadros = 0;
  const dibujar = () => {
    if (import.meta.env?.DEV) canvas.dataset.cuadros = ++nCuadros; // solo en desarrollo: lo lee el laboratorio
    aplicar();
    renderer.render({ scene: escena, camera: camara });
  };

  const tamano = (w, h) => {
    w = Math.max(1, Math.round(w));
    h = Math.max(1, Math.round(h));
    renderer.setSize(w, h);
    canvas.style.width = canvas.style.height = '100%';
    camara.perspective({ aspect: w / h });
    chProg.uniforms.uPx.value = Math.max(8, (h / 220) * 22 * renderer.dpr);
    sucio = true;
    pedir();
  };

  const AMB_MAX = 90; // s de chispas flotando sin que cambie nada (UX_DIRECCION §5: 90 s)
  function bucle(ahora) {
    raf = 0;
    if (muerta) return;
    const activo = Math.abs(cur - objetivo) > 0.0008 || Math.abs(vel) > 0.003;
    const flota = amt > 0.01 || (cur > 0.2 && tAmb < (abierta ? 3.5 : AMB_MAX));
    if (!activo && !flota && !sucio) { ultimo = 0; return; }
    const paso = activo ? 31 : 62;
    if (ultimo && ahora - ultimo < paso - 5) return pedir();
    const dt = ultimo ? Math.min((ahora - ultimo) / 1000, 0.05) : 0.016;
    // Vigilante: 5 cuadros seguidos a menos de ~16 fps mientras se mueve → que lo dibuje el SVG
    if (ultimo && activo && ++tras > 3) {
      lentos = ahora - ultimo > 62 ? lentos + 1 : 0;
      if (lentos >= 5) { alFallar?.(); return; }
    }
    ultimo = ahora;
    // Resorte con un poco de rebote (la tapa «back.out» del idioma de Mime)
    const acc = (objetivo - cur) * 70 - vel * 9;
    vel += acc * dt;
    cur += vel * dt;
    if (cur < 0) { cur = 0; vel = 0; }
    if (!activo) vel = 0;
    if (Math.abs(cur - objetivo) < 0.0008 && Math.abs(vel) < 0.003) { cur = objetivo; vel = 0; }
    tAmb += dt;
    const quiere = cur > 0.2 && tAmb < (abierta ? 3.5 : AMB_MAX) ? 1 : 0;
    amt += (quiere - amt) * Math.min(1, dt * 3.5);
    if (amt > 0.01) tCh += dt;
    sucio = false;
    dibujar();
    if (!listo) { listo = true; alListo?.(); }
    pedir();
  }
  function pedir() {
    if (!raf && visible && !oculta && !muerta) raf = requestAnimationFrame(bucle);
  }

  const perdido = (e) => { e.preventDefault(); alFallar?.(); };
  canvas.addEventListener('webglcontextlost', perdido);

  tamano(canvas.clientWidth || 200, canvas.clientHeight || 190);

  return {
    /** progreso 0..1 y estado; 'abierta' = tapa a tope y las chispas se calman a los pocos segundos. */
    fijar(p, estado) {
      const o = estado === 'abierta' ? 1 : lim(p);
      if (o !== objetivo || (estado === 'abierta') !== abierta) { tAmb = 0; }
      abierta = estado === 'abierta';
      objetivo = o;
      sucio = true;
      pedir();
    },
    tamano,
    visible(v) { visible = v; if (v) { ultimo = 0; sucio = true; pedir(); } },
    oculta(o) { oculta = o; if (!o) { ultimo = 0; sucio = true; pedir(); } },
    destruir() {
      muerta = true;
      cancelAnimationFrame(raf);
      canvas.removeEventListener('webglcontextlost', perdido);
      for (const g of geos) g.remove?.();
      for (const p of progs) p.remove?.();
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
