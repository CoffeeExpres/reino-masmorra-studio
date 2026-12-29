import type { Camera, MapObject, Point } from './types.js';
import { nearPath } from './path.js';
import { footprint, LEVEL_PX } from './shapes.js';
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const toWorld = (p: Point, c: Camera): Point => ({ x: p.x / c.zoom + c.x, y: p.y / c.zoom + c.y });
/** Zoom mantendo fixo o ponto de tela p. */
export function zoomAt(c: Camera, p: Point, factor: number): Camera {
  const zoom = clamp(c.zoom * factor, 0.05, 8), w = toWorld(p, c);
  return { zoom, x: w.x - p.x / zoom, y: w.y - p.y / zoom };
}
function inside(pts: Point[], p: Point) {
  let hit = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i]!, b = pts[j]!;
    if (a.y > p.y !== b.y > p.y && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}
/** Vale para a base, as paredes e o telhado elevado. */
export function hitTest(o: MapObject, p: Point, depth = 0): boolean {
  if (o.path) return nearPath(o, p);
  return footprint(o).some(part => {
    const H = o.layer === 'superficie' ? part.levels * LEVEL_PX * depth : 0;
    return [0, .25, .5, .75, 1].some(f => inside(part.pts, { x: p.x, y: p.y + H * f }));
  });
}
export const squareCenter = (p: Point, s: number): Point => ({ x: (Math.floor(p.x / s) + 0.5) * s, y: (Math.floor(p.y / s) + 0.5) * s });
/** Hexágono de topo pontudo; s = largura da célula; origem é o centro de um hex. */
export function hexCenter(p: Point, s: number): Point {
  const R = s / Math.sqrt(3);
  const q = (Math.sqrt(3) / 3 * p.x - p.y / 3) / R, r = (2 / 3 * p.y) / R;
  let x = Math.round(q), z = Math.round(r);
  const y = Math.round(-q - r);
  const dx = Math.abs(x - q), dz = Math.abs(z - r), dy = Math.abs(y + q + r);
  if (dx > dy && dx > dz) x = -y - z; else if (dz >= dy) z = -x - y;
  return { x: s * (x + z / 2), y: 1.5 * R * z };
}
/** Contorno convexo, usado na sombra projetada. */
export function hull(points: Point[]): Point[] {
  const p = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const half = (list: Point[]) => {
    const h: Point[] = [];
    for (const c of list) {
      while (h.length > 1) {
        const a = h[h.length - 2]!, b = h[h.length - 1]!;
        if ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0) break;
        h.pop();
      }
      h.push(c);
    }
    return h.slice(0, -1);
  };
  return [...half(p), ...half([...p].reverse())];
}
