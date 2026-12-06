// Foto viva: anima una foto real con un campo de movimiento. Mismo algoritmo que la demo de la cascada
// (paisajes/cinemagrafia, render.py y web/index.html), en WebGL2 puro, sin librerías:
// - agua: dos fases desfasadas medio bucle, cada una arrastra la foto por el campo con subpasos; se descartan las
//   muestras que se estiran (determinante del jacobiano) y la mezcla conserva la varianza (Heitz y Neyret):
//   la media (mip 3) se mezcla aparte del detalle, que se reescala para que el agua no se ablande a mitad del bucle;
// - capas (solo si hay mapas): pasto que se mece con ráfagas de viento, luz que pasa sobre el pasto lejano y rocío
//   que sube; ruido periódico de 256², así el bucle cierra.
// Convención: todas las texturas con la fila 0 arriba (sin voltear), coordenadas en píxeles de la foto.
// Bucle exacto de 120 cuadros a 24 cps (agua 40, ruido 60, temblor 24): un video de 5 s cierra sin salto.

export const FPS = 24, CUADROS = 120, N_AGUA = 40;

// Constantes de capas.py y render.py (campo.json de la demo).
const K = { N_RUIDO: 60, LADO_RUIDO: 256, ESC_PASTO: 28, ESC_ROCIO: 9, RAF_V0: 0.6, RAF_VD: 3.0, PASTO_LUZ: 0.05,
  VAIVEN: 0.9, TEMBLOR: 0.25, TEMBLOR_HZ: 1.0, ROCIO_V: [0.35, -0.8], ROCIO_AMP: 16 };
const f = (x) => Number(x).toFixed(4);

const VS = `#version 300 es
in vec2 pos; out vec2 vUv;
void main(){ vUv = pos * 0.5 + 0.5; gl_Position = vec4(pos, 0.0, 1.0); }`;

