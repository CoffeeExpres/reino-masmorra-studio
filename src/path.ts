import type { MapObject, Point } from './types.js';
type Kind = NonNullable<MapObject['path']>;
export const PATHS: Record<Kind, { name: string; width: number }> = {
  estrada: { name: 'Estrada', width: 64 }, rio: { name: 'Rio', width: 96 }, muralha: { name: 'Muralha', width: 40 }, palicada: { name: 'Paliçada', width: 22 },
};
/** Cria o objeto a partir de pontos do mundo; guarda-os como frações da caixa. */
export function makePath(id: string, kind: Kind, points: Point[]): MapObject {
  const xs = points.map(p => p.x), ys = points.map(p => p.y), l = Math.min(...xs), t = Math.min(...ys);
  const width = Math.max(1, Math.max(...xs) - l), height = Math.max(1, Math.max(...ys) - t), x = l + width / 2, y = t + height / 2;
  return { id, layer: 'superficie', name: PATHS[kind].name, x, y, width, height, rotation: 0, color: '#8a5a36', path: kind,
    thick: PATHS[kind].width, pts: points.flatMap(p => [(p.x - x) / width, (p.y - y) / height]) };
}
export function pathPoints(o: MapObject): Point[] {
  const a = o.rotation * Math.PI / 180, q = o.pts ?? [], out: Point[] = [];
  for (let i = 0; i + 1 < q.length; i += 2) {
    const x = q[i]! * o.width, y = q[i + 1]! * o.height;
    out.push({ x: o.x + x * Math.cos(a) - y * Math.sin(a), y: o.y + x * Math.sin(a) + y * Math.cos(a) });
  }
  return out;
}
/** Curva suave (Catmull-Rom) que passa por todos os pontos. */
export function smooth(p: Point[]): Point[] {
  if (p.length < 3) return p;
  const out: Point[] = [p[0]!];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] ?? p[i]!, b = p[i]!, c = p[i + 1]!, d = p[i + 2] ?? c;
    for (let t = 1 / 12; t <= 1.001; t += 1 / 12) {
      const f = (k: 'x' | 'y') => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
      out.push({ x: f('x'), y: f('y') });
    }
  }
  return out;
}
const curve = (o: MapObject) => o.path === 'estrada' || o.path === 'rio' ? smooth(pathPoints(o)) : pathPoints(o);
export function nearPath(o: MapObject, p: Point): boolean {
  const c = curve(o);
  return c.some((a, i) => {
    const b = c[i + 1] ?? a, dx = b.x - a.x, dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t) <= (o.thick ?? 40) / 2 + 10;
  });
}
export function drawPath(g: CanvasRenderingContext2D, o: MapObject, sun: number) {
  const c = curve(o), w = o.thick ?? 40, s = sun * Math.PI / 180;
  const line = (width: number, color: string, dash: number[] = [], dx = 0, dy = 0) => {
    g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash); g.beginPath();
    c.forEach((p, i) => i ? g.lineTo(p.x + dx, p.y + dy) : g.moveTo(p.x + dx, p.y + dy)); g.stroke();
  };
  g.save(); g.lineCap = g.lineJoin = 'round';
  if (o.path === 'rio') { line(w + 16, '#6b5a3c'); line(w, '#4f9bac'); line(w * .55, '#67b0bd'); line(2, '#b5dde0', [18, 34]); }
  else if (o.path === 'estrada') { line(w + 10, '#8a6f47'); line(w, '#c3a877'); line(w * .7, '#a89a80', [13, 9]); line(w * .3, '#bfb298', [9, 15]); }
  else {
    const wood = o.path === 'palicada';
    line(w, 'rgba(30,18,8,.35)', [], -Math.cos(s) * 18, -Math.sin(s) * 18);
    line(w + 4, wood ? '#3b2414' : '#4d4a44'); line(w, wood ? '#8a5a36' : '#9a958a');
    line(w, wood ? '#5d3a20' : '#85807a', wood ? [3, 11] : [2, 22]);
    if (!wood) line(w * .55, '#b3aea2');
    g.setLineDash([]);
    for (const p of pathPoints(o)) { // torres nos vértices
      g.fillStyle = wood ? '#6d4526' : '#8f8a80'; g.strokeStyle = '#3d3a35'; g.lineWidth = 3;
      g.beginPath(); g.arc(p.x, p.y, w * (wood ? .65 : .95), 0, 7); g.fill(); g.stroke();
      if (!wood) { g.strokeStyle = '#c4bfb3'; g.lineWidth = 6; g.setLineDash([7, 6]); g.beginPath(); g.arc(p.x, p.y, w * .72, 0, 7); g.stroke(); g.setLineDash([]); }
    }
  }
  g.restore();
}
