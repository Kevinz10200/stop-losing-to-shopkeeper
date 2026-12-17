# Stop Losing to Shopkeeper

Compares League of Legends items as the next purchase on the same build, attack by attack. It shows when percentage armor penetration beats raw attack damage or Blade of the Ruined King, even against targets with no armor items, and when it does not.

It is made for ARAM: Mayhem first, with that mode's item values and health totals, and can be switched to Summoner's Rift.

It is a static page. There is no backend, account, analytics or Riot API key.

## Run it

Needs Node 20.9 or newer.

```sh
npm ci
npm run dev      # local site
npm run check    # types, lint, tests and production build
```

If `npm install` fails with `edgesOut` on npm 10.1, use a newer npm: `npx npm@10.9.2 install`.

## Shared links

Every setting is written into the page address as plain text, with no compression. Links run about 170 to 350 characters. A test keeps them under 1,900 characters even with eight items edited in every field, which fits a 2,000-character chat message. On 2026-12-17 GitHub Pages accepted addresses of 8,000 characters and refused 12,000.

## Letters

The Letters tab shows essays with working experiments in them. Each letter is one file in `letters/`, so git keeps every version. To publish one:

1. Add `letters/<slug>.mdx`. The file name becomes the address, `?letter=<slug>`, so do not rename it later.
2. Start it with its details:

   ```js
   export const meta = {
     title: 'Title',
     summary: 'One line for the list of letters.',
     date: '2026-12-17',
     patch: '16.24',
     mode: 'mayhem',
   };
   ```

3. Write Markdown below that. `npm run dev` shows changes as you save.
4. Run `npm run check`, commit and push to `main`. The tests render every letter and stop the deploy if one is broken.

The newest letter opens first. A letter stays on its `patch`, so its text keeps matching its numbers when the comparator moves on. When you change a published letter, add `updated: 'YYYY-MM-DD'`. On the deployed site each letter links to its history on GitHub.

A letter can use these without importing them:

- `<YouAre />`: lets the reader pick a champion and build for the whole letter
- `<NaturalArmor />`, `<SquishyFight />`, `<CurrentHealth />`, `<RangedPenalty />`, `<SameSpeed />`, `<RealPurchase />`, `<HighHealth />`, `<Scoreboard />`: experiments, from `src/letters/experiments.tsx`
- `<Fact name="ldrPen" />`: a number from the patch data, listed in `src/letters/facts.ts`
- `<Riot />`: an animated emote, in place of the company's name
- `<Note title="…">`: a section that opens on click

Every experiment uses the comparator's engine. Put claims about results in `tests/letters.test.tsx`, as the first letter does.

## Update to a new patch

Every patch is a folder in `public/data/`, kept in version control. Old folders stay, so old shared links keep giving the same result.

1. Run `npm run data:update` for the newest patch, or `npm run data:update -- 16.24` for a specific one.
2. Read `public/data/<patch>/CHANGES.md`. It lists every tracked stat that changed since the previous patch.
3. Check `public/data/<patch>/rules.json` against the patch notes. It holds the rules that are in no data file: level growth, attack speed cap and lethality. Then set `review.status` to `reviewed`, and fill in `review.date` and `review.notes`.
4. Set `default` in `public/data/index.json` to the new patch.
5. Run `npm run check`, commit and push. Pushing to `main` deploys the site once the checks pass.

The script writes nothing if its two sources disagree, or if a simulated item passive has disappeared from the game files. The tests fail if the default patch has not been reviewed. An unreviewed patch can still be opened, with a notice on the page.

Data Dragon calls a patch 16.24 where Riot's patch notes call it 26.24.

## How it calculates

