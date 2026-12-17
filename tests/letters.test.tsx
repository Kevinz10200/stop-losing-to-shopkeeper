import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { forMode } from '../src/data/modes';
import { compare } from '../src/engine/compare';
import { hitDamage } from '../src/engine/damage';
import { FACTS } from '../src/letters/facts';
import { anchor } from '../src/letters/anchor';
import { LetterView } from '../src/letters/LetterPage';
import { LETTERS, metaProblem } from '../src/letters/list';
import { BOTRK, BUILDS, comparatorLink, DEFAULT_YOU, fastest, hitAt, KRAKEN, LDR, naturalArmor, ownAttack, passiveDamage, passiveShare, penetrate, penetration, players, run, scene, scoreboard } from '../src/letters/model';
import { resolveAttacker, resolveOption, resolveTarget } from '../src/state/resolve';
import { TARGET_PRESETS } from '../src/scenarios/scenario';
import { decode } from '../src/state/share';
import { index, loadSnapshot, snap as stored } from './fixtures';

describe('every letter', () => {
  it.each(LETTERS.map((l) => [l.slug, l] as const))('%s can be published', (slug, letter) => {
    expect(slug).toMatch(/^[a-z0-9-]+$/);
    expect(index.patches).toContain(letter.meta.patch);
    const snap = loadSnapshot(letter.meta.patch);
    expect(snap.rules.review.status).toBe('reviewed');
    const html = renderToString(<LetterView letter={letter} stored={snap} />);
    expect(html).toContain('<h1>');
    expect(html.replace(/<[^>]*>/g, ''), 'letters show <Riot /> in place of the name').not.toMatch(/\bRiot\b/);
    expect(html).not.toMatch(/NaN|Infinity|undefined|\[object/);
    // Two sections with one anchor would make the second unreachable.
    const ids = [...html.matchAll(/<h2 id="([^"]*)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain('');
    // Every comparator link has to open exactly what it says.
    for (const [, query] of html.matchAll(/href="\?(v=[^"]+)"/g)) expect(decode(new URLSearchParams(query.replaceAll('&amp;', '&')), snap).warnings).toEqual([]);
  });
  it('explains what is wrong with a letter’s details', () => {
    const good = { title: 'A', summary: 'B', date: '2026-12-17', patch: '16.24', mode: 'mayhem' as const };
    expect(metaProblem(good)).toBeNull();
    expect(metaProblem(undefined)).toMatch(/no `export/);
    expect(metaProblem({ ...good, title: '' })).toMatch(/title/);
    expect(metaProblem({ ...good, date: '17 December' })).toMatch(/date/);
    expect(metaProblem({ ...good, updated: 'today' })).toMatch(/updated/);
    expect(metaProblem({ ...good, mode: 'urf' as 'rift' })).toMatch(/mode/);
  });
  it('makes readable section links', () => expect(anchor('“It’s percentage health damage.”')).toBe('its-percentage-health-damage'));
});

describe('Please Stop Losing to Shopkeeper', () => {
  const snap = forMode(stored, 'mayhem');
  const [marksman, mage, , bruiser, , stacker] = TARGET_PRESETS.mayhem.map((p) => p.target);
  const at = (target: typeof mage, candidates: string[], owned = DEFAULT_YOU.owned) => scene('16.24', 'mayhem', { ...DEFAULT_YOU, owned }, target, candidates);
  const lux = (bonusHealth: number) => at({ ...mage, id: 'Lux', bonusHealth }, [LDR, BOTRK, KRAKEN, 'raw']);

  it('states the patch’s numbers', () => {
    expect(Object.fromEntries(Object.entries(FACTS).map(([k, read]) => [k, read(snap)]))).toEqual({
      patch: '16.24', ldrPen: '35%', botrkRanged: '6%', botrkMelee: '9%', rangedPenalty: '33%', luxLevel1: '21', luxLevel18: '109', luxPenGain: '22%',
    });
  });

  it('section 1: Lux’s natural armor, and the gain rises with armor', () => {
    expect(naturalArmor(snap, 'Lux', 1)).toBe(21);
    expect(naturalArmor(snap, 'Lux', 18)).toBeCloseTo(21 + 5.2 * 17, 9);
    const p = penetrate(109.4, penetration(snap));
    expect(p.left).toBeCloseTo(71.11, 9);
    expect(p.gain).toBeCloseTo(209.4 / 171.11 - 1, 9);
    expect(penetrate(0, 0.35).gain).toBe(0);
    const gains = [0, 21, 50, 109, 300, 1000].map((a) => penetrate(a, 0.35).gain);
    expect([...gains].sort((a, b) => a - b)).toEqual(gains);
  });
  it('section 1: LDR beats the rest on Lux with health, and Kraken wins once she has none', () => {
    expect(fastest(run(lux(mage.bonusHealth), snap))).toEqual([LDR]);
    expect(fastest(run(lux(0), snap))).toEqual([KRAKEN]);
  });

  it('section 2: the passive falls with health, starts ahead, and has no floor', () => {
    const share = passiveShare(snap).ranged;
    expect(passiveDamage(share, 4000, 100)).toEqual({ raw: 240, dealt: 120 });
    expect(passiveDamage(share, 2000, 100).dealt).toBeCloseTo(60, 9);
    expect(passiveDamage(share, 0, 100).dealt).toBe(0);
    const pen = penetrate(100, penetration(snap));
    const added = ownAttack(at(bruiser, []), snap) * (pen.after - pen.before);
    expect(added).toBeLessThan(120);
    expect(added).toBeGreaterThan(passiveDamage(share, 400, 100).dealt);
  });
  it('section 2: BotRK’s whole attack never falls to zero', () => {
    const [, blade] = run(at(bruiser, [LDR, BOTRK]), snap);
    expect(hitAt(blade, 0)).toBeGreaterThan(hitAt(blade, 1) / 3);
  });

  it('section 3: a third off at every health and armor, because no minimum applies', () => {
    const { ranged, melee } = passiveShare(snap);
    for (const health of [1, 500, 8000]) for (const armor of [0, 100, 400]) expect(passiveDamage(ranged, health, armor).dealt / passiveDamage(melee, health, armor).dealt).toBeCloseTo(2 / 3, 9);
  });

  it('section 4: hitAt is the engine’s own attack, and a shared speed cancels out', () => {
    const options = run(at(bruiser, [LDR, BOTRK]), snap);
    for (const o of options) {
      for (const { share, damage } of o.hitAt) expect(hitAt(o, share)).toBeCloseTo(damage.total, 9);
      expect(hitAt(o, 1)).toBeCloseTo(hitDamage(o.input.profile, o.input.maxHealth).total, 9);
    }
    const [bow, blade] = options.map((o) => hitAt(o, 0.5));
    for (const speed of [0.5, 1.5, 3]) expect((bow * speed) / (blade * speed)).toBeCloseTo(bow / blade, 12);
  });
  it('section 4: the real purchase keeps BotRK’s attack speed', () => {
    const [bow, blade] = run(at(bruiser, [LDR, BOTRK]), snap);
    expect(blade.attackSpeed).toBeCloseTo(bow.attackSpeed + 0.694 * 0.25, 9);
    expect(blade.attackSpeed).toBeLessThan(snap.rules.attackSpeedCap);
  });

  it('section 5: less armor helps the sword, more helps the bow, and together they win', () => {
    const lead = (bonusArmor: number) => {
      const [bow, blade] = run(at({ ...stacker, bonusArmor }, [LDR, BOTRK]), snap);
      return bow.fight.sustainedDps / blade.fight.sustainedDps;
    };
    const leads = [0, 100, 200, 300].map(lead);
    expect([...leads].sort((a, b) => a - b)).toEqual(leads);
    const time = (first: string, second: string) => run(at(stacker, [second], [...DEFAULT_YOU.owned, first]), snap)[0].fight.timeToKill;
    expect(time(LDR, BOTRK)).toBeLessThan(Math.min(time(LDR, KRAKEN), time(BOTRK, KRAKEN)));
    expect(time(LDR, BOTRK)).toBeCloseTo(time(BOTRK, LDR), 9);
  });
  it('section 5: the sword overtakes at about 8,000 bought health', () => {
    const winner = (bonusHealth: number) => fastest(run(at({ ...stacker, bonusHealth }, [LDR, BOTRK]), snap));
    expect([6000, 7000, 8000, 12000].map(winner)).toEqual([[LDR], [LDR], [BOTRK], [BOTRK]]);
  });
  it('conclusion: BotRK wins every first-item fight, LDR every third-item fight', () => {
    const board = scoreboard(snap, '16.24', 'mayhem', DEFAULT_YOU.id);
    expect(board.rows.map((r) => r.cells[0].winner)).toEqual(Array(6).fill(-1));
    expect(board.rows.map((r) => r.cells[2].winner)).toEqual(Array(6).fill(1));
    expect(board.ldr + board.botrk + board.tie).toBe(board.total);
  });

  it('gives what the comparator gives for the linked scenario', () => {
    for (const s of [lux(1200), at(marksman, [LDR, BOTRK], []), at(stacker, [LDR, BOTRK])]) {
      const { scenario, warnings } = decode(new URLSearchParams(comparatorLink(s)), stored);
      expect(warnings).toEqual([]);
      expect(scenario).toEqual(s);
      const { options } = compare(resolveAttacker(scenario, snap), resolveTarget(scenario.target, snap), scenario.candidates.map((k) => resolveOption(k, scenario, snap)), snap.rules, scenario.goldMode, scenario.nearby);
      expect(options.map((o) => o.fight.timeToKill)).toEqual(run(s, snap).map((o) => o.fight.timeToKill));
    }
  });
  it('works for every champion the reader can pick, with every build', () => {
    expect(players(snap).length).toBeGreaterThan(30);
    for (const c of players(snap)) for (const b of BUILDS) for (const o of run(scene('16.24', 'mayhem', { id: c.id, owned: b.owned }, bruiser, [LDR, BOTRK]), snap)) expect(o.conflict === null && o.fight.killed, `${c.id} ${b.short}`).toBe(true);
  });
});
