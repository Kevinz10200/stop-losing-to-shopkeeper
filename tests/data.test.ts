import { describe, expect, it } from 'vitest';
import { assertSnapshot } from '../src/data/schema';
import { UNSUPPORTED_ATTACKERS } from '../src/data/support';
import { index, loadSnapshot } from './fixtures';

describe.each(index.patches)('snapshot %s', (patch) => {
  const s = loadSnapshot(patch);
  it('is valid and labelled with its patch', () => {
    expect(() => assertSnapshot(s)).not.toThrow();
    expect(s.meta.patch).toBe(patch);
  });
  it('has the featured items with their passives', () => {
    const get = (id: string) => s.items.find((i) => i.id === id)!;
    expect(get('3036').passives.giantSlayer).toBeDefined();
    expect(get('3153').passives.currentHealthOnHit).toBeDefined();
    expect(get('3033').stats.armorPen).toBeGreaterThan(0);
    expect(get('3031').stats.critDamage).toBeGreaterThan(0);
  });
  it('knows every excluded attacker', () => {
    for (const id of Object.keys(UNSUPPORTED_ATTACKERS)) expect(s.champions.some((c) => c.id === id), id).toBe(true);
  });
});

it('only offers a reviewed patch by default', () => {
  expect(loadSnapshot(index.default).rules.review.status).toBe('reviewed');
});
