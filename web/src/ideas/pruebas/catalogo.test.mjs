import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { filtrarIdeas, normalizar, parametrosIdea, TAM_PAGINA } from '../catalogo.js';
const catalogo = JSON.parse(readFileSync(new URL('../ideas-video.json', import.meta.url)));
const { ideas, temas } = catalogo;
test('300 ideas únicas y 20 temas con 15 ideas cada uno', () => {
  assert.equal(ideas.length, 300); assert.equal(temas.length, 20);
  for (const campo of ['id', 'titulo', 'prompt']) assert.equal(new Set(ideas.map(i => i[campo])).size, 300);
  for (const tema of temas) assert.equal(ideas.filter(i => i.tema === tema.id).length, 15);
});
test('las 300 descripciones cumplen el contrato de texto y la selección crea video de paisaje', () => {
  for (const idea of ideas) {
    assert.ok(idea.prompt.length >= 4 && idea.prompt.length <= 300, idea.id);
    assert.ok(temas.some(t => t.id === idea.tema), idea.id);
    assert.deepEqual(parametrosIdea(idea), { tipo: 'video', categoria: 'paisaje', texto: idea.prompt });
  }
});
test('cada una de las 300 ideas es encontrable por su título completo', () => {
  for (const idea of ideas) assert.ok(filtrarIdeas(ideas, idea.titulo).some(i => i.id === idea.id), idea.id);
});
test('buscar admite acentos, mayúsculas y varias palabras sin importar su orden', () => {
  assert.equal(normalizar('  ÁRBOLES  '), 'arboles');
  assert.ok(filtrarIdeas(ideas, 'MONTANAS').length > 0);
  assert.deepEqual(filtrarIdeas(ideas, 'lago montañas').map(i => i.id), filtrarIdeas(ideas, 'montanas lago').map(i => i.id));
  assert.equal(filtrarIdeas(ideas, 'zzzzinexistentezzzz').length, 0);
});
test('la búsqueda y el tema se combinan y el catálogo vacío no devuelve resultados', () => {
  assert.equal(filtrarIdeas(ideas, '', 'playas').length, 15);
  const filtradas = filtrarIdeas(ideas, 'agua', 'playas');
  assert.ok(filtradas.length > 0); assert.ok(filtradas.every(i => i.tema === 'playas'));
  assert.deepEqual(filtrarIdeas([], 'lago', 'playas'), []);
});
test('la primera página mantiene un máximo de 24 resultados', () => {
  assert.equal(TAM_PAGINA, 24); assert.equal(filtrarIdeas(ideas).slice(0, TAM_PAGINA).length, 24);
});
