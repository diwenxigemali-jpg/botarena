// BotArena — Screen 5: Developer.
// Documents the bot interface and the engine API, and provides a live JSON export /
// import verifier so a developer can paste a duel envelope and see it hash-checked,
// replay-checked and re-simulated in the browser.

import { APP, RULES } from './config.js';
import { BUILTIN_BOTS, BOT_VERSIONS, botVersionByKey } from './bots.js';
import { runDuel } from './engine.js';
import { exportDuelLog, hashDuelLog, importDuelLog, shortHash } from './duel-log.js';
import { escapeHtml } from './ui-shell.js';

const SAMPLE_BOT = `// my-bot.js — a bot is a pure function: visible state in, integer bid (or null = pass) out.
export function myBot(state) {
  const room = state.capacity - state.size;        // capacity left if we win this order
  if (room < 0) return null;                       // cannot deliver -> pass
  if (room < 4 && state.ordersLeft > 18) return null; // save capacity for the final orders
  return state.minBid + (room >= 6 ? 1 : 0);       // lowest valid bid, +1 when comfortable
}

// bots.js — register it as a versioned bot, then add the spec to BUILTIN_BOTS if it should
// appear in the leaderboard and the Arena / Replay dropdowns:
// { key: 'mybot-v1', botId: 'mybot', name: 'MyBot', version: '1.0',
//   codename: 'Room-aware', summary: 'Lowest valid bid while room is comfortable', fn: myBot }`;

const SAMPLE_API = `import { runDuel, snapshotAfter } from './engine.js';
import { exportDuelLog, hashDuelLog, importDuelLog } from './duel-log.js';
import { runRoundRobin } from './league.js';
import { compareBotVersions } from './compare.js';
import { botVersionByKey } from './bots.js';

const log  = runDuel(20261226, 'sprint-v1', 'taktik-v2'); // seed + 2 registered version keys
const snap = snapshotAfter(log, 15);                     // revealed decisions 0..60
const json = exportDuelLog(log);                         // envelope: { format, app, logHash, log }
const back = importDuelLog(json);                        // { ok, hashMatches, resimulated, logHash }
hashDuelLog(log);                                        // 64-hex SHA-256 over canonical JSON
runRoundRobin();                                         // BUILTIN_BOTS × LEAGUE_SEEDS -> 45 duels
compareBotVersions(botVersionByKey('taktik-v1'), botVersionByKey('taktik-v2'),
                   [botVersionByKey('marge-v2')]);       // tallies + changedOrders[]`;

