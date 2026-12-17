import type { Mode } from '../data/modes';
import type { GoldMode, Metric } from '../engine/compare';
import type { OrderGoal } from '../engine/order';

export const CUSTOM = 'custom';
export type RangeMode = 'auto' | 'ranged' | 'melee';
export type OverrideField = 'ad' | 'attackSpeed' | 'critChance' | 'critDamage' | 'armorPen' | 'lethality' | 'onHit' | 'giantSlayer' | 'cost';
export type Overrides = Record<string, Partial<Record<OverrideField, number>>>;

/** Everything a shared link has to reproduce. Percentages are fractions. */
export interface Scenario {
  patch: string;
  mode: Mode;
  attacker: {
    id: string;
    level: number;
    range: RangeMode;
    /** Rank of Vayne's W, or null to follow her level. Other champions ignore it. */
    wRank: number | null;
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
  /** Other enemies in range with the target's health and armor, 0 to MAX_NEARBY. */
  nearby: number;
  candidates: string[];
  raw: { ad: number; attackSpeed: number; critChance: number; cost: number };
  overrides: Overrides;
  goldMode: GoldMode;
  metric: Metric;
  pair: [string, string];
  /** Build order finder. `gold` is what is earned after boots, or null to ignore prices. `without` is the pool items left out. */
  order: { targets: 'mix' | 'mine'; goal: OrderGoal; enemies: number; gold: number | null; without: string[] };
}

/** One per series color. */
export const MAX_CANDIDATES = 8;
export const MAX_BUILD = 5;
export const MAX_NEARBY = 2;
/** Gold after boots used when prices count. */
export const DEFAULT_GOLD = 18_000;

interface Preset {
  label: string;
  note: string;
  target: Pick<Scenario['target'], 'id' | 'level' | 'bonusHealth' | 'bonusArmor'>;
}

/** Bonus health and armor are round illustrative numbers, not real builds. The build order finder mixes all six. */
export const TARGET_PRESETS: Record<Mode, Preset[]> = {
  mayhem: [
    { label: 'Marksman', note: 'Jinx, +800 health', target: { id: 'Jinx', level: 18, bonusHealth: 800, bonusArmor: 0 } },
    { label: 'Mage', note: 'Ahri, +1200 health', target: { id: 'Ahri', level: 18, bonusHealth: 1200, bonusArmor: 0 } },
    { label: 'Assassin', note: 'Zed, +1200 health, +20 armor', target: { id: 'Zed', level: 18, bonusHealth: 1200, bonusArmor: 20 } },
    { label: 'Bruiser', note: 'Darius, +2500 health, +100 armor', target: { id: 'Darius', level: 18, bonusHealth: 2500, bonusArmor: 100 } },
    { label: 'Tank', note: 'Malphite, +4000 health, +250 armor', target: { id: 'Malphite', level: 18, bonusHealth: 4000, bonusArmor: 250 } },
    { label: 'Health stacker', note: "Cho'Gath, +6000 health, +100 armor", target: { id: 'Chogath', level: 18, bonusHealth: 6000, bonusArmor: 100 } },
  ],
  rift: [
    { label: 'Marksman', note: 'Jinx, nothing defensive', target: { id: 'Jinx', level: 16, bonusHealth: 0, bonusArmor: 0 } },
    { label: 'Mage', note: 'Ahri, +350 health', target: { id: 'Ahri', level: 16, bonusHealth: 350, bonusArmor: 0 } },
    { label: 'Assassin', note: 'Zed, +250 health', target: { id: 'Zed', level: 16, bonusHealth: 250, bonusArmor: 0 } },
    { label: 'Bruiser', note: 'Darius, +900 health, +70 armor', target: { id: 'Darius', level: 16, bonusHealth: 900, bonusArmor: 70 } },
    { label: 'Tank', note: 'Malphite, +1500 health, +170 armor', target: { id: 'Malphite', level: 16, bonusHealth: 1500, bonusArmor: 170 } },
    { label: 'High health, low armor', note: 'Sion, +2500 health', target: { id: 'Sion', level: 16, bonusHealth: 2500, bonusArmor: 0 } },
  ],
};

/**
 * Tristana: plain basic attacks unless she casts something, and item gains close to the typical marksman.
 * Mayhem opens on a bruiser, the middle of its presets, with Yun Tal and IE owned. It leaves boots out, since players
 * often take vamp or defensive ones, and ignores gold in the build order finder.
 */
export const defaultScenario = (patch: string, mode: Mode = 'mayhem'): Scenario => ({
  patch,
  mode,
  attacker: {
    id: 'Tristana',
    level: mode === 'mayhem' ? 18 : 16,
    range: 'auto',
    wRank: null,
    build: mode === 'mayhem' ? ['3032', '3031'] : ['3031', '3006', '3046'],
    extra: { ad: 0, attackSpeed: 0, critChance: 0 },
    custom: { ad: 110, attackSpeed: 0.7 },
  },
  target: { ...TARGET_PRESETS[mode][mode === 'mayhem' ? 3 : 0].target, custom: { health: 2100, armor: 90 } },
  nearby: mode === 'mayhem' ? MAX_NEARBY : 0,
  candidates: ['3036', '3033', '3153', '6672', mode === 'mayhem' ? '3085' : '3032', 'raw'],
  raw: { ad: 80, attackSpeed: 0, critChance: 0, cost: 2800 },
  overrides: {},
  goldMode: 'slot',
  metric: 'ttk',
  pair: ['3036', '3153'],
  order: { targets: 'mix', goal: 'stage', enemies: 1, gold: mode === 'mayhem' ? null : DEFAULT_GOLD, without: [] },
});

/** The default matchup for an attacker with no items yet. BotRK beats LDR in it (covered by a test). */
export const counterexample = (patch: string, mode: Mode): Scenario => {
  const d = defaultScenario(patch, mode);
  return { ...d, attacker: { ...d.attacker, build: [] } };
};

/** Every item here has its single-target damage fully simulated. */
export const ORDER_POOL = ['3032', '6672', '3153', '3031', '3036', '6676', '3046', '3085', '6675', '6673', '3072'];
export const ORDER_BOOTS = '3006';

export const SQUISHY_TEAM = ['Teemo', 'Khazix', 'Ahri', 'Jinx', 'Lux'];
