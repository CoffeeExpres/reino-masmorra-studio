import type { Camera, LayerId, MapObject, MapProject, Point, Terrain } from './types.js';
import { hexCenter, hitTest, squareCenter, toWorld, zoomAt } from './math.js';
import { createProject, History, parseProject } from './project.js';
import { resizeMap, type Edges } from './resize.js';
import { TEMPLATES, type Template } from './library.js';
import { drawBuilding } from './building.js';
import { deleteSave, listSaves, readSave, writeSave } from './saves.js';
import { isRelief, rank } from './shapes.js';
import { makePath, smooth, PATHS } from './path.js';
import { render } from './render.js';

const $ = <T extends HTMLElement = HTMLInputElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('mapa'), ctx = canvas.getContext('2d')!;
let project: MapProject = createProject(), history = new History();
let cam: Camera = { x: 0, y: 0, zoom: 0.25 };
let selected: string | null = null, tool = 'selecionar', active: LayerId = 'superficie', planting = false, queued = false;

let grip: { hx: number; hy: number; start: Point; e: Edges } | null = null;
const HANDLES = [-1, 0, 1].flatMap(hx => [-1, 0, 1].map(hy => [hx, hy] as const)).filter(([x, y]) => x || y);
function applySize(e: Edges) {
  try {
    const r = resizeMap(project, e);
    history.push(project); project = r.project; cam.x += r.left; cam.y += r.top;
    status(`Mapa: ${Math.round(project.width)} × ${Math.round(project.height)} px.`);
  } catch (err) { status((err as Error).message); }
  refresh();
}
function drawHandles() {
  const e = grip?.e ?? { left: 0, top: 0, right: 0, bottom: 0 };
  const x = -e.left, y = -e.top, w = project.width + e.left + e.right, h = project.height + e.top + e.bottom, k = 16 / cam.zoom;
  ctx.strokeStyle = ctx.fillStyle = '#e0b95a'; ctx.lineWidth = 3 / cam.zoom; ctx.strokeRect(x, y, w, h);
  for (const [hx, hy] of HANDLES) ctx.fillRect(x + w * (hx + 1) / 2 - k / 2, y + h * (hy + 1) / 2 - k / 2, k, k);
}
const LIB = 'reino-masmorra-modelos';
let model: Template | null = null;
function custom(): Template[] {
  try {
    const list: Template[] = JSON.parse(localStorage.getItem(LIB) ?? '[]');
    // reaproveita a validação do projeto
    parseProject(JSON.stringify({ ...createProject(), objects: list.map((m, i) => ({ ...m, id: String(i), layer: 'superficie', x: 0, y: 0, rotation: 0 })) }));
    return list;
  } catch { return []; }
}
const place = (m: Template, at: Point): MapObject => { const { category, ...data } = m; return { ...structuredClone(data), id: newId(), layer: 'superficie', ...at, rotation: 0 }; };
function thumb(m: Template) {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, k = 80 / (Math.max(m.width, m.height) + 140);
  c.width = c.height = 80; g.translate(40, 46); g.scale(k, k);
  drawBuilding(g, { ...place(m, { x: 0, y: 0 }), id: 'mini-' + m.name }, 225, 0.4);
  return c;
}
function library() {
  const mine = custom(), all = [...TEMPLATES, ...mine], cats = [...new Set(all.map(m => m.category))];
  const sel = $<HTMLSelectElement>('categoria'), cur = cats.includes(sel.value) ? sel.value : cats[0]!;
  sel.replaceChildren(...cats.map(c => new Option(c, c, false, c === cur)));
  $('modelos').replaceChildren(...all.filter(m => m.category === cur).map(m => {
    const b = document.createElement('button');
    b.append(thumb(m), m.name); b.ariaPressed = String(model?.name === m.name && model.category === m.category);
    b.onclick = () => { model = m; active = 'superficie'; library(); refresh(); status(`Clique no mapa para posicionar: ${m.name}.`); if (matchMedia('(max-width:700px),(max-height:500px)').matches) $('painel').classList.add('fechado'); };
    if (m.category !== 'Personalizadas') return b;
    const row = document.createElement('div'), del = document.createElement('button');
    del.textContent = 'Remover'; del.onclick = () => { localStorage.setItem(LIB, JSON.stringify(mine.filter(x => x.name !== m.name))); model = null; library(); };
    row.append(b, del); return row;
  }));
}
let draft: Point[] = [];
function finishPath() {
  const kind = $('via').value as NonNullable<MapObject['path']>;
  if (draft.length > 1) {
    history.push(project);
    const o = makePath(newId(), kind, draft); project.objects.push(o); selected = o.id;
    status(`${PATHS[kind].name} criada. Use Selecionar para mover ou excluir.`);
  }
  draft = []; refresh();
}
function drawDraft() {
  ctx.strokeStyle = ctx.fillStyle = '#146c5a'; ctx.lineWidth = 3 / cam.zoom; ctx.beginPath();
  smooth(draft).forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke();
  for (const p of draft) { ctx.beginPath(); ctx.arc(p.x, p.y, 7 / cam.zoom, 0, 7); ctx.fill(); }
}
function draw() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    const dpr = Math.min(devicePixelRatio, 2), w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    render(ctx, project, cam, selected, w, h, dpr);
    if (tool === 'mapa') drawHandles();
    if (tool === 'tracar') drawDraft();
  });
}
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const current = () => project.objects.find(o => o.id === selected);
const editable = (id: LayerId) => project.layers.some(l => l.id === id && l.visible && !l.locked);
const status = (t: string) => { $('status').textContent = t; };
function refresh() {
  const o = current();
  $('props').hidden = !o;
  $('casaprops').hidden = !!(o?.tree || o?.path);
  if (o) { $('nome').value = o.name; $('larg').value = String(o.width); $('comp').value = String(o.height); $('rot').value = String(o.rotation); $('cor').value = o.color; }
  if (o) { $('telhado').value = o.roof ?? 'duas'; $('formato').value = o.shape ?? 'retangulo'; $('andares').value = String(o.floors ?? 1); $('parede').value = o.wall ?? 'reboco'; $('pobj').value = String(o.depth ?? ''); }
  $('sol').value = String(project.sun ?? 225); $('sombra').value = String(project.shadow ?? 0.4);
  $('rw').value = String(Math.round(project.width)); $('rh').value = String(Math.round(project.height));
  $('prof').value = String(project.depth ?? 0.25);
  $('grid').value = project.grid.type; $('celula').value = String(project.grid.size); $('escala').value = String(project.grid.metersPerCell);
  $('camadas').replaceChildren(...[...project.layers].reverse().map(l => {
    const row = document.createElement('div');
    const check = (label: string, on: boolean, set: (v: boolean) => void) => {
      const lab = document.createElement('label'), i = document.createElement('input');
      i.type = 'checkbox'; i.checked = on;
      i.onchange = () => { history.push(project); set(i.checked); if (!editable(l.id) && current()?.layer === l.id) selected = null; refresh(); };
      lab.append(i, label); return lab;
    };
    const op = document.createElement('input');
    op.type = 'range'; op.min = '0'; op.max = '1'; op.step = '0.05'; op.value = String(l.opacity); op.ariaLabel = 'Opacidade: ' + l.name;
    op.onpointerdown = () => history.push(project);
    op.oninput = () => { l.opacity = +op.value; draw(); };
    const b = document.createElement('button');
    b.textContent = l.name; b.ariaPressed = String(active === l.id);
    b.onclick = () => {
      if (b.ariaPressed === 'true') { active = 'superficie'; neutral('Camada desativada.'); b.blur(); $('camadas').querySelectorAll('button').forEach(x => x.ariaPressed = 'false'); return; }
      active = l.id; refresh(); status(`Camada ativa: ${l.name}.`);
    };
    row.append(b, check('Ver', l.visible, v => l.visible = v), check('Travar', l.locked, v => l.locked = v), op);
    return row;
  }));
  draw();
}
function fit() {
  const p = project;
  const z = Math.min(canvas.clientWidth / p.width, canvas.clientHeight / p.height) * 0.95 || 0.25;
  cam = { zoom: z, x: (p.width - canvas.clientWidth / z) / 2, y: (p.height - canvas.clientHeight / z) / 2 };
  draw();
}
function load(p: MapProject) {
  project = p; selected = null; history = new History();
  fit(); refresh();
}
$('centralizar').onclick = fit;

