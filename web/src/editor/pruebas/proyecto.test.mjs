import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../proyecto.js';

const base = () => P.nuevoProyecto('9:16', [{ archivo_id: 'a', duracion: 6 }, { archivo_id: 'b', duracion: 4 }, { archivo_id: 'c' }]);

test('nuevoProyecto encadena clips y cumple el contrato', () => {
  const p = base();
  assert.equal(p.version, 1);
  assert.equal(p.duracion, 14);
  assert.deepEqual(p.pistas.clips.map((c) => c.en), [0, 6, 10]);
  assert.equal(p.pistas.clips[2].hasta, 4); // imagen: 4 s por omisión
  assert.deepEqual(P.validarProyecto(p), { ok: true, errores: [] });
});

test('dividir parte el clip bajo el cabezal y conserva la duración total', () => {
  const p = P.dividir(base(), 2.5);
  assert.equal(p.pistas.clips.length, 4);
  assert.equal(p.duracion, 14);
  assert.deepEqual([p.pistas.clips[0].desde, p.pistas.clips[0].hasta, p.pistas.clips[1].desde, p.pistas.clips[1].hasta], [0, 2.5, 2.5, 6]);
  assert.equal(p.pistas.clips[1].en, 2.5);
  assert.ok(P.validarProyecto(p).ok);
});
test('dividir respeta la velocidad (tiempo de fuente) y reparte Ken Burns', () => {
  let p = P.cambiarClip(base(), 0, { velocidad: 2, ken_burns: { de: { x: .5, y: .5, zoom: 1 }, a: { x: .5, y: .5, zoom: 2 } } });
  assert.equal(p.pistas.clips[0].en + P.durClip(p.pistas.clips[0]), 3);
  p = P.dividir(p, 1.5); // mitad del clip de 3 s en pantalla = 3 s de fuente
  assert.equal(p.pistas.clips[0].hasta, 3);
  assert.equal(p.pistas.clips[0].ken_burns.a.zoom, 1.5);
  assert.equal(p.pistas.clips[1].ken_burns.de.zoom, 1.5);
  assert.equal(p.duracion, 11);
});
test('dividir no hace nada pegado a un borde', () => {
  const p = base();
  assert.equal(P.dividir(p, 0.1), p);
  assert.equal(P.dividir(p, 6), P.dividir(p, 6)); // en 6 empieza el clip 2: 0 s de margen
  assert.equal(P.puedeDividir(p, 6), false);
  assert.equal(P.puedeDividir(p, 3), true);
});
test('la transición de entrada no se copia a la segunda mitad', () => {
  let p = P.cambiarClip(base(), 1, { transicion_entrada: { tipo: 'fundido', duracion: 0.5 } });
  p = P.dividir(p, 8);
  assert.ok(p.pistas.clips[1].transicion_entrada);
  assert.equal(p.pistas.clips[2].transicion_entrada, undefined);
});

