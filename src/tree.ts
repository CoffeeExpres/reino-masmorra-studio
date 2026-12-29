import type { MapObject } from './types.js';
const cache = new Map<string, HTMLCanvasElement>();
const COLORS: Record<string, string[]> = {
  comum: ['#2f5a2a', '#4a7d34', '#7aa847'], cerejeira: ['#b9557f', '#e58fb4', '#fbd0e2'],
  pinheiro: ['#1d3f2c', '#2d5c3b', '#4d8052'], arbusto: ['#35602c', '#55873a', '#8fb553'], seca: ['#4a3526', '#6e5138', '#957254'],
};
export function treeSprite(o: MapObject, sun: number): HTMLCanvasElement {
  const kind = o.tree!, key = [o.id, o.width, o.height, kind, Math.round(sun / 15), o.rotation].join();
  const hit = cache.get(key);
  if (hit) return hit;
  let seed = [...o.id].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);
  const rnd = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
  const c = document.createElement('canvas'), g = c.getContext('2d')!, size = Math.min(512, Math.max(o.width, o.height) * 2);
  c.width = c.height = size;
  g.translate(size / 2, size / 2);
  const R = size * 0.44, s = (sun - o.rotation) * Math.PI / 180, lx = Math.cos(s), ly = Math.sin(s), col = COLORS[kind]!;
  const disc = (x: number, y: number, r: number) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  if (kind === 'seca') {
    g.lineCap = 'round';
    const branch = (x: number, y: number, a: number, len: number, depth: number) => {
      const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
      g.strokeStyle = col[3 - depth]!; g.lineWidth = depth * R * 0.04; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
      if (depth > 1) for (const d of [-0.6, 0.55]) branch(x2, y2, a + d + rnd() * 0.4 - 0.2, len * 0.7, depth - 1);
    };
    for (let i = 0; i < 6; i++) branch(0, 0, i * 1.05 + rnd() * 0.5, R * 0.45, 3);
  } else if (kind === 'arbusto') { // moitas baixas e floridas, sem copa única
    for (const [x, y, k] of [[-.55, .15, .42], [.5, .2, .46], [0, -.45, .4], [.05, .3, .38], [0, 0, .5]] as const) {
      for (let layer = 0; layer < 2; layer++) {
        g.fillStyle = col[layer]!;
        for (let i = 0; i < 7; i++) disc(x * R + Math.cos(i) * R * k * .5 + lx * layer * R * .08, y * R + Math.sin(i) * R * k * .5 + ly * layer * R * .08, R * k * (.55 - layer * .2));
      }
      for (let i = 0; i < 4; i++) { g.fillStyle = rnd() > .5 ? '#d9534f' : '#f4d35e'; disc(x * R + (rnd() - .5) * R * k, y * R + (rnd() - .5) * R * k, R * .06); }
    }
  } else if (kind === 'pinheiro') {
    for (let layer = 0; layer < 3; layer++) {
      const r = R * (1 - layer * 0.28), shift = layer * R * 0.07, turn = rnd();
      g.fillStyle = col[layer]!; g.beginPath();
      for (let i = 0; i < 24; i++) {
        const a = i / 24 * Math.PI * 2 + turn, k = r * (i % 2 ? 0.66 : 0.9 + rnd() * 0.1);
        g.lineTo(Math.cos(a) * k + lx * shift, Math.sin(a) * k + ly * shift);
      }
      g.fill();
    }
  } else {
    for (let layer = 0; layer < 3; layer++) { // copa escura, intermediária e iluminada
      const spread = R * [0.68, 0.52, 0.34][layer]!, r = R * [0.32, 0.27, 0.2][layer]!, shift = layer * R * 0.12;
      g.fillStyle = col[layer]!;
      disc(lx * shift, ly * shift, spread * 0.85);
      for (let i = 0; i < 11; i++) {
        const a = i / 11 * Math.PI * 2 + rnd() * 0.5, d = spread * (0.75 + rnd() * 0.25);
        disc(Math.cos(a) * d + lx * shift, Math.sin(a) * d + ly * shift, r * (0.7 + rnd() * 0.4));
      }
    }
    for (let i = 0; i < 90; i++) { // folhas e flores
      const a = rnd() * 7, d = Math.sqrt(rnd()) * R * 0.85;
      g.fillStyle = col[rnd() > 0.5 ? 2 : 0]!; disc(Math.cos(a) * d, Math.sin(a) * d, R * 0.025 * (1 + rnd()));
    }
  }
  if (cache.size > 400) cache.delete(cache.keys().next().value!);
  cache.set(key, c);
  return c;
}
