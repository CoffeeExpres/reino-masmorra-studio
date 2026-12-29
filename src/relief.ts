import type { MapObject } from './types.js';
const cache = new Map<string, HTMLCanvasElement>();
type P = [number, number];
/** Relevo ilustrado: picos facetados (montanha) ou morros macios (colina). */
export function reliefSprite(o: MapObject, sun: number): HTMLCanvasElement {
  const key = [o.id, o.width, o.height, o.tree, Math.round(sun / 15), o.rotation].join();
  const hit = cache.get(key);
  if (hit) return hit;
  let seed = [...o.id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 99991, 7);
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const N = 512, c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = c.height = N; g.translate(N / 2, N / 2); g.lineJoin = g.lineCap = 'round';
  const s = (sun - o.rotation) * Math.PI / 180, lx = Math.cos(s), ly = Math.sin(s);
  const shape = (pts: P[], fill: string, stroke?: string, width = 2) => {
    g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath();
    g.fillStyle = fill; g.fill();
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = width; g.stroke(); }
  };
  const blob = (x: number, y: number, r: number, n: number, rough: number): P[] =>
    Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, d = r * (1 - rough + rnd() * rough * 2); return [x + Math.cos(a) * d, y + Math.sin(a) * d]; });
  if (o.tree === 'montanha') {
    const lit = lx <= 0 ? -1 : 1; // lado iluminado
    for (const [x, base, hw, h] of [[-95, 40, 105, 150], [105, 55, 110, 165], [5, 110, 160, 290], [-125, 165, 100, 135], [125, 180, 105, 140]] as const) {
      const apex: P = [x + (rnd() - .5) * 30, base - h];
      const slope = (side: number): P[] => [1, 2, 3, 4, 5].map(i => {
        const t = i / 5; return [apex[0] + (x + side * hw - apex[0]) * t + (i < 5 ? (rnd() - .5) * 18 : 0), apex[1] + (base - apex[1]) * t ** .85 + (i < 5 ? (rnd() - .5) * 16 : 0)];
      });
      const left = slope(-1), right = slope(1), ridge: P[] = [[apex[0] + (rnd() - .5) * 36, apex[1] + h * .35], [apex[0] + (rnd() - .5) * 50, apex[1] + h * .65], [x + (rnd() - .5) * 40, base + 8]];
      shape([apex, ...left, [x, base + 12], ...right.slice().reverse()], lit < 0 ? '#7c6f62' : '#c5baa6');
      shape([apex, ...ridge, ...left.slice().reverse()], lit < 0 ? '#c5baa6' : '#7c6f62'); // face esquerda
      const snowL = left[1]!, snowR = right[1]!;
      shape([apex, left[0]!, snowL, [apex[0] - hw * .12, snowL[1] - 14], ridge[0]!, [apex[0] + hw * .12, snowR[1] - 4], snowR, right[0]!], '#f4f1e8');
      g.strokeStyle = '#453629'; g.lineWidth = 4; g.beginPath(); [...left.slice().reverse(), apex, ...right].forEach(([px, py], i) => i ? g.lineTo(px, py) : g.moveTo(px, py)); g.stroke();
      g.lineWidth = 2; g.beginPath(); g.moveTo(...apex); for (const p of ridge) g.lineTo(...p); g.stroke();
      for (let i = 2; i < 5; i++) { const [px, py] = (lit < 0 ? right : left)[i - 1]!; g.beginPath(); g.moveTo(px, py); g.lineTo((px + x) / 2, py + h * .14); g.stroke(); } // hachuras
    }
  } else {
    for (const [x, y, r] of [[-75, -40, 130], [85, 5, 120], [-15, 80, 135]] as const) {
      const outline = blob(x, y, r, 40, 0.04);
      shape(blob(x - lx * 18, y - ly * 18, r, 40, 0.04), 'rgba(40,40,15,.22)');
      const fill = g.createRadialGradient(x + lx * r * .4, y + ly * r * .4, 4, x, y, r);
      fill.addColorStop(0, '#b9c878'); fill.addColorStop(.6, '#8fa551'); fill.addColorStop(1, '#6d8440');
      g.beginPath(); outline.forEach(([px, py], i) => i ? g.lineTo(px, py) : g.moveTo(px, py)); g.closePath();
      g.fillStyle = fill; g.fill(); g.strokeStyle = '#526630'; g.lineWidth = 3; g.stroke();
      g.strokeStyle = 'rgba(60,75,30,.55)'; g.lineWidth = 2.5; // hachuras no lado da sombra
      for (let i = 0; i < 26; i++) {
        const a = s + Math.PI + (rnd() - .5) * 2.4, d = r * (.45 + rnd() * .45);
        const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
        g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a) * 15, py + Math.sin(a) * 15); g.stroke();
      }
    }
  }
  if (cache.size > 60) cache.delete(cache.keys().next().value!);
  cache.set(key, c);
  return c;
}
