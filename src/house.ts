import type { MapObject } from './types.js';
const cache = new Map<string, HTMLCanvasElement>();
function random(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x6d2b79f5 | 0) >>> 0) / 4294967296;
}
export function shade(hex: string, f: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${[16, 8, 0].map(s => Math.min(255, Math.round(((n >> s) & 255) * f))).join(',')})`;
}
/** Telhado visto de cima, em cache. sun = direção da luz (graus) relativa ao mapa. */
export function houseSprite(o: MapObject, sun: number): HTMLCanvasElement {
  const tall = o.height > o.width, W = tall ? o.height : o.width, H = tall ? o.width : o.height;
  const local = (sun - o.rotation - (tall ? 90 : 0)) * Math.PI / 180;
  const key = [o.id, o.width, o.height, o.color, o.roof, Math.round(local * 20)].join();
  const hit = cache.get(key);
  if (hit) return hit;
  const k = Math.min(2, 1024 / W), c = document.createElement('canvas'), g = c.getContext('2d')!, rnd = random(o.id);
  c.width = Math.ceil((tall ? H : W) * k); c.height = Math.ceil((tall ? W : H) * k);
  g.translate(c.width / 2, c.height / 2); g.scale(k, k); if (tall) g.rotate(Math.PI / 2);
  const tone = 0.9 + rnd() * 0.2, x = W / 2, y = H / 2, hip = o.roof === 'quatro', i = hip ? Math.min(y, x) : 0;
  type P = [number, number];
  const L: P = [-x + i, 0], R: P = [x - i, 0];
  const faces: { pts: P[]; n: P }[] = [
    { pts: [[-x, -y], [x, -y], R, L], n: [0, -1] }, { pts: [[x, y], [-x, y], L, R], n: [0, 1] }];
  if (hip) faces.push({ pts: [[x, -y], [x, y], R], n: [1, 0] }, { pts: [[-x, y], [-x, -y], L], n: [-1, 0] });
  for (const { pts, n } of faces) {
    g.save(); g.beginPath();
    pts.forEach(([px, py], j) => j ? g.lineTo(px, py) : g.moveTo(px, py));
    g.closePath(); g.clip();
    const light = tone * (1 + 0.28 * (n[0] * Math.cos(local) + n[1] * Math.sin(local)));
    g.fillStyle = shade(o.color, light); g.fillRect(-x, -y, W, H);
    const [a, b] = pts as [P, P], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    g.translate(a[0], a[1]); g.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
    for (let row = 0; row * 8 < Math.max(y, i); row++)
      for (let tx = -(row % 2) * 5; tx < len; tx += 10) {
        g.fillStyle = shade(o.color, light * (0.82 + rnd() * 0.38)); g.fillRect(tx + 0.5, row * 8 + 1, 9, 7);
        g.fillStyle = 'rgba(30,10,0,.35)'; g.fillRect(tx + 1, row * 8 + 6.5, 8, 1.5);
      }
    g.fillStyle = 'rgba(20,8,0,.45)'; g.fillRect(0, 0, len, 3); // beiral
    g.restore();
  }
  g.lineCap = 'round';
  const line = (w: number, color: string) => {
    g.lineWidth = w; g.strokeStyle = color; g.beginPath(); g.moveTo(...L); g.lineTo(...R);
    if (hip) for (const [end, sx] of [[L, -x], [R, x]] as [P, number][]) for (const sy of [-y, y]) { g.moveTo(...end); g.lineTo(sx, sy); }
    g.stroke();
  };
  line(7, 'rgba(30,12,0,.55)'); line(4, shade(o.color, tone * 1.25)); // cumeeira
  const cx = (rnd() - 0.5) * W * 0.5, cy = -H * 0.2, s = Math.min(18, H * 0.18);
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(cx - Math.cos(local) * 6, cy - Math.sin(local) * 6, s, s);
  g.fillStyle = '#8d857a'; g.fillRect(cx, cy, s, s);
  g.fillStyle = '#2b2522'; g.fillRect(cx + s * 0.25, cy + s * 0.25, s * 0.5, s * 0.5);
  if (rnd() > 0.5) { // claraboia
    g.fillStyle = '#4a3020'; g.fillRect(-cx - 9, H * 0.16, 18, 14);
    g.fillStyle = '#9fc0c4'; g.fillRect(-cx - 6, H * 0.16 + 3, 12, 8);
  }
  if (cache.size > 300) cache.delete(cache.keys().next().value!);
  cache.set(key, c);
  return c;
}
