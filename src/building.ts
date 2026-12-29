import type { MapObject, Point } from './types.js';
import { footprint, LEVEL_PX, type Part } from './shapes.js';
import { drawDetail } from './detail.js';
import { houseSprite, shade } from './house.js';
type Ctx = CanvasRenderingContext2D;
export function path(ctx: Ctx, pts: Point[], lift = 0) {
  pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y - lift) : ctx.moveTo(p.x, p.y - lift));
  ctx.closePath();
}
function walls(ctx: Ctx, part: Part, H: number, sun: number, door: boolean, o_wall: string) {
  const s = sun * Math.PI / 180;
  part.pts.forEach((a, i) => {
    const b = part.pts[(i + 1) % part.pts.length]!, len = Math.hypot(b.x - a.x, b.y - a.y);
    const nx = (b.y - a.y) / len, ny = (a.x - b.x) / len;
    if (ny <= 0.05) return; // só as fachadas voltadas para baixo aparecem
    ctx.fillStyle = shade({ reboco: '#d3c29c', pedra: '#99948a', madeira: '#96683c' }[o_wall as 'reboco'], 0.75 + 0.3 * (nx * Math.cos(s) + ny * Math.sin(s)));
    ctx.beginPath(); path(ctx, [a, b, { x: b.x, y: b.y - H }, { x: a.x, y: a.y - H }]); ctx.fill();
    if (o_wall !== 'reboco') { // tábuas verticais ou fiadas de pedra
      ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(25,15,5,.45)'; ctx.lineWidth = 1; ctx.beginPath();
      const line = (t: number, y0: number, u: number, y1: number) => { ctx.moveTo(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - y0); ctx.lineTo(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u - y1); };
      if (o_wall === 'madeira') for (let d = 0; d < len; d += 7) line(d / len, 0, d / len, H);
      else for (let y = 0, row = 0; y < H; y += 8, row++) { line(0, y, 1, y); for (let d = row % 2 * 9; d < len; d += 18) line(d / len, y, d / len, y + 8); }
      ctx.stroke(); ctx.restore();
    }
    const floors = Math.max(1, Math.round(part.levels)), fh = H / floors, n = Math.floor(len / 40);
    if (fh < 8 || part.round && i % 3) return;
    for (let k = 0; k < Math.max(part.round ? 1 : 0, n); k++) {
      const t = (k + .5) / Math.max(1, n), x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
      for (let f = 0; f < floors; f++) {
        const isDoor = door && f === 0 && k === n >> 1 && ny > .7;
        ctx.fillStyle = isDoor ? '#4a2c17' : '#2f3a40';
        ctx.fillRect(x - 5, y - fh * f - fh * (isDoor ? .75 : .72), 10, fh * (isDoor ? .75 : .48));
      }
    }
  });
}
export function drawBuilding(ctx: Ctx, o: MapObject, sun: number, depth: number) {
  const parts = footprint(o).sort((a, b) => Math.max(...a.pts.map(p => p.y)) - Math.max(...b.pts.map(p => p.y)));
  parts.forEach((part, index) => {
    const H = part.levels * LEVEL_PX * depth;
    if (H > 0) walls(ctx, part, H, sun, index === parts.length - 1, o.wall ?? 'reboco');
    if (o.detail === 'ameias') { // terraço de pedra com merlões
      ctx.fillStyle = o.color; ctx.strokeStyle = shade('#8f8b83', .5); ctx.lineWidth = 2;
      ctx.beginPath(); path(ctx, part.pts, H); ctx.fill(); ctx.stroke();
      ctx.fillStyle = shade('#8f8b83', 1.25);
      part.pts.forEach((a, i) => {
        const b = part.pts[(i + 1) % part.pts.length]!, n = Math.max(1, Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / 28));
        for (let k = 0; k < n; k++) { const x = a.x + (b.x - a.x) * k / n, y = a.y + (b.y - a.y) * k / n - H; ctx.fillRect(x - 6, y - 6, 12, 12); ctx.strokeRect(x - 6, y - 6, 12, 12); }
      });
    } else if (part.round) { // telhado cônico
      const s = sun * Math.PI / 180, top = { x: part.cx, y: part.cy - H - part.levels * 6 * depth };
      part.pts.forEach((a, i) => {
        const b = part.pts[(i + 1) % part.pts.length]!, m = Math.atan2((a.y + b.y) / 2 - part.cy, (a.x + b.x) / 2 - part.cx);
        ctx.fillStyle = ctx.strokeStyle = shade(o.color, 1 + .35 * Math.cos(m - s));
        ctx.beginPath(); path(ctx, [{ x: a.x, y: a.y - H }, { x: b.x, y: b.y - H }, top]); ctx.fill(); ctx.stroke();
      });
    } else {
      ctx.save(); ctx.translate(part.cx, part.cy - H); ctx.rotate(o.rotation * Math.PI / 180);
      const roof = { ...o, id: o.id + index, width: part.w, height: part.h };
      ctx.drawImage(houseSprite(roof, sun), -part.w / 2, -part.h / 2, part.w, part.h);
      ctx.restore();
    }
  });
  if (o.detail) { const main = footprint(o)[0]!; drawDetail(ctx, o, main, main.levels * LEVEL_PX * depth); }
}
