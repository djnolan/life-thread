// Custom Verlet simulation: every bead is a point with a radius, strands are chains of
// distance constraints, and every bead collides with every other bead (spatial grid).
// Fixed timestep + seeded noise => same inputs and seed give the same motion.

import { LifeData, Person, lastYear, rootPerson } from './data';
import { Guides } from './guides';
import { Params } from './params';
import { hash01, noise1, strHash } from './rng';

export interface Strand {
  person: Person;
  first: number; // index of first bead
  count: number;
}

const GROUP_CHANNEL = 7777;

export class World {
  n = 0;
  x = new Float32Array(0);
  y = new Float32Array(0);
  px = new Float32Array(0);
  py = new Float32Array(0);
  r = new Float32Array(0);
  tx = new Float32Array(0);
  ty = new Float32Array(0);
  year = new Int32Array(0);
  strandOf = new Int32Array(0);
  joined = new Uint8Array(0);
  laneOffset = new Float32Array(0); // in bead diameters, before laneSpread
  wanderCh = new Int32Array(0);
  strands: Strand[] = [];
  keys: string[] = [];
  time = 0;
  /** Mean bead speed over the last step, in bead radii per step. */
  motion = 0;

  private seed = 1;
  private guides: Guides | null = null;

  // grid scratch
  private cellHead = new Int32Array(0);
  private next = new Int32Array(0);

  /**
   * (Re)build beads for the given data. Beads that already exist (same person + year)
   * keep their position and velocity, so changes nudge the picture rather than reset it.
   */
  build(data: LifeData, guides: Guides, params: Params, seed: number, keepExisting: boolean): void {
    const old = keepExisting ? this.snapshot() : new Map<string, [number, number, number, number]>();
    this.seed = seed;
    this.guides = guides;

    const root = rootPerson(data);
    const people = data.people.slice();
    const strands: Strand[] = [];
    let n = 0;
    for (const p of people) {
      const count = Math.max(0, lastYear(p, data) - p.birthYear + 1);
      strands.push({ person: p, first: n, count });
      n += count;
    }

    this.n = n;
    this.x = new Float32Array(n);
    this.y = new Float32Array(n);
    this.px = new Float32Array(n);
    this.py = new Float32Array(n);
    this.r = new Float32Array(n);
    this.tx = new Float32Array(n);
    this.ty = new Float32Array(n);
    this.year = new Int32Array(n);
    this.strandOf = new Int32Array(n);
    this.joined = new Uint8Array(n);
    this.laneOffset = new Float32Array(n);
    this.wanderCh = new Int32Array(n);
    this.keys = new Array(n);
    this.strands = strands;
    this.next = new Int32Array(n);

    const isJoined = (p: Person, yr: number) =>
      p === root ? guides.firstJoin !== null && yr >= guides.firstJoin : yr >= p.joinYear;

    strands.forEach((s, si) => {
      const ph = strHash(s.person.id);
      for (let k = 0; k < s.count; k++) {
        const i = s.first + k;
        const yr = s.person.birthYear + k;
        this.year[i] = yr;
        this.strandOf[i] = si;
        this.keys[i] = `${s.person.id}:${yr}`;
        this.joined[i] = isJoined(s.person, yr) ? 1 : 0;
        this.wanderCh[i] = this.joined[i] ? GROUP_CHANNEL : ph % 100000;
        this.r[i] = params.beadRadius * (1 + params.sizeVariation * (hash01(seed, ph, yr) * 2 - 1));
      }
    });

    // Lane order among strands that are joined in each year.
    const byYear = new Map<number, number[]>();
    for (let i = 0; i < n; i++) {
      if (!this.joined[i]) continue;
      const list = byYear.get(this.year[i]) ?? [];
      list.push(i);
      byYear.set(this.year[i], list);
    }
    for (const list of byYear.values()) {
      list.sort((a, b) => {
        const pa = strands[this.strandOf[a]].person;
        const pb = strands[this.strandOf[b]].person;
        return pa.lane - pb.lane || pa.joinYear - pb.joinYear;
      });
      list.forEach((i, rank) => (this.laneOffset[i] = rank - (list.length - 1) / 2));
    }

    this.retarget(params);

    for (let i = 0; i < n; i++) {
      const prev = old.get(this.keys[i]);
      if (prev) {
        [this.x[i], this.y[i], this.px[i], this.py[i]] = prev;
      } else {
        const jx = (hash01(seed, i, 11) - 0.5) * 0.6;
        const jy = (hash01(seed, i, 12) - 0.5) * 0.6;
        this.x[i] = this.px[i] = this.tx[i] + jx;
        this.y[i] = this.py[i] = this.ty[i] + jy;
      }
    }
  }

  private snapshot(): Map<string, [number, number, number, number]> {
    const m = new Map<string, [number, number, number, number]>();
    for (let i = 0; i < this.n; i++) m.set(this.keys[i], [this.x[i], this.y[i], this.px[i], this.py[i]]);
    return m;
  }

  /** Recompute each bead's soft target from the guide paths. */
  retarget(params: Params): void {
    const g = this.guides;
    if (!g) return;
    const diam = 2 * params.beadRadius;
    for (let i = 0; i < this.n; i++) {
      const yr = this.year[i];
      if (this.joined[i]) {
        const [x, y] = g.root.at(yr);
        const [nx, ny] = g.root.normal(yr);
        const off = this.laneOffset[i] * diam * params.laneSpread;
        this.tx[i] = x + nx * off;
        this.ty[i] = y + ny * off;
      } else {
        const id = this.strands[this.strandOf[i]].person.id;
        const path = g.solo.get(id) ?? g.root;
        const [x, y] = path.at(yr);
        this.tx[i] = x;
        this.ty[i] = y;
      }
    }
  }

