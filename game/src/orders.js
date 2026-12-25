// BotArena — delivery order generator.
// A duel's 30 orders are a pure function of the seed: same seed -> same sizes and ceilings,
// in the same order, on every machine.

import { RULES } from './config.js';
import { createRng, randomInt } from './prng.js';

// Cumulative size weights out of 100: small orders are a little more common than big ones.
// Average size is about 2.6 units, so 30 orders demand far more than the 24 units each bot has.
const SIZE_WEIGHTS = [[1, 22], [2, 28], [3, 24], [4, 16], [5, 10]];

/** Pick an order size in 1..5 from the weighted table. */
function pickSize(rng) {
  const roll = randomInt(rng, 100);
  let acc = 0;
  for (const [size, weight] of SIZE_WEIGHTS) {
    acc += weight;
    if (roll < acc) return size;
  }
  return RULES.maxOrderSize;
}

/** Describe one order: size, ceiling, and the derived cost / minimum valid bid. */
export function describeOrder(index, size, ceiling) {
  const cost = size * RULES.costPerUnit;
  const minBid = cost + 1;
  return {
    index,
    number: index + 1,
    size,
    ceiling,
    cost,
    minBid,
    feasible: minBid <= ceiling,
  };
}

/**
 * Generate the 30 orders of a duel from its seed.
 * Ceiling is derived from the order's cost times a factor in 0.85..1.85, clamped to 8..28, so
 * most orders are profitable but a large order with a low ceiling can leave no valid bid at all
 * (its ceiling is not above cost, i.e. below cost + 1).
 */
export function generateOrders(seed) {
  const rng = createRng((seed >>> 0) ^ 0x45d9f3b);
  const orders = [];
  for (let i = 0; i < RULES.ordersPerDuel; i++) {
    const size = pickSize(rng);
    const cost = size * RULES.costPerUnit;
    const factorPercent = 85 + randomInt(rng, 101); // 85..185
    let ceiling = Math.round((cost * factorPercent) / 100);
    if (ceiling < RULES.minCeiling) ceiling = RULES.minCeiling;
    if (ceiling > RULES.maxCeiling) ceiling = RULES.maxCeiling;
    orders.push(describeOrder(i, size, ceiling));
  }
  return orders;
}