import type { MapObject, Point } from './types.js';
import { footprint, LEVEL_PX, type Part } from './shapes.js';
import { drawDetail } from './detail.js';
import { houseSprite, shade } from './house.js';
type Ctx = CanvasRenderingContext2D;
export function path(ctx: Ctx, pts: Point[], lift = 0) {
  pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y - lift) : ctx.moveTo(p.x, p.y - lift));
  ctx.closePath();
}
/** O topo sobe e estreita um pouco, deixando as duas laterais aparecerem. */
function raise(part: Part, H: number) {
  const xs = part.pts.map(p => p.x), span = Math.max(...xs) - Math.min(...xs);
  const k = 1 - 2 * Math.min(H * 0.45, span * 0.12) / span;
  return { k, top: (p: Point) => ({ x: part.cx + (p.x - part.cx) * k, y: p.y - H }) };
}
const mix = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
function walls(ctx: Ctx, part: Part, H: number, sun: number, door: boolean, o_wall: string) {
  const s = sun * Math.PI / 180, { top } = raise(part, H);
  part.pts.forEach((a, i) => {
    const b = part.pts[(i + 1) % part.pts.length]!, len = Math.hypot(b.x - a.x, b.y - a.y);
    const nx = (b.y - a.y) / len, ny = (a.x - b.x) / len;
    if (ny < -0.05) return; // fundos ficam escondidos
    ctx.fillStyle = shade({ reboco: '#d3c29c', pedra: '#99948a', madeira: '#96683c' }[o_wall as 'reboco'], 0.75 + 0.3 * (nx * Math.cos(s) + ny * Math.sin(s)));
    ctx.beginPath(); path(ctx, [a, b, top(b), top(a)]); ctx.fill();
    const at = (t: number, up: number) => mix(mix(a, b, t), mix(top(a), top(b), t), up);
    if (o_wall !== 'reboco') {
      ctx.strokeStyle = 'rgba(25,15,5,.45)'; ctx.lineWidth = 1; ctx.beginPath();
      const line = (p: Point, q: Point) => { ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); };
      if (o_wall === 'madeira') for (let d = 7; d < len; d += 7) line(at(d / len, 0), at(d / len, 1));
      else for (let y = 8, row = 0; y < H; y += 8, row++) { line(at(0, y / H), at(1, y / H)); for (let d = 9 + row % 2 * 9; d < len; d += 18) line(at(d / len, y / H), at(d / len, Math.max(0, y - 8) / H)); }
      ctx.stroke();
    }
    const floors = Math.max(1, Math.round(part.levels)), fh = H / floors;
    if (H < 8 || part.round && i % 3) return;
    if (ny <= 0.35) { // lateral: janelas estreitas acompanhando a inclinação
      ctx.fillStyle = '#2f4658';
      for (let d = 36; d < len - 12; d += 44) { ctx.beginPath(); path(ctx, [at(d / len, .25), at((d + 12) / len, .25), at((d + 12) / len, .7), at(d / len, .7)]); ctx.fill(); }
      return;
    }
    const n = Math.max(1, Math.floor(len / 40));
    for (let k = 0; k < n; k++) for (let f = 0; f < floors; f++) {
      const isDoor = door && f === 0 && k === n >> 1, p = at((k + .5) / n, f / floors);
      if (isDoor) opening(ctx, p.x, p.y, Math.max(fh, Math.min(H, 24)), true, o_wall === 'pedra');
      else if (fh >= 8 && !(door && f > 0 && k === n >> 1 && fh < 20)) opening(ctx, p.x, p.y, fh, false, o_wall === 'pedra');
    }
  });
}
/** Porta ou janela com moldura; arqueada em paredes de pedra. */
function opening(g: Ctx, x: number, base: number, fh: number, door: boolean, arch: boolean) {
  const w = door ? 14 : 11, h = fh * (door ? .82 : .52), y = base - (door ? 0 : fh * .24) - h;
  const shape = (pad: number, color: string) => {
    g.fillStyle = color; g.beginPath();
    if (arch) { g.moveTo(x - w / 2 - pad, y + h + pad); g.arc(x, y + w / 2, w / 2 + pad, Math.PI, 0); g.lineTo(x + w / 2 + pad, y + h + pad); }
    else g.rect(x - w / 2 - pad, y - pad, w + pad * 2, h + pad * 2);
    g.fill();
  };
  const box = (color: string, bx: number, by: number, bw: number, bh: number) => { g.fillStyle = color; g.fillRect(bx, by, bw, bh); };
  shape(1.6, arch ? '#c9c2b2' : '#3b2414'); // moldura
  shape(0, door ? '#6b3f1f' : '#33506a');
  if (door) {
    for (let i = 1; i < 4; i++) box('#3b2414', x - w / 2 + i * w / 4, y + (arch ? 3 : 0), .8, h - (arch ? 3 : 0)); // tábuas
    box('#2a2a2a', x - w / 2, y + h * .35, w * .6, 1.2); box('#2a2a2a', x - w / 2, y + h * .75, w * .6, 1.2); // dobradiças
    box('#e3b23c', x + w * .2, y + h * .55, 2, 2); box('#b8b0a0', x - w / 2 - 2, base - 1.5, w + 4, 2.5); // maçaneta e degrau
  } else {
    box('rgba(255,220,140,.55)', x - w / 2 + 1, y + h * .5, w - 2, h * .45); // luz e vidro
    box('#e8ddc4', x - .5, y, 1, h); box('#e8ddc4', x - w / 2, y + h * .48, w, 1);
    box('#d8ccb0', x - w / 2 - 2, y + h + 1, w + 4, 2); // peitoril
    if (!arch) for (const sx of [x - w / 2 - 6, x + w / 2 + 2]) { box('#5d7a4a', sx, y, 4, h); box('#38492c', sx, y + h * .3, 4, 1); box('#38492c', sx, y + h * .68, 4, 1); }
  }
}
export function drawBuilding(ctx: Ctx, o: MapObject, sun: number, depth: number) {
  const parts = footprint(o).sort((a, b) => Math.max(...a.pts.map(p => p.y)) - Math.max(...b.pts.map(p => p.y)));
  parts.forEach((part, index) => {
    const H = part.levels * LEVEL_PX * depth;
    if (H > 0) walls(ctx, part, H, sun, part.levels >= 0.6, o.wall ?? 'reboco');
    if (o.detail === 'ameias') { // terraço de pedra com merlões
      ctx.fillStyle = o.color; ctx.strokeStyle = shade('#8f8b83', .5); ctx.lineWidth = 2;
      ctx.beginPath(); path(ctx, part.pts.map(raise(part, H).top)); ctx.fill(); ctx.stroke();
      ctx.fillStyle = shade('#8f8b83', 1.25);
      part.pts.forEach((a, i) => {
        const t = raise(part, H).top, b = part.pts[(i + 1) % part.pts.length]!, n = Math.max(1, Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / 28));
        for (let k = 0; k < n; k++) { const { x, y } = mix(t(a), t(b), k / n); ctx.fillRect(x - 6, y - 6, 12, 12); ctx.strokeRect(x - 6, y - 6, 12, 12); }
      });
    } else if (part.round) { // telhado cônico
      const s = sun * Math.PI / 180, top = { x: part.cx, y: part.cy - H - part.levels * 6 * depth };
      part.pts.forEach((a, i) => {
        const b = part.pts[(i + 1) % part.pts.length]!, m = Math.atan2((a.y + b.y) / 2 - part.cy, (a.x + b.x) / 2 - part.cx);
        ctx.fillStyle = ctx.strokeStyle = shade(o.color, 1 + .35 * Math.cos(m - s));
        ctx.beginPath(); path(ctx, [raise(part, H).top(a), raise(part, H).top(b), top]); ctx.fill(); ctx.stroke();
      });
    } else {
      ctx.save(); ctx.translate(part.cx, part.cy - H); ctx.scale(raise(part, H).k, 1); ctx.rotate(o.rotation * Math.PI / 180);
      const roof = { ...o, id: o.id + index, width: part.w, height: part.h };
      ctx.drawImage(houseSprite(roof, sun), -part.w / 2, -part.h / 2, part.w, part.h);
      ctx.restore();
    }
  });
  if (o.detail) { const main = footprint(o)[0]!; drawDetail(ctx, o, main, main.levels * LEVEL_PX * depth); }
}
