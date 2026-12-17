import { expect, it } from 'vitest';
import { search } from '../src/components/search';
import { snap } from './fixtures';

const champions = snap.champions.map((c) => ({ value: c.id, label: c.name }));
const items = snap.items.map((i) => ({ value: i.id, label: i.name }));
const first = (list: typeof items, q: string) => search(list, q)[0]?.label;

it('returns everything for an empty search', () => expect(search(items, '  ')).toHaveLength(items.length));
it('ignores case, spaces and punctuation', () => {
  expect(first(champions, 'khazix')).toBe("Kha'Zix");
  expect(first(champions, "KAI's")).toBe("Kai'Sa");
  expect(first(champions, 'missf')).toBe('Miss Fortune');
});
it('knows nicknames', () => {
  expect(['ldr', 'botrk', 'ie', 'pd'].map((q) => first(items, q))).toEqual(["Lord Dominik's Regards", 'Blade of The Ruined King', 'Infinity Edge', 'Phantom Dancer']);
  expect(['mf', 'j4', 'gp'].map((q) => first(champions, q))).toEqual(['Miss Fortune', 'Jarvan IV', 'Gangplank']);
});
it('puts names that start with the search first', () => {
  expect(first(champions, 'lu')).toBe('Lucian');
  expect(first(items, 'edge')).toBe('Edge of Night');
});
it('finds nothing for nonsense', () => expect(search(items, 'zzzz')).toEqual([]));
