// Campo de movimiento pintado con el dedo. Cada trazo deja su dirección en una rejilla a 1/4 de la foto, con un
// pincel suave (gaussiano); donde se cruzan trazos se promedia. «Borrar» quita lo pintado. Al final se suaviza el
// borde para que el agua no se corte en seco contra la roca (como la erosión + desenfoque de campo.py).
// Salida: RGBA8 listo para el motor (R, G = velocidad, B = máscara).

export const DIV = 4;

export function crearPincel(W, H) {
  const gw = Math.max(8, Math.round(W / DIV)), gh = Math.max(8, Math.round(H / DIV));
  const trazos = [];
  let actual = null;

  const sellar = (ax, ay, aw, x, y, dx, dy, r, borrar) => {
    const gx = x / DIV, gy = y / DIV, R = r / DIV, s2 = 2 * (R / 2) ** 2;
    const x0 = Math.max(0, Math.floor(gx - R)), x1 = Math.min(gw - 1, Math.ceil(gx + R));
    const y0 = Math.max(0, Math.floor(gy - R)), y1 = Math.min(gh - 1, Math.ceil(gy + R));
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      const d2 = (i - gx) ** 2 + (j - gy) ** 2;
      if (d2 > R * R) continue;
      const w = Math.exp(-d2 / s2), k = j * gw + i;
      if (borrar) { const q = 1 - w; ax[k] *= q; ay[k] *= q; aw[k] *= q; }
      else { ax[k] += dx * w; ay[k] += dy * w; aw[k] += w; }
    }
  };

  const recorrer = (t, ax, ay, aw) => {
    const p = t.puntos;
    for (let n = 1; n < p.length; n++) {
      const [x0, y0] = p[n - 1], [x1, y1] = p[n], L = Math.hypot(x1 - x0, y1 - y0);
      if (L < 1e-3) continue;
      const dx = (x1 - x0) / L, dy = (y1 - y0) / L, paso = Math.max(2, t.r / 3);
      for (let s = 0; s < L; s += paso) sellar(ax, ay, aw, x0 + dx * s, y0 + dy * s, dx, dy, t.r, t.borrar);
    }
  };

  const desenfocar = (a, r) => {   // caja separable, 2 pasadas ≈ gaussiana
    const b = new Float32Array(a.length);
    for (let pasada = 0; pasada < 2; pasada++) {
      for (let j = 0; j < gh; j++) {
        let s = 0, n = 0;
        for (let i = -r; i < gw + r; i++) {
          if (i + r < gw) { s += a[j * gw + i + r]; n++; }
          if (i - r - 1 >= 0) { s -= a[j * gw + i - r - 1]; n--; }
          if (i >= 0 && i < gw) b[j * gw + i] = s / n;
        }
      }
      for (let i = 0; i < gw; i++) {
        let s = 0, n = 0;
        for (let j = -r; j < gh + r; j++) {
          if (j + r < gh) { s += b[(j + r) * gw + i]; n++; }
          if (j - r - 1 >= 0) { s -= b[(j - r - 1) * gw + i]; n--; }
          if (j >= 0 && j < gh) a[j * gw + i] = s / n;
        }
      }
    }
    return a;
  };

  return {
    gw, gh,
    get vacio() { return !trazos.some((t) => !t.borrar) && !(actual && !actual.borrar); },
    get cuantos() { return trazos.length; },
    empezar(x, y, r, borrar) { actual = { puntos: [[x, y]], r, borrar }; },
    seguir(x, y) {
      if (!actual) return false;
      const [px, py] = actual.puntos[actual.puntos.length - 1];
      if (Math.hypot(x - px, y - py) < actual.r / 4) return false;
      actual.puntos.push([x, y]); return true;
    },
    terminar() { if (actual && actual.puntos.length > 1) trazos.push(actual); actual = null; },
    deshacer() { trazos.pop(); },
    limpiar() { trazos.length = 0; actual = null; },
    /** rapidez en píxeles de la foto por cuadro a 24 cps. Devuelve { datos, escala }. */
    campo(rapidez) {
      const n = gw * gh, ax = new Float32Array(n), ay = new Float32Array(n), aw = new Float32Array(n);
      for (const t of actual ? [...trazos, actual] : trazos) recorrer(t, ax, ay, aw);
      const vx = new Float32Array(n), vy = new Float32Array(n), mk = new Float32Array(n);
      for (let k = 0; k < n; k++) {
        const L = Math.hypot(ax[k], ay[k]);
        const cubre = 1 - Math.exp(-aw[k] * 1.5);              // cuánto se pintó ahí
        const m = cubre * Math.min(1, L / Math.max(aw[k], 1e-6) * 1.2);   // trazos opuestos se anulan
        mk[k] = m;
        if (L > 1e-6) { vx[k] = (ax[k] / L) * rapidez * m; vy[k] = (ay[k] / L) * rapidez * m; }
      }
      const r = Math.max(1, Math.round(Math.min(gw, gh) / 90));
      desenfocar(vx, r); desenfocar(vy, r); desenfocar(mk, r);
      const escala = Math.max(4, rapidez * 1.25), datos = new Uint8Array(n * 4);
      for (let k = 0; k < n; k++) {
        datos[4 * k] = Math.max(0, Math.min(255, Math.round((vx[k] / escala) * 127 + 128)));
        datos[4 * k + 1] = Math.max(0, Math.min(255, Math.round((vy[k] / escala) * 127 + 128)));
        datos[4 * k + 2] = Math.round(Math.min(1, mk[k]) * 255);
        datos[4 * k + 3] = 255;
      }
      return { datos, escala };
    },
  };
}
