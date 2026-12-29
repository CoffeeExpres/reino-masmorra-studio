import test from 'node:test';
import assert from 'node:assert/strict';
import { hexCenter, hitTest, squareCenter, toWorld, zoomAt } from '../dist/math.js';
import { createProject, History, parseProject } from '../dist/project.js';
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);
test('zoom mantém o ponto sob o cursor', () => {
  const c = { x: 10, y: 20, zoom: 1 }, p = { x: 100, y: 50 };
  const a = toWorld(p, c), b = toWorld(p, zoomAt(c, p, 2));
  near(a.x, b.x); near(a.y, b.y);
});
test('centro de célula quadrada e hexagonal', () => {
  assert.deepEqual(squareCenter({ x: 70, y: 1 }, 64), { x: 96, y: 32 });
  near(hexCenter({ x: 66, y: 3 }, 64).x, 64);
  near(hexCenter({ x: 33, y: 54 }, 64).x, 32);
});
test('seleção respeita a rotação', () => {
  const o = { x: 0, y: 0, width: 100, height: 20, rotation: 90 };
  assert.ok(hitTest(o, { x: 0, y: 40 })); assert.ok(!hitTest(o, { x: 40, y: 0 }));
});
test('JSON ida e volta e rejeição de inválidos', () => {
  const p = createProject();
  p.objects.push({ id: 'a', layer: 'tokens', name: 'Orc', x: 1, y: 2, width: 3, height: 4, rotation: 0, color: '#000000' });
  assert.deepEqual(parseProject(JSON.stringify(p)), p);
  for (const bad of ['x', '{}', JSON.stringify({ ...p, layers: [] }), JSON.stringify({ ...p, objects: [null] })])
    assert.throws(() => parseProject(bad), /Arquivo inválido/);
});
test('desfazer e refazer', () => {
  const h = new History(); let p = createProject();
  h.push(p); p.name = 'B';
  p = h.undo(p); assert.equal(p.name, 'Novo mapa');
  p = h.redo(p); assert.equal(p.name, 'B');
});
import { hull } from '../dist/math.js';
test('contorno da sombra ignora pontos internos', () => {
  assert.equal(hull([{x:0,y:0},{x:2,y:0},{x:2,y:2},{x:0,y:2},{x:1,y:1}]).length, 4);
});
test('casa em L: vão não seleciona, rotação e JSON preservam', () => {
  const o = { id: 'l', layer: 'superficie', name: 'Casa', x: 0, y: 0, width: 200, height: 200, rotation: 0, color: '#aa5533', shape: 'l', floors: 2 };
  assert.ok(hitTest(o, { x: -60, y: -60 })); assert.ok(!hitTest(o, { x: 60, y: -60 }));
  assert.ok(!hitTest({ ...o, rotation: 90 }, { x: 60, y: 60 }));
  const p = createProject(); p.objects.push(o);
  assert.deepEqual(parseProject(JSON.stringify(p)).objects[0], o);
});
import { resizeMap } from '../dist/resize.js';
test('redimensionar para a esquerda preserva posições relativas', () => {
  const p = createProject(1280, 1280);
  const o = (id, x) => ({ id, layer: 'superficie', name: id, x, y: 100, width: 64, height: 64, rotation: 30, color: '#000000' });
  p.objects.push(o('a', 100), o('b', 400));
  const r = resizeMap(p, { left: 130, top: 0, right: 64, bottom: 0 });
  assert.equal(r.project.width, 1280 + 128 + 64);
  assert.deepEqual(r.project.objects.map(q => q.x), [228, 528]);
  assert.equal(p.objects[0].x, 100);
  assert.throws(() => resizeMap(p, { left: 0, top: 0, right: -1000, bottom: 0 }), /fora do mapa/);
});
import { TEMPLATES } from '../dist/library.js';
import { footprint } from '../dist/shapes.js';
test('modelos: geometrias distintas, posição, seleção, redimensionamento e JSON', () => {
  assert.equal(new Set(TEMPLATES.map(m => JSON.stringify(m.parts) + m.detail)).size, TEMPLATES.length);
  const p = createProject();
  p.objects = TEMPLATES.map(({ category, ...m }, i) => ({ ...m, id: String(i), layer: 'superficie', x: 700, y: 700, rotation: 45 }));
  for (const o of p.objects) { const c = footprint(o)[0]; assert.ok(hitTest(o, { x: c.cx, y: c.cy }), o.name); }
  const r = resizeMap(p, { left: 64, top: 128, right: 0, bottom: 0 }).project;
  assert.deepEqual([r.objects[0].x, r.objects[0].y], [764, 828]);
  assert.deepEqual(parseProject(JSON.stringify(r)), r);
});
test('árvore: seleção e JSON', () => {
  const o = { id: 't', layer: 'superficie', name: 'Cerejeira', x: 100, y: 100, width: 128, height: 128, rotation: 0, color: '#4a7d34', tree: 'cerejeira' };
  assert.ok(hitTest(o, { x: 140, y: 100 }, 0.75)); assert.ok(!hitTest(o, { x: 100, y: 10 }, 0.75));
  const p = createProject(); p.objects.push(o);
  assert.deepEqual(parseProject(JSON.stringify(p)).objects[0], o);
});
import { listSaves, writeSave, readSave, deleteSave } from '../dist/saves.js';
test('vários saves com terreno; redimensionar desloca o terreno', () => {
  const m = new Map(), s = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  const p = createProject(1280, 1280); p.terrain = [{ t: 'agua', r: 32, pts: [10, 20] }];
  writeSave(s, 'A', p); writeSave(s, 'B', createProject()); writeSave(s, 'A', p);
  assert.deepEqual(listSaves(s).map(x => x.name), ['A', 'B']);
  assert.deepEqual(readSave(s, 'A').terrain, p.terrain);
  deleteSave(s, 'A'); assert.equal(listSaves(s).length, 1);
  assert.deepEqual(resizeMap(p, { left: 64, top: 64, right: 0, bottom: 0 }).project.terrain[0].pts, [74, 84]);
});
import { rank } from '../dist/shapes.js';
test('ordem: relevo < casa < arbusto < árvore < pinheiro', () => {
  const r = [{ tree: 'montanha' }, {}, { tree: 'arbusto' }, { tree: 'comum' }, { tree: 'pinheiro' }].map(rank);
  assert.deepEqual(r, [0, 1, 2, 3, 4]);
});
import { makePath, nearPath } from '../dist/path.js';
test('traçado: seleção pela linha, redimensionamento e JSON', () => {
  const o = makePath('p', 'estrada', [{ x: 100, y: 100 }, { x: 500, y: 100 }, { x: 500, y: 500 }]);
  assert.ok(nearPath(o, { x: 300, y: 90 })); assert.ok(!hitTest(o, { x: 200, y: 400 }));
  const p = createProject(); p.objects.push(o);
  assert.deepEqual(parseProject(JSON.stringify(p)).objects[0], o);
  assert.ok(nearPath(resizeMap(p, { left: 128, top: 0, right: 0, bottom: 0 }).project.objects[0], { x: 228, y: 100 }));
});
