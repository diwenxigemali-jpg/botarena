// BotArena — Screen 2: Replay.
// Step through any duel decision by decision (0..60), read why each order was won, lost
// or left unclaimed, and export / import duel-log JSON. The masthead shows the seed and
// the short SHA-256 log hash; an imported file is hash-checked, replay-checked and — for
// registered bots — re-simulated from the seed.

import { DEFAULT_ARENA_SEED, PLAYBACK_SPEEDS, RULES } from './config.js';
import { BUILTIN_BOTS, botVersionByKey } from './bots.js';
import { decisionRef, legFinalTotals, runDuel, snapshotAfter, TOTAL_STEPS } from './engine.js';
import { exportDuelLog, hashDuelLog, importDuelLog, shortHash } from './duel-log.js';
import { mastheadHtml, botSelectOptions, icon, escapeHtml, explainVerdict, exportFileName, downloadText } from './ui-shell.js';

/** Mount the Replay screen into `view` and return its lifecycle handle. */
export function mountReplay(view, ctx, params = {}) {
  const state = {
    botAKey: params.a && botVersionByKey(params.a) ? params.a : BUILTIN_BOTS[0].key,
    botBKey: params.b && botVersionByKey(params.b) ? params.b : 'taktik-v2',
    seed: params.seed !== undefined && Number.isFinite(Number(params.seed)) ? (Number(params.seed) >>> 0) : DEFAULT_ARENA_SEED,
    cursor: Number.isFinite(Number(params.step)) ? Math.max(0, Math.min(TOTAL_STEPS, Math.floor(Number(params.step)))) : 0,
    mode: 'seed',
    resimulated: true,
    playing: false,
    speed: 2,
    legView: 1,
    log: null,
    hash: '',
    timer: null,
    overlayMode: null,
  };

  view.innerHTML = `<div class="screen" style="padding-top:0">
    <div id="rp-mast" style="flex:0 0 84px;margin-top:10px"></div>
    <div class="controls" style="margin-top:8px">
      <span class="ctl-label">A</span>
      <select class="sel" id="rp-a" style="width:146px" aria-label="Bot A">${botSelectOptions(state.botAKey)}</select>
      <span class="ctl-label">B</span>
      <select class="sel" id="rp-b" style="width:146px" aria-label="Bot B">${botSelectOptions(state.botBKey)}</select>
      <span class="ctl-label">Seed</span>
      <input class="inp seed" id="rp-seed" type="number" min="0" max="4294967295" step="1" style="width:104px" value="${state.seed}" aria-label="Seed">
      <button class="btn primary" id="rp-load">Load duel</button>
      <span class="sep"></span>
      <button class="btn icon" id="rp-reset" title="Back to start">${icon('reset')}</button>
      <button class="btn icon" id="rp-back" title="Step back">${icon('back')}</button>
      <button class="btn primary" id="rp-play" style="width:86px">${icon('play')}<span>Play</span></button>
      <button class="btn icon" id="rp-fwd" title="Step forward">${icon('fwd')}</button>
      <input type="range" id="rp-slider" min="0" max="${TOTAL_STEPS}" step="1" aria-label="Decision slider" style="flex:1;min-width:70px;accent-color:#ffb347;height:30px;margin:0 4px">
      <span id="rp-step" class="mono" style="font-size:11.5px;font-weight:800;width:58px;text-align:right;color:#9be9f4"></span>
      <span class="sep"></span>
      <button class="btn" id="rp-export">Export JSON</button>
      <button class="btn" id="rp-import">Import JSON</button>
    </div>
    <div class="replay-stage">
      <section class="panel nav-panel" id="rp-nav"></section>
      <section class="panel why-panel" id="rp-why"></section>
      <section class="panel matrix-panel" id="rp-matrix"></section>
    </div>
    <div id="rp-overlay"></div>
  </div>`;

  const el = {
    mast: view.querySelector('#rp-mast'),
    nav: view.querySelector('#rp-nav'),
    why: view.querySelector('#rp-why'),
    matrix: view.querySelector('#rp-matrix'),
    overlay: view.querySelector('#rp-overlay'),
    selA: view.querySelector('#rp-a'),
    selB: view.querySelector('#rp-b'),
    seed: view.querySelector('#rp-seed'),
    play: view.querySelector('#rp-play'),
    slider: view.querySelector('#rp-slider'),
    stepLabel: view.querySelector('#rp-step'),
  };

  // ---------------------------------------------------------------- loading

  function loadFromSeed() {
    stopTimer();
    state.mode = 'seed';
    state.resimulated = true;
    state.log = runDuel(state.seed, botVersionByKey(state.botAKey), botVersionByKey(state.botBKey));
    state.hash = hashDuelLog(state.log);
    state.cursor = 0;
    state.legView = 1;
    hideOverlay();
    paintAll();
  }

  function readSeed() {
    const raw = Number(el.seed.value);
    const seed = Number.isFinite(raw) ? Math.floor(raw) : DEFAULT_ARENA_SEED;
    state.seed = Math.max(0, Math.min(0xffffffff, seed));
    el.seed.value = String(state.seed);
  }

  // ---------------------------------------------------------------- painting

  function paintMast() {
    const log = state.log;
    let pills;
    let note;
    if (state.mode === 'seed') {
      pills = `<span class="pill pill-ok">SHA-256 · replay-checked</span><span class="pill pill-ok">Re-simulated from seed ✓</span>`;
      note = `<b>${escapeHtml(log.bots.X.name)} v${escapeHtml(log.bots.X.version)}</b> (Bot A) vs <b>${escapeHtml(log.bots.Y.name)} v${escapeHtml(log.bots.Y.version)}</b> (Bot B)<br>Export carries this hash · Import re-checks every bid and re-simulates registered bots`;
    } else {
      const re = state.resimulated === true ? 'Re-simulated from seed ✓' : state.resimulated === false ? 'Re-simulation mismatch ✗' : 'Custom bots · replay-checked';
      pills = `<span class="pill pill-ok">Imported · hash matches ✓</span><span class="pill ${state.resimulated === true ? 'pill-ok' : 'pill-amber'}">${re}</span>`;
      note = `Imported log · Bot A <b>${escapeHtml(log.bots.X.name)} v${escapeHtml(log.bots.X.version)}</b> · Bot B <b>${escapeHtml(log.bots.Y.name)} v${escapeHtml(log.bots.Y.version)}</b><br>Hash re-computed from the canonical log · every order re-judged against the rulebook`;
    }
    el.mast.innerHTML = mastheadHtml({
      seed: log.seed,
      hashShort: shortHash(state.hash, 16),
      rightHtml: `${pills}<div class="det-note">${note}</div>`,
    });
  }

  function paintNav(snap) {
    const log = state.log;
    const legIndex = state.legView - 1;
    const leg = log.legs[legIndex];
    const legBase = legIndex * RULES.ordersPerDuel;
    const chips = leg.orders.map((oc, i) => {
      const d = legBase + i;
      const revealed = d < snap.cursor;
      let cls = 'og-chip';
      if (!revealed) cls += ' w-future';
      else if (oc.winnerSeat === 'A') cls += ' w-a';
      else if (oc.winnerSeat === 'B') cls += ' w-b';
      else cls += ' w-none';
      if (revealed && d === snap.cursor - 1) cls += ' current';
      return `<button class="${cls}" data-order="${i}" title="Open order ${oc.number}">#${String(oc.number).padStart(2, '0')}</button>`;
    }).join('');

    const final1 = legFinalTotals(log, 0);
    const final2 = legFinalTotals(log, 1);
    const nX = log.bots.X.name;
    const nY = log.bots.Y.name;
    const summary = `<div class="summary-box">
      <div class="summary-line"><span>Leg 1 · ${escapeHtml(nX)} : ${escapeHtml(nY)}</span><b>${final1.X} : ${final1.Y}</b></div>
      <div class="summary-line"><span>Leg 2 · ${escapeHtml(nY)} : ${escapeHtml(nX)}</span><b>${final2.Y} : ${final2.X}</b></div>
      <div class="summary-line"><span>Duel total</span><b>${log.totals.X} : ${log.totals.Y}</b></div>
      <div class="summary-result">${escapeHtml(log.result)}</div>
    </div>`;

    el.nav.innerHTML = `<div class="panel-title">Order navigator</div>
      <div class="leg-tabs">
        <button data-leg="1" class="${state.legView === 1 ? 'active' : ''}">LEG 1 · ORIGINAL</button>
        <button data-leg="2" class="${state.legView === 2 ? 'active' : ''}">LEG 2 · SWAPPED</button>
      </div>
      <div class="order-grid">${chips}</div>
      <div style="font-size:9.5px;color:#7f95b2;margin-top:5px;letter-spacing:0.2px">Leg 1: Seat A = Bot A · Leg 2: Seat A = Bot B</div>
      <div class="og-legend">
        <span><i style="background:#ffb347"></i>Seat A wins</span>
        <span><i style="background:#4fd6e8"></i>Seat B wins</span>
        <span><i style="background:#3a4b63"></i>unclaimed</span>
      </div>
      ${summary}`;
  }

  function paintWhy(snap) {
    const log = state.log;
    const leg = log.legs[snap.legIndex];
    const oc = snap.lastOutcome;
    const order = oc || log.orders[snap.orderIndex];
    const seatA = snap.seats.A;
    const seatB = snap.seats.B;

    const whoRow = (seat, slot) => {
      const bot = log.bots[slot];
      const info = bidExplain(oc, seat);
      const winner = oc && oc.winnerSeat === seat;
      const loser = oc && oc.winnerSeat && oc.winnerSeat !== seat;
      const cls = winner ? 'winner' : (loser ? 'loser' : '');
      return `<div class="who-row ${seat.toLowerCase()} ${cls}">
        <span class="pill ${seat === 'A' ? 'pill-amber' : 'pill-cyan'}">SEAT ${seat}</span>
        <div>
          <div class="who-name">${escapeHtml(bot.name)} <span style="color:#8ea2bd;font-weight:600">v${escapeHtml(bot.version)}</span></div>
          <div class="who-sub">${info.cls === 'ok' ? '<span class="ok">' + escapeHtml(info.text) + '</span>' : info.cls === 'bad' ? '<span class="bad">' + escapeHtml(info.text) + '</span>' : escapeHtml(info.text)}</div>
        </div>
        <div class="who-bid"><div class="n">${escapeHtml(info.big)}</div><div class="t">${winner ? 'WINNER · +' + oc.margin + ' PTS' : info.tag}</div></div>
      </div>`;
    };

    const verdict = explainVerdict(oc, leg, log);
    const tone = verdict.tone === 'a' ? 'win-a' : verdict.tone === 'b' ? 'win-b' : 'none';
    const toneName = verdict.tone === 'a' ? 'Seat A' : verdict.tone === 'b' ? 'Seat B' : 'No winner';
    const vTitle = oc
      ? (oc.winnerSeat ? `${verdict.headline} <small>${oc.reason === 'lower-bid' ? 'lowest valid bid' : oc.reason === 'tie-priority' ? 'tie → fixed seat priority' : 'only valid bid'}</small>` : `No valid bid <small>order unclaimed</small>`)
      : `Order ${String(order.number).padStart(2, '0')} is sealed <small>step forward to open it</small>`;

    const ledger = oc ? ledgerHtml(log, snap, oc, leg) : ledgerHtml(log, snap, null, leg);

    el.why.innerHTML = `<div class="why-head">
        <div class="why-title">ORDER <b>${String(order.number).padStart(2, '0')}</b> / ${RULES.ordersPerDuel}</div>
        <div class="why-meta">
          <span class="pill pill-amber">LEG ${snap.legNumber} OF ${RULES.playings}</span>
          <span class="pill pill-dim">DECISION ${snap.cursor} / ${TOTAL_STEPS}</span>
        </div>
      </div>
      <div class="why-sub">
        <span class="chip">size <b>${order.size}</b> units</span>
        <span class="chip">ceiling <b>${order.ceiling}</b> pts</span>
        <span class="chip">cost <b>${order.cost}</b> pts</span>
        <span class="chip">min valid bid <b>${order.minBid}</b></span>
      </div>
      ${whoRow('A', seatA)}
      ${whoRow('B', seatB)}
      <div class="why-verdict ${oc ? tone : 'none'}">
        <div class="wv-head">${vTitle}</div>
        <div class="wv-detail">${escapeHtml(verdict.detail)}</div>
      </div>
      ${whyStepsHtml(oc, log, leg, snap)}
      ${ledger}
      <div class="why-foot">
        <span>Engine trace: <b>${escapeHtml(oc ? oc.why : 'awaiting bids')}</b></span>
      </div>`;
  }

  function ledgerHtml(log, snap, oc, leg) {
    const nameX = log.bots.X.name;
    const nameY = log.bots.Y.name;
    if (!oc) {
      return `<div class="ledger">
        <div class="cell"><div class="k">MARGIN PAID</div><div class="v">—</div></div>
        <div class="cell"><div class="k">CAPACITY AFTER</div><div class="v">A ${RULES.startCapacity} · B ${RULES.startCapacity}</div></div>
        <div class="cell"><div class="k">LEG SCORE AFTER</div><div class="v">A 0 : 0 B</div></div>
        <div class="cell"><div class="k">DUEL TOTAL AFTER</div><div class="v">0 : 0</div></div>
      </div>`;
    }
    const marginTxt = oc.winnerSeat ? `+${oc.margin} pts` : '—';
    const scoreA = oc.scoreAfter.A;
    const scoreB = oc.scoreAfter.B;
    return `<div class="ledger">
      <div class="cell"><div class="k">MARGIN PAID</div><div class="v">${marginTxt}${oc.winnerSeat ? ` <small>${oc.price} − ${oc.cost}</small>` : ''}</div></div>
      <div class="cell"><div class="k">CAPACITY AFTER</div><div class="v">A ${oc.capAfter.A} · B ${oc.capAfter.B}</div></div>
      <div class="cell"><div class="k">LEG SCORE AFTER</div><div class="v">A ${scoreA} : ${scoreB} B</div></div>
      <div class="cell"><div class="k">DUEL TOTAL AFTER</div><div class="v">${snap.totals.X} : ${snap.totals.Y} <small>${escapeHtml(nameX.slice(0, 3).toUpperCase())} : ${escapeHtml(nameY.slice(0, 3).toUpperCase())}</small></div></div>
    </div>`;
  }

  function paintMatrix(snap) {
    const log = state.log;
    const legIndex = state.legView - 1;
    const leg = log.legs[legIndex];
    const legBase = legIndex * RULES.ordersPerDuel;
    const rows = leg.orders.map((oc, i) => {
      const d = legBase + i;
      const revealed = d < snap.cursor;
      if (!revealed) {
        return `<div class="matrix-row"><span>${String(oc.number).padStart(2, '0')}</span><span>${oc.size}</span><span>${oc.ceiling}</span><span class="wn">·</span><span class="wn">·</span><span class="wn">·</span><span class="wp">·</span></div>`;
      }
      const cell = (seat) => {
        const b = oc.bids[seat];
        if (b.valid) return `<span class="${seat === 'A' ? 'wa' : 'wb'}">${b.bid}</span>`;
        if (b.note === 'pass') return '<span class="wn">pass</span>';
        return '<span class="wn">✕</span>';
      };
      const win = oc.winnerSeat ? `<span class="${oc.winnerSeat === 'A' ? 'wa' : 'wb'}">${oc.winnerSeat}</span>` : '<span class="wn">—</span>';
      const pts = oc.margin !== null ? `<span class="wp">+${oc.margin}</span>` : '<span class="wn" style="text-align:right">—</span>';
      return `<div class="matrix-row ${revealed && d === snap.cursor - 1 ? 'cur' : ''}"><span>${String(oc.number).padStart(2, '0')}</span><span>${oc.size}</span><span>${oc.ceiling}</span>${cell('A')}${cell('B')}${win}${pts}</div>`;
    }).join('');
    el.matrix.innerHTML = `<div class="panel-title">All 30 orders <span class="grow"></span><span style="color:#7f95b2">leg ${state.legView} · ${state.legView === 1 ? 'seat A = Bot A' : 'seat A = Bot B'}</span></div>
      <div class="matrix-head"><span>#</span><span>SZ</span><span>CEIL</span><span>A BID</span><span>B BID</span><span>WIN</span><span style="text-align:right">+PTS</span></div>
      <div class="matrix-body">${rows}</div>`;
  }

  function paintTransport(snap) {
    el.play.innerHTML = state.playing ? `${icon('pause')}<span>Pause</span>` : `${icon('play')}<span>Play</span>`;
    el.slider.value = String(state.cursor);
    el.stepLabel.textContent = `${state.cursor} / ${TOTAL_STEPS}`;
    view.querySelector('#rp-back').disabled = state.cursor <= 0;
    view.querySelector('#rp-fwd').disabled = state.cursor >= TOTAL_STEPS;
    view.querySelector('#rp-reset').disabled = state.cursor === 0 && !state.playing;
    el.selA.disabled = state.playing;
    el.selB.disabled = state.playing;
    el.seed.disabled = state.playing;
  }

  function paintAll() {
    const snap = snapshotAfter(state.log, state.cursor);
    paintMast();
    paintTransport(snap);
    paintNav(snap);
    paintWhy(snap);
    paintMatrix(snap);
  }

  // ---------------------------------------------------------------- playback & navigation

  function stopTimer() {
    if (state.timer !== null) { clearInterval(state.timer); state.timer = null; }
    state.playing = false;
  }

  function startPlay() {
    if (state.playing) return;
    if (state.cursor >= TOTAL_STEPS) { state.cursor = 0; state.legView = 1; }
    state.playing = true;
    paintAll();
    state.timer = setInterval(() => {
      if (state.cursor >= TOTAL_STEPS) { stopTimer(); paintTransport(snapshotAfter(state.log, state.cursor)); return; }
      state.cursor += 1;
      state.legView = decisionRef(state.cursor - 1).legIndex + 1;
      paintAll();
      if (state.cursor >= TOTAL_STEPS) { stopTimer(); paintTransport(snapshotAfter(state.log, state.cursor)); }
    }, Math.round(1000 / state.speed));
  }

  function togglePlay() {
    if (state.playing) { stopTimer(); paintAll(); } else startPlay();
  }

  function setCursor(k, keepLeg) {
    stopTimer();
    state.cursor = Math.max(0, Math.min(TOTAL_STEPS, Math.floor(k)));
    if (!keepLeg && state.cursor > 0) state.legView = decisionRef(state.cursor - 1).legIndex + 1;
    paintAll();
  }

  function jumpToOrder(legIndex, orderIndex) {
    setCursor(legIndex * RULES.ordersPerDuel + orderIndex + 1, true);
  }

  // ---------------------------------------------------------------- export / import overlay

  function hideOverlay() {
    state.overlayMode = null;
    el.overlay.innerHTML = '';
  }

  function openExport() {
    stopTimer();
    state.overlayMode = 'export';
    const text = exportDuelLog(state.log);
    el.overlay.innerHTML = `<div class="overlay"><div class="modal">
      <h3>Export duel log — JSON</h3>
      <p>Format <b>botarena/duel-export/v1</b>: the envelope carries <b>logHash</b> (SHA-256 over the canonical JSON of the log) and the full <b>log</b> (30 orders × 2 playings: every bid, validity, winner, capacity and score). Paste it back with Import JSON to verify — nothing is sent anywhere.</p>
      <textarea id="ov-text" readonly spellcheck="false">${escapeHtml(text)}</textarea>
      <div class="modal-actions">
        <button class="btn primary" id="ov-download">Download .json</button>
        <button class="btn" id="ov-copy">Copy</button>
        <span class="msg" id="ov-msg">logHash ${escapeHtml(state.hash)}</span>
        <button class="btn ghost" id="ov-close">Close</button>
      </div>
    </div></div>`;
    const ta = el.overlay.querySelector('#ov-text');
    el.overlay.querySelector('#ov-download').addEventListener('click', () => {
      downloadText(exportFileName(state.log, state.log.bots.X.key, state.log.bots.Y.key), text);
      el.overlay.querySelector('#ov-msg').textContent = 'Downloaded ' + exportFileName(state.log, state.log.bots.X.key, state.log.bots.Y.key);
    });
    el.overlay.querySelector('#ov-copy').addEventListener('click', async () => {
      let ok = false;
      try { await navigator.clipboard.writeText(text); ok = true; } catch (err) { ta.select(); ok = document.execCommand && document.execCommand('copy'); }
      el.overlay.querySelector('#ov-msg').textContent = ok ? 'Copied ' + text.length + ' characters to the clipboard' : 'Clipboard blocked — select the text and copy manually';
    });
    el.overlay.querySelector('#ov-close').addEventListener('click', () => { hideOverlay(); paintAll(); });
  }

  function openImport() {
    stopTimer();
    state.overlayMode = 'import';
    el.overlay.innerHTML = `<div class="overlay"><div class="modal">
      <h3>Import duel log — JSON</h3>
      <p>Paste an exported envelope (or a bare log). Import checks the structure, re-judges every order against the rulebook, recomputes the SHA-256 and — when both bots are registered versions — re-simulates the duel from the seed to prove the log is authentic. Tampered bids, seeds or hashes are rejected.</p>
      <textarea id="ov-text" spellcheck="false" placeholder="Paste botarena/duel-export/v1 JSON here…"></textarea>
      <div class="modal-actions">
        <button class="btn primary" id="ov-verify">Verify &amp; import</button>
        <button class="btn" id="ov-paste-current">Paste current duel</button>
        <span class="msg" id="ov-msg"></span>
        <button class="btn ghost" id="ov-close">Cancel</button>
      </div>
    </div></div>`;
    const ta = el.overlay.querySelector('#ov-text');
    const msg = el.overlay.querySelector('#ov-msg');
    el.overlay.querySelector('#ov-paste-current').addEventListener('click', () => { ta.value = exportDuelLog(state.log); msg.className = 'msg'; msg.textContent = 'Current duel pasted — press Verify & import'; });
    el.overlay.querySelector('#ov-verify').addEventListener('click', () => {
      const res = importDuelLog(ta.value);
      if (!res.ok) { msg.className = 'msg bad'; msg.textContent = 'Rejected: ' + res.error; return; }
      state.mode = 'imported';
      state.log = res.log;
      state.hash = res.logHash;
      state.resimulated = res.resimulated;
      state.cursor = 0;
      state.legView = 1;
      syncSelectsToLog();
      hideOverlay();
      paintAll();
    });
    el.overlay.querySelector('#ov-close').addEventListener('click', () => { hideOverlay(); paintAll(); });
  }

  function syncSelectsToLog() {
    const log = state.log;
    if (botVersionByKey(log.bots.X.key)) { state.botAKey = log.bots.X.key; el.selA.value = log.bots.X.key; }
    if (botVersionByKey(log.bots.Y.key)) { state.botBKey = log.bots.Y.key; el.selB.value = log.bots.Y.key; }
    state.seed = log.seed;
    el.seed.value = String(log.seed);
  }

  // ---------------------------------------------------------------- events

  el.selA.addEventListener('change', () => { state.botAKey = el.selA.value; loadFromSeed(); });
  el.selB.addEventListener('change', () => { state.botBKey = el.selB.value; loadFromSeed(); });
  el.seed.addEventListener('change', () => { readSeed(); loadFromSeed(); });
  view.querySelector('#rp-load').addEventListener('click', () => { readSeed(); loadFromSeed(); });
  view.querySelector('#rp-reset').addEventListener('click', () => { setCursor(0); state.legView = 1; paintAll(); });
  view.querySelector('#rp-back').addEventListener('click', () => setCursor(state.cursor - 1));
  view.querySelector('#rp-fwd').addEventListener('click', () => setCursor(state.cursor + 1));
  el.play.addEventListener('click', togglePlay);
  el.slider.addEventListener('input', () => { setCursor(Number(el.slider.value)); });
  view.querySelector('#rp-export').addEventListener('click', openExport);
  view.querySelector('#rp-import').addEventListener('click', openImport);

  el.nav.addEventListener('click', (ev) => {
    const legBtn = ev.target.closest('[data-leg]');
    if (legBtn) {
      state.legView = Number(legBtn.dataset.leg);
      paintAll();
      return;
    }
    const chip = ev.target.closest('[data-order]');
    if (chip) jumpToOrder(state.legView - 1, Number(chip.dataset.order));
  });
  el.matrix.addEventListener('click', (ev) => {
    const row = ev.target.closest('.matrix-row');
    if (!row) return;
    const rows = [...el.matrix.querySelectorAll('.matrix-row')];
    const idx = rows.indexOf(row);
    if (idx >= 0) jumpToOrder(state.legView - 1, idx);
  });

  function onKey(ev) {
    if (state.overlayMode) { if (ev.key === 'Escape') { hideOverlay(); paintAll(); } return; }
    const t = ev.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
    if (ev.key === 'ArrowRight') { ev.preventDefault(); setCursor(state.cursor + 1); }
    else if (ev.key === 'ArrowLeft') { ev.preventDefault(); setCursor(state.cursor - 1); }
    else if (ev.key === ' ') { ev.preventDefault(); togglePlay(); }
  }
  window.addEventListener('keydown', onKey);

  const startCursor = state.cursor;
  loadFromSeed();
  if (startCursor > 0) {
    state.cursor = startCursor;
    state.legView = decisionRef(state.cursor - 1).legIndex + 1;
    paintAll();
  }

  return {
    destroy() { stopTimer(); window.removeEventListener('keydown', onKey); },
    getState() {
      const snap = snapshotAfter(state.log, state.cursor);
      return {
        screen: 'replay', mode: state.mode, seed: state.log.seed, hash: state.hash, cursor: state.cursor,
        playing: state.playing, resimulated: state.resimulated, leg: snap.legNumber, order: snap.orderNumber,
        result: state.log.result, overlay: state.overlayMode, hashOk: true,
      };
    },
    play: startPlay,
    pause() { stopTimer(); paintAll(); },
    setCursor,
    openExport,
    openImport,
    openOverlay(mode) { if (mode === 'import') openImport(); else openExport(); },
    closeOverlay() { hideOverlay(); paintAll(); },
    importText(text) {
      const res = importDuelLog(text);
      if (!res.ok) return res;
      state.mode = 'imported'; state.log = res.log; state.hash = res.logHash; state.resimulated = res.resimulated;
      state.cursor = 0; state.legView = 1; syncSelectsToLog(); hideOverlay(); paintAll();
      return res;
    },
    exportText() { return exportDuelLog(state.log); },
  };
}

