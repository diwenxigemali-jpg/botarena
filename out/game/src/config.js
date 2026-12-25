// BotArena — duel rules and app-wide configuration.
// Every number the sealed-bid rules name lives here once, so the engine, the UI and the log
// can never drift apart.

export const APP = {
  name: 'BotArena',
  tagline: 'Sealed-bid delivery league',
  version: '1.0.0',
  engine: 'botarena-engine/1.0.0',
  logFormat: 'botarena/duel-log/v1',
  exportFormat: 'botarena/duel-export/v1',
};

export const RULES = Object.freeze({
  ordersPerDuel: 30,       // every duel sequence is exactly 30 delivery orders
  minOrderSize: 1,         // capacity units per order, lower bound
  maxOrderSize: 5,         // capacity units per order, upper bound
  minCeiling: 8,           // lowest price ceiling an order may carry
  maxCeiling: 28,          // highest price ceiling an order may carry
  startCapacity: 24,       // capacity units each bot starts every playing with
  costPerUnit: 3,          // the winner's cost: 3 points per capacity unit of the order
  tiePrioritySeat: 'A',    // fixed seat priority on equal valid bids (Seat A wins ties)
  playings: 2,             // every order sequence is played twice, seats swapped
  lowestValidBidWins: true,
});

// The two contestants of a duel are named X and Y (X = the first bot picked, Y = the second).
// In playing 1 X sits in Seat A (the tie-priority seat); in playing 2 the seats are swapped.
export const DUEL_SLOTS = Object.freeze(['X', 'Y']);

// Which duel slot sits in which seat in each playing (seat -> slot).
// Playing 1: X sits in Seat A (the tie-priority seat). Playing 2: the seats are swapped.
export const SEAT_OF = Object.freeze({
  1: Object.freeze({ A: 'X', B: 'Y' }),
  2: Object.freeze({ A: 'Y', B: 'X' }),
});

export const LEAGUE_SEEDS = Object.freeze([101, 202, 303]);
export const COMPARE_SEEDS = Object.freeze([101, 202, 303]);

export const DEFAULT_ARENA_SEED = 20261226;
export const DEFAULT_LEAGUE_SEED = LEAGUE_SEEDS[0];

export const PLAYBACK_SPEEDS = Object.freeze([1, 2, 4]);

// One-line summary of the rulebook shown in the masthead / developer page.
export const RULE_SUMMARY = Object.freeze([
  '30 orders · size 1–5 units · ceiling 8–28 pts',
  '24 capacity units · cost 3 pts per unit',
  'Valid bid: above cost, ≤ ceiling, enough capacity',
  'Lowest valid bid wins · ties go to Seat A',
  'Winner earns bid − cost · no valid bid → unclaimed',
  'Played twice with seats swapped · higher total wins',
]);