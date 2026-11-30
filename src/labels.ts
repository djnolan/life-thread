// Placeholder year labels. Deliberately separate from physics and drawing so the real
// label design (hover on screen, always-on for print) can replace this file wholesale.

import { World } from './sim';

export interface Label {
  text: string;
  bead: number;
}

export function computeLabels(world: World): Label[] {
  const labels: Label[] = [];
  world.strands.forEach((s, si) => {
    if (!s.count) return;
    labels.push({ text: String(s.person.birthYear), bead: s.first });
    const p = s.person;
    if (si > 0 && p.joinYear > p.birthYear && p.joinYear <= p.birthYear + s.count - 1) {
      labels.push({ text: String(p.joinYear), bead: s.first + (p.joinYear - p.birthYear) });
    }
    if (p.endYear !== undefined) {
      labels.push({ text: `${p.endYear}${p.endReason === 'death' ? ' †' : ''}`, bead: s.first + s.count - 1 });
    }
  });
  return labels;
}
