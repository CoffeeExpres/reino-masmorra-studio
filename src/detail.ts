import type { MapObject } from './types.js';
import type { Part } from './shapes.js';
/** Elementos que identificam cada modelo, desenhados sobre o telhado. */
export function drawDetail(g: CanvasRenderingContext2D, o: MapObject, main: Part, H: number) {
  g.save(); g.translate(o.x, o.y - H); g.rotate(o.rotation * Math.PI / 180);
  const w = o.width, h = o.height, s = Math.min(w, h) / 8;
  const box = (color: string, x: number, y: number, a: number, b: number) => { g.fillStyle = color; g.fillRect(x - a / 2, y - b / 2, a, b); };
  const disc = (color: string, x: number, y: number, r: number) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  switch (o.detail) {
    case 'chamine': box('#8d857a', w * .2, -h * .2, s, s); box('#222', w * .2, -h * .2, s / 2, s / 2); break;
    case 'placa': box('#3a2616', -w * .3, h / 2, s * 3, s * 1.6); disc('#e3b23c', -w * .3, h / 2, s * .6); break;
    case 'forja': box('#555', w * .32, -h * .3, s * 2.2, s * 2.2); disc('#ff8a2a', w * .32, -h * .3, s * .8); box('#222', w * .32, h * .42, s * 2, s * .8); break;
    case 'sol': disc('#f4d35e', 0, -h * .15, s * 1.2); disc('#8a6a20', 0, -h * .15, s * .5); break;
    case 'bandeira': for (const x of [-s * 2, s * 2]) { box('#222', x, h * .2, 3, s * 3); box('#c33', x + s * .7, h * .2 - s, s * 1.4, s); } break;
    case 'relogio': disc('#f1e6c8', 0, h * .3, s); g.strokeStyle = '#222'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, h * .3 - s * .7); g.lineTo(0, h * .3); g.lineTo(s * .5, h * .3); g.stroke(); break;
    case 'feno': for (const [x, y] of [[.38, .42], [.46, .3], [.34, -.4]]) disc('#d9b54a', w * x!, h * y!, s * .7); break;
    case 'pas': g.rotate(.5); for (let i = 0; i < 2; i++) { box('#4a3020', 0, 0, w * 1.25, 6); box('#e8ddc4', w * .4, 9, w * .4, 14); box('#e8ddc4', -w * .4, -9, w * .4, 14); g.rotate(Math.PI / 2); } break;
    case 'ameias': break; // desenhadas em cada parte
  }
  g.restore();
}
