// Loose guide paths. These are not drawn; they only give each bead a soft target so
// the piece reads as a meandering line instead of a heap.
//
// Layout model (time runs up the screen):
//  - The root strand ("you") follows a seeded meandering walk upward, one bead step
//    per year. From the first join onward, that same walk is the *shared path*.
//  - Every other strand's solo stretch is a walk *backward in time* from the point
//    where it joins, heading off to its side, so solo stretches arrive from the sides.
//  - Strands with no solo stretch (birth year = join year) start on the shared path.

import { LifeData, lastYear, rootPerson } from './data';
import { Params } from './params';
import { noise1, strHash } from './rng';

export class Path {
  constructor(
    readonly start: number,
    readonly xs: Float32Array,
    readonly ys: Float32Array,
  ) {}

  get end(): number {
    return this.start + this.xs.length - 1;
  }

  /** Point for a (possibly fractional) year, clamped to the path's span. */
  at(year: number): [number, number] {
    const n = this.xs.length;
    const t = Math.max(0, Math.min(n - 1, year - this.start));
    const i = Math.min(n - 2, Math.floor(t));
    if (n === 1) return [this.xs[0], this.ys[0]];
    const f = t - i;
    return [this.xs[i] + (this.xs[i + 1] - this.xs[i]) * f, this.ys[i] + (this.ys[i + 1] - this.ys[i]) * f];
  }

  /** Unit normal (pointing to the path's right-hand side). */
  normal(year: number): [number, number] {
    const [ax, ay] = this.at(year - 1);
    const [bx, by] = this.at(year + 1);
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    return [-dy / len, dx / len];
  }
}

export interface Guides {
  root: Path;
  /** Solo-stretch paths for non-root strands that have one, keyed by person id. */
  solo: Map<string, Path>;
  /** First year any other strand joins the root, or null when the root is alone. */
  firstJoin: number | null;
}

export function buildGuides(data: LifeData, params: Params, seed: number): Guides {
  const root = rootPerson(data);
  const solo = new Map<string, Path>();
  if (!root) return { root: new Path(data.presentYear, new Float32Array(1), new Float32Array(1)), solo, firstJoin: null };

  const step = 2 * params.beadRadius * params.linkLength;
  const others = data.people.filter((p) => p !== root);
  const firstJoin = others.length ? Math.max(root.birthYear, Math.min(...others.map((p) => p.joinYear))) : null;

  // Root walk: upward, meandering.
  const rootEnd = Math.max(lastYear(root, data), ...others.map((p) => lastYear(p, data)));
  const rootPath = walk(seed, strHash(root.id), rootEnd - root.birthYear + 1, 0, 0, -Math.PI / 2, step, params);
  const rootGuide = new Path(root.birthYear, rootPath.xs, rootPath.ys);

  // Solo stretches: backward walks from the join point, fanning out to each side.
  let leftCount = 0;
  let rightCount = 0;
  for (const p of others) {
    const soloYears = p.joinYear - p.birthYear;
    if (soloYears <= 0) continue;
    const left = p.lane <= 0;
    const k = left ? leftCount++ : rightCount++;
    // Backward in time = away to the side, tilting downward for each extra strand on that side.
    const base = left ? Math.PI - 0.15 - 0.5 * k : 0.15 + 0.5 * k;
    const [jx, jy] = rootGuide.at(p.joinYear);
    const w = walk(seed, strHash(p.id), soloYears + 1, jx, jy, base, step, params);
    // w[0] is the join point (year joinYear); reverse so index 0 = birth year.
    w.xs.reverse();
    w.ys.reverse();
    solo.set(p.id, new Path(p.birthYear, w.xs, w.ys));
  }

  return { root: rootGuide, solo, firstJoin };
}

function walk(
  seed: number,
  channel: number,
  count: number,
  x0: number,
  y0: number,
  baseHeading: number,
  step: number,
  params: Params,
): { xs: Float32Array; ys: Float32Array } {
  const xs = new Float32Array(count);
  const ys = new Float32Array(count);
  let x = x0;
  let y = y0;
  xs[0] = x;
  ys[0] = y;
  for (let i = 1; i < count; i++) {
    const h = baseHeading + params.curviness * noise1(seed, channel, i / params.curveScale);
    x += Math.cos(h) * step;
    y += Math.sin(h) * step;
    xs[i] = x;
    ys[i] = y;
  }
  return { xs, ys };
}
