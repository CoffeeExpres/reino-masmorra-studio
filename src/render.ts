import type { Camera, MapProject, MapObject } from './types.js';
import { drawTerrain } from './terrain.js';
import { drawPath } from './path.js';
import { reliefSprite } from './relief.js';
import { treeSprite } from './tree.js';
import { hull } from './math.js';
import { drawBuilding, path } from './building.js';
import { footprint, isRelief, rank, LEVEL_PX } from './shapes.js';
export function render(ctx: CanvasRenderingContext2D, p: MapProject, cam: Camera, selected: string | null, w: number, h: number, dpr: number) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  ctx.fillStyle = '#e6d6b0';
  ctx.fillRect(0, 0, p.width, p.height);
  const view = { l: Math.max(0, cam.x), t: Math.max(0, cam.y), r: Math.min(p.width, cam.x + w / cam.zoom), b: Math.min(p.height, cam.y + h / cam.zoom) };
  for (const layer of p.layers) {
    if (!layer.visible) continue;
    ctx.globalAlpha = layer.opacity;
    const sun = p.sun ?? 225, depth = p.depth ?? 0.25, house = layer.id === 'superficie';
    const list = p.objects.filter(o => {
      const rad = Math.hypot(o.width, o.height) / 2 + 150;
      return o.layer === layer.id && o.x + rad >= view.l && o.x - rad <= view.r && o.y + rad >= view.t && o.y - rad <= view.b;
    });
    if (house) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, p.width, p.height); ctx.clip();
      drawTerrain(ctx, p.terrain ?? [], view); ctx.restore();
      list.sort((a, b) => rank(a) - rank(b) || a.y - b.y);
      ctx.fillStyle = `rgba(30,18,8,${p.shadow ?? 0.4})`;
      ctx.beginPath(); for (const o of list) shadowPath(ctx, o, sun); ctx.fill();
      ctx.fillStyle = '#7d9348';
      for (const o of list) if (o.shape === 'patio') {
        const [, l, r] = footprint(o);
        ctx.beginPath(); path(ctx, [l!.pts[1]!, r!.pts[0]!, r!.pts[3]!, l!.pts[2]!]); ctx.fill();
      }
    }
    for (const o of list) {
      if (o.path) drawPath(ctx, o, sun);
      else if (o.tree) {
        ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.rotation * Math.PI / 180);
        ctx.drawImage(isRelief(o) ? reliefSprite(o, sun) : treeSprite(o, sun), -o.width / 2, -o.height / 2, o.width, o.height); ctx.restore();
      } else if (house) drawBuilding(ctx, o, sun, o.depth ?? depth);
      else {
        ctx.fillStyle = o.color; ctx.beginPath();
        if (o.layer === 'tokens') ctx.ellipse(o.x, o.y, o.width / 2, o.height / 2, 0, 0, 7);
        else path(ctx, footprint(o)[0]!.pts);
        if (o.layer !== 'tokens') { ctx.beginPath(); for (const part of footprint(o)) path(ctx, part.pts); }
        ctx.fill();
      }
      if (o.id === selected) {
        ctx.strokeStyle = '#146c5a'; ctx.lineWidth = 4 / cam.zoom; ctx.beginPath();
        for (const part of footprint(o)) { // contorno inclui telhado e paredes
          const lift = house ? part.levels * LEVEL_PX * (o.depth ?? depth) : 0;
          path(ctx, hull([...part.pts, ...part.pts.map(q => ({ x: q.x, y: q.y - lift }))]));
        }
        ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = 1;
  drawGrid(ctx, p, cam.zoom, view);
}
function shadowPath(ctx: CanvasRenderingContext2D, o: MapObject, sun: number) {
  const s = sun * Math.PI / 180;
  if (isRelief(o) || o.path) return;
  if (o.tree) { // sombra arredondada, deslocada do sol
    const off = o.tree === 'pinheiro' ? 0.34 : o.tree === 'arbusto' ? 0.08 : 0.18;
    const x = o.x - Math.cos(s) * o.width * off, y = o.y - Math.sin(s) * o.width * off, k = o.tree === 'seca' ? 0.2 : 0.4;
    ctx.moveTo(x + o.width * k, y); ctx.ellipse(x, y, o.width * k, o.height * k, 0, 0, 7); return;
  }
  for (const part of footprint(o)) {
    const len = 14 + 22 * part.levels;
    hull([...part.pts, ...part.pts.map(q => ({ x: q.x - Math.cos(s) * len, y: q.y - Math.sin(s) * len }))])
      .forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y));
    ctx.closePath();
  }
}
function drawGrid(ctx: CanvasRenderingContext2D, p: MapProject, zoom: number, v: { l: number; t: number; r: number; b: number }) {
  const { type, size: s } = p.grid;
  if (type === 'none' || s * zoom < 8 || v.r <= v.l || v.b <= v.t) return; // nível de detalhe
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, p.width, p.height); ctx.clip();
  ctx.strokeStyle = 'rgba(60,45,25,.28)'; ctx.lineWidth = 1 / zoom;
  ctx.beginPath();
  if (type === 'square') {
    for (let x = Math.floor(v.l / s) * s; x <= v.r; x += s) { ctx.moveTo(x, v.t); ctx.lineTo(x, v.b); }
    for (let y = Math.floor(v.t / s) * s; y <= v.b; y += s) { ctx.moveTo(v.l, y); ctx.lineTo(v.r, y); }
  } else {
    const R = s / Math.sqrt(3), dy = 1.5 * R;
    for (let row = Math.floor(v.t / dy) - 1; row <= v.b / dy + 1; row++) {
      for (let x = (Math.floor(v.l / s) - 1) * s + (row & 1) * s / 2; x <= v.r + s; x += s) {
        for (let i = 0; i <= 6; i++) {
          const a = Math.PI / 3 * i - Math.PI / 2, px = x + R * Math.cos(a), py = row * dy + R * Math.sin(a);
          if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
        }
      }
    }
  }
  ctx.stroke(); ctx.restore();
}
