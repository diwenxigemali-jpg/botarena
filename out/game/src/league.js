// BotArena — round-robin leaderboard of the built-in bots.
// Every unordered pair of built-in bots meets on every league seed. A match is one full
// duel, which already plays the order sequence twice with the seats swapped — so every pair
// meets in both seat orders. League points: 3 per win, 1 per draw, 0 per loss.

import { BUILTIN_BOTS } from './bots.js';
import { LEAGUE_SEEDS } from './config.js';
import { runDuel } from './engine.js';
import { hashDuelLog } from './duel-log.js';

function emptyRecord(bot) {
  return {
    key: bot.key,
    botId: bot.botId,
    name: bot.name,
    version: bot.version,
    codename: bot.codename,
    summary: bot.summary,
    played: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    leaguePoints: 0,
    scoreFor: 0,
    scoreAgainst: 0,
  };
}

function addResult(record, ownScore, oppScore, ownWon, draw) {
  record.played += 1;
  record.scoreFor += ownScore;
  record.scoreAgainst += oppScore;
  if (draw) {
    record.draws += 1;
    record.leaguePoints += 1;
  } else if (ownWon) {
    record.wins += 1;
    record.leaguePoints += 3;
  } else {
    record.losses += 1;
  }
}

function pairKey(a, b) {
  return a + '>' + b;
}

/** Run the full round-robin and return standings, matches and the head-to-head matrix. */
export function runRoundRobin(bots = BUILTIN_BOTS, seeds = LEAGUE_SEEDS) {
  const records = new Map(bots.map((b) => [b.key, emptyRecord(b)]));
  const matches = [];
  const headToHead = {};

  for (let i = 0; i < bots.length; i++) {
    for (let j = i + 1; j < bots.length; j++) {
      const bx = bots[i];
      const by = bots[j];
      const rx = records.get(bx.key);
      const ry = records.get(by.key);
      const pair = { [bx.key]: { wins: 0, draws: 0, losses: 0 }, [by.key]: { wins: 0, draws: 0, losses: 0 } };
      for (const seed of seeds) {
        const log = runDuel(seed, bx, by);
        const draw = log.winnerSlot === 'draw';
        const xWon = log.winnerSlot === 'X';
        addResult(rx, log.totals.X, log.totals.Y, xWon, draw);
        addResult(ry, log.totals.Y, log.totals.X, log.winnerSlot === 'Y', draw);
        if (draw) {
          pair[bx.key].draws += 1;
          pair[by.key].draws += 1;
        } else if (xWon) {
          pair[bx.key].wins += 1;
          pair[by.key].losses += 1;
        } else {
          pair[by.key].wins += 1;
          pair[bx.key].losses += 1;
        }
        matches.push({
          seed,
          xKey: bx.key,
          yKey: by.key,
          xLabel: bx.name + ' v' + bx.version,
          yLabel: by.name + ' v' + by.version,
          scoreX: log.totals.X,
          scoreY: log.totals.Y,
          winnerSlot: log.winnerSlot,
          result: log.result,
          legScores: log.legs.map((leg) => ({ leg: leg.leg, seats: leg.seats, totals: leg.totals })),
          logHash: hashDuelLog(log),
        });
      }
      headToHead[bx.key + '>' + by.key] = pair[bx.key];
      headToHead[by.key + '>' + bx.key] = pair[by.key];
    }
  }

  const standings = [...records.values()]
    .map((r) => ({
      ...r,
      avgScore: r.scoreFor / r.played,
      avgMargin: (r.scoreFor - r.scoreAgainst) / r.played,
    }))
    .sort((a, b) =>
      b.leaguePoints - a.leaguePoints ||
      b.avgScore - a.avgScore ||
      b.avgMargin - a.avgMargin ||
      b.wins - a.wins ||
      a.name.localeCompare(b.name) ||
      a.version.localeCompare(b.version),
    )
    .map((r, index) => ({ ...r, rank: index + 1 }));

  return {
    bots: bots.map((b) => ({ key: b.key, botId: b.botId, name: b.name, version: b.version, codename: b.codename })),
    seeds: [...seeds],
    matches,
    standings,
    headToHead,
    matchCount: matches.length,
  };
}

/** Head-to-head record of rowBot against colBot ({ wins, draws, losses }). */
export function headToHeadOf(table, rowKey, colKey) {
  if (rowKey === colKey) return null;
  return table.headToHead[pairKey(rowKey, colKey)] || null;
}