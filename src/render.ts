import { Guides } from './guides';
import { Label } from './labels';
import { Params } from './params';
import { World } from './sim';

export const PAPER = '#f3f1ec';
const INK = '#2a2a2e';

export class Camera {
  cx = 0;
  cy = 0;
  scale = 10;
  private ready = false;

  /** Ease the camera toward fitting the given world-space box into the viewport. */
  fit(minX: number, minY: number, maxX: number, maxY: number, vw: number, vh: number, margin: number, offsetPx = 0, offsetPy = 0): void {
    const w = Math.max(10, maxX - minX);
    const h = Math.max(10, maxY - minY);
    const scale = Math.min((vw - margin * 2) / w, (vh - margin * 2) / h, 40);
    const cx = (minX + maxX) / 2 + offsetPx / scale;
    const cy = (minY + maxY) / 2 + offsetPy / scale;
    if (!this.ready) {
      this.cx = cx;
      this.cy = cy;
      this.scale = scale;
      this.ready = true;
      return;
    }
    const e = 0.04;
    this.cx += (cx - this.cx) * e;
    this.cy += (cy - this.cy) * e;
    this.scale += (scale - this.scale) * e;
  }
}

export function draw(
  ctx: CanvasRenderingContext2D,
  vw: number,
  vh: number,
  cam: Camera,
  world: World,
  guides: Guides | null,
  labels: Label[],
  params: Params,
): void {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, vw, vh);

  ctx.save();
  ctx.translate(vw / 2, vh / 2);
  ctx.scale(cam.scale, cam.scale);
  ctx.translate(-cam.cx, -cam.cy);

  if (params.showGuides && guides) drawGuides(ctx, world, guides, cam.scale);

  ctx.globalAlpha = params.beadAlpha;
  const { x, y, r } = world;
  for (const s of world.strands) {
    ctx.fillStyle = s.person.color;
    ctx.beginPath();
    for (let i = s.first; i < s.first + s.count; i++) {
      ctx.moveTo(x[i] + r[i], y[i]);
      ctx.arc(x[i], y[i], r[i], 0, Math.PI * 2);
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  if (params.showLabels) drawLabels(ctx, vw, vh, cam, world, labels);
}

function drawGuides(ctx: CanvasRenderingContext2D, world: World, guides: Guides, scale: number): void {
  ctx.lineWidth = 1 / scale;
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  const paths = [guides.root, ...guides.solo.values()];
  for (const p of paths) {
    ctx.beginPath();
    for (let i = 0; i < p.xs.length; i++) {
      if (i === 0) ctx.moveTo(p.xs[i], p.ys[i]);
      else ctx.lineTo(p.xs[i], p.ys[i]);
    }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(200,40,40,0.5)';
  ctx.beginPath();
  for (let i = 0; i < world.n; i++) {
    ctx.moveTo(world.tx[i] + 0.15, world.ty[i]);
    ctx.arc(world.tx[i], world.ty[i], 0.15, 0, Math.PI * 2);
  }
  ctx.fill();
}

function drawLabels(
  ctx: CanvasRenderingContext2D,
  vw: number,
  vh: number,
  cam: Camera,
  world: World,
  labels: Label[],
): void {
  ctx.fillStyle = INK;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.font = '12px ui-monospace, "SF Mono", Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (const l of labels) {
    const i = l.bead;
    const sx = (world.x[i] - cam.cx) * cam.scale + vw / 2;
    const sy = (world.y[i] - cam.cy) * cam.scale + vh / 2;
    const rr = world.r[i] * cam.scale;
    ctx.beginPath();
    ctx.moveTo(sx, sy + rr + 3);
    ctx.lineTo(sx, sy + rr + 11);
    ctx.stroke();
    ctx.fillText(l.text, sx, sy + rr + 13);
  }
}
