import { SCENARIOS } from './data';
import { buildGuides, Guides } from './guides';
import { computeLabels, Label } from './labels';
import { buildPanel } from './panel';
import { DEFAULTS, loadParams, Params, saveParams } from './params';
import { Camera, draw } from './render';
import { World } from './sim';

const canvas = document.getElementById('stage') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const panelEl = document.getElementById('panel') as HTMLElement;

const url = new URLSearchParams(location.search);
const params: Params = loadParams();
let scenarioId = url.get('scenario') ?? 'two';
if (!SCENARIOS.some((s) => s.id === scenarioId)) scenarioId = 'two';
let seed = parseInt(url.get('seed') ?? '', 10) || 7;
let paused = false;

const world = new World();
const camera = new Camera();
let guides: Guides | null = null;
let labels: Label[] = [];

function scenario() {
  return SCENARIOS.find((s) => s.id === scenarioId)!.data;
}

function rebuild(keepExisting: boolean) {
  guides = buildGuides(scenario(), params, seed);
  world.build(scenario(), guides, params, seed, keepExisting);
  labels = computeLabels(world);
}

function syncUrl() {
  const q = new URLSearchParams({ scenario: scenarioId, seed: String(seed) });
  history.replaceState(null, '', `?${q}`);
}

const panel = buildPanel(panelEl, {
  params,
  scenarioId,
  seed,
  onParam(key, needsRebuild) {
    saveParams(params);
    if (needsRebuild) rebuild(true);
    else if (key === 'laneSpread') world.retarget(params);
  },
  onScenario(id) {
    scenarioId = id;
    syncUrl();
    rebuild(true);
  },
  onSeed(s) {
    seed = s;
    syncUrl();
    rebuild(true);
  },
  onNudge() {
    world.nudge(0.8 * params.beadRadius);
  },
  onTogglePause() {
    paused = !paused;
    return paused;
  },
  onResetBeads() {
    rebuild(false);
  },
  onResetParams() {
    Object.assign(params, DEFAULTS);
    saveParams(params);
    panel.refresh();
    rebuild(true);
  },
});

let vw = 0;
let vh = 0;
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  vw = window.innerWidth;
  vh = window.innerHeight;
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  canvas.style.width = `${vw}px`;
  canvas.style.height = `${vh}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

rebuild(false);
syncUrl();

let stepMs = 0;
let fps = 60;
let last = performance.now();

function frame(now: number) {
  const dt = now - last;
  last = now;
  fps += (1000 / Math.max(1, dt) - fps) * 0.05;

  if (!paused) {
    const t0 = performance.now();
    world.step(params);
    stepMs += (performance.now() - t0 - stepMs) * 0.1;
  }

  fitCamera();
  draw(ctx, vw, vh, camera, world, guides, labels, params);
  panel.setStats(
    `${world.n} beads · ${world.strands.length} strands · ${fps.toFixed(0)} fps · sim ${stepMs.toFixed(2)} ms · motion ${world.motion.toFixed(4)}${paused ? ' · paused' : ''}`,
  );
  requestAnimationFrame(frame);
}

function fitCamera() {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < world.n; i++) {
    const r = world.r[i];
    minX = Math.min(minX, world.tx[i] - r, world.x[i] - r);
    minY = Math.min(minY, world.ty[i] - r, world.y[i] - r);
    maxX = Math.max(maxX, world.tx[i] + r, world.x[i] + r);
    maxY = Math.max(maxY, world.ty[i] + r, world.y[i] + r);
  }
  if (!isFinite(minX)) return;
  // Leave room for the panel: beside it on wide screens, above it on phones.
  const wide = vw > 700;
  const panelW = wide && !panelEl.classList.contains('collapsed') ? panelEl.offsetWidth + 16 : 0;
  const panelH = wide ? 0 : panelEl.offsetHeight;
  const availW = vw - panelW;
  const availH = vh - panelH;
  camera.fit(minX, minY, maxX, maxY, availW, availH, Math.min(availW, availH) * 0.1, panelW / 2, panelH / 2);
}

requestAnimationFrame(frame);
