// BotArena — version comparison.
// Runs bot version X and version Y against the same three opponents on the same seeds,
// reports each version's record, average score and margin, and lists every order whose
// result changed between the two runs (the versioned bot's bid or the order's winner).

import { COMPARE_SEEDS } from './config.js';
import { runDuel } from './engine.js';

function emptyTally() {
  return { duels: 0, wins: 0, draws: 0, losses: 0, scoreFor: 0, scoreAgainst: 0 };
}

function tallyDuel(tally, ownScore, oppScore, winnerSlot) {
  tally.duels += 1;
  tally.scoreFor += ownScore;
  tally.scoreAgainst += oppScore;
  if (winnerSlot === 'draw') tally.draws += 1;
  else if (winnerSlot === 'X') tally.wins += 1;
  else tally.losses += 1;
}

function finishTally(tally) {
  return {
    ...tally,
    avgScore: tally.duels ? tally.scoreFor / tally.duels : 0,
    avgMargin: tally.duels ? (tally.scoreFor - tally.scoreAgainst) / tally.duels : 0,
  };
}

/** What one duel slot ('X' = the versioned bot, 'Y' = the opponent) did on one order outcome. */
function slotSide(outcome, slot) {
  const seat = outcome.bids.A.slot === slot ? 'A' : 'B';
  const otherSeat = seat === 'A' ? 'B' : 'A';
  const mine = outcome.bids[seat];
  const theirs = outcome.bids[otherSeat];
  const won = outcome.winnerSlot === slot;
  return {
    seat,
    bid: mine.bid,
    valid: mine.valid,
    note: mine.note,
    won,
    margin: won ? outcome.margin : 0,
    oppSeat: otherSeat,
    oppBid: theirs.bid,
    oppValid: theirs.valid,
    oppNote: theirs.note,
    oppWon: outcome.winnerSlot === (slot === 'X' ? 'Y' : 'X'),
    winnerSlot: outcome.winnerSlot,
    winnerSeat: outcome.winnerSeat,
    reason: outcome.reason,
    price: outcome.price,
    why: outcome.why,
  };
}

/**
 * Compare versionX and versionY against the same opponents on the same seeds.
 * Returns { versionX, versionY, seeds, opponents, perOpponent, totalsX, totalsY,
 *           changedOrders, changedCount, duelCount }.
 */
export function compareBotVersions(versionX, versionY, opponents, seeds = COMPARE_SEEDS) {
  const perOpponent = [];
  const changedOrders = [];
  const totalsX = emptyTally();
  const totalsY = emptyTally();

  for (const opp of opponents) {
    const row = {
      opponentKey: opp.key,
      opponentName: opp.name + ' v' + opp.version,
      opponentBotId: opp.botId,
      x: emptyTally(),
      y: emptyTally(),
    };
    for (const seed of seeds) {
      const duelX = runDuel(seed, versionX, opp); // X = versioned bot, Y = opponent
      const duelY = runDuel(seed, versionY, opp);
      tallyDuel(row.x, duelX.totals.X, duelX.totals.Y, duelX.winnerSlot);
      tallyDuel(row.y, duelY.totals.X, duelY.totals.Y, duelY.winnerSlot);
      tallyDuel(totalsX, duelX.totals.X, duelX.totals.Y, duelX.winnerSlot);
      tallyDuel(totalsY, duelY.totals.X, duelY.totals.Y, duelY.winnerSlot);

      for (let li = 0; li < duelX.legs.length; li++) {
        const legX = duelX.legs[li];
        const legY = duelY.legs[li];
        for (let oi = 0; oi < legX.orders.length; oi++) {
          const ox = legX.orders[oi];
          const oy = legY.orders[oi];
          const sx = slotSide(ox, 'X');
          const sy = slotSide(oy, 'X');
          // "Result changed" = the versioned bot won/lost flipped, or what it earned on the order changed.
          if (sx.won !== sy.won || sx.margin !== sy.margin) {
            changedOrders.push({
              seed,
              opponentKey: opp.key,
              opponentName: row.opponentName,
              leg: li + 1,
              orderNumber: oi + 1,
              size: ox.size,
              ceiling: ox.ceiling,
              cost: ox.cost,
              minBid: ox.minBid,
              x: sx,
              y: sy,
              deltaMargin: sy.margin - sx.margin,
              deltaScoreDuel: duelY.totals.X - duelX.totals.X,
            });
          }
        }
      }
    }
    row.deltaScore = row.y.scoreFor - row.x.scoreFor;
    row.deltaAvgMargin = (row.y.avgMargin - row.x.avgMargin);
    perOpponent.push({
      ...row,
      x: finishTally(row.x),
      y: finishTally(row.y),
    });
  }

  return {
    versionX: { key: versionX.key, botId: versionX.botId, name: versionX.name, version: versionX.version, codename: versionX.codename },
    versionY: { key: versionY.key, botId: versionY.botId, name: versionY.name, version: versionY.version, codename: versionY.codename },
    seeds: [...seeds],
    opponents: opponents.map((o) => ({ key: o.key, botId: o.botId, name: o.name, version: o.version })),
    perOpponent,
    totalsX: finishTally(totalsX),
    totalsY: finishTally(totalsY),
    changedOrders,
    changedCount: changedOrders.length,
    duelCount: opponents.length * seeds.length,
  };
}