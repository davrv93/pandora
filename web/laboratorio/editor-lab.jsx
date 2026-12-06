// Laboratorio del editor: monta el Editor con clips de prueba (web/laboratorio/medios). No forma parte de la app.
import { render, h } from 'preact';
import '../src/ui/tokens.css';
import '../src/ui/base.css';

const m = (n) => new URL(`./medios/${n}`, import.meta.url).href;
const q = new URLSearchParams(location.search);
const medios = {
  'clip-a': { url: m('a.mp4'), mime: 'video/mp4', ancho: 360, alto: 640, duracion: 6, nombre: 'Clip vertical' },
  'clip-b': { url: m('b.mp4'), mime: 'video/mp4', ancho: 640, alto: 360, duracion: 5, nombre: 'Clip horizontal' },
  'foto-c': { url: m('c.jpg'), mime: 'image/jpeg', ancho: 320, alto: 320, nombre: 'Foto' },
  'voz-01': { url: m('voz-01.mp3'), mime: 'audio/mpeg', duracion: 3, nombre: 'Mi voz' },
  'pista-01': { url: m('pista-01.mp3'), mime: 'audio/mpeg', duracion: 12, nombre: 'Pulso suave', rol: 'musica' },
};
if (q.has('sinmedios')) delete medios['clip-b'];
if (q.get('muxer')) globalThis.__PANDORA_MUXER__ = () => import(/* @vite-ignore */ q.get('muxer')); // solo pruebas: muxer fuera de node_modules
const eventos = [];
window.__editor = { eventos, medios };

import('../src/editor/proyecto.js').then(async ({ nuevoProyecto }) => {
  const { default: Editor } = await import('../src/editor/Editor.jsx');
  const proyecto = q.has('guardado') ? null : nuevoProyecto(q.get('formato') || '9:16', [{ archivo_id: 'clip-a', duracion: 6 }, { archivo_id: 'clip-b', duracion: 5 }, { archivo_id: 'foto-c', duracion: 4 }]);
  render(h(Editor, {
    proyecto, medios, donde: q.get('donde') || undefined,
    onCambio: (p) => { window.__editor.proyecto = p; },
    onExportar: (r) => { eventos.push({ modo: r.modo, bytes: r.blob ? r.blob.size : 0 }); window.__editor.exportado = r; },
    onGrabarVoz: () => eventos.push('grabar-voz'),
    onVolver: () => eventos.push('volver'),
  }), document.getElementById('raiz'));
});
