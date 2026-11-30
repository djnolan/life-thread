// Dev-only tuning panel. Plain DOM, no framework. Not the real UI.

import { SCENARIOS } from './data';
import { Params, SLIDER_GROUPS } from './params';

export interface PanelHooks {
  params: Params;
  scenarioId: string;
  seed: number;
  onParam(key: keyof Params, rebuild: boolean): void;
  onScenario(id: string): void;
  onSeed(seed: number): void;
  onNudge(): void;
  onTogglePause(): boolean;
  onResetBeads(): void;
  onResetParams(): void;
}

export interface Panel {
  setStats(text: string): void;
  refresh(): void;
}

export function buildPanel(root: HTMLElement, hooks: PanelHooks): Panel {
  root.innerHTML = '';
  const narrow = window.matchMedia('(max-width: 700px)').matches;
  root.classList.toggle('collapsed', narrow);

  const header = el('div', 'panel-header');
  const title = el('span', 'panel-title', 'Tuning');
  const toggle = el('button', 'panel-toggle', narrow ? 'Show' : 'Hide') as HTMLButtonElement;
  toggle.onclick = () => {
    const c = root.classList.toggle('collapsed');
    toggle.textContent = c ? 'Show' : 'Hide';
  };
  header.append(title, toggle);
  root.append(header);

  const body = el('div', 'panel-body');
  root.append(body);

  // Scenario + seed
  const sc = el('section');
  sc.append(el('h3', '', 'Scenario'));
  const select = document.createElement('select');
  for (const s of SCENARIOS) {
    const o = document.createElement('option');
    o.value = s.id;
    o.textContent = s.label;
    select.append(o);
  }
  select.value = hooks.scenarioId;
  select.onchange = () => hooks.onScenario(select.value);
  sc.append(select);

  const seedRow = el('div', 'row');
  const seedLabel = el('label', '', 'Seed');
  const seedInput = document.createElement('input');
  seedInput.type = 'number';
  seedInput.value = String(hooks.seed);
  seedInput.onchange = () => hooks.onSeed(parseInt(seedInput.value, 10) || 0);
  const reseed = el('button', '', 'New seed') as HTMLButtonElement;
  reseed.onclick = () => {
    const s = Math.floor(Math.random() * 100000);
    seedInput.value = String(s);
    hooks.onSeed(s);
  };
  seedRow.append(seedLabel, seedInput, reseed);
  sc.append(seedRow);

  const actions = el('div', 'row buttons');
  const nudge = el('button', '', 'Nudge') as HTMLButtonElement;
  nudge.onclick = () => hooks.onNudge();
  const pause = el('button', '', 'Pause') as HTMLButtonElement;
  pause.onclick = () => (pause.textContent = hooks.onTogglePause() ? 'Play' : 'Pause');
  const reset = el('button', '', 'Re-drop') as HTMLButtonElement;
  reset.title = 'Throw away bead positions and start from the guides again';
  reset.onclick = () => hooks.onResetBeads();
  actions.append(nudge, pause, reset);
  sc.append(actions);

  const toggles = el('div', 'row');
  toggles.append(checkbox('Guides', 'showGuides', hooks), checkbox('Labels', 'showLabels', hooks));
  sc.append(toggles);
  body.append(sc);

  // Sliders
  const inputs: { key: keyof Params; input: HTMLInputElement; out: HTMLElement }[] = [];
  for (const g of SLIDER_GROUPS) {
    const sec = el('section');
    sec.append(el('h3', '', g.title));
    for (const d of g.sliders) {
      const wrap = el('div', 'slider');
      wrap.title = d.hint;
      const top = el('div', 'slider-top');
      const name = el('span', '', d.label);
      const out = el('span', 'val');
      top.append(name, out);
      const input = document.createElement('input');
      input.type = 'range';
      input.min = String(d.min);
      input.max = String(d.max);
      input.step = String(d.step);
      input.value = String(hooks.params[d.key]);
      out.textContent = fmt(hooks.params[d.key] as number, d.step);
      input.oninput = () => {
        (hooks.params[d.key] as number) = parseFloat(input.value);
        out.textContent = fmt(hooks.params[d.key] as number, d.step);
        hooks.onParam(d.key, !!d.rebuild);
      };
      wrap.append(top, input);
      sec.append(wrap);
      inputs.push({ key: d.key, input, out });
    }
    body.append(sec);
  }

  // Settings I/O
  const io = el('section');
  io.append(el('h3', '', 'Settings'));
  const ioRow = el('div', 'row buttons');
  const copy = el('button', '', 'Copy settings') as HTMLButtonElement;
  copy.title = 'Copies the current values as JSON, to paste back to Claude';
  copy.onclick = async () => {
    const json = JSON.stringify({ seed: hooks.seed, scenario: hooks.scenarioId, params: hooks.params }, null, 2);
    try {
      await navigator.clipboard.writeText(json);
      copy.textContent = 'Copied';
    } catch {
      window.prompt('Copy these settings:', json);
    }
    setTimeout(() => (copy.textContent = 'Copy settings'), 1500);
  };
  const defaults = el('button', '', 'Defaults') as HTMLButtonElement;
  defaults.onclick = () => hooks.onResetParams();
  ioRow.append(copy, defaults);
  io.append(ioRow);
  const stats = el('div', 'stats');
  io.append(stats);
  body.append(io);

  function refresh() {
    for (const { key, input, out } of inputs) {
      input.value = String(hooks.params[key]);
      const def = SLIDER_GROUPS.flatMap((g) => g.sliders).find((d) => d.key === key)!;
      out.textContent = fmt(hooks.params[key] as number, def.step);
    }
    root.querySelectorAll<HTMLInputElement>('input[type=checkbox]').forEach((c) => {
      c.checked = !!hooks.params[c.name as keyof Params];
    });
  }

  return {
    setStats: (t) => (stats.textContent = t),
    refresh,
  };
}

function checkbox(label: string, key: 'showGuides' | 'showLabels', hooks: PanelHooks): HTMLElement {
  const l = el('label', 'check');
  const c = document.createElement('input');
  c.type = 'checkbox';
  c.name = key;
  c.checked = hooks.params[key];
  c.onchange = () => {
    hooks.params[key] = c.checked;
    hooks.onParam(key, false);
  };
  l.append(c, document.createTextNode(' ' + label));
  return l;
}

function el(tag: string, cls = '', text = ''): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

function fmt(v: number, step: number): string {
  const decimals = step >= 1 ? 0 : Math.min(3, Math.ceil(-Math.log10(step)));
  return v.toFixed(decimals);
}

