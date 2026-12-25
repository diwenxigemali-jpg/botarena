// BotArena — duel-log hashing, JSON export and JSON import with verification.
// The duel-log hash is SHA-256 over the canonical JSON of the log, so the same seed and the
// same two bots always produce the same digest. An exported file is an envelope carrying
// that hash; importing checks the structure, checks the hash, and (when both bots are
// registered versions) re-simulates the duel from the seed to prove the log is authentic.

import { APP, RULES } from './config.js';
import { canonicalJson, sha256Hex } from './sha256.js';
import { botVersionByKey } from './bots.js';
import { runDuel } from './engine.js';

/** Canonical JSON text of a duel log (sorted keys, no spaces). */
export function canonicalLogText(log) {
  return canonicalJson(log);
}

/** Full 64-hex SHA-256 hash of a duel log. */
export function hashDuelLog(log) {
  return sha256Hex(canonicalJson(log));
}

/** Short display form of a hash: first `length` hex digits. */
export function shortHash(hash, length = 16) {
  return hash.slice(0, length);
}

/** Serialize a finished duel log to the downloadable export envelope (pretty JSON). */
export function exportDuelLog(log) {
  const envelope = {
    format: APP.exportFormat,
    app: APP.name + ' ' + APP.version,
    logHash: hashDuelLog(log),
    log,
  };
  return JSON.stringify(envelope, null, 2) + '\n';
}

// ---------------------------------------------------------------- import validation

const isInt = (v) => typeof v === 'number' && Number.isInteger(v);

/** Structural check of a log: shapes, ranges and the rulebook's constants. */
export function validateLogStructure(log) {
  const fail = (msg) => ({ ok: false, error: msg });
  if (!log || typeof log !== 'object') return fail('not a JSON object');
  if (log.format !== APP.logFormat) return fail('format is not ' + APP.logFormat);
  if (!isInt(log.seed) || log.seed < 0 || log.seed > 0xffffffff) return fail('seed is not a 32-bit unsigned integer');
  if (!log.bots || !log.bots.X || !log.bots.Y) return fail('bots.X / bots.Y missing');
  for (const slot of ['X', 'Y']) {
    const b = log.bots[slot];
    if (typeof b.key !== 'string' || typeof b.name !== 'string' || typeof b.version !== 'string') return fail('bots.' + slot + ' needs key, name and version');
  }
  if (!Array.isArray(log.orders) || log.orders.length !== RULES.ordersPerDuel) return fail('orders must hold exactly ' + RULES.ordersPerDuel + ' entries');
  for (let i = 0; i < log.orders.length; i++) {
    const o = log.orders[i];
    if (!o || !isInt(o.size) || o.size < RULES.minOrderSize || o.size > RULES.maxOrderSize) return fail('orders[' + i + '].size out of range');
    if (!isInt(o.ceiling) || o.ceiling < RULES.minCeiling || o.ceiling > RULES.maxCeiling) return fail('orders[' + i + '].ceiling out of range');
    if (o.cost !== o.size * RULES.costPerUnit) return fail('orders[' + i + '].cost must be size × ' + RULES.costPerUnit);
    if (o.minBid !== o.cost + 1) return fail('orders[' + i + '].minBid must be cost + 1');
  }
  if (!Array.isArray(log.legs) || log.legs.length !== RULES.playings) return fail('legs must hold exactly ' + RULES.playings + ' playings');
  for (let li = 0; li < log.legs.length; li++) {
    const leg = log.legs[li];
    if (!leg || leg.leg !== li + 1) return fail('legs[' + li + '].leg must be ' + (li + 1));
    if (!leg.seats || leg.seats.A === leg.seats.B || !['X', 'Y'].includes(leg.seats.A) || !['X', 'Y'].includes(leg.seats.B)) return fail('legs[' + li + '].seats must assign X and Y to Seats A and B');
    if (!Array.isArray(leg.orders) || leg.orders.length !== RULES.ordersPerDuel) return fail('legs[' + li + '].orders must hold exactly ' + RULES.ordersPerDuel + ' outcomes');
    for (let oi = 0; oi < leg.orders.length; oi++) {
      const oc = leg.orders[oi];
      const ord = log.orders[oi];
      if (!oc || oc.number !== oi + 1) return fail('legs[' + li + '].orders[' + oi + '].number mismatch');
      if (oc.size !== ord.size || oc.ceiling !== ord.ceiling || oc.cost !== ord.cost) return fail('legs[' + li + '].orders[' + oi + '] does not match the order sequence');
      if (!oc.bids || !oc.bids.A || !oc.bids.B) return fail('legs[' + li + '].orders[' + oi + '].bids missing');
      for (const seat of ['A', 'B']) {
        const b = oc.bids[seat];
        if (b.slot !== leg.seats[seat]) return fail('legs[' + li + '].orders[' + oi + '].bids.' + seat + '.slot mismatch');
        if (typeof b.valid !== 'boolean' || typeof b.note !== 'string') return fail('legs[' + li + '].orders[' + oi + '].bids.' + seat + ' malformed');
        if (b.bid !== null && !isInt(b.bid)) return fail('legs[' + li + '].orders[' + oi + '].bids.' + seat + '.bid must be an integer or null');
      }
    }
  }
  return { ok: true, error: null };
}

