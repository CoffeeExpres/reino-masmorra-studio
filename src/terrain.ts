import type { Stroke, Terrain } from './types.js';
export const TERRAINS: Terrain[] = ['grama', 'terra', 'pedra', 'areia', 'neve', 'agua', 'apagar'];
const STYLE: Record<Terrain, [string, string, string]> = { // base, escuro, claro
  grama: ['#7f9a4a', '#647f37', '#9db562'], terra: ['#9b7449', '#7d5a37', '#b58d60'], pedra: ['#a5a095', '#86817a', '#bfbbb0'],
  areia: ['#d9bd7c', '#c4a564', '#ead39b'], neve: ['#e9eef0', '#d3dde2', '#ffffff'], agua: ['#4f9bac', '#3f8799', '#86c3cc'],
  apagar: ['#e6d6b0', '#e6d6b0', '#e6d6b0'],
};
const patterns = new Map<Terrain, CanvasPattern>();
function pattern(ctx: CanvasRenderingContext2D, kind: Terrain) {
  let p = patterns.get(kind);
  if (p) return p;
  const c = document.createElement('canvas'), g = c.getContext('2d')!, [base, dark, light] = STYLE[kind];
  c.width = c.height = 128; g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  let seed = kind.length * 977 + kind.charCodeAt(0);
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) {
    const x = 4 + rnd() * 120, y = 4 + rnd() * 120;
    g.fillStyle = g.strokeStyle = rnd() > .5 ? dark : light;
    if (kind === 'grama') g.fillRect(x, y, 1.5, 3 + rnd() * 3);
    else if (kind === 'agua') { if (i < 26) { g.beginPath(); g.arc(x, y, 3 + rnd() * 3, .5, 2.6); g.stroke(); } }
    else if (kind === 'pedra') { if (i < 70) { g.beginPath(); g.ellipse(x, y, 2 + rnd() * 2, 1.5 + rnd() * 2, rnd() * 3, 0, 7); g.fill(); } }
    else g.fillRect(x, y, 1 + rnd() * 2, 1 + rnd() * 2);
  }
  p = ctx.createPattern(c, 'repeat')!; patterns.set(kind, p);
  return p;
}
export function drawTerrain(ctx: CanvasRenderingContext2D, strokes: Stroke[], view: { l: number; t: number; r: number; b: number }) {
  const line = (s: Stroke, width: number, style: string | CanvasPattern) => {
    ctx.strokeStyle = style; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(s.pts[0]!, s.pts[1]!);
    for (let i = 0; i < s.pts.length; i += 2) ctx.lineTo(s.pts[i]! + .01, s.pts[i + 1]!);
    ctx.stroke();
  };
  const seen = strokes.filter(s => {
    const xs = s.pts.filter((_, i) => !(i % 2)), ys = s.pts.filter((_, i) => i % 2);
    return Math.max(...xs) + s.r >= view.l && Math.min(...xs) - s.r <= view.r && Math.max(...ys) + s.r >= view.t && Math.min(...ys) - s.r <= view.b;
  });
  ctx.save(); ctx.lineCap = ctx.lineJoin = 'round';
  for (let i = 0, j = 0; i < seen.length; i = j) { // pinceladas seguidas do mesmo tipo se fundem
    while (j < seen.length && seen[j]!.t === seen[i]!.t) j++;
    const group = seen.slice(i, j), kind = seen[i]!.t;
    for (const s of group) if (kind !== 'apagar') line(s, s.r * 2 + 10, kind === 'agua' ? '#6b5a3c' : STYLE[kind][0] + '70'); // margem
    for (const s of group) line(s, s.r * 2, pattern(ctx, kind));
  }
  ctx.restore();
}