/** Mount the Developer screen into `view` and return its lifecycle handle. */
export function mountDeveloper(view, ctx, params = {}) {
  const stateFields = [
    ['seed', 'number', 'the duel seed (orders are generated from it)'],
    ['leg', '1 | 2', 'playing number; capacity resets to 24 every playing'],
    ['seat', "'A' | 'B'", 'your seat for this playing; Seat A holds the fixed tie priority'],
    ['opponentSeat', "'A' | 'B'", 'the other seat (you never see their bid or capacity)'],
    ['orderIndex', '0..29', 'zero-based position of this order'],
    ['orderNumber', '1..30', 'one-based order number'],
    ['ordersLeft', '1..30', 'orders left including this one'],
    ['size', '1..5', 'capacity units the winner must deliver'],
    ['ceiling', '8..28', 'highest allowed bid for this order'],
    ['cost', '3 × size', 'delivery cost per unit = 3; margin = winning bid − cost'],
    ['minBid', 'cost + 1', 'lowest valid bid'],
    ['maxBid', 'ceiling', 'highest valid bid'],
    ['capacity', '0..24', 'your remaining capacity this playing'],
    ['myScore', 'integer', 'your running duel points'],
    ['myWins', 'integer', 'orders won this playing'],
  ].map(([name, type, desc]) => `<div><b>${name}</b> <span style="color:#93a8c3">${type}</span> — ${escapeHtml(desc)}</div>`).join('\n');

  view.innerHTML = `<div class="screen" style="padding-top:0">
    <div class="screen-head" style="margin-top:10px">
      <div>
        <div class="screen-title">DEVELOPER</div>
        <div class="screen-sub">Everything runs offline in this page: bot interface, engine API, and a live duel-log JSON verifier.</div>
      </div>
      <div class="pills">
        <span class="pill pill-ok">${BOT_VERSIONS.length} versioned bots · ${BUILTIN_BOTS.length} in the league</span>
        <span class="pill pill-dim">${escapeHtml(APP.name)} ${escapeHtml(APP.version)} · ${escapeHtml(APP.engine)}</span>
        <span class="pill pill-amber">log format ${escapeHtml(APP.logFormat)}</span>
      </div>
    </div>

    <div class="dev-scroll" style="margin-top:8px">
      <div class="dev-grid">
        <section class="dev-card panel">
          <h3>1 · Bot interface — <code>function bot(state) → int | null</code></h3>
          <p>A bot is a pure, synchronous function. It receives the visible state below and returns an integer bid, or <code>null</code> to pass. It must not read a clock, the DOM, or randomness that is not derived from <code>state.seed</code> — same inputs must give the same bid. A thrown error is recorded as an invalid pass (<code>note: "error"</code>), never silently ignored.</p>
          <div class="dev-state">${stateFields}</div>
          <p style="margin-top:6px"><b>Validity.</b> A bid is valid when it is an integer, <code>cost &lt; bid ≤ ceiling</code>, and <code>capacity ≥ size</code>. Lowest valid bid wins; equal valid bids go to <b>Seat ${RULES.tiePrioritySeat}</b> (fixed, seats swap between playings). No valid bid → order unclaimed. The winner's score rises by <code>bid − cost</code> and its capacity falls by <code>size</code>.</p>
        </section>

        <section class="dev-card panel">
          <h3>2 · Add a bot</h3>
          <ul>
            <li>Write a pure function (<code>state → int | null</code>) in <code>game/src/bots.js</code>, or pass a function straight to <code>runDuel(seed, fnA, fnB)</code>.</li>
            <li>To version it: register <code>{ key, botId, name, version, codename, summary, fn }</code> in <code>BOT_VERSIONS</code> and, if it should compete in the league, list it in <code>BUILTIN_BOTS</code>.</li>
            <li>Versions of the same <code>botId</code> share a family name (<code>taktik-v1</code>, <code>taktik-v2</code>) and can be compared in the Compare tab against the same opponents and seeds.</li>
            <li>Seeds are 32-bit unsigned integers. <code>generateOrders(seed)</code> is pure, so re-running a duel with the same seed and bots reproduces the same log byte for byte.</li>
          </ul>
          <pre class="code">${escapeHtml(SAMPLE_BOT)}</pre>
        </section>
      </div>

      <div class="dev-grid">
        <section class="dev-card panel">
          <h3>3 · Engine API cheat-sheet</h3>
          <pre class="code">${escapeHtml(SAMPLE_API)}</pre>
        </section>

        <section class="dev-card panel">
          <h3>4 · What a duel log contains</h3>
          <ul>
            <li><code>seed</code>, <code>bots.X / bots.Y</code> (key, name, version), 30 <code>orders</code> (size, ceiling, cost, minBid).</li>
            <li><code>legs[0..1]</code>: <code>seats</code> (leg 2 swaps A/B), 30 outcomes each: both bids with <code>valid</code> + <code>note</code>, <code>winnerSeat</code>, <code>winnerSlot</code>, <code>reason</code> (<code>lower-bid</code> · <code>tie-priority</code> · <code>only-valid</code> · <code>no-valid</code>), <code>price</code>, <code>margin</code>, <code>capBefore/After</code>, <code>scoreAfter</code>, and a plain-language <code>why</code>.</li>
            <li><code>totals.X / totals.Y</code>, <code>winnerSlot</code>, <code>result</code>.</li>
            <li>The hash is SHA-256 over canonical JSON (sorted keys, no whitespace) — recomputable in any language; <code>Import JSON</code> in Replay re-checks structure, every bid, the hash, and re-simulates registered bots.</li>
          </ul>
        </section>
      </div>

      <section class="dev-card panel">
        <h3>5 · Duel-log JSON — export &amp; import verifier</h3>
        <p>Build an export from seed <b>20261226</b> (Sprint v1.0 vs Taktik v2.0), edit a bid or the seed to see the verifier reject it, then restore and verify again. The same envelope is what <b>Export JSON</b> in Replay produces.</p>
        <div style="display:grid;grid-template-columns:1fr 190px;gap:12px;margin-top:8px">
          <textarea id="dev-json" spellcheck="false" style="width:100%;height:170px;background:#0a1220;border:1px solid #2a3f5d;border-radius:9px;color:#d5e3f7;font-family:var(--mono);font-size:10.5px;line-height:1.45;padding:9px;resize:none;outline:none" placeholder="Click “Export sample duel” to fill this box with a botarena/duel-export/v1 envelope…"></textarea>
          <div style="display:flex;flex-direction:column;gap:6px">
            <button class="btn primary" id="dev-export-sample">Export sample duel</button>
            <button class="btn" id="dev-verify">Verify &amp; import</button>
            <button class="btn ghost" id="dev-clear">Clear</button>
            <div id="dev-msg" style="font-size:11px;line-height:1.45;color:#93a8c3;margin-top:2px">No file yet.</div>
          </div>
        </div>
      </section>
    </div>
  </div>`;

  const ta = view.querySelector('#dev-json');
  const msg = view.querySelector('#dev-msg');

  function setMsg(text, cls) {
    msg.className = cls || '';
    msg.style.color = cls === 'ok' ? 'var(--mint)' : cls === 'bad' ? 'var(--rose)' : '#93a8c3';
    msg.textContent = text;
  }

  view.querySelector('#dev-export-sample').addEventListener('click', () => {
    const log = runDuel(20261226, botVersionByKey('sprint-v1'), botVersionByKey('taktik-v2'));
    ta.value = exportDuelLog(log);
    setMsg('Exported ' + log.result + ' · logHash ' + shortHash(hashDuelLog(log), 16) + '… — now press Verify & import.', '');
  });

  view.querySelector('#dev-verify').addEventListener('click', () => {
    const res = importDuelLog(ta.value);
    if (!res.ok) { setMsg('REJECTED — ' + res.error, 'bad'); return; }
    const re = res.resimulated === true ? 're-simulated from seed ✓' : res.resimulated === false ? 'RE-SIMULATION MISMATCH ✗' : 'custom bots — replay-checked';
    setMsg('VERIFIED ✓ · hashMatches ' + res.hashMatches + ' · ' + re + ' · ' + res.log.result + ' · logHash ' + shortHash(res.logHash, 16) + '…', 'ok');
  });

  view.querySelector('#dev-clear').addEventListener('click', () => { ta.value = ''; setMsg('No file yet.', ''); });

  return {
    destroy() {},
    getState() { return { screen: 'developer', versions: BOT_VERSIONS.length, builtin: BUILTIN_BOTS.length }; },
    exportSampleJson() {
      const log = runDuel(20261226, botVersionByKey('sprint-v1'), botVersionByKey('taktik-v2'));
      return exportDuelLog(log);
    },
    verifyText(text) { return importDuelLog(text); },
  };
}