import type { MapObject } from './types.js';
const cache = new Map<string, HTMLCanvasElement>();
/** Mapa de altura procedural com sombreamento pelo sol e curvas de nível. */
export function reliefSprite(o: MapObject, sun: number): HTMLCanvasElement {
  const key = [o.id, o.width, o.height, o.tree, Math.round(sun / 15), o.rotation].join();
  const hit = cache.get(key);
  if (hit) return hit;
  const N = 160, c = document.createElement('canvas'), g = c.getContext('2d')!, img = g.createImageData(N, N);
  c.width = c.height = N;
  const seed = [...o.id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 9973, 7);
  const hash = (x: number, y: number) => { const v = Math.sin(x * 127.1 + y * 311.7 + seed) * 43758.5453; return v - Math.floor(v); };
  const noise = (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y), u = (x - i) ** 2 * (3 - 2 * (x - i)), v = (y - j) ** 2 * (3 - 2 * (y - j));
    return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
  };
  const rocky = o.tree === 'montanha';
  const height = (px: number, py: number) => {
    const x = px / N * 2 - 1, y = py / N * 2 - 1;
    const fall = Math.max(0, 1 - Math.hypot(x, y) * (0.85 + 0.5 * noise(x * 2 + 9, y * 2 + 9)));
    if (!rocky) return fall ** 1.3 * (0.8 + 0.2 * noise(x * 4, y * 4)) * 0.55;
    let ridge = 0;
    for (let k = 0, f = 2.5, a = 0.55; k < 4; k++, f *= 2.1, a *= 0.5) ridge += a * (1 - Math.abs(noise(x * f, y * f) * 2 - 1));
    return fall * (0.25 + ridge * 0.85);
  };
  const s = (sun - o.rotation) * Math.PI / 180, lx = Math.cos(s), ly = Math.sin(s);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const h = height(x, y);
    if (h <= 0.01) continue;
    const dx = height(x + 1, y) - h, dy = height(x, y + 1) - h;
    const light = Math.max(0.45, Math.min(1.45, 1 - (dx * lx + dy * ly) * (rocky ? 22 : 30)));
    const base = !rocky ? [132, 152, 78] : h > 0.66 ? [235, 240, 244] : h > 0.22 ? [142, 134, 122] : [128, 136, 86];
    const contour = Math.floor(h * 12) !== Math.floor(height(x + 1, y) * 12) || Math.floor(h * 12) !== Math.floor(height(x, y + 1) * 12);
    const k = light * (contour ? 0.82 : 1), i = (y * N + x) * 4;
    img.data.set([base[0]! * k, base[1]! * k, base[2]! * k, Math.min(255, h * 1800)], i);
  }
  g.putImageData(img, 0, 0);
  if (cache.size > 80) cache.delete(cache.keys().next().value!);
  cache.set(key, c);
  return c;
}