  /** Push every bead with a random kick (seeded by current time). */
  nudge(amount: number): void {
    const t = Math.floor(this.time);
    for (let i = 0; i < this.n; i++) {
      const a = hash01(this.seed, i, t, 1) * Math.PI * 2;
      const m = amount * (0.5 + hash01(this.seed, i, t, 2));
      this.px[i] -= Math.cos(a) * m;
      this.py[i] -= Math.sin(a) * m;
    }
  }

  step(params: Params): void {
    const steps = Math.round(params.substeps);
    let moved = 0;
    for (let s = 0; s < steps; s++) moved = this.substep(params);
    this.motion = moved;
  }

  private substep(p: Params): number {
    const n = this.n;
    const { x, y, px, py, tx, ty } = this;
    this.time += 1;
    const tw = this.time * p.wanderSpeed * 0.01;
    const wa = p.wander * 0.004;
    let moved = 0;

    // Integrate + soft pulls + wander.
    for (let i = 0; i < n; i++) {
      const vx = (x[i] - px[i]) * p.damping;
      const vy = (y[i] - py[i]) * p.damping;
      px[i] = x[i];
      py[i] = y[i];
      let ax = 0;
      let ay = 0;
      if (wa > 0) {
        const ch = this.wanderCh[i];
        const u = this.year[i] * 0.12 + tw;
        ax = wa * noise1(this.seed, ch * 2, u);
        ay = wa * noise1(this.seed, ch * 2 + 1, u);
      }
      const pull = this.joined[i] ? p.sharedPull : p.guidePull;
      x[i] += vx + ax + (tx[i] - x[i]) * pull;
      y[i] += vy + ay + (ty[i] - y[i]) * pull;
    }

    const iters = Math.round(p.iterations);
    for (let it = 0; it < iters; it++) {
      this.solveLinks(p);
      this.solveCollisions(p);
    }

    for (let i = 0; i < n; i++) moved += Math.hypot(x[i] - px[i], y[i] - py[i]);
    return n ? moved / n / p.beadRadius : 0;
  }

  private solveLinks(p: Params): void {
    const { x, y, r } = this;
    const k = p.linkStiffness;
    for (const s of this.strands) {
      for (let j = 1; j < s.count; j++) {
        const a = s.first + j - 1;
        const b = a + 1;
        const dx = x[b] - x[a];
        const dy = y[b] - y[a];
        const d = Math.hypot(dx, dy) || 1e-6;
        const rest = (r[a] + r[b]) * p.linkLength;
        const c = ((d - rest) / d) * 0.5 * k;
        x[a] += dx * c;
        y[a] += dy * c;
        x[b] -= dx * c;
        y[b] -= dy * c;
      }
    }
  }

  private solveCollisions(p: Params): void {
    const n = this.n;
    if (n < 2) return;
    const { x, y, r, strandOf } = this;
    let maxR = 0;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < n; i++) {
      if (r[i] > maxR) maxR = r[i];
      if (x[i] < minX) minX = x[i];
      if (y[i] < minY) minY = y[i];
      if (x[i] > maxX) maxX = x[i];
      if (y[i] > maxY) maxY = y[i];
    }
    const cell = 2 * maxR * Math.max(1, p.collisionSpacing);
    let cols = Math.floor((maxX - minX) / cell) + 1;
    let rows = Math.floor((maxY - minY) / cell) + 1;
    // Guard against a blown-up sim making a giant grid.
    if (cols * rows > 200000) {
      cols = Math.min(cols, 400);
      rows = Math.min(rows, 400);
    }
    const cells = cols * rows;
    if (this.cellHead.length < cells) this.cellHead = new Int32Array(cells);
    const head = this.cellHead;
    head.fill(-1, 0, cells);
    const next = this.next;
    const cx = new Int32Array(n);
    const cy = new Int32Array(n);
    for (let i = 0; i < n; i++) {
      const gx = Math.min(cols - 1, Math.floor((x[i] - minX) / cell));
      const gy = Math.min(rows - 1, Math.floor((y[i] - minY) / cell));
      cx[i] = gx;
      cy[i] = gy;
      const c = gy * cols + gx;
      next[i] = head[c];
      head[c] = i;
    }

    const spacing = p.collisionSpacing;
    const k = p.collisionStiffness * 0.5;
    for (let i = 0; i < n; i++) {
      const gx = cx[i];
      const gy = cy[i];
      for (let oy = -1; oy <= 1; oy++) {
        const yy = gy + oy;
        if (yy < 0 || yy >= rows) continue;
        for (let ox = -1; ox <= 1; ox++) {
          const xx = gx + ox;
          if (xx < 0 || xx >= cols) continue;
          for (let j = head[yy * cols + xx]; j !== -1; j = next[j]) {
            if (j <= i) continue;
            // Chain neighbours are handled by the link constraint.
            if (strandOf[i] === strandOf[j] && j - i === 1) continue;
            const dx = x[j] - x[i];
            const dy = y[j] - y[i];
            const min = (r[i] + r[j]) * spacing;
            const d2 = dx * dx + dy * dy;
            if (d2 >= min * min) continue;
            let d = Math.sqrt(d2);
            let ux: number;
            let uy: number;
            if (d < 1e-6) {
              // Exactly overlapping: pick a deterministic direction.
              const a = hash01(this.seed, i, j) * Math.PI * 2;
              ux = Math.cos(a);
              uy = Math.sin(a);
              d = 0;
            } else {
              ux = dx / d;
              uy = dy / d;
            }
            const push = (min - d) * k;
            x[i] -= ux * push;
            y[i] -= uy * push;
            x[j] += ux * push;
            y[j] += uy * push;
          }
        }
      }
    }
  }
}
