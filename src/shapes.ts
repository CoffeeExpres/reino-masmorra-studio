import type { MapObject, Point } from './types.js';
export interface Part { pts: Point[]; cx: number; cy: number; w: number; h: number; levels: number; round: boolean }
// frações da área: x0, y0, x1, y1, fator de altura
const RECTS: Record<string, number[][]> = {
  retangulo: [[0, 0, 1, 1, 1]],
  l: [[0, 0, .45, 1, 1], [.45, .55, 1, 1, 1]],
  t: [[0, 0, 1, .45, 1], [.3, .45, .7, 1, 1]],
  anexo: [[0, 0, .7, 1, 1], [.7, .35, 1, 1, .6]],
  patio: [[0, 0, 1, .35, 1], [0, .35, .3, 1, .8], [.7, .35, 1, 1, .8]],
};
/** Geometria no mundo, já rotacionada. Única fonte para desenho e seleção. */
export function footprint(o: MapObject): Part[] {
  const a = o.rotation * Math.PI / 180, floors = o.floors ?? 1;
  const world = (x: number, y: number) => ({ x: o.x + x * Math.cos(a) - y * Math.sin(a), y: o.y + x * Math.sin(a) + y * Math.cos(a) });
  if (o.path) return [{ pts: [world(-o.width / 2, -o.height / 2), world(o.width / 2, -o.height / 2), world(o.width / 2, o.height / 2), world(-o.width / 2, o.height / 2)], cx: o.x, cy: o.y, w: o.width, h: o.height, levels: 0, round: false }];
  if (o.tree || o.shape === 'torre') {
    const pts = Array.from({ length: 16 }, (_, i) => world(Math.cos(i * Math.PI / 8) * o.width / 2, Math.sin(i * Math.PI / 8) * o.height / 2));
    return [{ pts, cx: o.x, cy: o.y, w: o.width, h: o.height, levels: o.tree ? 0 : floors + 1, round: true }];
  }
  return (o.parts ?? RECTS[o.shape ?? 'retangulo']!).map(([x0, y0, x1, y1, f, round]) => {
    const l = (x0! - .5) * o.width, r = (x1! - .5) * o.width, t = (y0! - .5) * o.height, b = (y1! - .5) * o.height;
    const c = world((l + r) / 2, (t + b) / 2);
    const pts = round ? Array.from({ length: 16 }, (_, i) => world((l + r) / 2 + Math.cos(i * Math.PI / 8) * (r - l) / 2, (t + b) / 2 + Math.sin(i * Math.PI / 8) * (b - t) / 2))
      : [world(l, t), world(r, t), world(r, b), world(l, b)];
    return { pts, cx: c.x, cy: c.y, w: r - l, h: b - t, levels: floors * f!, round: !!round };
  });
}
export const LEVEL_PX = 48;
export const isRelief = (o: MapObject) => o.tree === 'montanha' || o.tree === 'colina';
/** Ordem de desenho e de seleção: relevo, construções, arbustos, árvores, pinheiros. */
export const rank = (o: MapObject) => o.path ? { rio: .2, estrada: .4, muralha: 1.5, palicada: 1.5 }[o.path] : isRelief(o) ? 0 : !o.tree ? 1 : o.tree === 'arbusto' ? 2 : o.tree === 'pinheiro' ? 4 : 3;
