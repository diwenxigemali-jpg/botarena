// BotArena — built-in bots and their versions.
//
// THE BOT INTERFACE
// A bot is a pure deterministic function (state) => number | null.
//   state = { seed, leg, seat, orderIndex, orderNumber, ordersLeft,
//             size, ceiling, cost, minBid, maxBid, capacity, myScore, myWins }
// It sees the order's size and price ceiling, its own remaining capacity (and its own totals),
// and nothing about the opponent. It returns one whole-number bid, or null to pass.
// A bid is valid only when it is above cost (3 × size), not above ceiling and capacity >= size;
// the engine checks every bid, so a bot that returns anything else simply loses that order.
//
// All built-in bots are deterministic: same state -> same bid, every time.

import { hash32, unitFloat } from './prng.js';

const canBid = (state) => state.capacity >= state.size && state.minBid <= state.ceiling;
const roomOf = (state) => state.ceiling - state.cost;
const clampBid = (state, raw) => Math.min(state.ceiling, Math.max(state.minBid, raw));

// ------------------------------------------------------------------ Sprint: bids low to win volume
/** Sprint v1.0 "Full throttle": always bids cost + 1 on every order it can carry. */
export function botSprintV1(state) {
  if (!canBid(state)) return null;
  return state.minBid;
}

/** Sprint v1.1 "Brake": cost + 1 too, but saves its last 4 units for orders with room >= 6. */
export function botSprintV2(state) {
  if (!canBid(state)) return null;
  const capacityAfter = state.capacity - state.size;
  if (capacityAfter < 4 && roomOf(state) < 6) return null;
  return state.minBid;
}

// ------------------------------------------------------------------ Marge: bids for margin
function margeBid(state, ratioPercent, minRoom) {
  if (!canBid(state)) return null;
  const room = roomOf(state);
  if (room < minRoom) return null;
  const ask = Math.max(1, Math.ceil((room * ratioPercent) / 100));
  return clampBid(state, state.cost + ask);
}
/** Marge v1.0 "Sixty": asks for 60% of the order's headroom, passes when room < 2. */
export function botMargeV1(state) {
  return margeBid(state, 60, 2);
}
/** Marge v1.1 "Eighty": asks for 80% of the headroom, passes when room < 3. */
export function botMargeV2(state) {
  return margeBid(state, 80, 3);
}

// ------------------------------------------------------------------ Taktik: adapts to capacity vs orders left
/** Taktik v1.0 "Threshold": fixed capacity bands (>=14 buy, >=7 share, else cherry-pick). */
export function botTaktikV1(state) {
  if (!canBid(state)) return null;
  const room = roomOf(state);
  if (state.capacity >= 14) return state.minBid;
  if (state.capacity >= 7) return clampBid(state, state.cost + Math.max(1, Math.ceil(room * 0.5)));
  if (room >= 10) return clampBid(state, state.cost + Math.max(1, Math.ceil(room * 0.35)));
  return null;
}

/** Taktik v2.0 "Scarcity-aware": coverage = affordable slots left ÷ orders left drives the bid. */
export function botTaktikV2(state) {
  if (!canBid(state)) return null;
  const room = roomOf(state);
  if (room <= 0) return null;
  const slotsLeft = state.capacity / 2.65; // 2.65 is the generator's mean order size
  const coverage = slotsLeft / Math.max(1, state.ordersLeft);
  if (coverage >= 0.33) {
    // Capacity to spare: buy volume at the lowest legal bid.
    const pad = room >= 6 ? 0 : 1;
    return clampBid(state, state.minBid + pad);
  }
  if (coverage >= 0.22) {
    // Balanced: take a fair share of the margin on every order.
    return clampBid(state, state.cost + Math.max(1, Math.ceil(room * 0.4)));
  }
  // Conserving: only orders that are rich per capacity unit, bid tightly to win them.
  if (room / state.size >= 2.5 || room >= 9) {
    return clampBid(state, state.cost + Math.max(1, Math.ceil(room * 0.3)));
  }
  return null;
}

// ------------------------------------------------------------------ Zufall-fix: seeded pseudo-random
function zufallDraw(state) {
  const seatCode = state.seat === 'A' ? 1 : 2;
  return hash32(state.seed >>> 0, state.orderIndex + 1, state.leg * 16 + seatCode);
}
/** Zufall-fix v1.0 "Uniform": 25% pass, otherwise a uniform random valid bid derived from the seed. */
export function botZufallV1(state) {
  if (!canBid(state)) return null;
  const draw = zufallDraw(state);
  if ((draw & 0xff) < 64) return null;
  const span = state.ceiling - state.minBid + 1;
  const pick = hash32((state.seed ^ 0x5bd1e991) >>> 0, state.orderIndex + 101, state.leg * 16 + (state.seat === 'A' ? 1 : 2));
  return state.minBid + (pick % span);
}
/** Zufall-fix v1.1 "Low-skew": 12% pass and a square-root skew toward cheap bids. */
export function botZufallV2(state) {
  if (!canBid(state)) return null;
  const draw = zufallDraw(state);
  if ((draw & 0xff) < 30) return null;
  const span = state.ceiling - state.minBid + 1;
  const pick = hash32((state.seed ^ 0x5bd1e991) >>> 0, state.orderIndex + 101, state.leg * 16 + (state.seat === 'A' ? 1 : 2));
  const skewed = Math.floor(Math.sqrt(unitFloat(pick)) * span);
  return Math.min(state.ceiling, state.minBid + skewed);
}

