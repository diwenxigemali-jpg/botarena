// BotArena — the sealed-bid duel engine.
// runDuel(seed, botX, botY) plays the 30-order sequence twice (seats swapped each playing)
// and returns the full duel log: every bid, validity check, winner, capacity, score and the
// plain-language reason for each order. Pure and deterministic: same seed + same bots ->
// the same log, byte for byte.

import { APP, RULES, SEAT_OF } from './config.js';
import { generateOrders } from './orders.js';
import { botDescriptor, botFunction, botVersionByKey } from './bots.js';

// ---------------------------------------------------------------- bids and orders

/** Validate one bid against the rulebook. Returns { bid, valid, note, noteText }. */
export function validateBid(rawBid, order, capacity) {
  if (rawBid === null || rawBid === undefined) {
    return { bid: null, valid: false, note: 'pass', noteText: 'passed' };
  }
  if (typeof rawBid !== 'number' || !Number.isInteger(rawBid)) {
    const shown = typeof rawBid === 'number' ? String(rawBid) : typeof rawBid;
    return { bid: null, valid: false, note: 'not-integer', noteText: 'bid ' + shown + ' is not a whole number' };
  }
  if (capacity < order.size) {
    return { bid: rawBid, valid: false, note: 'no-capacity', noteText: 'bid ' + rawBid + ' invalid: capacity ' + capacity + ' < size ' + order.size };
  }
  if (rawBid <= order.cost) {
    return { bid: rawBid, valid: false, note: 'below-cost', noteText: 'bid ' + rawBid + ' is not above cost ' + order.cost };
  }
  if (rawBid > order.ceiling) {
    return { bid: rawBid, valid: false, note: 'above-ceiling', noteText: 'bid ' + rawBid + ' is above ceiling ' + order.ceiling };
  }
  return { bid: rawBid, valid: true, note: 'valid', noteText: 'bid ' + rawBid + ' valid (' + order.cost + ' < ' + rawBid + ' ≤ ' + order.ceiling + ')' };
}

/** Lowest valid bid wins; on equal valid bids the fixed seat priority (Seat A) decides. */
export function resolveOrder(order, evalA, evalB) {
  if (evalA.valid && evalB.valid) {
    if (evalA.bid === evalB.bid) {
      return { winnerSeat: RULES.tiePrioritySeat, price: evalA.bid, margin: evalA.bid - order.cost, reason: 'tie-priority' };
    }
    const winnerSeat = evalA.bid < evalB.bid ? 'A' : 'B';
    const price = winnerSeat === 'A' ? evalA.bid : evalB.bid;
    return { winnerSeat, price, margin: price - order.cost, reason: 'lower-bid' };
  }
  if (evalA.valid) return { winnerSeat: 'A', price: evalA.bid, margin: evalA.bid - order.cost, reason: 'only-valid' };
  if (evalB.valid) return { winnerSeat: 'B', price: evalB.bid, margin: evalB.bid - order.cost, reason: 'only-valid' };
  return { winnerSeat: null, price: null, margin: null, reason: 'no-valid' };
}

/** The visible state a bot receives: the order, its own capacity and its own totals only. */
export function makeVisibleState(seed, legNumber, seat, order, capacity, myScore, myWins) {
  return {
    seed,
    leg: legNumber,
    seat,
    opponentSeat: seat === 'A' ? 'B' : 'A',
    orderIndex: order.index,
    orderNumber: order.number,
    ordersLeft: RULES.ordersPerDuel - order.index,
    size: order.size,
    ceiling: order.ceiling,
    cost: order.cost,
    minBid: order.minBid,
    maxBid: order.ceiling,
    capacity,
    myScore,
    myWins,
  };
}

/** Ask one bot for its bid; a thrown error is recorded as an invalid pass, never silently ignored. */
function askBot(fn, state) {
  try {
    return { raw: fn(state), error: null };
  } catch (err) {
    return { raw: null, error: String(err && err.message ? err.message : err) };
  }
}

// ---------------------------------------------------------------- one playing of the sequence

