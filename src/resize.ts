import type { MapProject } from './types.js';
export interface Edges { left: number; top: number; right: number; bottom: number }
/** Cresce (+) ou encolhe (-) cada borda. Objetos mantêm tamanho e posição relativa. */
export function resizeMap(p: MapProject, e: Edges): { project: MapProject; left: number; top: number } {
  const s = p.grid.size, hex = p.grid.type === 'hex', free = p.grid.type === 'none';
  // o deslocamento da origem respeita o período do grid
  const step = (v: number, k: number) => free ? v : Math.round(v / k) * k;
  const left = step(e.left, s), top = step(e.top, hex ? s * Math.sqrt(3) : s);
  const width = p.width + left + e.right, height = p.height + top + e.bottom;
  if (![width, height].every(v => v >= 256 && v <= 16000)) throw new Error('O mapa deve ter entre 256 e 16000 px.');
  const objects = p.objects.map(o => {
    const x = o.x + left, y = o.y + top;
    const was = o.x >= 0 && o.y >= 0 && o.x <= p.width && o.y <= p.height;
    if (was && (x < 0 || y < 0 || x > width || y > height)) throw new Error(`Redimensionar deixaria "${o.name}" fora do mapa.`);
    return { ...o, x, y };
  });
  const terrain = p.terrain?.map(k => ({ ...k, pts: k.pts.map((v, i) => v + (i % 2 ? top : left)) }));
  return { project: { ...p, width, height, objects, ...(terrain && { terrain }) }, left, top };
}
