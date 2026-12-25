// BotArena — Screen 4: Version comparison.
// Runs version X and version Y of a bot against the same opponents on the same seeds,
// reports each version's record, average score and margin, and lists the orders whose
// result changed between the two versions.

import { COMPARE_SEEDS, RULES } from './config.js';
import { BUILTIN_BOTS, botVersionByKey } from './bots.js';
import { compareBotVersions } from './compare.js';
import { TOTAL_STEPS } from './engine.js';
import { versionSelectOptions, escapeHtml } from './ui-shell.js';

/** Mount the Compare screen into `view` and return its lifecycle handle. */
export function mountCompare(view, ctx, params = {}) {
  const pickVersion = (key, fallback) => (key && botVersionByKey(key) ? key : fallback);
  const state = {
    xKey: pickVersion(params.x, 'taktik-v1'),
    yKey: pickVersion(params.y, 'taktik-v2'),
    opponents: new Set(),
    result: null,
  };

  /** Latest built-in version of every bot family not under test — the opponent pool. */
  function opponentList() {
    const fam = new Set([botVersionByKey(state.xKey), botVersionByKey(state.yKey)].filter(Boolean).map((v) => v.botId));
    return BUILTIN_BOTS.filter((v) => v.key !== state.xKey && v.key !== state.yKey && !fam.has(v.botId));
  }

  const PREFERRED_OPPS = ['sprint-v1', 'marge-v2', 'zufall-v2'];
  function defaultOpponents() {
    const list = opponentList();
    const pre = PREFERRED_OPPS.filter((k) => list.some((v) => v.key === k));
    return pre.length ? pre : list.slice(0, 3).map((v) => v.key);
  }

  const requested = Array.isArray(params.opps) ? params.opps.filter((k) => opponentList().some((v) => v.key === k)) : [];
  for (const k of (requested.length ? requested : defaultOpponents())) state.opponents.add(k);

  view.innerHTML = `<div class="screen" style="padding-top:0">
    <div class="screen-head" style="margin-top:10px">
      <div>
        <div class="screen-title">VERSION COMPARISON</div>
        <div class="screen-sub">Run two versions of a bot against the same opponents on the same seeds — see the record change and every order whose result moved.</div>
      </div>
      <div class="pills">
        <span class="pill pill-ok">same seeds · same opponents</span>
        <span class="pill pill-dim">seeds ${COMPARE_SEEDS.join(' · ')}</span>
        <span class="pill pill-amber">engine live</span>
      </div>
    </div>

    <div class="panel cmp-select">
      <div class="group"><span class="pill pill-amber">VERSION X</span><select class="sel" id="cmp-x" style="width:192px" aria-label="Version X">${versionSelectOptions(state.xKey)}</select></div>
      <div class="group"><span class="pill pill-cyan">VERSION Y</span><select class="sel" id="cmp-y" style="width:192px" aria-label="Version Y">${versionSelectOptions(state.yKey)}</select></div>
      <span class="sep" style="width:1px;height:22px;background:#24364f"></span>
      <span class="ctl-label">Opponents</span>
      <div class="cmp-opps" id="cmp-opps"></div>
      <span class="gap" style="flex:1"></span>
      <button class="btn primary" id="cmp-run">Run comparison</button>
    </div>

    <div class="cmp-results" id="cmp-results"></div>
  </div>`;

  const el = {
    selX: view.querySelector('#cmp-x'),
    selY: view.querySelector('#cmp-y'),
    opps: view.querySelector('#cmp-opps'),
    results: view.querySelector('#cmp-results'),
  };

  // The pool is the latest built-in version of each bot family not under test.
  function renderOppChips() {
    const list = opponentList();
    for (const k of [...state.opponents]) {
      if (!list.some((v) => v.key === k)) state.opponents.delete(k);
    }
    if (state.opponents.size === 0) {
      for (const k of defaultOpponents()) state.opponents.add(k);
    }
    const chips = list.map((v) => {
      const on = state.opponents.has(v.key);
      return `<button class="opp-chip ${on ? 'on' : ''}" data-opp="${v.key}" title="${escapeHtml(v.key)} — ${escapeHtml(v.codename)}">${on ? '✓ ' : ''}${escapeHtml(v.name)} ${escapeHtml(v.version)}</button>`;
    }).join('');
    el.opps.innerHTML = chips;
  }

  function run() {
    const x = botVersionByKey(state.xKey);
    const y = botVersionByKey(state.yKey);
    const opps = opponentList().filter((v) => state.opponents.has(v.key));
    state.result = compareBotVersions(x, y, opps, COMPARE_SEEDS);
    paintResults();
  }

  function paintResults() {
    const res = state.result;
    const tX = res.totalsX;
    const tY = res.totalsY;
    const ov = res.changedOrders.length;
    const compared = res.duelCount * TOTAL_STEPS;
    const flips = res.changedOrders.filter((c) => c.x.won !== c.y.won).length;
    const deltaPoints = tY.scoreFor - tX.scoreFor;
    const deltaAvg = tY.avgScore - tX.avgScore;
    const dCls = deltaAvg > 0 ? 'color:var(--mint)' : deltaAvg < 0 ? 'color:var(--rose)' : 'color:#93a8c3';
    const dSign = deltaAvg > 0 ? '+' : '';

    const card = (side, ver, t) => `<section class="cmp-card panel ${side}">
      <div class="k">VERSION ${side.toUpperCase()} · ${side === 'x' ? 'BASELINE' : 'CANDIDATE'}</div>
      <div class="who"><b>${escapeHtml(ver.name)} v${escapeHtml(ver.version)}</b><span>${escapeHtml(ver.codename)} · ${escapeHtml(ver.key)}</span></div>
      <div class="record"><b>${t.wins}–${t.draws}–${t.losses}</b><span>W–D–L · ${t.duels} DUELS</span></div>
      <div class="cmp-metrics">
        <div class="m"><i>TOTAL PTS</i><b>${t.scoreFor}</b></div>
        <div class="m"><i>AVG PTS / DUEL</i><b>${t.avgScore.toFixed(1)}</b></div>
        <div class="m"><i>AVG MARGIN</i><b>${t.avgMargin >= 0 ? '+' : ''}${t.avgMargin.toFixed(1)}</b></div>
      </div>
    </section>`;

    const deltaCard = `<section class="panel cmp-delta">
      <span class="big" style="${dCls}">${dSign}${deltaAvg.toFixed(1)}</span>
      <div class="txt"><b>avg pts/duel</b> for ${escapeHtml(res.versionY.name)} v${escapeHtml(res.versionY.version)} vs v${escapeHtml(res.versionX.version)} · <b>${deltaPoints >= 0 ? '+' : ''}${deltaPoints}</b> total points (${tY.scoreFor} vs ${tX.scoreFor}) across ${res.duelCount} duels each</div>
      <span class="pill pill-amber" style="margin-left:auto">${res.changedCount} changes</span>
    </section>`;

    const oppRows = res.perOpponent.map((r) => {
      const d = r.y.avgScore - r.x.avgScore;
      return `<div class="opp-row">
        <span>${escapeHtml(r.opponentName)}</span>
        <span class="mono">${r.x.wins}-${r.x.draws}-${r.x.losses} · ${r.x.avgScore.toFixed(1)}</span>
        <span class="mono">${r.x.avgMargin >= 0 ? '+' : ''}${r.x.avgMargin.toFixed(1)}</span>
        <span class="mono">${r.y.wins}-${r.y.draws}-${r.y.losses} · ${r.y.avgScore.toFixed(1)}</span>
        <span class="mono">${r.y.avgMargin >= 0 ? '+' : ''}${r.y.avgMargin.toFixed(1)}</span>
        <span class="mono ${d > 0 ? 'pos' : d < 0 ? 'neg' : ''}">${d >= 0 ? '+' : ''}${d.toFixed(1)}</span>
      </div>`;
    }).join('');

    const lostToWon = res.changedOrders.filter((c) => !c.x.won && c.y.won).length;
    const wonToLost = res.changedOrders.filter((c) => c.x.won && !c.y.won).length;
    const marginOnly = res.changedOrders.filter((c) => c.x.won === c.y.won && c.x.margin !== c.y.margin).length;
    const breakdownCard = `<section class="panel cmp-breakdown">
      <div class="panel-title">What changed <span class="grow"></span><span style="color:#7f95b2">${flips} flips · ${marginOnly} margin-only</span></div>
      <div class="bd-row">
        <div class="bd"><i>LOST → WON</i><b style="color:var(--mint)">${lostToWon}</b></div>
        <div class="bd"><i>WON → LOST</i><b style="color:var(--rose)">${wonToLost}</b></div>
        <div class="bd"><i>MARGIN ONLY</i><b>${marginOnly}</b></div>
        <div class="bd" title="order-outcomes compared per version = ${res.duelCount} duels × 60 decisions"><i>COMPARED</i><b>${compared}</b></div>
      </div>
    </section>`;

    const sorted = [...res.changedOrders].sort((a, b) =>
      ((b.x.won !== b.y.won) - (a.x.won !== a.y.won)) ||
      Math.abs(b.deltaMargin) - Math.abs(a.deltaMargin) ||
      b.seed - a.seed || a.leg - b.leg || a.orderNumber - b.orderNumber);
    const shown = sorted.slice(0, 13);

    const side = (rec, cls, label) => {
      let bidTxt;
      if (rec.note === 'valid') bidTxt = String(rec.bid);
      else if (rec.note === 'pass') bidTxt = 'pass';
      else if (rec.bid !== null && rec.note !== 'not-integer') bidTxt = rec.bid + '✕';
      else bidTxt = '—';
      let outcome;
      let ocls;
      if (rec.won) { outcome = 'WON +' + rec.margin; ocls = 'chg-win'; }
      else if (rec.oppWon) { outcome = 'lost'; ocls = 'chg-lose'; }
      else { outcome = 'unclaimed'; ocls = 'chg-lose'; }
      return `<span class="${cls}" style="font-size:10.5px">${bidTxt} → <span class="${ocls}">${outcome}</span></span>`;
    };

    const changedRows = shown.map((c) => {
      const dm = c.deltaMargin;
      return `<div class="chg-row">
        <span class="mono" style="color:#93a8c3">${c.seed}</span>
        <span style="color:#cfe0f5">${escapeHtml(c.opponentName)}</span>
        <span class="mono" style="color:#7f95b2">L${c.leg}</span>
        <span class="mono">#${String(c.orderNumber).padStart(2, '0')}</span>
        <span class="mono" style="color:#93a8c3">${c.size}u · c${c.ceiling}</span>
        ${side(c.x, 'chg-x')}
        ${side(c.y, 'chg-y')}
        <span class="chg-delta ${dm > 0 ? 'pos' : dm < 0 ? 'neg' : ''}">${dm > 0 ? '+' : ''}${dm}</span>
      </div>`;
    }).join('');

    el.results.innerHTML = `<div class="cmp-left">
        ${card('x', res.versionX, tX)}
        ${card('y', res.versionY, tY)}
        ${deltaCard}
        <section class="panel opp-table" style="flex:1">
          <div class="panel-title">By opponent <span class="grow"></span><span style="color:#7f95b2">W-D-L · avg pts · avg margin</span></div>
          <div class="opp-row head">
            <span>OPPONENT</span><span>VERSION X · AVG</span><span>MARGIN</span><span>VERSION Y · AVG</span><span>MARGIN</span><span>Δ AVG</span>
          </div>
          ${oppRows}
        </section>
        ${breakdownCard}
      </div>
      <section class="panel changed-panel">
        <div class="panel-title">Orders where the result changed <span class="pill pill-amber">${res.changedCount} changes</span><span class="grow"></span><span style="color:#7f95b2">${ov} of ${compared} order-outcomes</span></div>
        <div style="font-size:10.5px;color:#93a8c3;line-height:1.4;margin-top:4px">Same ${res.opponents.length} opponents × ${res.seeds.length} seeds. An order is listed when ${escapeHtml(res.versionY.name)}'s win/loss flipped (<b style="color:#ffd27d">${flips} flips</b>, listed first) or what it earned changed. Showing ${shown.length} of ${ov}, sorted by flip, then |Δ margin|.</div>
        <div class="changed-table">
          <div class="chg-row head">
            <span>SEED</span><span>OPPONENT</span><span>LEG</span><span>#</span><span>ORDER</span>
            <span>X · v${escapeHtml(res.versionX.version)} — BID → OUTCOME</span>
            <span>Y · v${escapeHtml(res.versionY.version)} — BID → OUTCOME</span>
            <span>Δ</span>
          </div>
          ${changedRows || '<div style="padding:18px 4px;font-size:12px;color:#93a8c3">No orders changed — these two versions play identically against the selected opponents on these seeds.</div>'}
        </div>
        <div class="changed-more">
          <span>${escapeHtml(res.versionX.key)} vs ${escapeHtml(res.versionY.key)} · opponents: ${res.opponents.map((o) => escapeHtml(o.key)).join(', ')}</span>
          <span>seed → leg → order</span>
        </div>
      </section>`;
  }

  // ---- events
  el.selX.addEventListener('change', () => { state.xKey = el.selX.value; renderOppChips(); run(); });
  el.selY.addEventListener('change', () => { state.yKey = el.selY.value; renderOppChips(); run(); });
  view.querySelector('#cmp-run').addEventListener('click', run);
  el.opps.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-opp]');
    if (!btn) return;
    const k = btn.dataset.opp;
    if (state.opponents.has(k)) {
      if (state.opponents.size === 1) return; // keep at least one opponent
      state.opponents.delete(k);
    } else {
      state.opponents.add(k);
    }
    renderOppChips();
    run();
  });

  renderOppChips();
  run();

  return {
    destroy() {},
    getState() {
      const r = state.result;
      return {
        screen: 'compare', xKey: state.xKey, yKey: state.yKey, opponents: [...state.opponents],
        duelCount: r.duelCount, changedCount: r.changedCount,
        totalsX: { wins: r.totalsX.wins, draws: r.totalsX.draws, losses: r.totalsX.losses, scoreFor: r.totalsX.scoreFor, avgScore: r.totalsX.avgScore },
        totalsY: { wins: r.totalsY.wins, draws: r.totalsY.draws, losses: r.totalsY.losses, scoreFor: r.totalsY.scoreFor, avgScore: r.totalsY.avgScore },
      };
    },
    setVersions(xKey, yKey) {
      if (botVersionByKey(xKey)) { state.xKey = xKey; el.selX.value = xKey; }
      if (botVersionByKey(yKey)) { state.yKey = yKey; el.selY.value = yKey; }
      renderOppChips();
      run();
    },
    setOpponents(keys) {
      state.opponents = new Set(keys.filter((k) => botVersionByKey(k)));
      renderOppChips();
      run();
    },
    run,
  };
}