function playSequence(seed, legNumber, orders, seatSlots, seatSpecs, seatFns) {
  const capacity = { A: RULES.startCapacity, B: RULES.startCapacity };
  const score = { A: 0, B: 0 };
  const wins = { A: 0, B: 0 };
  const outcomes = [];

  for (const order of orders) {
    const capBefore = { A: capacity.A, B: capacity.B };
    const evals = {};
    for (const seat of ['A', 'B']) {
      const state = makeVisibleState(seed, legNumber, seat, order, capacity[seat], score[seat], wins[seat]);
      const asked = askBot(seatFns[seat], state);
      const checked = asked.error === null
        ? validateBid(asked.raw, order, capacity[seat])
        : { bid: null, valid: false, note: 'error', noteText: 'bot error: ' + asked.error };
      evals[seat] = Object.assign({ slot: seatSlots[seat], key: seatSpecs[seat].key }, checked);
    }
    const verdict = resolveOrder(order, evals.A, evals.B);
    if (verdict.winnerSeat) {
      const seat = verdict.winnerSeat;
      capacity[seat] -= order.size;
      score[seat] += verdict.margin;
      wins[seat] += 1;
    }
    const nameA = seatSpecs.A.name;
    const nameB = seatSpecs.B.name;
    const nameOf = { A: nameA, B: nameB };
    let why;
    if (verdict.reason === 'lower-bid') {
      const loser = verdict.winnerSeat === 'A' ? 'B' : 'A';
      why = nameOf[verdict.winnerSeat] + ' (Seat ' + verdict.winnerSeat + ') wins: lower valid bid (' + verdict.price + ' < ' + evals[loser].bid + ')';
    } else if (verdict.reason === 'tie-priority') {
      why = nameOf[verdict.winnerSeat] + ' (Seat ' + verdict.winnerSeat + ') wins tie at ' + verdict.price + ': Seat A holds the fixed tie priority';
    } else if (verdict.reason === 'only-valid') {
      const loser = verdict.winnerSeat === 'A' ? 'B' : 'A';
      why = nameOf[verdict.winnerSeat] + ' (Seat ' + verdict.winnerSeat + ') wins: only valid bid (' + verdict.price + '); ' + nameOf[loser] + ' ' + evals[loser].noteText;
    } else {
      why = 'No valid bid: ' + nameA + ' ' + evals.A.noteText + '; ' + nameB + ' ' + evals.B.noteText + ' — order unclaimed';
    }
    if (verdict.winnerSeat) {
      why += ' · margin +' + verdict.margin + ' (' + verdict.price + ' − ' + order.cost + ') · capacity ' + capBefore[verdict.winnerSeat] + '→' + capacity[verdict.winnerSeat];
    } else {
      why += ' · nobody spends capacity or scores';
    }

    outcomes.push({
      number: order.number,
      index: order.index,
      size: order.size,
      ceiling: order.ceiling,
      cost: order.cost,
      minBid: order.minBid,
      capBefore,
      bids: {
        A: { slot: evals.A.slot, key: evals.A.key, bid: evals.A.bid, valid: evals.A.valid, note: evals.A.note },
        B: { slot: evals.B.slot, key: evals.B.key, bid: evals.B.bid, valid: evals.B.valid, note: evals.B.note },
      },
      winnerSeat: verdict.winnerSeat,
      winnerSlot: verdict.winnerSeat ? seatSlots[verdict.winnerSeat] : null,
      winnerKey: verdict.winnerSeat ? evals[verdict.winnerSeat].key : null,
      reason: verdict.reason,
      price: verdict.price,
      margin: verdict.margin,
      capAfter: { A: capacity.A, B: capacity.B },
      scoreAfter: { A: score.A, B: score.B },
      why,
    });
  }
  return {
    leg: legNumber,
    seats: { A: seatSlots.A, B: seatSlots.B },
    orders: outcomes,
    totals: { A: score.A, B: score.B },
  };
}

// ---------------------------------------------------------------- the duel

/** Resolve a bot argument: a registered version key, a bot spec, or a plain function. */
function resolveSpec(botOrKey, fallbackLabel) {
  if (typeof botOrKey === 'string') {
    const found = botVersionByKey(botOrKey);
    if (!found) throw new Error('Unknown bot version key: ' + botOrKey);
    return found;
  }
  if (botOrKey && typeof botOrKey === 'object' && typeof botOrKey.fn === 'function') return botOrKey;
  const fn = botFunction(botOrKey);
  return { key: 'custom:' + (fallbackLabel || fn.name || 'bot'), botId: 'custom', name: fn.name || fallbackLabel || 'Custom bot', version: 'custom', codename: 'custom', summary: '', fn };
}