const pointers = new Map<number, Point>();
let drag: { last: Point; obj?: MapObject; offset: Point; saved: boolean; start?: Point; added?: boolean; paint?: number[] } | null = null;
const pos = (e: MouseEvent): Point => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
const snap = (p: Point) => project.grid.type === 'none' ? p : (project.grid.type === 'hex' ? hexCenter : squareCenter)(p, project.grid.size);

canvas.oncontextmenu = e => e.preventDefault();
canvas.onpointerdown = e => {
  if (e.button > 1) return; // só botão esquerdo, botão do meio (câmera) e toque
  canvas.setPointerCapture(e.pointerId);
  const s = pos(e); pointers.set(e.pointerId, s);
  if (pointers.size > 1) { grip = null; if (drag?.added) { if (tool === 'tracar') draft.pop(); else { project = history.undo(project); selected = null; } refresh(); } drag = null; return; }
  const w = toWorld(s, cam);
  drag = { last: s, offset: { x: 0, y: 0 }, saved: false };
  if (e.button === 1 || tool === 'mover' || tool === 'nenhum') return;
  if (tool === 'tracar') {
    if (!editable('superficie')) return status('Superfície travada ou oculta.');
    const last = draft[draft.length - 1];
    if (!last || Math.hypot(w.x - last.x, w.y - last.y) * cam.zoom > 8) { draft.push(w); drag.added = true; }
    return draw();
  }
  if (tool === 'pintar') {
    if (!editable('superficie')) return status('Superfície travada ou oculta.');
    history.push(project);
    const pts = [w.x, w.y];
    (project.terrain ??= []).push({ t: $('bioma').value as Terrain, r: +$('pincel').value, pts });
    drag.paint = pts; drag.added = true; return draw();
  }
  if (tool === 'mapa') {
    const near = HANDLES.find(([hx, hy]) => Math.hypot(w.x - project.width * (hx + 1) / 2, w.y - project.height * (hy + 1) / 2) * cam.zoom < 24);
    if (near) { grip = { hx: near[0], hy: near[1], start: w, e: { left: 0, top: 0, right: 0, bottom: 0 } }; drag = null; }
    return;
  }
  if (tool === 'inserir') {
    if (!editable(active)) return status('Camada travada ou oculta. Marque Ver e desmarque Travar.');
    if (w.x < 0 || w.y < 0 || w.x > project.width || w.y > project.height) return;
    history.push(project);
    const c = project.grid.size, token = active === 'tokens', at = token ? snap(w) : w;
    const kind = $('especie').value as NonNullable<MapObject['tree']>;
    const side = Math.round(c * ({ arbusto: 1, montanha: 9, colina: 6, pinheiro: 2.4 }[kind as 'arbusto'] ?? 2) * (0.85 + Math.random() * 0.4));
    const o: MapObject = planting ? { id: newId(), layer: 'superficie', name: $<HTMLSelectElement>('especie').selectedOptions[0]!.text, ...w, width: side, height: side, rotation: kind === 'montanha' ? 0 : Math.floor(Math.random() * 360), color: '#4a7d34', tree: kind }
      : model && !token ? place(model, w) : { id: newId(), layer: active, name: token ? 'Token' : active === 'subsolo' ? 'Sala' : 'Casa', ...at,
      width: token ? c * 0.85 : c * 3, height: token ? c * 0.85 : c * 2, rotation: 0, roof: Math.random() < 0.5 ? 'duas' : 'quatro',
      color: token ? '#8b2f2f' : active === 'subsolo' ? '#4b4a55' : ['#b4532f', '#a8462a', '#5b5560', '#8a5a36'][Math.floor(Math.random() * 4)]! };
    project.objects.push(o); selected = o.id;
    drag.added = true;
    if (!token && !model && (!planting || isRelief(o))) { drag.obj = o; drag.start = w; drag.saved = true; }
    return refresh();
  }
  const order = project.layers.map(l => l.id);
  const hit = project.objects.filter(o => editable(o.layer) && hitTest(o, w, o.depth ?? project.depth ?? 0.25)).sort((a, b) => order.indexOf(a.layer) - order.indexOf(b.layer) || rank(a) - rank(b)).pop();
  selected = hit?.id ?? null;
  if (hit) { drag.obj = hit; drag.offset = { x: hit.x - w.x, y: hit.y - w.y }; }
  refresh();
};
canvas.onpointermove = e => {
  const prev = pointers.get(e.pointerId);
  if (!prev) return;
  const s = pos(e);
  if (pointers.size === 2) {
    const other = [...pointers].find(([id]) => id !== e.pointerId)![1];
    const mid = { x: (s.x + other.x) / 2, y: (s.y + other.y) / 2 };
    cam.x -= (s.x - prev.x) / 2 / cam.zoom; cam.y -= (s.y - prev.y) / 2 / cam.zoom;
    cam = zoomAt(cam, mid, (Math.hypot(s.x - other.x, s.y - other.y) || 1) / (Math.hypot(prev.x - other.x, prev.y - other.y) || 1));
  } else if (drag?.paint) {
    const w = toWorld(s, cam), p = drag.paint;
    if (Math.hypot(w.x - p[p.length - 2]!, w.y - p[p.length - 1]!) > +$('pincel').value / 4) p.push(Math.round(w.x), Math.round(w.y));
  } else if (grip) {
    const w = toWorld(s, cam), dx = w.x - grip.start.x, dy = w.y - grip.start.y;
    grip.e = { left: grip.hx < 0 ? -dx : 0, right: grip.hx > 0 ? dx : 0, top: grip.hy < 0 ? -dy : 0, bottom: grip.hy > 0 ? dy : 0 };
  } else if (drag?.obj && drag.start) {
    const w = toWorld(s, cam), c = project.grid.size, dx = w.x - drag.start.x, dy = w.y - drag.start.y;
    if (Math.hypot(dx, dy) > c / 2) Object.assign(drag.obj, { x: drag.start.x + dx / 2, y: drag.start.y + dy / 2,
      width: Math.round(Math.max(c, Math.abs(dx))), height: Math.round(Math.max(c, Math.abs(dy))) });
  } else if (drag) {
    if (drag.obj) {
      if (!drag.saved && Math.hypot(s.x - drag.last.x, s.y - drag.last.y) < 4) return;
      if (!drag.saved) { history.push(project); drag.saved = true; }
      const w = toWorld(s, cam), t = { x: w.x + drag.offset.x, y: w.y + drag.offset.y };
      Object.assign(drag.obj, drag.obj.layer === 'tokens' ? snap(t) : t);
    } else { cam.x -= (s.x - drag.last.x) / cam.zoom; cam.y -= (s.y - drag.last.y) / cam.zoom; drag.last = s; }
  }
  pointers.set(e.pointerId, s); draw();
};
canvas.onpointerup = canvas.onpointercancel = e => { pointers.delete(e.pointerId); const g = grip; grip = null; if (g && e.type === 'pointerup') applySize(g.e); const drew = drag?.start; drag = null; if (drew) refresh(); };
canvas.addEventListener('wheel', e => { e.preventDefault(); cam = zoomAt(cam, pos(e), Math.exp(-e.deltaY * 0.0015)); draw(); }, { passive: false });

const toolButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-tool]'));
function neutral(text: string) {
  tool = 'nenhum'; model = null; planting = false; selected = null; grip = null; draft = []; $('via').hidden = $('concluir').hidden = true; $('bioma').hidden = $('pincel').hidden = true;
  $('biblioteca').hidden = true; $('especie').hidden = true; canvas.style.cursor = 'grab';
  toolButtons.forEach(x => x.ariaPressed = 'false');
  refresh(); status(text);
}
for (const b of toolButtons) b.onclick = () => {
  if (b.ariaPressed === 'true') return neutral('Nenhuma ferramenta ativa. Arraste para mover o mapa.');
  tool = b.dataset.tool!; planting = !!b.dataset.tree; $('especie').hidden = !planting; draft = [];
  $('via').hidden = $('concluir').hidden = tool !== 'tracar';
  if (tool === 'tracar') { active = 'superficie'; selected = null; }
  $('bioma').hidden = $('pincel').hidden = tool !== 'pintar';
  if (tool === 'pintar') { active = 'superficie'; selected = null; }
  toolButtons.forEach(x => x.ariaPressed = String(x === b));
  const add = b.dataset.add as LayerId | undefined;
  if (add) active = add === 'superficie' && active === 'subsolo' ? (planting ? add : 'subsolo') : add;
  model = null; $('biblioteca').hidden = !b.dataset.lib;
  if (b.dataset.lib) { tool = 'inserir'; library(); $('painel').classList.remove('fechado'); }
  canvas.style.cursor = tool === 'inserir' ? 'crosshair' : tool === 'mover' ? 'grab' : 'default';
  refresh();
  const layer = project.layers.find(l => l.id === active)!;
  status(tool === 'mover' ? 'Arraste o mapa para mover a câmera.'
    : tool === 'selecionar' ? 'Clique num objeto e arraste.'
    : tool === 'tracar' ? 'Toque para marcar os pontos e depois em Concluir.'
    : tool === 'pintar' ? 'Arraste no mapa para pintar o terreno.'
    : tool === 'mapa' ? 'Arraste uma alça amarela ou digite o novo tamanho.'
    : editable(active) ? `Clique no mapa para adicionar em ${layer.name}.`
    : `A camada ${layer.name} está travada ou oculta. Marque Ver e desmarque Travar.`);
};
function edit(fn: (o: MapObject) => void) {
  const o = current();
  if (!o || !editable(o.layer)) return;
  history.push(project); fn(o); refresh();
}
const within = (v: string, min: number, old: number) => Number.isFinite(+v) && +v >= min && +v <= 1e5 ? +v : old;
$('telhado').onchange = () => edit(o => o.roof = $('telhado').value as 'duas' | 'quatro');
for (const id of ['sol', 'sombra']) { $(id).onpointerdown = () => history.push(project); }
$('sol').oninput = () => { project.sun = +$('sol').value; draw(); };
$('sombra').oninput = () => { project.shadow = +$('sombra').value; draw(); };
$('formato').onchange = () => edit(o => { o.shape = $('formato').value as NonNullable<MapObject['shape']>; delete o.parts; });
$('parede').onchange = () => edit(o => o.wall = $('parede').value as NonNullable<MapObject['wall']>);
$('pobj').onchange = () => edit(o => { if ($('pobj').value === '') delete o.depth; else o.depth = +$('pobj').value; });
for (const [id, f] of [['menor', 1 / 1.1], ['maior', 1.1]] as const) $(id).onclick = () => edit(o => { o.width = Math.max(16, Math.round(o.width * f)); o.height = Math.max(16, Math.round(o.height * f)); });
$('guardar').onclick = () => {
  const o = current();
  if (!o || o.layer !== 'superficie') return status('Selecione uma construção da superfície.');
  const { id, layer, x, y, rotation, ...data } = o, mine = custom().filter(m => m.name !== o.name);
  try { localStorage.setItem(LIB, JSON.stringify([...mine, { ...data, category: 'Personalizadas' }])); status(`"${o.name}" salva na biblioteca.`); library(); }
  catch { status('Não foi possível salvar na biblioteca.'); }
};
$('categoria').onchange = () => library();
$('andares').onchange = () => edit(o => o.floors = +$('andares').value);
$('prof').onchange = () => { history.push(project); project.depth = +$('prof').value; draw(); };
$('aplicar').onclick = () => {
  const dw = +$('rw').value - Math.round(project.width), dh = +$('rh').value - Math.round(project.height);
  const a = +$('ancora').value; // fração do crescimento que vai para esquerda/cima
  applySize({ left: dw * a, right: dw * (1 - a), top: dh * a, bottom: dh * (1 - a) });
};
$('concluir').onclick = finishPath;
canvas.ondblclick = () => { if (tool === 'tracar') finishPath(); };
$('nome').onchange = () => edit(o => o.name = $('nome').value);
$('cor').onchange = () => edit(o => o.color = $('cor').value);
$('larg').onchange = () => edit(o => o.width = within($('larg').value, 1, o.width));
$('comp').onchange = () => edit(o => o.height = within($('comp').value, 1, o.height));
$('rot').onchange = () => edit(o => o.rotation = within($('rot').value, -360, o.rotation));
const remove = () => edit(o => { project.objects = project.objects.filter(x => x !== o); selected = null; });
$('excluir').onclick = remove;
$('duplicar').onclick = () => edit(o => { const c = { ...o, id: newId(), x: o.x + project.grid.size, y: o.y }; project.objects.push(c); selected = c.id; });
function setGrid() {
  history.push(project);
  const g = project.grid;
  g.type = $('grid').value as MapProject['grid']['type'];
  g.size = within($('celula').value, 16, g.size) > 512 ? 512 : within($('celula').value, 16, g.size);
  g.metersPerCell = within($('escala').value, 0.1, g.metersPerCell);
  refresh();
}
$('grid').onchange = $('celula').onchange = $('escala').onchange = setGrid;
$('novo').onclick = () => {
  const [w, h] = [+$('mw').value, +$('mh').value];
  if (!(w >= 256 && w <= 16000 && h >= 256 && h <= 16000)) return status('Use dimensões entre 256 e 16000.');
  if (!project.objects.length || confirm('Descartar o mapa atual? Salve ou exporte antes.')) load(createProject(w, h));
};
$('preset').onchange = () => { const [w, h] = $('preset').value.split('x'); $('mw').value = w!; $('mh').value = h!; };
const undo = () => { project = history.undo(project); selected = null; refresh(); };
const redo = () => { project = history.redo(project); selected = null; refresh(); };
$('desfazer').onclick = undo; $('refazer').onclick = redo;
function showSaves() {
  $('lista').replaceChildren(...listSaves(localStorage).map(save => {
    const row = document.createElement('div'), label = document.createElement('strong');
    label.textContent = save.name + (save.date ? ' · ' + new Date(save.date).toLocaleString('pt-BR') : '');
    const action = (text: string, fn: () => void) => {
      const b = document.createElement('button'); b.textContent = text;
      b.onclick = () => { try { fn(); } catch (e) { status((e as Error).message); alert((e as Error).message); } };
      return b;
    };
    row.append(label,
      action('Carregar', () => { if (!confirm(`Carregar "${save.name}"? O que não foi salvo será perdido.`)) return; load(readSave(localStorage, save.name)); $<HTMLDialogElement>('saves').close(); status(`Carregado: ${save.name}.`); }),
      action('Sobrescrever', () => { if (confirm(`Substituir "${save.name}" pelo mapa atual?`)) { writeSave(localStorage, save.name, project); showSaves(); } }),
      action('Excluir', () => { if (confirm(`Excluir "${save.name}"?`)) { deleteSave(localStorage, save.name); showSaves(); } }));
    return row;
  }));
}
$('abrirsaves').onclick = () => { showSaves(); $<HTMLDialogElement>('saves').showModal(); };
$('fechar').onclick = () => $<HTMLDialogElement>('saves').close();
$('novosave').onclick = () => {
  const name = $('nomesave').value.trim() || `Mapa ${listSaves(localStorage).length + 1}`;
  if (listSaves(localStorage).some(x => x.name === name) && !confirm(`Já existe "${name}". Substituir?`)) return;
  try { writeSave(localStorage, name, project); $('nomesave').value = ''; showSaves(); status(`Salvo: ${name}.`); }
  catch { alert('Sem espaço no navegador. Exporte o JSON ou exclua saves antigos.'); }
};
$('exportar').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(project)], { type: 'application/json' }));
  a.download = 'mapa.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$('arquivo').onchange = async () => {
  const f = $('arquivo').files?.[0];
  if (!f) return;
  try { load(parseProject(await f.text())); status('Projeto importado.'); } catch (e) { status((e as Error).message); }
  $('arquivo').value = '';
};
$('menu').onclick = () => $('painel').classList.toggle('fechado');
addEventListener('keydown', e => {
  if ((e.target as HTMLElement).matches('input,select')) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
  else if (e.key === 'Delete') remove();
});
let seen = { w: 0, h: 0 };
new ResizeObserver(() => {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (seen.w) { cam.x += (seen.w - w) / 2 / cam.zoom; cam.y += (seen.h - h) / 2 / cam.zoom; }
  seen = { w, h }; draw();
}).observe(canvas);
load(project);
