import { describe, expect, it } from 'vitest';
import { axisEnd, looks } from '../src/components/format';
import { defaultScenario, MAX_CANDIDATES } from '../src/scenarios/scenario';

const end = (health: number) => axisEnd(health, 5000, 1_000_000);

it('gives the health axis a round range that holds the target', () => {
  expect(end(2000)).toBe(5000);
  expect(end(5001)).toBe(10_000);
  expect(end(12_000)).toBe(20_000);
  expect(end(1_000_000)).toBe(1_000_000);
});
it('keeps the same range when the target sits on its edge, as after a reload', () => {
  for (const health of [5000, 10_000, 20_000, 50_000]) expect(end(health + 1e-9)).toBe(health);
});
it('never goes past the highest allowed value', () => expect(axisEnd(700, 500, 800)).toBe(800));

describe('option colors', () => {
  it('are distinct for the default and for a full list of other items', () => {
    for (const keys of [defaultScenario('16.24').candidates, ['3031', '3046', '6675', '6676', '6673', '3072', '3036', '6672']]) {
      expect(keys.length).toBeLessThanOrEqual(MAX_CANDIDATES);
      expect(new Set(keys.map((k) => looks(keys)[k].color)).size).toBe(keys.length);
    }
  });
  it('leave room to add an option to the default', () => expect(defaultScenario('16.24').candidates.length).toBeLessThan(MAX_CANDIDATES));
});
