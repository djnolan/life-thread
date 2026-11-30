// Life data model. Kept separate from physics and drawing so the "add a person" UI,
// labels and milestones can be built on it later without reworking the sim.

export type PersonKind = 'you' | 'partner' | 'child' | 'pet';

export interface Person {
  id: string;
  name: string;
  kind: PersonKind;
  color: string;
  birthYear: number;
  /** Year this strand joins the shared path. Ignored for 'you'. Equal to birthYear = no solo stretch. */
  joinYear: number;
  /** Last year of the strand, if it ends before the present. */
  endYear?: number;
  endReason?: 'death' | 'departure';
  /** Side-by-side order once joined (lower = one side, higher = the other). */
  lane: number;
}

/** Free-text marks on a strand. Not drawn yet; stored so they can be added later. */
export interface Milestone {
  personId: string;
  year: number;
  text: string;
}

export interface LifeData {
  presentYear: number;
  people: Person[];
  milestones: Milestone[];
}

export function lastYear(p: Person, data: LifeData): number {
  return Math.min(p.endYear ?? data.presentYear, data.presentYear);
}

export function rootPerson(data: LifeData): Person | undefined {
  return data.people.find((p) => p.kind === 'you');
}

const BLUE = '#2f7fbd';
const PURPLE = '#5f5b80';
const PINK = '#ec8f7f';
const GOLD = '#d7a23c';
const GREEN = '#5f9a6c';
const TEAL = '#3e9a9a';

const PRESENT = 2026;

export interface Scenario {
  id: string;
  label: string;
  data: LifeData;
}

const you: Person = { id: 'you', name: 'You', kind: 'you', color: BLUE, birthYear: 1982, joinYear: 1982, lane: 1 };
const partner: Person = { id: 'partner', name: 'Partner', kind: 'partner', color: PURPLE, birthYear: 1983, joinYear: 2007, lane: -1 };

export const SCENARIOS: Scenario[] = [
  {
    id: 'one',
    label: 'One strand',
    data: { presentYear: PRESENT, people: [you], milestones: [] },
  },
  {
    id: 'two',
    label: 'Two strands joining (1982 + 1983 → 2007)',
    data: { presentYear: PRESENT, people: [you, partner], milestones: [] },
  },
  {
    id: 'sketch',
    label: 'Sketch family (+ kids 2012, 2014)',
    data: {
      presentYear: PRESENT,
      people: [
        you,
        partner,
        { id: 'kid1', name: 'Kid 1', kind: 'child', color: PINK, birthYear: 2012, joinYear: 2012, lane: 0 },
        { id: 'kid2', name: 'Kid 2', kind: 'child', color: GOLD, birthYear: 2014, joinYear: 2014, lane: 0.1 },
      ],
      milestones: [],
    },
  },
  {
    id: 'crowd',
    label: 'Crowd test (6 strands, an 80-year life)',
    data: {
      presentYear: PRESENT,
      people: [
        { id: 'you', name: 'You', kind: 'you', color: BLUE, birthYear: 1946, joinYear: 1946, lane: 1 },
        { id: 'partner', name: 'Partner', kind: 'partner', color: PURPLE, birthYear: 1949, joinYear: 1974, lane: -1 },
        // Partner arrived with a child who has their own solo stretch first.
        { id: 'stepkid', name: 'Step kid', kind: 'child', color: TEAL, birthYear: 1969, joinYear: 1974, lane: -0.5 },
        { id: 'kid1', name: 'Kid 1', kind: 'child', color: PINK, birthYear: 1976, joinYear: 1976, lane: 0 },
        { id: 'kid2', name: 'Kid 2', kind: 'child', color: GOLD, birthYear: 1979, joinYear: 1979, endYear: 2001, endReason: 'death', lane: 0.1 },
        { id: 'dog', name: 'Dog', kind: 'pet', color: GREEN, birthYear: 2013, joinYear: 2015, lane: 0.5 },
      ],
      milestones: [],
    },
  },
  {
    id: 'stress',
    label: 'Stress (5 long strands, ~400 beads)',
    data: {
      presentYear: PRESENT,
      people: [
        { id: 'you', name: 'You', kind: 'you', color: BLUE, birthYear: 1940, joinYear: 1940, lane: 2 },
        { id: 'partner', name: 'Partner', kind: 'partner', color: PURPLE, birthYear: 1941, joinYear: 1962, lane: -2 },
        { id: 'a', name: 'A', kind: 'child', color: PINK, birthYear: 1950, joinYear: 1964, lane: -1 },
        { id: 'b', name: 'B', kind: 'child', color: GOLD, birthYear: 1952, joinYear: 1964, lane: 0 },
        { id: 'c', name: 'C', kind: 'child', color: GREEN, birthYear: 1954, joinYear: 1966, lane: 1 },
      ],
      milestones: [],
    },
  },
];