// ---------------------------------------------------------------- rule-step explanation

function whyStepsHtml(oc, log, leg, snap) {
  if (!oc) return '';
  const nameA = log.bots[leg.seats.A].name;
  const nameB = log.bots[leg.seats.B].name;
  const describe = (rec) => rec.valid ? 'valid bid ' + rec.bid : rec.note === 'pass' ? 'passed' : 'invalid (' + rec.note.replace(/-/g, ' ') + ')';
  const step1 = 'Bids: Seat A ' + nameA + ' ' + describe(oc.bids.A) + ' · Seat B ' + nameB + ' ' + describe(oc.bids.B) + '.';
  let step2;
  if (oc.reason === 'lower-bid') step2 = 'Rule: lowest valid bid wins — ' + oc.price + ' beats ' + Math.max(oc.bids.A.bid, oc.bids.B.bid) + '.';
  else if (oc.reason === 'tie-priority') step2 = 'Rule: equal valid bids at ' + oc.price + ' → the fixed tie priority awards the order to Seat A.';
  else if (oc.reason === 'only-valid') step2 = 'Rule: only one valid bid (' + oc.price + ') → it wins the order.';
  else step2 = 'Rule: no valid bid → the order is unclaimed; nobody spends capacity or scores.';
  let step3;
  if (oc.winnerSeat) {
    step3 = 'Ledger: Seat ' + oc.winnerSeat + ' ' + log.bots[leg.seats[oc.winnerSeat]].name + ' earns ' + oc.price + ' − ' + oc.cost + ' = +' + oc.margin + ' pts · capacity ' + oc.capBefore[oc.winnerSeat] + ' → ' + oc.capAfter[oc.winnerSeat] + ' · score ' + oc.scoreAfter[oc.winnerSeat] + '.';
  } else {
    step3 = 'Ledger: capacity unchanged (A ' + oc.capAfter.A + ' · B ' + oc.capAfter.B + ') · score unchanged (A ' + oc.scoreAfter.A + ' : ' + oc.scoreAfter.B + ' B).';
  }
  return `<div class="why-steps">
    <div class="ws"><span class="ws-n">1</span><span>${escapeHtml(step1)}</span></div>
    <div class="ws"><span class="ws-n">2</span><span>${escapeHtml(step2)}</span></div>
    <div class="ws"><span class="ws-n">3</span><span>${escapeHtml(step3)}</span></div>
  </div>`;
}

