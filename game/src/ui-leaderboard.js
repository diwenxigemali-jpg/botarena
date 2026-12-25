// BotArena — Screen 3: Leaderboard.
// A full round-robin of the built-in bots, computed live by the engine: every unordered
// pair meets on every league seed. Each match is a full duel with swapped seats, so every
// pair also meets in both seat orders. Shows standings, a head-to-head matrix and the rules.

import { LEAGUE_SEEDS, RULES } from './config.js';
import { BUILTIN_BOTS } from './bots.js';
import { headToHeadOf, runRoundRobin } from './league.js';
import { escapeHtml } from './ui-shell.js';

/** Mount the Leaderboard screen into `view` and return its lifecycle handle. */
export function mountLeaderboard(view, ctx, params = {}) {
  const table = runRoundRobin(BUILTIN_BOTS, LEAGUE_SEEDS);
  const seeds = table.seeds.join(' · ');
  const maxPts = Math.max(1, ...table.standings.map((r) => r.leaguePoints));
  const shortName = (name) => name.split(/[\s-]/)[0].slice(0, 8).toUpperCase();

  const rows = table.standings.map((r) => {
    const fill = Math.round((r.leaguePoints / maxPts) * 100);
    const marginCls = r.avgMargin > 0 ? 'color:var(--mint)' : r.avgMargin < 0 ? 'color:#93a8c3' : '';
    return `<div class="lb-row ${r.rank === 1 ? 'top1' : ''}">
      <span class="rank">#${r.rank}</span>
      <div class="lb-bot"><b>${escapeHtml(r.name)}</b><span>v${escapeHtml(r.version)} · ${escapeHtml(r.key)}</span></div>
      <div class="lb-bot" title="${escapeHtml(r.summary)}"><b style="font-size:12px;font-weight:700;color:#cfe0f5">${escapeHtml(r.codename)}</b><span>${escapeHtml(r.summary)}</span></div>
      <span class="num">${r.played}</span>
      <span class="num" style="color:var(--mint)">${r.wins}</span>
      <span class="num">${r.draws}</span>
      <span class="num" style="color:#93a8c3">${r.losses}</span>
      <div class="pts-bar"><i style="width:${fill}%"></i><b>${r.leaguePoints} pts</b></div>
      <span class="num">${r.avgScore.toFixed(1)}</span>
      <span class="num" style="${marginCls}">${r.avgMargin >= 0 ? '+' : ''}${r.avgMargin.toFixed(1)}</span>
    </div>`;
  }).join('');

  const h2hHeader = `<div class="h2h-h row">ROW BEATS → COL</div>` + table.bots.map((b) => `<div class="h2h-h" title="${escapeHtml(b.name)} v${escapeHtml(b.version)}">${escapeHtml(shortName(b.name))}</div>`).join('');
  const h2hRows = table.standings.map((row) => {
    const cells = table.bots.map((col) => {
      if (col.key === row.key) return `<div class="h2h-c diag">—</div>`;
      const rec = headToHeadOf(table, row.key, col.key);
      if (!rec) return `<div class="h2h-c">·</div>`;
      const cls = rec.wins > rec.losses ? 'good' : rec.wins === rec.losses ? 'mid' : 'bad';
      return `<div class="h2h-c ${cls}" title="${escapeHtml(row.name)} vs ${escapeHtml(col.name)}: ${rec.wins}W-${rec.draws}D-${rec.losses}L">${rec.wins}-${rec.draws}-${rec.losses}</div>`;
    }).join('');
    return `<div class="h2h-h row"><span>${escapeHtml(row.name)} v${escapeHtml(row.version)}</span></div>${cells}`;
  }).join('');

  const seedList = LEAGUE_SEEDS.join(', ');

  view.innerHTML = `<div class="screen" style="padding-top:0">
    <div class="screen-head" style="margin-top:10px">
      <div>
        <div class="screen-title">ROUND-ROBIN LEAGUE</div>
        <div class="screen-sub">Every pair of built-in bots meets on every league seed — each match is one full duel (${RULES.ordersPerDuel} orders × ${RULES.playings} playings, seats swapped after order ${RULES.ordersPerDuel}).</div>
      </div>
      <div class="pills">
        <span class="pill pill-ok">${table.bots.length} bots · ${table.matchCount} duels</span>
        <span class="pill pill-dim">seeds ${seeds}</span>
        <span class="pill pill-amber">3 pts win · 1 draw · 0 loss</span>
      </div>
    </div>

    <section class="panel lb-panel" style="margin-top:6px">
      <div class="lb-row head">
        <span>#</span><span>BOT · VERSION</span><span>STRATEGY</span><span>P</span><span>W</span><span>D</span><span>L</span><span>LEAGUE POINTS</span><span>AVG PTS / DUEL</span><span>AVG MARGIN</span>
      </div>
      ${rows}
    </section>

    <div class="lb-bottom">
      <section class="panel h2h-panel">
        <div class="panel-title">Head-to-head matrix <span class="grow"></span><span style="color:#7f95b2">${seeds} combined · wins-draws-losses</span></div>
        <div class="h2h-grid">${h2hHeader}${h2hRows}</div>
      </section>
      <section class="panel method-panel">
        <div class="panel-title">How the table works</div>
        <ul class="method-list">
          <li><b>Pairing.</b> ${table.bots.length} bots → ${table.matchCount / LEAGUE_SEEDS.length} pairs × ${LEAGUE_SEEDS.length} seeds = <b>${table.matchCount} duels</b>. Each duel is ${RULES.ordersPerDuel} orders played twice with seats swapped, so every pair meets in both seat orders.</li>
          <li><b>League points.</b> 3 per duel win, 1 per draw, 0 per loss. <b>Avg pts/duel</b> = the duel points the bot scored ÷ 15 matches; <b>avg margin</b> = (points for − points against) ÷ 15.</li>
          <li><b>Tie-breakers.</b> League points → avg duel points → avg margin → wins → name.</li>
          <li><b>Rules in force.</b> ${RULES.ordersPerDuel} orders · size ${RULES.minOrderSize}–${RULES.maxOrderSize} · ceiling ${RULES.minCeiling}–${RULES.maxCeiling} · ${RULES.startCapacity} capacity per playing · cost ${RULES.costPerUnit}/unit · lowest valid bid wins · ties → Seat ${RULES.tiePrioritySeat}.</li>
          <li><b>Deterministic.</b> Every match is computed live by the bundled engine from its seed — same seed + same bots ⇒ byte-identical log and hash.</li>
        </ul>
        <div class="method-foot">engine botarena-engine/1.0.0 · league recomputed on every load · no network</div>
      </section>
    </div>
  </div>`;

  return {
    destroy() {},
    getState() {
      return {
        screen: 'leaderboard',
        matchCount: table.matchCount,
        seeds: table.seeds,
        standings: table.standings.map((r) => ({ rank: r.rank, key: r.key, name: r.name, version: r.version, wins: r.wins, draws: r.draws, losses: r.losses, leaguePoints: r.leaguePoints, avgScore: r.avgScore, avgMargin: r.avgMargin })),
      };
    },
  };
}