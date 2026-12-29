import type { LayerId, MapProject } from './types.js';
export function createProject(width = 3200, height = 2200): MapProject {
  const layer = (id: LayerId, name: string) => ({ id, name, visible: true, locked: false, opacity: 1 });
  return { version: 1, name: 'Novo mapa', width, height, grid: { type: 'square', size: 64, metersPerCell: 1.5 },
    layers: [layer('subsolo', 'Subsolo'), layer('superficie', 'Superfície'), layer('tokens', 'Tokens')], objects: [], depth: 0.5 };
}
export function parseProject(json: string): MapProject {
  const fail = (m: string): never => { throw new Error('Arquivo inválido: ' + m); };
  let d: any;
  try { d = JSON.parse(json); } catch { fail('não é um JSON'); }
  const num = (v: unknown, min = -1e6, max = 1e6) => typeof v === 'number' && v >= min && v <= max;
  const str = (v: unknown) => typeof v === 'string';
  if (d?.version !== 1) fail('versão não suportada');
  if (!str(d.name) || !num(d.width, 256, 16000) || !num(d.height, 256, 16000)) fail('nome ou dimensões');
  const g = d.grid;
  if (!g || !['none', 'square', 'hex'].includes(g.type) || !num(g.size, 16, 512) || !num(g.metersPerCell, 0.1, 100000)) fail('grid');
  const ids = ['subsolo', 'superficie', 'tokens'];
  if (!Array.isArray(d.layers) || d.layers.length !== 3 || !ids.every(id => d.layers.some((l: any) =>
    l?.id === id && str(l.name) && typeof l.visible === 'boolean' && typeof l.locked === 'boolean' && num(l.opacity, 0, 1)))) fail('camadas');
  if (!Array.isArray(d.objects) || !d.objects.every((o: any) => o && str(o.id) && str(o.name) && str(o.color) && ids.includes(o.layer) &&
    num(o.x) && num(o.y) && num(o.width, 1) && num(o.height, 1) && num(o.rotation))) fail('objetos');
  if ((d.sun !== undefined && !num(d.sun, 0, 360)) || (d.shadow !== undefined && !num(d.shadow, 0, 1))) fail('iluminação');
  if (d.depth !== undefined && !num(d.depth, 0, 0.75)) fail('profundidade');
  if (!d.objects.every((o: any) => (o.shape === undefined || ['retangulo', 'l', 't', 'anexo', 'patio', 'torre'].includes(o.shape)) &&
    (o.floors === undefined || num(o.floors, 1, 3)))) fail('formato das construções');
  if (!d.objects.every((o: any) => (o.depth === undefined || num(o.depth, 0, 0.75)) &&
    (o.wall === undefined || ['reboco', 'pedra', 'madeira'].includes(o.wall)) &&
    (o.detail === undefined || ['chamine', 'placa', 'forja', 'sol', 'bandeira', 'relogio', 'feno', 'pas', 'ameias'].includes(o.detail)) &&
    (o.parts === undefined || Array.isArray(o.parts) && o.parts.length > 0 && o.parts.length <= 40 &&
      o.parts.every((r: any) => Array.isArray(r) && (r.length === 5 || r.length === 6) && r.every((v: unknown) => num(v, 0, 4)))))) fail('modelo de construção');
  if (!d.objects.every((o: any) => o.tree === undefined || ['comum', 'pinheiro', 'cerejeira', 'seca', 'arbusto', 'montanha', 'colina'].includes(o.tree))) fail('árvores');
  if (d.terrain !== undefined && !(Array.isArray(d.terrain) && d.terrain.every((s: any) => s && ['grama', 'terra', 'pedra', 'areia', 'neve', 'agua', 'apagar'].includes(s.t) &&
    num(s.r, 4, 1000) && Array.isArray(s.pts) && s.pts.length >= 2 && s.pts.length % 2 === 0 && s.pts.every((v: unknown) => num(v))))) fail('terreno');
  if (!d.objects.every((o: any) => o.path === undefined || ['estrada', 'rio', 'muralha', 'palicada'].includes(o.path) && num(o.thick, 4, 1000) &&
    Array.isArray(o.pts) && o.pts.length >= 4 && o.pts.length % 2 === 0 && o.pts.every((v: unknown) => num(v, -1, 1)))) fail('traçados');
  return d as MapProject;
}
export class History {
  private past: string[] = [];
  private future: string[] = [];
  /** Chamar ANTES de alterar o projeto. */
  push(p: MapProject) { this.past.push(JSON.stringify(p)); if (this.past.length > 100) this.past.shift(); this.future = []; }
  undo(p: MapProject) { return this.move(this.past, this.future, p); }
  redo(p: MapProject) { return this.move(this.future, this.past, p); }
  private move(from: string[], to: string[], p: MapProject): MapProject {
    const s = from.pop();
    if (s === undefined) return p;
    to.push(JSON.stringify(p));
    return JSON.parse(s);
  }
}
