// Tunable parameters. Everything the dev panel can change lives here.

export interface Params {
  // Chain
  linkStiffness: number;
  linkLength: number;
  // Collisions
  collisionSpacing: number;
  collisionStiffness: number;
  iterations: number;
  // Guides
  sharedPull: number;
  guidePull: number;
  laneSpread: number;
  curviness: number;
  curveScale: number;
  // Motion
  damping: number;
  wander: number;
  wanderSpeed: number;
  substeps: number;
  // Look
  sizeVariation: number;
  beadAlpha: number;
  beadRadius: number;
  // Debug
  showGuides: boolean;
  showLabels: boolean;
}

export const DEFAULTS: Params = {
  linkStiffness: 0.9,
  linkLength: 1.0,
  collisionSpacing: 1.02,
  collisionStiffness: 0.5,
  iterations: 6,
  sharedPull: 0.02,
  guidePull: 0.01,
  laneSpread: 0.6,
  curviness: 1.2,
  curveScale: 12,
  damping: 0.9,
  wander: 0.3,
  wanderSpeed: 0.3,
  substeps: 2,
  sizeVariation: 0.14,
  beadAlpha: 0.82,
  beadRadius: 1,
  showGuides: false,
  showLabels: true,
};

export interface SliderDef {
  key: keyof Params;
  label: string;
  min: number;
  max: number;
  step: number;
  hint: string;
  /** Changing this regenerates the guide paths. */
  rebuild?: boolean;
}

export const SLIDER_GROUPS: { title: string; sliders: SliderDef[] }[] = [
  {
    title: 'Chain',
    sliders: [
      { key: 'linkStiffness', label: 'Link stiffness', min: 0.05, max: 1, step: 0.01, hint: 'How firmly neighbouring beads hold their distance' },
      { key: 'linkLength', label: 'Link length', min: 0.7, max: 1.4, step: 0.01, hint: 'Gap between neighbours, × bead diameter', rebuild: true },
    ],
  },
  {
    title: 'Collisions',
    sliders: [
      { key: 'collisionSpacing', label: 'Collision spacing', min: 0.7, max: 1.4, step: 0.01, hint: 'How close any two beads may get, × diameter' },
      { key: 'collisionStiffness', label: 'Collision push', min: 0.05, max: 1, step: 0.01, hint: 'How hard overlaps are pushed apart each pass' },
      { key: 'iterations', label: 'Solver passes', min: 1, max: 20, step: 1, hint: 'More = stiffer, slower' },
    ],
  },
  {
    title: 'Guides',
    sliders: [
      { key: 'sharedPull', label: 'Pull to shared path', min: 0, max: 0.2, step: 0.001, hint: 'Joined strands → shared path' },
      { key: 'guidePull', label: 'Pull to own path', min: 0, max: 0.2, step: 0.001, hint: 'Solo stretches → their loose guide' },
      { key: 'laneSpread', label: 'Lane hint', min: 0, max: 1.5, step: 0.01, hint: 'Pre-sorts joined strands side by side (0 = collisions only)' },
      { key: 'curviness', label: 'Path curviness', min: 0, max: 2, step: 0.01, hint: 'How much the guide paths meander', rebuild: true },
      { key: 'curveScale', label: 'Curve length', min: 3, max: 40, step: 1, hint: 'Years per bend in the guide paths', rebuild: true },
    ],
  },
  {
    title: 'Motion',
    sliders: [
      { key: 'damping', label: 'Damping', min: 0.5, max: 0.999, step: 0.001, hint: 'Velocity kept each step (lower = calmer)' },
      { key: 'wander', label: 'Wander', min: 0, max: 2, step: 0.01, hint: 'Drifting force on every bead (0 = settle still)' },
      { key: 'wanderSpeed', label: 'Wander speed', min: 0, max: 2, step: 0.01, hint: 'How fast the drift changes' },
      { key: 'substeps', label: 'Steps / frame', min: 1, max: 8, step: 1, hint: 'Sim speed' },
    ],
  },
  {
    title: 'Look',
    sliders: [
      { key: 'sizeVariation', label: 'Size variation', min: 0, max: 0.5, step: 0.01, hint: 'Hand-drawn unevenness', rebuild: true },
      { key: 'beadAlpha', label: 'Transparency', min: 0.2, max: 1, step: 0.01, hint: 'Bead opacity' },
    ],
  },
];

const STORE_KEY = 'life-thread.params.v1';

export function loadParams(): Params {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    /* storage unavailable */
  }
  return { ...DEFAULTS };
}

export function saveParams(p: Params): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(p));
  } catch {
    /* storage unavailable */
  }
}