const fs = (sub) => `#version 300 es
precision highp float;
in vec2 vUv; out vec4 color;
uniform sampler2D uFoto, uCampo, uProf, uCapas, uRuido;
uniform vec2 uTam; uniform float uT, uTc, uN, uEsc, uCapasOn, uVer;
const int SUB = ${sub};
vec2 uvDe(vec2 p){ return (p + 0.5) / uTam; }
vec2 vel(vec2 p){ return (texture(uCampo, uvDe(p)).rg * 255.0 - 128.0) / 127.0 * uEsc; }
float disp(vec2 p){ return texture(uProf, uvDe(p)).r; }
vec3 foto(vec2 p){ return texture(uFoto, uvDe(p)).rgb; }
vec3 media(vec2 p){ return textureLod(uFoto, uvDe(p), 3.0).rgb; }
vec2 rastrear(vec2 p, float s){ float h = -s / float(SUB); for (int i = 0; i < SUB; i++) p += h * vel(p); return p; }
float detJ(vec2 p){ return abs(determinant(mat2(dFdx(p), dFdy(p)))); }
vec3 agua(vec2 q){
  float det0 = max(detJ(q), 1e-6);
  float rho = exp(-pow(length(vel(q)) * uN / 2.0 / 4.0, 2.0));
  vec3 M = vec3(0.0), D = vec3(0.0); float sw = 0.0, sw2 = 0.0;
  for (int k = 0; k < 2; k++) {
    float fase = fract(uT / uN + float(k) * 0.5);
    float w0 = pow(sin(3.14159265 * fase), 2.0);
    vec2 p = rastrear(q, (fase - 0.5) * uN);
    float w = w0 * smoothstep(0.3, 0.7, detJ(p) / det0);
    vec3 m = media(p);
    M += w * m; D += w * (foto(p) - m); sw += w; sw2 += w * w;
  }
  float n = max(sw, 1e-4); M /= n; D /= n; float s2 = sw2 / (n * n);
  float g = min(1.0 / sqrt(s2 + (1.0 - s2) * rho), 1.6);
  return mix(foto(q), M + g * D, smoothstep(0.02, 0.1, sw));
}
const float NR = ${f(K.N_RUIDO)}, LR = ${f(K.LADO_RUIDO)};
float texR(vec2 tc){ return texture(uRuido, (tc + 0.5) / LR).r; }
float viajero(vec2 q, vec2 v, float esc, float t, float uso){
  float z = 0.0, sw2 = 0.0;
  for (int k = 0; k < 2; k++) {
    float fase = fract(t / NR + float(k) * 0.5);
    float s = (fase - 0.5) * NR;
    float w = pow(sin(3.14159265 * fase), 2.0);
    vec2 tc = (q - v * s) / esc + vec2(97.3 * float(k) + 53.1 * uso, 41.7 * float(k) + 129.4 * uso);
    float n = 0.65 * (texR(tc) - 0.5) + 0.35 * (texR(tc * 2.3 + vec2(31.0, 17.0)) - 0.5);
    z += w * n / (0.738 * 0.15); sw2 += w * w;
  }
  return z / sqrt(sw2);
}
void main(){
  vec2 q = vec2(vUv.x * uTam.x - 0.5, (1.0 - vUv.y) * uTam.y - 0.5);
  vec3 col;
  if (uCapasOn > 0.5) {
    vec4 cp = texture(uCapas, uvDe(q));
    float vr = ${f(K.RAF_V0)} + ${f(K.RAF_VD)} * disp(q);
    vec2 viento = vec2(1.0, 0.0);
    float g = viajero(q, viento * vr, ${f(K.ESC_PASTO)}, uTc, 0.0);
    float fase = texR(q / 40.0 + vec2(200.0, 100.0));
    float temblor = ${f(K.TEMBLOR)} * sin(6.2831853 * (${f(K.TEMBLOR_HZ)} * uTc / 24.0 + 4.0 * fase));
    float m = (${f(K.VAIVEN)} * g + temblor) * cp.g;
    col = agua(q - viento * m);
    col *= 1.0 + ${f(K.PASTO_LUZ)} * g * cp.r;
    float r = clamp(viajero(q, vec2(${f(K.ROCIO_V[0])}, ${f(K.ROCIO_V[1])}), ${f(K.ESC_ROCIO)}, uTc, 1.0), -2.5, 2.5);
    r = r > 0.0 ? r : 0.5 * r;
    col += ${f(K.ROCIO_AMP)} / 255.0 * r * cp.b;
  } else {
    col = agua(q);
  }
  if (uVer > 0.5) {   // ver el movimiento: tinte violeta donde hay campo, más fuerte cuanto más rápido
    float m = clamp(length(vel(q)) / 3.0, 0.0, 1.0);
    col = mix(col, vec3(0.56, 0.49, 0.96), 0.55 * smoothstep(0.03, 0.4, m));
  }
  color = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

function compilar(gl, tipo, src) {
  const s = gl.createShader(tipo);
  gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(s));
  return s;
}

/** Motor sobre un <canvas>. Devuelve null si no hay WebGL2. */
export function crearMotor(canvas, { subpasos } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power', premultipliedAlpha: false });
  if (!gl) return null;
  const sub = subpasos || (matchMedia('(pointer: coarse)').matches ? 10 : 16);
  const pr = gl.createProgram();
  gl.attachShader(pr, compilar(gl, gl.VERTEX_SHADER, VS));
  gl.attachShader(pr, compilar(gl, gl.FRAGMENT_SHADER, fs(sub)));
  gl.bindAttribLocation(pr, 0, 'pos');
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('programa: ' + gl.getProgramInfoLog(pr));
  gl.useProgram(pr);
  const vb = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  // Los datos son bytes: sin gestión de color ni premultiplicar (si no, 128 deja de ser velocidad cero).
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const U = {};
  for (const n of ['uFoto', 'uCampo', 'uProf', 'uCapas', 'uRuido', 'uTam', 'uT', 'uTc', 'uN', 'uEsc', 'uCapasOn', 'uVer']) U[n] = gl.getUniformLocation(pr, n);
  const UNIDAD = { uFoto: 0, uCampo: 1, uProf: 2, uCapas: 3, uRuido: 4 };
  for (const [n, u] of Object.entries(UNIDAD)) gl.uniform1i(U[n], u);
  const tex = {};
  const textura = (n, fuente, { mip = false, repetir = false, w, h, formato } = {}) => {
    if (!tex[n]) tex[n] = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + UNIDAD[n]);
    gl.bindTexture(gl.TEXTURE_2D, tex[n]);
    if (fuente instanceof Uint8Array) gl.texImage2D(gl.TEXTURE_2D, 0, formato === 'r' ? gl.R8 : gl.RGBA8, w, h, 0, formato === 'r' ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, fuente);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, fuente);
    const envolver = repetir ? gl.REPEAT : mip ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, envolver);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, envolver);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
  };
  const vacio = (n) => textura(n, new Uint8Array([128, 128, 0, 255]), { w: 1, h: 1 });
  ['uProf', 'uCapas'].forEach(vacio);
  let W = 1, H = 1, esc = 4, capas = false, ver = false;

  const m = {
    gl,
    get tam() { return [W, H]; },
    /** La foto (canvas, imagen o ImageBitmap) ya a su tamaño de trabajo. */
    foto(src, w, h) { W = w; H = h; textura('uFoto', src, { mip: true }); },
    /** Campo RGBA8: R, G = velocidad (byte - 128) / 127 · esc píxeles por cuadro; B = máscara. */
    campo(src, w, h, escala = 4) { esc = escala; textura('uCampo', src, src instanceof Uint8Array ? { w, h } : {}); },
    capas(capasImg, profImg, ruidoImg) {
      textura('uCapas', capasImg); textura('uProf', profImg); textura('uRuido', ruidoImg, { repetir: true }); capas = true;
    },
    sinCapas() { capas = false; },
    usarCapas(on) { capas = !!on && !!tex.uRuido; },
    get hayCapas() { return !!tex.uRuido; },
    ver(on) { ver = !!on; },
    /** Dibuja el cuadro t (a 24 cps) en el tamaño actual del lienzo. */
    dibujar(t) {
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.useProgram(pr);
      gl.uniform2f(U.uTam, W, H);
      gl.uniform1f(U.uT, ((t % N_AGUA) + N_AGUA) % N_AGUA);
      gl.uniform1f(U.uTc, t % CUADROS);
      gl.uniform1f(U.uN, N_AGUA);
      gl.uniform1f(U.uEsc, esc);
      gl.uniform1f(U.uCapasOn, capas ? 1 : 0);
      gl.uniform1f(U.uVer, ver ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    destruir() {
      Object.values(tex).forEach((t) => gl.deleteTexture(t));
      gl.deleteBuffer(vb); gl.deleteProgram(pr);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
  return m;
}

/** Imagen sin gestión de color (los mapas de datos van en PNG sin perder bytes). */
export async function cargarDatos(url) {
  const b = await (await fetch(url)).blob();
  return createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
}