/**
 * Replay-verify a stored log without the bots: every order's bids are re-judged against the
 * rulebook and capacities / scores are re-accumulated. Catches tampered or corrupt logs.
 */
export function verifyLogReplay(log) {
  const fail = (msg) => ({ ok: false, error: msg });
  for (let li = 0; li < log.legs.length; li++) {
    const leg = log.legs[li];
    let cap = { A: RULES.startCapacity, B: RULES.startCapacity };
    let score = { A: 0, B: 0 };
    for (let oi = 0; oi < leg.orders.length; oi++) {
      const oc = leg.orders[oi];
      const order = log.orders[oi];
      const where = 'leg ' + (li + 1) + ' order ' + (oi + 1);
      if (oc.capBefore.A !== cap.A || oc.capBefore.B !== cap.B) return fail(where + ': capBefore does not continue from the previous order');
      const checked = {};
      for (const seat of ['A', 'B']) {
        const b = oc.bids[seat];
        const expectValid = b.bid !== null && b.bid > order.cost && b.bid <= order.ceiling && cap[seat] >= order.size;
        if (b.valid !== expectValid) return fail(where + ': bids.' + seat + '.valid contradicts the rulebook');
      }
      if (oc.bids.A.valid && oc.bids.B.valid) {
        const expected = oc.bids.A.bid === oc.bids.B.bid ? RULES.tiePrioritySeat : (oc.bids.A.bid < oc.bids.B.bid ? 'A' : 'B');
        if (oc.winnerSeat !== expected) return fail(where + ': winnerSeat contradicts lowest-valid-bid / tie priority');
      } else if (oc.bids.A.valid) {
        if (oc.winnerSeat !== 'A') return fail(where + ': winnerSeat should be A (only valid bid)');
      } else if (oc.bids.B.valid) {
        if (oc.winnerSeat !== 'B') return fail(where + ': winnerSeat should be B (only valid bid)');
      } else if (oc.winnerSeat !== null) {
        return fail(where + ': winnerSeat should be null when no bid is valid');
      }
      if (oc.winnerSeat) {
        const price = oc.bids[oc.winnerSeat].bid;
        if (oc.price !== price || oc.margin !== price - order.cost) return fail(where + ': price / margin do not match the winning bid');
        if (oc.winnerSlot !== leg.seats[oc.winnerSeat]) return fail(where + ': winnerSlot does not match winnerSeat');
        cap[oc.winnerSeat] -= order.size;
        score[oc.winnerSeat] += oc.margin;
      } else if (oc.price !== null || oc.margin !== null || oc.winnerSlot !== null) {
        return fail(where + ': unclaimed order must have null price, margin and winnerSlot');
      }
      if (oc.capAfter.A !== cap.A || oc.capAfter.B !== cap.B) return fail(where + ': capAfter does not match the spent capacity');
      if (oc.scoreAfter.A !== score.A || oc.scoreAfter.B !== score.B) return fail(where + ': scoreAfter does not match the accumulated margin');
      checked.ok = true;
    }
    if (leg.totals.A !== score.A || leg.totals.B !== score.B) return fail('leg ' + (li + 1) + ': totals do not match the final order scores');
  }
  return { ok: true, error: null };
}

/**
 * Parse and verify an exported duel-log JSON file (or a bare log).
 * Returns { ok, log, logHash, hashMatches, resimulated, error }.
 *   hashMatches   the envelope's logHash equals SHA-256 of the canonical log
 *   resimulated   true/false when both bots are registered versions and the duel was re-run
 *                 from the seed (byte-identical log), null when a custom bot cannot be re-run
 */
export function importDuelLog(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    return { ok: false, error: 'Not valid JSON: ' + (err && err.message ? err.message : err) };
  }
  let log;
  let claimedHash = null;
  if (parsed && parsed.format === APP.exportFormat) {
    log = parsed.log;
    claimedHash = typeof parsed.logHash === 'string' ? parsed.logHash : null;
  } else if (parsed && parsed.format === APP.logFormat) {
    log = parsed;
  } else {
    return { ok: false, error: 'Unrecognised format: expected ' + APP.exportFormat + ' or ' + APP.logFormat };
  }
  const structure = validateLogStructure(log);
  if (!structure.ok) return { ok: false, error: 'Structure: ' + structure.error };
  const replay = verifyLogReplay(log);
  if (!replay.ok) return { ok: false, error: 'Replay check: ' + replay.error };
  const logHash = hashDuelLog(log);
  const hashMatches = claimedHash === null ? true : claimedHash === logHash;
  if (!hashMatches) return { ok: false, error: 'Hash mismatch: the envelope says ' + claimedHash + ' but the log hashes to ' + logHash, log, logHash };
  let resimulated = null;
  const bx = botVersionByKey(log.bots.X.key);
  const by = botVersionByKey(log.bots.Y.key);
  if (bx && by) {
    const fresh = runDuel(log.seed, bx, by);
    resimulated = canonicalJson(fresh) === canonicalJson(log);
  }
  return { ok: true, log, logHash, hashMatches, resimulated, error: null };
}