| Part | Rule |
| --- | --- |
| Level growth | `(L-1) × (0.7025 + 0.0175 × (L-1))` growth units: 0 at level 1, 17 at level 18 |
| Armor | Damage × `100 / (100 + armor)`. Order: flat reduction, percent reduction, percent penetration, lethality |
| Attack speed | `base + ratio × all bonus attack speed`, capped at 3.003 |
| Critical strikes | Averaged: `1 + chance × (multiplier - 1)`, applied to attack damage only |
| Blade of the Ruined King | Share of current health before the attack lands. Physical, so armor and penetration apply. Never crits |
| Kraken Slayer | 150 physical damage on every third attack, +5 per level from level 9, 80% for ranged, up to 175% as health falls. Assumed: the rise is linear and it cannot crit |
| Vayne's W | 4 / 5.5 / 7 / 8.5 / 10% of maximum health as true damage on every third hit, at least 40 to 100. Rank follows her level with Q maxed first, and can be changed |
| Giant Slayer | Up to 15% more damage, rising with bonus health up to 1,500 |
| Yun Tal Wildarrows | Always counted fully stacked, at 25% crit. Flurry gives 30% attack speed for 6 s from the first attack; its 30 s cooldown drops 1 s per attack and 2 s per crit, averaged. Assumed: the cooldown runs from when Flurry starts |
| Runaan's Hurricane | With other enemies in range, each attack also hits up to 2 of them for 60% AD. Bolts crit and carry BotRK's damage, but not Kraken's or Vayne's W (from the community wiki; leaving Kraken out is our reading of it). Enemies are identical and killed one at a time. Ranged only |
| The Collector | Kills targets left below 5% health |
| Time to kill | `(attacks - 1) / attack speed`, or attack by attack when Flurry changes the speed; the first attack lands at 0 s |
| Sustained DPS | Maximum health over time, counting only the needed part of the last attack |
| Equal gold | Cheaper options get attack damage for the gold saved, at 35 gold per point |

Time to kill under averaged crits is not the true average over random crits.

## Build order finder

Tries every order of up to five items from a pool of eleven (after Berserker's Greaves on Summoner's Rift, without boots in Mayhem), and ranks them for the chosen attacker. The rules are in `src/engine/order.ts` and `src/state/buildOrder.ts`:

- An item is bought once its full price is saved, then counts until the gold runs out. Components and unspent gold are worth nothing.
- Levels go from 6 at the start to 18 at 16,000 gold. Targets' bonus health and armor grow with gold, reaching the shown amount at 11,000. Both are assumed paces.
- With gold ignored, the default in Mayhem, every item takes one slot and every slot counts the same. Levels and targets still grow, as if each item cost 3,000.
- "Every stage" averages ratios of sustained DPS. "Total damage" averages the DPS itself.

The result is exact for these rules, not for real games.

## Game modes

Item data holds Summoner's Rift values, with ARAM: Mayhem's differences under `mayhem`. The update script reads them from the game files, where the mode is called Kiwi. On 16.24 the only simulated difference is Kraken Slayer, which has no ranged penalty. Items not sold on the Howling Abyss are hidden in Mayhem.

## Limits

- Mayhem's per-champion damage changes and the items sold only on the Howling Abyss are not included. Preset health and armor are round examples, not measurements.

- Not simulated: abilities other than Vayne's W, champion passives, runes, healing, shields, movement, ARAM: Mayhem augments and armor reduction such as Black Cleaver. Items with other damage passives count for their stats only and say so on the page.
- Twelve champions whose basic attacks work differently (Jhin, Yasuo, Ashe and others) are not offered as attackers. They work as targets.
- Many other champions add something to their attacks, such as Varus's magic damage. They can be chosen, but the page says what is missing.
- Growth, lethality and on-hit order come from the community wiki. Nothing was measured in game.

## Data sources

- [Riot Data Dragon](https://developer.riotgames.com/docs/lol#data-dragon): champions, items, costs. Item icons load from it and are not copied here.
- [CommunityDragon](https://www.communitydragon.org/): values from the game files that Data Dragon lacks, such as attack speed ratio, passive values and attack damage per level (Data Dragon lists 0). The stat icons load from it and are not copied here.
- Riot patch notes and the League of Legends Wiki, linked in each `rules.json`.

## Code

- `src/engine`: pure calculations, with no React or network access
- `src/data`: snapshot types, loading and the list of supported mechanics
- `src/state`: link encoding, and turning a scenario into engine inputs
- `src/letters`: the Letters tab, its experiments and the numbers they use
- `letters`: the letters themselves
- `scripts/update-data.ts`: patch snapshots

## License

Code is under the [MIT License](LICENSE). Game data and art belong to Riot Games and are not covered by it.

Stop Losing to Shopkeeper isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