test('recortar acota al archivo y a la duración mínima y recoloca los clips', () => {
  let p = P.recortarClip(base(), 0, 'final', 4, 6);
  assert.equal(p.duracion, 12);
  assert.equal(p.pistas.clips[1].en, 4);
  p = P.recortarClip(p, 0, 'final', 99, 6);
  assert.equal(p.pistas.clips[0].hasta, 6);
  p = P.recortarClip(p, 0, 'inicio', 5.99);
  assert.equal(p.pistas.clips[0].desde, 5.7);
  assert.ok(P.durClip(p.pistas.clips[0]) >= P.MIN_CLIP - 1e-9);
});
test('velocidad 0,5–2 cambia la duración y se acota', () => {
  let p = P.cambiarClip(base(), 0, { velocidad: 2 });
  assert.equal(p.pistas.clips[0].en + P.durClip(p.pistas.clips[0]), 3);
  p = P.cambiarClip(p, 0, { velocidad: 9 });
  assert.equal(p.pistas.clips[0].velocidad, 2);
  p = P.cambiarClip(p, 0, { velocidad: 0.1 });
  assert.equal(p.pistas.clips[0].velocidad, 0.5);
  assert.equal(p.duracion, 20);
});
test('reordenar mueve clips y recalcula «en»', () => {
  const p = P.moverClip(base(), 2, 0);
  assert.deepEqual(p.pistas.clips.map((c) => c.archivo_id), ['c', 'a', 'b']);
  assert.deepEqual(p.pistas.clips.map((c) => c.en), [0, 4, 10]);
});
test('eliminar, duplicar y formato', () => {
  assert.equal(P.eliminarClip(base(), 0).duracion, 8);
  assert.equal(P.duplicarClip(base(), 0).duracion, 20);
  assert.equal(P.ponerFormato(base(), '16:9').formato, '16:9');
  assert.equal(P.ponerFormato(base(), '4:3').formato, '9:16');
});
test('textos y stickers se recortan si el video se acorta', () => {
  let p = P.agregarTexto(base(), 11);          // 11–14
  p = P.agregarSticker(p, 'estrella', 12);
  assert.equal(p.pistas.texto[0].hasta, 14);
  p = P.recortarClip(p, 2, 'final', 1);        // el video queda en 11 s
  assert.equal(p.duracion, 11);
  assert.equal(p.pistas.texto.length, 0);      // quedó fuera por completo
  assert.equal(p.pistas.stickers.length, 0);
  p = P.agregarTexto(p, 5);
  p = P.recortarClip(p, 1, 'final', 2);
  assert.ok(p.pistas.texto[0].hasta <= p.duracion);
  assert.ok(P.validarProyecto(p).ok);
});
test('moverItem conserva la duración y no se sale del video', () => {
  let p = P.agregarTexto(base(), 1);
  p = P.moverItem(p, 'texto', 0, 99);
  assert.equal(p.pistas.texto[0].hasta, p.duracion);
  assert.equal(p.pistas.texto[0].hasta - p.pistas.texto[0].en, 3);
});
test('voz y música validan y respetan límites', () => {
  let p = P.agregarVoz(base(), 'v1', 2);
  p = P.agregarMusica(p, 'pista-01');
  p = P.cambiarItem(p, 'musica', 0, { volumen: 5, fundido: 9 });
  assert.equal(p.pistas.musica[0].volumen, 1);
  assert.equal(p.pistas.musica[0].fundido, 5);
  assert.ok(P.validarProyecto(p).ok);
  assert.ok(P.volumenMusica({ en: 0, volumen: 1, fundido: 2 }, 1, 14) === 0.5);
  assert.ok(P.volumenMusica({ en: 0, volumen: 1, fundido: 2 }, 13, 14) === 0.5);
});

test('validarProyecto detecta datos fuera del contrato', () => {
  const ok = base();
  const malo = (f) => { const p = structuredClone(ok); f(p); return P.validarProyecto(p); };
  assert.equal(malo((p) => { p.pistas.clips[0].velocidad = 3; }).ok, false);
  assert.equal(malo((p) => { p.pistas.clips[0].filtro = 'sepia'; }).ok, false);
  assert.equal(malo((p) => { p.pistas.clips[0].encuadre.zoom = 4; }).ok, false);
  assert.equal(malo((p) => { p.formato = '4:3'; }).ok, false);
  assert.equal(malo((p) => { p.duracion = 3; }).ok, false);
  assert.equal(malo((p) => { p.pistas.clips[1].en = 7; }).ok, false);
  assert.equal(malo((p) => { p.extra = 1; }).ok, false);
  assert.equal(malo((p) => { p.pistas.texto.push({ texto: ' ', en: 0, hasta: 1, x: .5, y: .5, tam: 60, estilo: 'limpio', animacion: 'aparecer' }); }).ok, false);
  assert.equal(malo((p) => { p.pistas.texto.push({ texto: 'a', en: 0, hasta: 1, x: .5, y: .5, tam: 60, estilo: 'neón', animacion: 'aparecer' }); }).ok, false);
  assert.equal(P.validarProyecto(null).ok, false);
});
test('validarProyecto con medios avisa de archivos caducados y recortes imposibles', () => {
  const p = base();
  assert.match(P.validarProyecto(p, { a: { mime: 'video/mp4', duracion: 6 }, b: { mime: 'video/mp4', duracion: 4 } }).errores.join(), /clip 3: el archivo ya no está/);
  assert.equal(P.validarProyecto(p, { a: { mime: 'video/mp4', duracion: 5 }, b: { mime: 'video/mp4', duracion: 4 }, c: { mime: 'image/png' } }).ok, false);
});
test('el proyecto es JSON serializable idéntico tras un viaje de ida y vuelta', () => {
  let p = P.agregarTexto(P.dividir(base(), 3), 1);
  p = P.cambiarClip(p, 0, { filtro: 'calido', ken_burns: P.KEN_BURNS.acercar && { de: P.KEN_BURNS.acercar.de, a: P.KEN_BURNS.acercar.a }, transicion_entrada: { tipo: 'zoom', duracion: 0.6 } });
  assert.deepEqual(JSON.parse(JSON.stringify(p)), p);
  assert.ok(P.validarProyecto(p).ok);
});

