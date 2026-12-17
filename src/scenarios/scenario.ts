import type { GoldMode, Metric } from '../engine/compare';

export const CUSTOM = 'custom';
export type RangeMode = 'auto' | 'ranged' | 'melee';
export type OverrideField = 'ad' | 'attackSpeed' | 'critChance' | 'critDamage' | 'armorPen' | 'lethality' | 'onHit' | 'giantSlayer' | 'cost';
export type Overrides = Record<string, Partial<Record<OverrideField, number>>>;

/** Everything a shared link has to reproduce. Percentages are fractions. */
export interface Scenario {
  patch: string;
  attacker: {
    id: string;
    level: number;
    range: RangeMode;
    build: string[];
    /** Extra stats on top of items: runes, stacks, buffs. */
    extra: { ad: number; attackSpeed: number; critChance: number };
    custom: { ad: number; attackSpeed: number };
  };
  target: {
    id: string;
    level: number;
    /** On top of base and level growth. Can be negative when a lower total was typed in. */
    bonusHealth: number;
    bonusArmor: number;
    custom: { health: number; armor: number };
  };
  candidates: string[];
  raw: { ad: number; attackSpeed: number; critChance: number; cost: number };
  overrides: Overrides;
  goldMode: GoldMode;
  metric: Metric;
  pair: [string, string];
}

export const MAX_CANDIDATES = 6;
export const MAX_BUILD = 5;

export const defaultScenario = (patch: string): Scenario => ({
  patch,
  attacker: {
    id: 'Caitlyn',
    level: 16,
    range: 'auto',
    build: ['3031', '3006', '3046'],
    extra: { ad: 0, attackSpeed: 0, critChance: 0 },
    custom: { ad: 110, attackSpeed: 0.7 },
  },
  target: { id: 'Jinx', level: 16, bonusHealth: 0, bonusArmor: 0, custom: { health: 2100, armor: 90 } },
  candidates: ['3036', '3033', '3153', 'raw'],
  raw: { ad: 80, attackSpeed: 0, critChance: 0, cost: 2800 },
  overrides: {},
  goldMode: 'slot',
  metric: 'ttk',
  pair: ['3036', '3153'],
});

/** Bonus health and armor are round illustrative numbers, not real builds. */
export const TARGET_PRESETS: { label: string; note: string; target: Pick<Scenario['target'], 'id' | 'level' | 'bonusHealth' | 'bonusArmor'> }[] = [
  { label: 'Marksman', note: 'Jinx, nothing defensive', target: { id: 'Jinx', level: 16, bonusHealth: 0, bonusArmor: 0 } },
  { label: 'Mage', note: 'Ahri, +350 health', target: { id: 'Ahri', level: 16, bonusHealth: 350, bonusArmor: 0 } },
  { label: 'Assassin', note: 'Zed, +250 health', target: { id: 'Zed', level: 16, bonusHealth: 250, bonusArmor: 0 } },
  { label: 'Bruiser', note: 'Darius, +900 health, +70 armor', target: { id: 'Darius', level: 16, bonusHealth: 900, bonusArmor: 70 } },
  { label: 'Tank', note: 'Malphite, +1500 health, +170 armor', target: { id: 'Malphite', level: 16, bonusHealth: 1500, bonusArmor: 170 } },
  { label: 'High health, low armor', note: 'Sion, +2500 health', target: { id: 'Sion', level: 16, bonusHealth: 2500, bonusArmor: 0 } },
  { label: 'Mayhem-size health', note: "Cho'Gath, +6000 health, +100 armor; augments not simulated", target: { id: 'Chogath', level: 18, bonusHealth: 6000, bonusArmor: 100 } },
];

/** The default matchup for an attacker with no items yet. Blade of the Ruined King wins it (covered by a test). */
export const counterexample = (patch: string): Scenario => {
  const d = defaultScenario(patch);
  return { ...d, attacker: { ...d.attacker, build: [] } };
};

export const SQUISHY_TEAM = ['Teemo', 'Khazix', 'Ahri', 'Jinx', 'Lux'];