// ------------------------------------------------------------------ Sniper: patient value hunter
/** Sniper v1.0 "Value cut": only orders with room >= 6 and ceiling >= 1.7 × cost; bids cost + 2. */
export function botSniperV1(state) {
  if (!canBid(state)) return null;
  const room = roomOf(state);
  if (room < 6) return null;
  if (state.ceiling * 10 < state.cost * 17) return null;
  return clampBid(state, state.cost + 2);
}
/** Sniper v1.1 "Deep value": needs room >= 5 and room per unit >= 2.0 (room >= 9 when low on tank); bids cost + 1. */
export function botSniperV2(state) {
  if (!canBid(state)) return null;
  const room = roomOf(state);
  const minRoom = state.capacity < 8 ? 9 : 5;
  if (room < minRoom) return null;
  if (room / state.size < 2.0) return null;
  return state.minBid;
}

// ------------------------------------------------------------------ Anchor: premium pricing
/** Anchor v1.0 "Ceiling minus one": bids ceiling − 1 on orders with room >= 6, else passes. */
export function botAnchorV1(state) {
  if (!canBid(state)) return null;
  if (roomOf(state) < 6) return null;
  return clampBid(state, state.ceiling - 1);
}

// ------------------------------------------------------------------ Registry
// Each entry is one selectable bot version. The arena and leaderboard use BUILTIN_BOTS
// (the latest version of each bot); the comparison screen can pick any two versions.
export const BOT_VERSIONS = Object.freeze([
  { key: 'sprint-v1', botId: 'sprint', name: 'Sprint', version: '1.0', codename: 'Full throttle',
    summary: 'Bids cost + 1 on every order it can carry: lowest legal bid, maximum volume.',
    fn: botSprintV1 },
  { key: 'sprint-v2', botId: 'sprint', name: 'Sprint', version: '1.1', codename: 'Brake',
    summary: 'Cost + 1 too, but saves the last 4 capacity units for orders with room ≥ 6.',
    fn: botSprintV2 },
  { key: 'marge-v1', botId: 'marge', name: 'Marge', version: '1.0', codename: 'Sixty',
    summary: 'Asks 60% of the order headroom as margin; passes when room < 2.',
    fn: botMargeV1 },
  { key: 'marge-v2', botId: 'marge', name: 'Marge', version: '1.1', codename: 'Eighty',
    summary: 'Asks 80% of the headroom as margin; passes when room < 3.',
    fn: botMargeV2 },
  { key: 'taktik-v1', botId: 'taktik', name: 'Taktik', version: '1.0', codename: 'Threshold',
    summary: 'Fixed capacity bands: ≥14 units buy at cost + 1, ≥7 share margin, below that cherry-pick.',
    fn: botTaktikV1 },
  { key: 'taktik-v2', botId: 'taktik', name: 'Taktik', version: '2.0', codename: 'Scarcity-aware',
    summary: 'Coverage (affordable slots vs orders left) picks volume, balanced or conserving bids.',
    fn: botTaktikV2 },
  { key: 'zufall-v1', botId: 'zufall', name: 'Zufall-fix', version: '1.0', codename: 'Uniform',
    summary: 'Seeded pseudo-random: 25% pass, else a uniform valid bid derived from seed + order + seat.',
    fn: botZufallV1 },
  { key: 'zufall-v2', botId: 'zufall', name: 'Zufall-fix', version: '1.1', codename: 'Low-skew',
    summary: 'Seeded pseudo-random: 12% pass, bids skewed toward the low end.',
    fn: botZufallV2 },
  { key: 'sniper-v1', botId: 'sniper', name: 'Sniper', version: '1.0', codename: 'Value cut',
    summary: 'Only orders with room ≥ 6 and ceiling ≥ 1.7 × cost; bids cost + 2.',
    fn: botSniperV1 },
  { key: 'sniper-v2', botId: 'sniper', name: 'Sniper', version: '1.1', codename: 'Deep value',
    summary: 'Needs room ≥ 5 and room per unit ≥ 2.0 (room ≥ 9 when low on tank); bids cost + 1 to win the rich ones.',
    fn: botSniperV2 },
  { key: 'anchor-v1', botId: 'anchor', name: 'Anchor', version: '1.0', codename: 'Ceiling minus one',
    summary: 'Premium pricing: bids ceiling − 1 on orders with room ≥ 6, passes otherwise.',
    fn: botAnchorV1 },
]);

const LATEST_KEY = Object.freeze({
  sprint: 'sprint-v1', marge: 'marge-v2', taktik: 'taktik-v2',
  zufall: 'zufall-v2', sniper: 'sniper-v2', anchor: 'anchor-v1',
});

export const BUILTIN_BOTS = Object.freeze(
  ['sprint', 'marge', 'taktik', 'zufall', 'sniper', 'anchor'].map((id) => BOT_VERSIONS.find((v) => v.key === LATEST_KEY[id])),
);

/** Look up one bot version by its stable key (for example 'taktik-v2'). */
export function botVersionByKey(key) {
  return BOT_VERSIONS.find((v) => v.key === key) || null;
}

/** Look up the latest (arena / leaderboard) version of a built-in bot. */
export function builtinBotById(botId) {
  return BUILTIN_BOTS.find((b) => b.botId === botId) || null;
}

/** What a duel log stores about a bot: stable identity, no function. */
export function botDescriptor(spec) {
  return { key: spec.key, botId: spec.botId, name: spec.name, version: spec.version };
}

/** Accept a bare function, a module-like { bid(state) } object, or a registered bot spec. */
export function botFunction(spec) {
  if (typeof spec === 'function') return spec;
  if (spec && typeof spec.bid === 'function') return (state) => spec.bid(state);
  if (spec && typeof spec.fn === 'function') return spec.fn;
  throw new TypeError('BotArena: a bot must be a function (state) => bid | null');
}