test('deshacer y rehacer: historial de proyectos inmutables', () => {
  const p0 = base();
  let h = P.crearHistorial(p0);
  const p1 = P.dividir(p0, 3), p2 = P.cambiarClip(p1, 0, { filtro: 'bn' });
  h = P.empujar(h, p1); h = P.empujar(h, p2);
  assert.equal(h.presente, p2);
  h = P.deshacer(h); assert.equal(h.presente, p1);
  h = P.deshacer(h); assert.equal(h.presente, p0);
  assert.equal(P.deshacer(h), h);
  h = P.rehacer(h); assert.equal(h.presente, p1);
  h = P.empujar(h, p0); assert.equal(h.futuro.length, 0);   // una edición nueva borra lo rehacible
  assert.equal(p0.pistas.clips.length, 3);                  // el original no cambió
});
test('ediciones continuas con la misma clave se fusionan en un paso', () => {
  const p0 = base();
  let h = P.crearHistorial(p0);
  for (const v of [0.6, 0.7, 0.8]) h = P.empujar(h, P.cambiarClip(p0, 0, { volumen: v }), 'vol0', 1000);
  assert.equal(h.pasado.length, 1);
  h = P.empujar(h, P.cambiarClip(p0, 0, { volumen: 0.2 }), 'vol0', 5000);   // pasó el tiempo: otro paso
  assert.equal(h.pasado.length, 2);
  assert.equal(P.deshacer(P.deshacer(h)).presente, p0);
});
test('guardado local: guarda, recupera y descarta basura', () => {
  const m = new Map(), alm = { setItem: (k, v) => m.set(k, v), getItem: (k) => m.get(k) ?? null, removeItem: (k) => m.delete(k) };
  assert.equal(P.recuperarProyecto(alm), null);
  const p = P.dividir(base(), 3);
  assert.ok(P.guardarProyecto(p, alm));
  assert.deepEqual(P.recuperarProyecto(alm), p);
  alm.setItem(P.CLAVE_GUARDADO, '{"version":1}');
  assert.equal(P.recuperarProyecto(alm), null);
  alm.setItem(P.CLAVE_GUARDADO, 'no es json');
  assert.equal(P.recuperarProyecto(alm), null);
});

test('encuadre: ventana y CSS coinciden; el centro se acota', () => {
  const v = P.ventana({ x: 0.5, y: 0.5, zoom: 1 }, 16 / 9, 9 / 16);   // fuente ancha a salida vertical
  assert.ok(Math.abs(v.sw - (9 / 16) / (16 / 9)) < 1e-9 && v.sh === 1);
  const z = P.ventana({ x: 0, y: 0, zoom: 2 }, 1, 1);
  assert.deepEqual([z.sx, z.sy, z.sw, z.sh], [0, 0, 0.5, 0.5]);
  const c = P.cssEncuadre({ x: 0.5, y: 0.5, zoom: 1 }, 1, 1);
  assert.equal(c.width, '100%'); assert.match(c.transform, /scale\(1\)/);
  assert.deepEqual(P.encuadreEn({ en: 0, desde: 0, hasta: 4, velocidad: 1, encuadre: { x: .5, y: .5, zoom: 1 }, ken_burns: { de: { x: .5, y: .5, zoom: 1 }, a: { x: .5, y: .5, zoom: 2 } } }, 2).zoom, 1.5);
});
test('transiciones y animación de texto parten del estado inicial y terminan en el normal', () => {
  for (const t of Object.keys(P.TRANSICIONES)) { const a = P.estadoTransicion(t, 0), b = P.estadoTransicion(t, 1); assert.ok(a.op < 1 || a.dx > 0); assert.deepEqual(b, { op: 1, dx: 0, esc: 1 }); }
  for (const a of Object.keys(P.ANIMACIONES)) { const e = P.estadoTexto(a, 99, 3); assert.equal(e.op, 1); assert.equal(e.dy, 0); assert.equal(e.chars, 1); }
  assert.equal(P.estadoTexto('maquina', 0, 3).chars, 0);
});