/** Play a full duel: 30 orders, two playings with the seats swapped, each starting at 24 units. */
export function runDuel(seed, botXInput, botYInput) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new Error('Seed must be an integer between 0 and 4294967295');
  }
  const botX = resolveSpec(botXInput, 'Bot X');
  const botY = resolveSpec(botYInput, 'Bot Y');
  const orders = generateOrders(seed);
  const specs = { X: botX, Y: botY };
  const fns = { X: botFunction(botX.fn), Y: botFunction(botY.fn) };

  const legs = [];
  for (let legNumber = 1; legNumber <= RULES.playings; legNumber++) {
    const seatSlots = SEAT_OF[legNumber];
    const seatSpecs = { A: specs[seatSlots.A], B: specs[seatSlots.B] };
    const seatFns = { A: fns[seatSlots.A], B: fns[seatSlots.B] };
    legs.push(playSequence(seed, legNumber, orders, seatSlots, seatSpecs, seatFns));
  }

  const leg1BySlot = seatsToSlots(legs[0], legs[0].totals);
  const leg2BySlot = seatsToSlots(legs[1], legs[1].totals);
  const totals = { X: leg1BySlot.X + leg2BySlot.X, Y: leg1BySlot.Y + leg2BySlot.Y };
  const winnerSlot = totals.X > totals.Y ? 'X' : totals.Y > totals.X ? 'Y' : 'draw';
  const result = winnerSlot === 'draw'
    ? 'Draw ' + totals.X + '–' + totals.Y
    : specs[winnerSlot].name + ' wins ' + Math.max(totals.X, totals.Y) + '–' + Math.min(totals.X, totals.Y);

  return {
    format: APP.logFormat,
    engine: APP.engine,
    rules: {
      ordersPerDuel: RULES.ordersPerDuel,
      minOrderSize: RULES.minOrderSize,
      maxOrderSize: RULES.maxOrderSize,
      minCeiling: RULES.minCeiling,
      maxCeiling: RULES.maxCeiling,
      startCapacity: RULES.startCapacity,
      costPerUnit: RULES.costPerUnit,
      tiePrioritySeat: RULES.tiePrioritySeat,
      playings: RULES.playings,
      lowestValidBidWins: RULES.lowestValidBidWins,
    },
    seed,
    bots: { X: botDescriptor(botX), Y: botDescriptor(botY) },
    orders: orders.map((o) => ({ number: o.number, size: o.size, ceiling: o.ceiling, cost: o.cost, minBid: o.minBid, feasible: o.feasible })),
    legs,
    totals,
    winnerSlot,
    result,
  };
}

// ---------------------------------------------------------------- stepping helpers (Arena / Replay)

/** Total decisions in a duel: 30 orders × 2 playings = 60. */
export const TOTAL_STEPS = RULES.ordersPerDuel * RULES.playings;

/** Which leg and order a 0-based decision index belongs to. */
export function decisionRef(decisionIndex) {
  return {
    legIndex: decisionIndex < RULES.ordersPerDuel ? 0 : 1,
    orderIndex: decisionIndex % RULES.ordersPerDuel,
  };
}

/** Value by seat -> value by duel slot ('X' / 'Y') for one leg. */
export function seatsToSlots(leg, bySeat) {
  const out = {};
  out[leg.seats.A] = bySeat.A;
  out[leg.seats.B] = bySeat.B;
  return out;
}

/**
 * Snapshot after `cursor` revealed decisions (0..60). The highlighted order is cursor - 1
 * (or order 1 of leg 1 when cursor is 0). Running totals, scores and capacity are mapped
 * to the duel's X / Y slots.
 */
export function snapshotAfter(log, cursor) {
  const k = Math.max(0, Math.min(TOTAL_STEPS, cursor));
  const finished = k >= TOTAL_STEPS;
  const legIndex = k === 0 ? 0 : Math.min(1, Math.floor((k - 1) / RULES.ordersPerDuel));
  const orderIndex = k === 0 ? 0 : (k - 1) % RULES.ordersPerDuel;
  const leg = log.legs[legIndex];
  const lastOutcome = k === 0 ? null : leg.orders[orderIndex];

  let totals = { X: 0, Y: 0 };
  if (legIndex === 1) {
    totals = seatsToSlots(log.legs[0], log.legs[0].totals);
  }
  let legScores = { X: 0, Y: 0 };
  let capacity = { X: RULES.startCapacity, Y: RULES.startCapacity };
  if (lastOutcome) {
    legScores = seatsToSlots(leg, lastOutcome.scoreAfter);
    capacity = seatsToSlots(leg, lastOutcome.capAfter);
    totals = { X: totals.X + legScores.X, Y: totals.Y + legScores.Y };
  }
  return {
    cursor: k,
    finished,
    legIndex,
    legNumber: leg.leg,
    orderIndex,
    orderNumber: orderIndex + 1,
    seats: leg.seats,
    lastOutcome,
    legScores,
    totals,
    capacity,
  };
}

/** Final state of one leg from its stored totals (seat -> slot). */
export function legFinalTotals(log, legIndex) {
  return seatsToSlots(log.legs[legIndex], log.legs[legIndex].totals);
}