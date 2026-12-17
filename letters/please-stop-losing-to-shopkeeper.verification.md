# Verification: Please Stop Losing to Shopkeeper

Checked 2026-12-17 on patch 16.24 (Riot's 26.24), ARAM: Mayhem. Default reader: Tristana, level 18, owning Yun Tal and IE. Each result below has a test in `tests/letters.test.tsx`.

## Facts

| Claim | Value | Source |
| --- | --- | --- |
| LDR armor penetration | 35% of total armor | Game data; League wiki for "total" |
| BotRK passive | 9% melee, 6% ranged, current health, physical | Game files, Mayhem entry; League wiki |
| BotRK minimum damage | None | Not in the game files or the wiki's current text. The wiki lists 15 for versions before 10.23 |
| Lux's armor | 21 at level 1, 109.4 at level 18 | Game data, with the engine's growth formula |
| Armor multiplier | 100 ÷ (100 + armor) | Engine rule |

## Results

| Scenario | Result |
| --- | --- |
| Penetration alone on level 18 Lux | +22.4% physical damage |
| Lux, +1,200 health | LDR 6.65 s, Kraken 7.54 s, BotRK 8.07 s, +80 AD 10.14 s |
| Lux, nothing bought | Kraken 4.90 s, LDR 5.17 s, BotRK 5.24 s |
| BotRK passive, 4,000 health, 100 armor | 240 raw, 120 dealt. Penetration adds 42, and passes it near 35% health |
| Equal attack speed, Darius preset, full health | LDR deals 7.9% more per attack at any speed |
| Real purchase, Darius preset | LDR 14.58 s, BotRK 18.41 s |
| Cho'Gath, +6,000 health, +100 armor | LDR 23.98 s, BotRK 25.26 s. Both together: 12.86 s |
| The same with +8,000 health | BotRK wins |
| Six enemies × three builds | LDR wins 11, BotRK 7. BotRK wins all six as a first item |

## Where the letter differs from the brief

- **Level growth.** The brief's `(L-1) × (0.65 + 0.035 × L)` is wrong as a total: `0.65 + 0.035 × L` is the gain from one level-up. The total is `(L-1) × (0.7025 + 0.0175 × (L-1))`, which the engine already used.
- **Minimum damage.** The brief asked for BotRK's floor. There is none on this patch, so the ranged passive is a third weaker at every health.
- **"High health, no armor."** A draft said BotRK wins there. It does not at +6,000 health with Yun Tal and IE, so the letter now says about 8,000.

## Checked in the browser

Development and production builds, light and dark, 1100 and 375 pixels wide: sliders, champion and build choice, arrow keys on a slider, section links, the comparator link for Lux, an unknown letter address, no sideways scrolling, no errors on the production build.

## Limits

- Crits are averaged, so kill times are not the true average over random crits.
- Not counted: abilities other than Vayne's W, most champion passives, repeated on-hit effects, runes, augments, healing and movement.
- Some sentences describe the default champion. The experiments follow the reader's choice, and the text around them does not.
- Regular ARAM gives BotRK different values (10% ranged, 12% melee) and is not one of the tool's modes.
- Nothing was measured in game.
