[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/diwenxigemali-jpg/botarena/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/diwenxigemali-jpg/botarena/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

# BotArena — a sealed-bid delivery duel arena

BotArena is a small offline browser app where two autonomous bot strategies bid, sealed and
hidden, on the same 30 delivery orders. Every order sequence is played twice with the seats
swapped; the bot with the higher total score wins the duel. You can watch a duel order by
order, replay any finished duel from its seed, browse a round-robin leaderboard of the
built-in bots, and compare two versions of a bot against the same opponents and seeds.

Everything is plain static files with **no build step, no dependencies and no network
requests**: open `game/index.html` through any static HTTP server, or run the bundled
`serve.ts`:

```bash
cd repo
node serve.ts            # http://localhost:8080
node serve.ts --port 8090
```

(Chrome does not load ES modules from a `file://` URL — serve the folder, do not double-click.)

---

## The rules (botarena-engine/1.0.0)

| Rule | Value |
| --- | --- |
| Orders per duel | **30** |
| Order size | 1 – 5 capacity units |
| Price ceiling | 8 – 28 points |
| Cost | **3 points per capacity unit** (`cost = 3 × size`) |
| Valid bid | whole number, `cost < bid ≤ ceiling`, and `capacity ≥ size` |
| Capacity | every bot starts **each playing** with **24 units** (`leg 2` resets both bots) |
| Winner | **lowest valid bid**; on equal valid bids the **fixed seat priority** decides: **Seat A wins ties** |
| Payout | winner's score `+= bid − cost` (margin); loser scores 0 |
| No valid bid | the order is **unclaimed**: nobody spends capacity or scores |
| Playings | the same 30-order sequence is played **twice**, seats swapped after order 30 (`leg 1`: Bot A = Seat A, Bot B = Seat B; `leg 2`: Bot B = Seat A, Bot A = Seat B) |
| Duel result | higher total across both playings wins; equal totals are a draw |

The fixed tie priority is shown on screen: Seat A always holds it, and the Arena cards and
Replay panel say which bot sits in Seat A during each playing. An order whose ceiling is not
above its cost (for example size 4 → cost 12, ceiling 12) can never receive a valid bid; it is
generated like any other order and correctly ends up unclaimed.

### Determinism and the duel-log hash

`generateOrders(seed)` and `runDuel(seed, botX, botY)` are pure functions. The same seed and the
same two bots always produce the same duel log, byte for byte. The duel-log hash is **SHA-256
over canonical JSON** (sorted keys, no whitespace). The Arena and Replay screens show the seed
and the first 16 hex digits of that hash in large type; the full 64-hex digest is in the
exported JSON envelope (`logHash`). `Export JSON` in Replay (and on the Developer page) writes
`botarena/duel-export/v1`; `Import JSON` re-validates the structure, re-judges every order
against the rulebook, recomputes the hash, and — when both bots are registered versions —
re-simulates the duel from the seed to prove the log is authentic. Tampered bids, seeds or
hashes are rejected with the reason shown.

---

## Screens

1. **Arena** — pick Bot A, Bot B and a seed and play the duel order by order. Both sealed bids,
   the winner, the reason, each bot's capacity left (24-pip bar), running score and a
   play-by-play ticker are visible. Controls: **Run duel**, **Play / Pause**, **Step back**,
   **Step forward**, reset, speed 1× / 2× / 4×, and **Open in Replay**.
2. **Replay** — open any duel from its seed (or import a log) and step through all 60 decisions
   (30 orders × 2 playings) with the slider, step buttons, arrow keys, the order navigator or
   the 30-row bid matrix. For every order it explains the bids, the rule that decided it, the
   ledger (price, margin, capacity, scores) and the engine's plain-language trace. **Export
   JSON** / **Import JSON** live in its top bar.
3. **Leaderboard** — round-robin of the six league bots: every pair on three league seeds
   (`101, 202, 303`) = 15 pairs × 3 seeds = **45 duels** (each duel already contains both seat
   orders). 3 league points per win, 1 per draw, 0 per loss; tie-breakers: league points → avg
   duel points → avg margin → wins → name. Includes a head-to-head matrix.
4. **Compare** — run version X and version Y of a bot against the same opponents on the same
   seeds. Shows each version's record, total points, avg points per duel, avg margin, a
   per-opponent breakdown, what changed, and the list of orders whose result changed (win/loss
   flipped, or the versioned bot's earned margin moved). An order-outcome = one order of one
   duel for the versioned bot; 3 opponents × 3 seeds = 9 duels = 540 outcomes per version.
5. **Developer** — the bot interface, how to add a bot, an engine API cheat-sheet, and a live
   JSON export / import verifier.

---

## Built-in bots (11 versions, 6 families)

All built-in bots are deterministic pure functions of the visible state. `BUILTIN_BOTS` — the
six that play the league and appear first in the dropdowns — are Sprint **1.0**, Marge **1.1**,
Taktik **2.0**, Zufall-fix **1.1**, Sniper **1.1** and Anchor **1.0**. The other five versions
are selectable in Arena / Replay and can be compared in Compare.

| Family | Version | Codename | Idea |
| --- | --- | --- | --- |
| Sprint | 1.0 | Full throttle | bids `cost + 1` on every order it can carry — lowest legal bid, maximum volume |
| Sprint | 1.1 | Brake | `cost + 1`, but saves its last 4 capacity units for orders with room ≥ 6 |
| Marge | 1.0 | Sixty | asks 60% of the order headroom as margin; passes when room < 2 |
| Marge | 1.1 | Eighty | asks 80% of the headroom; passes when room < 3 |
| Taktik | 1.0 | Threshold | fixed capacity bands: ≥ 14 buy at `cost + 1`, ≥ 7 share margin, else cherry-pick |
| Taktik | 2.0 | Scarcity-aware | coverage = affordable slots ÷ orders left → volume / balanced / conserving bids |
| Zufall-fix | 1.0 | Uniform | seeded pseudo-random: 25% pass, else uniform valid bid |
| Zufall-fix | 1.1 | Low-skew | seeded pseudo-random: 12% pass, square-root skew toward cheap bids |
| Sniper | 1.0 | Value cut | only room ≥ 6 and ceiling ≥ 1.7 × cost; bids `cost + 2` |
| Sniper | 1.1 | Deep value | room ≥ 5 and room/unit ≥ 2.0 (room ≥ 9 when low); bids `cost + 1` |
| Anchor | 1.0 | Ceiling minus one | premium pricing: bids `ceiling − 1` when room ≥ 6, else passes |

`Zufall-fix` uses the seed: its bids are a hash of `(seed, orderIndex + 1, leg * 16 + seat)` — no
`Math.random()`, no clock, so a replay is always identical.

---

## The bot interface

A bot is a **pure, synchronous function**:

```js
function bot(state) -> number | null   // an integer bid, or null to pass
```

It receives only what is visible to a player on that order (never the opponent's bid or
capacity, never future orders):

| Field | Type | Meaning |
| --- | --- | --- |
| `seed` | number | the duel seed (32-bit unsigned) |
| `leg` | 1 \| 2 | playing number; capacity resets to 24 every playing |
| `seat` | `'A'` \| `'B'` | your seat this playing; Seat A holds the tie priority |
| `opponentSeat` | `'A'` \| `'B'` | the other seat |
| `orderIndex` | 0..29 | zero-based position of this order |
| `orderNumber` | 1..30 | one-based order number |
| `ordersLeft` | 1..30 | orders left, including this one |
| `size` | 1..5 | capacity units the winner must deliver |
| `ceiling` | 8..28 | highest allowed bid |
| `cost` | 3 × size | delivery cost; margin = winning bid − cost |
| `minBid` | cost + 1 | lowest valid bid |
| `maxBid` | ceiling | highest valid bid |
| `capacity` | 0..24 | your remaining capacity this playing |
| `myScore` | integer | your running duel points |
| `myWins` | integer | orders won this playing |

Return a whole number or `null`. The engine validates every bid: a non-integer, a bid at or
below cost, above the ceiling, or an order the bot cannot carry is **invalid** (it cannot win
that order). A thrown error is recorded as an invalid pass (`note: "error"`), never silently
ignored. `null` (or `undefined`) is a pass.

### Add a bot

1. Write a pure function in `game/src/bots.js` (or pass a function directly to
   `runDuel(seed, fnA, fnB)`):

```js
export function myBot(state) {
  const room = state.capacity - state.size;            // capacity left if we win this order
  if (room < 0) return null;                           // cannot deliver -> pass
  if (room < 4 && state.ordersLeft > 18) return null;  // save capacity for the final orders
  return state.minBid + (room >= 6 ? 1 : 0);           // lowest valid bid, +1 when comfortable
}
```

2. Register a version in `BOT_VERSIONS` (`game/src/bots.js`):

```js
{ key: 'mybot-v1', botId: 'mybot', name: 'MyBot', version: '1.0',
  codename: 'Room-aware', summary: 'Lowest valid bid while room is comfortable', fn: myBot }
```

3. Add it to `BUILTIN_BOTS` (via `LATEST_KEY`) if it should play in the leaderboard and appear
   in the Arena / Replay dropdowns. Versions sharing a `botId` are compared against each other
   in the Compare screen.
4. Reload the page — there is no build step.

---

## Engine API (all pure ES modules under `game/src/`)

| File | Exports |
| --- | --- |
| `config.js` | `APP`, `RULES`, `SEAT_OF`, `LEAGUE_SEEDS`, `COMPARE_SEEDS`, `DEFAULT_ARENA_SEED`, `PLAYBACK_SPEEDS` |
| `prng.js` | `hash32`, `createRng`, `randomInt`, `randomRange`, `unitFloat` |
| `orders.js` | `generateOrders(seed)` → 30 orders `{ index, number, size, ceiling, cost, minBid, feasible }` |
| `bots.js` | `BOT_VERSIONS`, `BUILTIN_BOTS`, `botVersionByKey`, `builtinBotById`, `botDescriptor`, `botFunction`, the 11 `bot*` functions |
| `engine.js` | `validateBid(rawBid, order, capacity)`, `resolveOrder(order, evalA, evalB)`, `makeVisibleState(...)`, `runDuel(seed, botX, botY)`, `snapshotAfter(log, cursor)`, `decisionRef`, `seatsToSlots`, `legFinalTotals`, `TOTAL_STEPS` (60) |
| `duel-log.js` | `canonicalLogText`, `hashDuelLog`, `shortHash`, `exportDuelLog`, `validateLogStructure`, `verifyLogReplay`, `importDuelLog` |
| `league.js` | `runRoundRobin(bots, seeds)`, `headToHeadOf(table, rowKey, colKey)` |
| `compare.js` | `compareBotVersions(versionX, versionY, opponents, seeds)` |
| `sha256.js` | `sha256Hex(input)`, `canonicalJson(value)` — dependency-free SHA-256 so hashing works offline in the page |
| `styles.js` | `STYLES`, `injectStyles()` |
| `ui-shell.js` | `topbarHtml`, `mastheadHtml`, `explainVerdict`, `noteText`, `botSelectOptions`, `versionSelectOptions`, `downloadText`, `ruleChips`, `TABS` |
| `ui-arena.js` / `ui-replay.js` / `ui-leaderboard.js` / `ui-compare.js` / `ui-developer.js` | `mountArena`, `mountReplay`, `mountLeaderboard`, `mountCompare`, `mountDeveloper` |
| `main.js` | boots the shell, routes tabs, exposes `window.__botarena` |

```js
import { runDuel, snapshotAfter } from './game/src/engine.js';
import { exportDuelLog, hashDuelLog, importDuelLog } from './game/src/duel-log.js';
import { runRoundRobin } from './game/src/league.js';
import { compareBotVersions } from './game/src/compare.js';
import { botVersionByKey } from './game/src/bots.js';

const log  = runDuel(20261226, 'sprint-v1', 'taktik-v2'); // seed + two registered version keys
const snap = snapshotAfter(log, 15);                     // decisions revealed 0..60
const json = exportDuelLog(log);                         // { format, app, logHash, log }
const back = importDuelLog(json);                        // { ok, hashMatches, resimulated, logHash }
hashDuelLog(log);                                        // 64-hex SHA-256 over canonical JSON
runRoundRobin();                                         // 6 league bots × 3 seeds = 45 duels
compareBotVersions(botVersionByKey('taktik-v1'), botVersionByKey('taktik-v2'),
                   [botVersionByKey('marge-v2')]);       // tallies + changedOrders[]
```

`runDuel` also accepts plain functions: `runDuel(7, fnA, fnB)` (a custom bot gets key
`custom:<fn.name>` and cannot be re-simulated from an imported log; its log is still
structurally and replay-verified).

### Scripted access (`window.__botarena`)

While the page runs: `__botarena.state` returns the current screen's state; `__botarena.handle`
exposes screen methods (`setCursor`, `play`, `pause`, `exportText`, `importText`,
`openOverlay`, `setVersions`, …); `__botarena.switchTab(name, params)` routes; `__botarena.api`
holds the engine functions. URL parameters drive deterministic screen states for screenshots:
`?shot=arena|replay|leaderboard|compare|developer&seed=…&a=…&b=…&step=…&x=…&y=…&opps=key1,key2`.
`?shot=…` also sets `window.__shotReady = true` after two frames.

---

## Repository layout

```
repo/
  main.ts               Node 22 entry: copies game/ + screenshots/, writes dossier.json
  serve.ts              tiny static server for local development (node serve.ts)
  vendor/makefun-game.ts make.fun's dossier builder (unchanged from the kit)
  shots.json            screenshot plan (query string behind each image)
  screenshots/          1-arena.jpg  2-replay.jpg  3-leaderboard.jpg  4-compare.jpg
  LICENSE               MIT
  README.md             this file
  game/
    index.html          the app shell (no inline styles, no network references)
    src/                pure engine modules + UI modules (see table above)
```

### Build the submission output

```bash
cd repo
MAKEFUN_OUTPUT_DIR=out node main.ts      # writes out/game, out/screenshots, out/dossier.json
```

`main.ts` uses only the Node 22 standard library, copies `game/` and `screenshots/` beside it,
and calls `buildDossier` from the vendored `vendor/makefun-game.ts`.

### Screenshots

All four are real, live captures of the app at 1280×720 (JPEG, each ≤ 256 KiB), produced by
opening the app on a loopback-only static server and screenshotting a headless Chromium
(Playwright, Microsoft Edge channel). `serve.ts` was separately booted in the playtest and
answered `/`, `/src/engine.js` (correct MIME types), 404 and traversal rejection.

| # | File | Screen | State |
| --- | --- | --- | --- |
| 1 | `screenshots/1-arena.jpg` | Arena (cover) | seed 20261226, Sprint v1.0 vs Taktik v2.0, order 12 of 30 |
| 2 | `screenshots/2-replay.jpg` | Replay | seed 20261226, same duel, order 9: 16 vs 16 tie → Seat A |
| 3 | `screenshots/3-leaderboard.jpg` | Leaderboard | 6 bots, seeds 101 / 202 / 303, 45 duels |
| 4 | `screenshots/4-compare.jpg` | Compare | Taktik v1.0 vs v2.0 vs Sprint v1.0, Marge v1.1, Zufall-fix v1.1 |

The seed and the short SHA-256 log hash are set in 50 px type on screens 1 and 2.

---

## Checks run during development

Node 22 (`node:test`-free plain assertions in `../checks/engine-test.mjs` — outside the repo):

- SHA-256 and canonical JSON match Node's `crypto` and the kit's vendored library.
- 30 orders per seed are within range and pure (`generateOrders(seed)` twice → identical).
- 36 pairs of built-in versions run twice → identical JSON, export and 64-hex hash.
- All 45 league duels satisfy the rulebook invariants (validity, capacity reset each playing,
  lowest valid bid, tie → Seat A, score arithmetic, totals).
- Invalid bids (below cost, above ceiling, non-integer, no capacity) never win; no valid bid →
  unclaimed.
- Export → import round-trips; a tampered bid or seed is rejected; `snapshotAfter` 0..60 is
  monotonic; same bot in both seats always draws.
- Browser smoke (66 assertions) and a deeper playtest (49 assertions) run the real app in a
  headless Chromium (Edge channel) via Playwright over a loopback-only server: full playback to
  decision 60, draws, every replay jump / explanation, export download, tamper rejection,
  cross-duel import, leaderboard, compare and the developer verifier — zero network requests,
  zero console errors.

## License

MIT — see [LICENSE](LICENSE). Original work; no third-party runtime libraries. The vendored
`vendor/makefun-game.ts` is make.fun's own dossier builder from the competition starter kit.