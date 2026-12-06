// Generador de QR mínimo (nivel L, modo byte, versiones 1 a 10 = hasta 271 bytes). Sin librerías.
// Estructura según ISO 18004; verificado contra la librería «qrcode» con la misma máscara.
const TOT = [26, 44, 70, 100, 134, 172, 196, 242, 292, 346], ECB = [7, 10, 15, 20, 26, 18, 20, 24, 30, 18], NB = [1, 1, 1, 1, 1, 2, 2, 2, 2, 4];
const ALIN = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

function rs(datos, n) {
  let g = [1];
  for (let i = 0; i < n; i++) { const h = new Array(g.length + 1).fill(0); g.forEach((c, j) => { h[j] ^= c; h[j + 1] ^= mul(c, EXP[i]); }); g = h; }
  const r = new Array(n).fill(0);
  for (const b of datos) { const f = b ^ r.shift(); r.push(0); if (f) g.slice(1).forEach((c, i) => (r[i] ^= mul(c, f))); }
  return r;
}

function palabras(bytes, v) {
  const dato = TOT[v - 1] - ECB[v - 1] * NB[v - 1], bits = [];
  const push = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  push(4, 4); push(bytes.length, v >= 10 ? 16 : 8); bytes.forEach((b) => push(b, 8));
  push(0, Math.min(4, dato * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const cw = []; for (let i = 0; i < bits.length; i += 8) cw.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let p = 0xec; cw.length < dato; p ^= 0xec ^ 0x11) cw.push(p);
  const nb = NB[v - 1], corto = nb - (dato % nb), tam = Math.floor(dato / nb), bl = [], ec = [];
  for (let k = 0, o = 0; k < nb; k++) { const l = tam + (k >= corto ? 1 : 0), d = cw.slice(o, o + l); o += l; bl.push(d); ec.push(rs(d, ECB[v - 1])); }
  const out = [];
  for (let i = 0; i < tam + 1; i++) bl.forEach((b) => i < b.length && out.push(b[i]));
  for (let i = 0; i < ECB[v - 1]; i++) ec.forEach((b) => out.push(b[i]));
  return out;
}

const MASCARAS = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
  (x, y) => (((x / 3) | 0) + ((y / 2) | 0)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => ((((x * y) % 2) + ((x * y) % 3)) % 2) === 0, (x, y) => ((((x + y) % 2) + ((x * y) % 3)) % 2) === 0];

function penal(m) {
  const n = m.length; let p = 0;
  const filas = (g) => { for (let a = 0; a < n; a++) { let r = 1; for (let b = 1; b <= n; b++) { if (b < n && g(a, b) === g(a, b - 1)) r++; else { if (r >= 5) p += 3 + r - 5; r = 1; } } } };
  filas((a, b) => m[a][b]); filas((a, b) => m[b][a]);
  for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) if (m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) p += 3;
  const pat = [1, 0, 1, 1, 1, 0, 1], cuatro = [0, 0, 0, 0];
  const busca = (g) => { for (let a = 0; a < n; a++) for (let b = 0; b <= n - 11; b++) { const s = []; for (let k = 0; k < 11; k++) s.push(g(a, b + k) ? 1 : 0);
    const A = [...pat, ...cuatro], B = [...cuatro, ...pat]; if (s.every((v, i) => v === A[i]) || s.every((v, i) => v === B[i])) p += 40; } };
  busca((a, b) => m[a][b]); busca((a, b) => m[b][a]);
  const osc = m.flat().filter(Boolean).length; p += Math.floor(Math.abs((osc * 100) / (n * n) - 50) / 5) * 10;
  return p;
}

// Devuelve { n, m } con m[fila][columna] booleano. `mascara` (0 a 7) solo para pruebas; por omisión elige la de menor penalización.
export function qr(texto, mascara) {
  const bytes = [...new TextEncoder().encode(texto)];
  let v = 1; while (v <= 10 && bytes.length + (v >= 10 ? 3 : 2) > TOT[v - 1] - ECB[v - 1] * NB[v - 1]) v++;
  if (v > 10) throw new Error('El enlace es demasiado largo para el QR');
  const n = 17 + 4 * v, fn = Array.from({ length: n }, () => new Array(n).fill(false)), m = Array.from({ length: n }, () => new Array(n).fill(false));
  const set = (x, y, o) => { if (x >= 0 && y >= 0 && x < n && y < n) { m[y][x] = o; fn[y][x] = true; } };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  [[3, 3], [n - 4, 3], [3, n - 4]].forEach(([cx, cy]) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4); } });
  const al = ALIN[v - 1];
  al.forEach((cy, i) => al.forEach((cx, j) => { if ((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) return;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }));
  const formato = (mk) => {
    let d = (1 << 3) | mk, r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const b = ((d << 10) | r) ^ 0x5412, g = (i) => ((b >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) set(8, i, g(i)); set(8, 7, g(6)); set(8, 8, g(7)); set(7, 8, g(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, g(i));
    for (let i = 0; i < 8; i++) set(n - 1 - i, 8, g(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, g(i)); set(8, n - 8, true);
  };
  formato(0);
  if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25); const b = (v << 12) | r;
    for (let i = 0; i < 18; i++) { const o = ((b >>> i) & 1) === 1, a = n - 11 + (i % 3), c = (i / 3) | 0; set(a, c, o); set(c, a, o); } }
  const cw = palabras(bytes, v); let i = 0;
  for (let right = n - 1; right >= 1; right -= 2) { if (right === 6) right = 5;
    for (let vert = 0; vert < n; vert++) for (let j = 0; j < 2; j++) { const x = right - j, y = ((right + 1) & 2) === 0 ? n - 1 - vert : vert;
      if (!fn[y][x] && i < cw.length * 8) { m[y][x] = ((cw[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++; } } }
  const aplica = (mk) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fn[y][x] && MASCARAS[mk](x, y)) m[y][x] = !m[y][x]; };
  let mejor = mascara;
  if (mejor == null) { let pm = Infinity; for (let k = 0; k < 8; k++) { aplica(k); formato(k); const p = penal(m); if (p < pm) { pm = p; mejor = k; } aplica(k); } }
  aplica(mejor); formato(mejor);
  return { n, m };
}

// SVG listo para pintar: fondo blanco y 4 módulos de margen (obligatorio para que se lea, también en tema oscuro).
export function qrSvgPath(texto) {
  const { n, m } = qr(texto); let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m[y][x]) d += 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z';
  return { d, tam: n + 8 };
}
