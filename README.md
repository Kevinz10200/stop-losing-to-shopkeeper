# LoL Item Comparator

Compares League of Legends items as the next purchase on the same build, attack by attack. It shows when percentage armor penetration beats raw attack damage or Blade of the Ruined King, even against targets with no armor items, and when it does not.

It is a static page. There is no backend, account, analytics or Riot API key.

## Run it

Needs Node 20.9 or newer.

```sh
npm ci
npm run dev      # local site
npm run check    # types, lint, tests and production build
```

If `npm install` fails with `edgesOut` on npm 10.1, use a newer npm: `npx npm@10.9.2 install`.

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
| Giant Slayer | Up to 15% more damage, rising with bonus health up to 1,500 |
| The Collector | Kills targets left below 5% health |
| Time to kill | `(attacks - 1) / attack speed`; the first attack lands at 0 s |
| Sustained DPS | Maximum health over time, counting only the needed part of the last attack |
| Equal gold | Cheaper options get attack damage for the gold saved, at 35 gold per point |

Time to kill under averaged crits is not the true average over random crits.

## Limits

- Not simulated: abilities, champion passives, runes, healing, shields, movement, ARAM: Mayhem augments and armor reduction such as Black Cleaver. Items with other damage passives count for their stats only and say so on the page.
- Twelve champions whose basic attacks work differently (Jhin, Yasuo, Ashe and others) are not offered as attackers. They work as targets.
- Growth, lethality and on-hit order come from the community wiki. Nothing was measured in game.

## Data sources

- [Riot Data Dragon](https://developer.riotgames.com/docs/lol#data-dragon): champions, items, costs. Item icons load from it and are not copied here.
- [CommunityDragon](https://www.communitydragon.org/): values from the game files that Data Dragon lacks, such as attack speed ratio, passive values and attack damage per level (Data Dragon lists 0).
- Riot patch notes and the League of Legends Wiki, linked in each `rules.json`.

## Code

- `src/engine`: pure calculations, with no React or network access
- `src/data`: snapshot types, loading and the list of supported mechanics
- `src/state`: link encoding, and turning a scenario into engine inputs
- `scripts/update-data.ts`: patch snapshots

## License

Code is under the [MIT License](LICENSE). Game data and art belong to Riot Games and are not covered by it.

LoL Item Comparator isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