// ---------------------------------------------------------------- bid explanation

function bidExplain(oc, seat) {
  if (!oc) return { cls: '', text: 'sealed bid — not revealed yet', tag: 'SEALED', big: '?' };
  const rec = oc.bids[seat];
  switch (rec.note) {
    case 'valid':
      return { cls: 'ok', text: `VALID — bid ${rec.bid} > cost ${oc.cost}, ≤ ceiling ${oc.ceiling}, capacity ${oc.capBefore[seat]} ≥ ${oc.size}`, tag: 'VALID', big: String(rec.bid) };
    case 'pass':
      return { cls: '', text: 'PASSED — the bot submitted no bid', tag: 'PASS', big: 'PASS' };
    case 'below-cost':
      return { cls: 'bad', text: `INVALID — bid ${rec.bid} is not above cost ${oc.cost}`, tag: 'INVALID', big: String(rec.bid) };
    case 'above-ceiling':
      return { cls: 'bad', text: `INVALID — bid ${rec.bid} is above ceiling ${oc.ceiling}`, tag: 'INVALID', big: String(rec.bid) };
    case 'no-capacity':
      return { cls: 'bad', text: `INVALID — capacity ${oc.capBefore[seat]} < order size ${oc.size}`, tag: 'INVALID', big: String(rec.bid) };
    case 'not-integer':
      return { cls: 'bad', text: 'INVALID — bid is not a whole number', tag: 'INVALID', big: '—' };
    default:
      return { cls: 'bad', text: 'INVALID — bot threw an error', tag: 'INVALID', big: '—' };
  }
}