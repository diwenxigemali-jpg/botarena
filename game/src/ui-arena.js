// BotArena — Screen 1: Arena / live duel.
// Pick Bot A and Bot B, pick a seed, and watch the duel order by order: both bids, the
// winner, each bot's capacity left and the running score, with play, pause, step forward
// and step back. The duel is computed once by the deterministic engine; playback reveals
// its 60 decisions (30 orders × 2 playings) one at a time.

import { DEFAULT_ARENA_SEED, PLAYBACK_SPEEDS, RULES } from './config.js';
import { BUILTIN_BOTS, botVersionByKey } from './bots.js';
import { runDuel, snapshotAfter, TOTAL_STEPS } from './engine.js';
import { hashDuelLog, shortHash } from './duel-log.js';
import { topbarHtml, mastheadHtml, botSelectOptions, icon, escapeHtml, explainVerdict, exportFileName } from './ui-shell.js';

/** Mount the Arena screen into `view` and return its lifecycle handle. */
export function mountArena(view, ctx, params = {}) {
  const state = {
    botAKey: params.a && botVersionByKey(params.a) ? params.a : BUILTIN_BOTS[0].key,
    botBKey: params.b && botVersionByKey(params.b) ? params.b : 'taktik-v2',
    seed: params.seed !== undefined && Number.isFinite(Number(params.seed)) ? (Number(params.seed) >>> 0) : DEFAULT_ARENA_SEED,
    cursor: Number.isFinite(Number(params.step)) ? Math.max(0, Math.min(TOTAL_STEPS, Math.floor(Number(params.step)))) : 0,
    playing: false,
    speed: 1,
    log: null,
    hash: '',
    timer: null,
  };

  view.innerHTML = `<div class="screen" style="padding-top:0">
    <div id="arena-mast" style="flex:0 0 84px;margin-top:10px"></div>
    <div class="controls" style="margin-top:8px">
      <span class="pill pill-amber" style="height:26px">Bot A</span>
      <select class="sel" id="arena-a" style="width:172px" aria-label="Bot A">${botSelectOptions(state.botAKey)}</select>
      <span class="ctl-label">vs</span>
      <span class="pill pill-cyan" style="height:26px">Bot B</span>
      <select class="sel" id="arena-b" style="width:172px" aria-label="Bot B">${botSelectOptions(state.botBKey)}</select>
      <span class="ctl-label" style="margin-left:4px">Seed</span>
      <input class="inp seed" id="arena-seed" type="number" min="0" max="4294967295" step="1" value="${state.seed}" aria-label="Seed">
      <button class="btn primary" id="arena-run">Run duel</button>
      <span class="sep"></span>
      <button class="btn icon" id="arena-reset" title="Back to order 1">${icon('reset')}</button>
      <button class="btn icon" id="arena-back" title="Step back">${icon('back')}</button>
      <button class="btn primary" id="arena-play" style="width:92px">${icon('play')}<span>Play</span></button>
      <button class="btn icon" id="arena-fwd" title="Step forward">${icon('fwd')}</button>
      <span class="sep"></span>
      ${PLAYBACK_SPEEDS.map((s) => `<button class="btn small speed" data-speed="${s}">${s}×</button>`).join('')}
      <span class="gap"></span>
      <button class="btn" id="arena-to-replay">Open in Replay ${icon('arrow')}</button>
    </div>
    <div id="arena-stage" class="arena-stage"></div>
    <section id="arena-ticker" class="ticker panel"></section>
  </div>`;

  const el = {
    mast: view.querySelector('#arena-mast'),
    stage: view.querySelector('#arena-stage'),
    ticker: view.querySelector('#arena-ticker'),
    selA: view.querySelector('#arena-a'),
    selB: view.querySelector('#arena-b'),
    seed: view.querySelector('#arena-seed'),
    play: view.querySelector('#arena-play'),
    speedBtns: [...view.querySelectorAll('.speed')],
  };

  function rebuild() {
    stopTimer();
    state.log = runDuel(state.seed, botVersionByKey(state.botAKey), botVersionByKey(state.botBKey));
    state.hash = hashDuelLog(state.log);
    state.cursor = 0;
    paintMast();
    paint();
  }

  function paintMast() {
    const log = state.log;
    const specA = botVersionByKey(log.bots.X.key);
    const specB = botVersionByKey(log.bots.Y.key);
    el.mast.innerHTML = mastheadHtml({
      seed: log.seed,
      hashShort: shortHash(state.hash, 16),
      rightHtml: `<span class="pill pill-ok">Engine verified · deterministic</span>
        <div class="det-note"><b>${escapeHtml(log.bots.X.name)} v${escapeHtml(log.bots.X.version)}</b> vs <b>${escapeHtml(log.bots.Y.name)} v${escapeHtml(log.bots.Y.version)}</b><br>SHA-256 over canonical JSON · same seed + same bots ⇒ byte-identical log</div>`,
    });
    return { specA, specB };
  }

  function paintTransport() {
    el.play.innerHTML = state.playing ? `${icon('pause')}<span>Pause</span>` : `${icon('play')}<span>Play</span>`;
    view.querySelector('#arena-back').disabled = state.cursor <= 0;
    view.querySelector('#arena-fwd').disabled = state.cursor >= TOTAL_STEPS;
    view.querySelector('#arena-reset').disabled = state.cursor === 0 && !state.playing;
    for (const b of el.speedBtns) b.classList.toggle('active', Number(b.dataset.speed) === state.speed);
    el.selA.disabled = state.playing;
    el.selB.disabled = state.playing;
    el.seed.disabled = state.playing;
    view.querySelector('#arena-run').disabled = state.playing;
  }

  function paint() {
    const log = state.log;
    const snap = snapshotAfter(log, state.cursor);
    paintTransport();
    el.stage.innerHTML = arenaStageHtml(log, snap);
    el.ticker.innerHTML = arenaTickerHtml(log, snap);
  }

  function stopTimer() {
    if (state.timer !== null) { clearInterval(state.timer); state.timer = null; }
    state.playing = false;
  }

  function startPlay() {
    if (state.playing) return;
    if (state.cursor >= TOTAL_STEPS) state.cursor = 0;
    state.playing = true;
    paint();
    state.timer = setInterval(() => {
      if (state.cursor >= TOTAL_STEPS) { stopTimer(); paintTransport(); return; }
      state.cursor += 1;
      paint();
      if (state.cursor >= TOTAL_STEPS) { stopTimer(); paintTransport(); }
    }, Math.round(1000 / state.speed));
  }

  function togglePlay() {
    if (state.playing) { stopTimer(); paint(); } else startPlay();
  }

  function stepBy(delta) {
    stopTimer();
    state.cursor = Math.max(0, Math.min(TOTAL_STEPS, state.cursor + delta));
    paint();
  }

  function readSeed() {
    const raw = Number(el.seed.value);
    const seed = Number.isFinite(raw) ? Math.floor(raw) : DEFAULT_ARENA_SEED;
    state.seed = Math.max(0, Math.min(0xffffffff, seed));
    el.seed.value = String(state.seed);
  }

  // ---- events
  el.selA.addEventListener('change', () => { state.botAKey = el.selA.value; rebuild(); });
  el.selB.addEventListener('change', () => { state.botBKey = el.selB.value; rebuild(); });
  el.seed.addEventListener('change', () => { readSeed(); rebuild(); });
  view.querySelector('#arena-run').addEventListener('click', () => { readSeed(); rebuild(); startPlay(); });
  view.querySelector('#arena-reset').addEventListener('click', () => { stopTimer(); state.cursor = 0; paint(); });
  view.querySelector('#arena-back').addEventListener('click', () => stepBy(-1));
  view.querySelector('#arena-fwd').addEventListener('click', () => stepBy(1));
  el.play.addEventListener('click', togglePlay);
  for (const b of el.speedBtns) {
    b.addEventListener('click', () => {
      state.speed = Number(b.dataset.speed);
      if (state.playing) { stopTimer(); startPlay(); } else paintTransport();
    });
  }
  view.querySelector('#arena-to-replay').addEventListener('click', () => {
    stopTimer();
    ctx.navigate('replay', { a: state.botAKey, b: state.botBKey, seed: state.seed, step: state.cursor });
  });

  const startCursor = state.cursor;
  rebuild();
  if (startCursor > 0) { state.cursor = startCursor; paint(); }

  return {
    destroy() { stopTimer(); },
    getState() {
      const snap = snapshotAfter(state.log, state.cursor);
      return {
        screen: 'arena', botA: state.botAKey, botB: state.botBKey, seed: state.seed, hash: state.hash,
        cursor: state.cursor, playing: state.playing, speed: state.speed,
        totals: snap.totals, capacity: snap.capacity, leg: snap.legNumber, order: snap.orderNumber,
        result: state.log.result, finished: snap.finished,
      };
    },
    play: startPlay,
    pause() { stopTimer(); paint(); },
    stepBy,
    setCursor(k) { stopTimer(); state.cursor = Math.max(0, Math.min(TOTAL_STEPS, k)); paint(); },
  };
}

// ---------------------------------------------------------------- stage markup

function arenaStageHtml(log, snap) {
  const last = snap.lastOutcome;
  const finished = snap.finished;
  const order = last || log.orders[snap.orderIndex];
  const seatA = snap.seats.A;
  const seatB = snap.seats.B;
  const cardA = botCardHtml('A', seatA, log, snap);
  const cardB = botCardHtml('B', seatB, log, snap);

  let verdictHtml;
  if (finished) {
    const tone = log.winnerSlot === 'X' ? 'win-a' : log.winnerSlot === 'Y' ? 'win-b' : 'none';
    verdictHtml = `<div class="verdict ${tone}"><div><b>${escapeHtml(log.result)}</b> — final after two playings with seats swapped (${log.totals.X} – ${log.totals.Y}). Use Open in Replay to step through every order.</div></div>`;
  } else if (!last) {
    verdictHtml = `<div class="verdict none"><div><b>SEALED BIDS.</b> Both bots see the order size, the price ceiling and their own capacity. Press Play, or Step, to open order 1.</div></div>`;
  } else {
    const v = explainVerdict(last, log.legs[snap.legIndex], log);
    verdictHtml = `<div class="verdict ${v.tone === 'a' ? 'win-a' : v.tone === 'b' ? 'win-b' : 'none'}"><div><b>${escapeHtml(v.headline)}.</b> ${escapeHtml(v.detail)}</div></div>`;
  }

  const bidbox = (seat, slot) => {
    const name = log.bots[slot].name;
    const rec = last ? last.bids[seat] : null;
    const winner = last && last.winnerSlot === slot;
    let bidText = '?';
    let sub = 'sealed bid';
    if (rec) {
      if (rec.bid !== null && rec.note !== 'not-integer') bidText = String(rec.bid);
      else bidText = '—';
      if (rec.valid) {
        if (winner) sub = `WINNER · +${last.margin} pts (bid ${rec.bid} − cost ${order.cost})`;
        else if (last.winnerSeat) sub = `valid · outbid at ${last.price}`;
        else sub = 'valid';
      } else if (rec.note === 'pass') sub = 'passed';
      else sub = 'invalid · ' + rec.note.replace(/-/g, ' ');
    }
    return `<div class="bidbox ${seat === 'A' ? 'a' : 'b'} ${winner ? 'winner' : last ? 'loser' : ''}">
      <div class="who">${escapeHtml(name.toUpperCase())} · SEAT ${seat}</div>
      <div class="bid">${escapeHtml(bidText)}${rec && rec.valid ? '<small>pts</small>' : ''}</div>
      <div class="sub">${escapeHtml(sub)}</div>
    </div>`;
  };

  return `${cardA}
    <section class="order-card panel">
      <div class="order-head">
        <div class="order-no">ORDER <b>${String(order.number).padStart(2, '0')}</b> / ${RULES.ordersPerDuel}</div>
        <div class="order-meta">
          <span class="pill pill-amber">LEG ${snap.legNumber} OF ${RULES.playings}</span>
          <span class="pill pill-dim">${log.seatsShort || (snap.legNumber === 1 ? 'Seat A = Bot A' : 'Seat A = Bot B')}</span>
        </div>
      </div>
      <div class="stat-row">
        <div class="stat"><div class="k">SIZE</div><div class="v">${order.size}<small>units</small></div></div>
        <div class="stat"><div class="k">CEILING</div><div class="v">${order.ceiling}<small>pts</small></div></div>
        <div class="stat"><div class="k">COST · 3/UNIT</div><div class="v">${order.cost}<small>pts</small></div></div>
        <div class="stat"><div class="k">MIN VALID BID</div><div class="v">${order.minBid}<small>pts</small></div></div>
      </div>
      <div class="faceoff">
        ${bidbox('A', seatA)}
        <div class="vs">VS</div>
        ${bidbox('B', seatB)}
      </div>
      ${verdictHtml}
    </section>
    ${cardB}`;
}

function botCardHtml(seat, slot, log, snap) {
  const bot = log.bots[slot];
  const spec = botVersionByKey(bot.key);
  const isSeatA = seat === 'A';
  const winner = snap.lastOutcome && snap.lastOutcome.winnerSlot === slot;
  const score = snap.totals[slot];
  const capacity = snap.capacity[slot];
  const rec = snap.lastOutcome ? snap.lastOutcome.bids[seat] : null;
  const pips = Array.from({ length: RULES.startCapacity }, (_, i) => `<i class="cap-pip ${i < capacity ? 'left' : ''}"></i>`).join('');

  let bidVal = '—';
  let bidTag = '<span class="tag dim">SEALED</span>';
  let bidClass = '';
  if (rec) {
    if (rec.valid) bidVal = String(rec.bid);
    else if (rec.bid !== null && rec.note !== 'not-integer') bidVal = String(rec.bid);
    else if (rec.note === 'pass') bidVal = 'PASS';
    else bidVal = '—';
    if (winner) { bidTag = `<span class="tag" style="color:var(--mint)">WINNER +${snap.lastOutcome.margin}</span>`; bidClass = 'won'; }
    else if (rec.valid) bidTag = '<span class="tag dim">VALID · OUTBID</span>';
    else if (rec.note === 'pass') bidTag = '<span class="tag dim">PASSED</span>';
    else bidTag = `<span class="tag bad">INVALID</span>`;
  }

  return `<section class="bot-card panel seat-${seat.toLowerCase()} ${winner ? 'winner' : ''}">
    <div class="bot-head">
      <span class="bot-slot">BOT ${slot} · SEAT ${seat}</span>
      ${isSeatA ? '<span class="pill pill-amber">TIE PRIORITY</span>' : '<span class="pill pill-cyan">SEAT B</span>'}
    </div>
    <div class="bot-name">${escapeHtml(bot.name)}</div>
    <div class="bot-ver">v${escapeHtml(bot.version)} · ${escapeHtml(spec ? spec.codename : '')} — ${escapeHtml(spec ? spec.summary : '')}</div>
    <div class="bot-score"><span class="num">${score}</span><span class="unit">POINTS · RUNNING TOTAL</span></div>
    <div class="cap-label"><span>CAPACITY LEFT</span><b>${capacity} / ${RULES.startCapacity}</b></div>
    <div class="cap-pips">${pips}</div>
    <div class="bot-bid ${bidClass}">
      <div><div class="lbl">BID · ORDER ${String(snap.orderNumber).padStart(2, '0')}</div><div class="val">${escapeHtml(bidVal)}</div></div>
      ${bidTag}
    </div>
  </section>`;
}

function arenaTickerHtml(log, snap) {
  const rows = [];
  const start = Math.max(0, snap.cursor - 5);
  for (let d = start; d < snap.cursor; d++) {
    const legIndex = d < RULES.ordersPerDuel ? 0 : 1;
    const leg = log.legs[legIndex];
    const oc = leg.orders[d % RULES.ordersPerDuel];
    const winName = oc.winnerSeat ? log.bots[leg.seats[oc.winnerSeat]].name : 'unclaimed';
    const winClass = oc.winnerSeat === 'A' ? 'tk-a' : oc.winnerSeat === 'B' ? 'tk-b' : 'tk-mut';
    rows.push(`<div class="ticker-row">
      <span>#${String(oc.number).padStart(2, '0')}</span>
      <span class="tk-mut">L${leg.leg}</span>
      <span class="tk-mut">${oc.size}u · ceil ${oc.ceiling}</span>
      <span class="${oc.bids.A.valid ? 'tk-a' : 'tk-mut'}">${oc.bids.A.valid ? oc.bids.A.bid : oc.bids.A.note === 'pass' ? 'pass' : '✕'}</span>
      <span class="${oc.bids.B.valid ? 'tk-b' : 'tk-mut'}">${oc.bids.B.valid ? oc.bids.B.bid : oc.bids.B.note === 'pass' ? 'pass' : '✕'}</span>
      <span class="tk-win ${winClass}">${escapeHtml(winName)}${oc.winnerSeat ? ' · ' + oc.winnerSeat : ''}</span>
      <span class="${oc.margin !== null ? 'tk-win' : 'tk-mut'}">${oc.margin !== null ? '+' + oc.margin : '—'}</span>
      <span class="tk-mut">A ${oc.scoreAfter.A} : ${oc.scoreAfter.B} B</span>
    </div>`);
  }
  const nameX = log.bots.X.name;
  const nameY = log.bots.Y.name;
  const live = snap.finished
    ? `<span class="pill pill-ok">FINAL · ${escapeHtml(log.result)}</span>`
    : `<span class="pill pill-amber">DECISION ${snap.cursor} / ${TOTAL_STEPS}</span>`;
  const body = rows.length
    ? rows.join('')
    : `<div class="ticker-empty">No orders opened yet — press Play or Step to reveal the first sealed bids.</div>`;
  return `<div class="ticker-head">
      <span class="ticker-title">PLAY-BY-PLAY</span>
      <span class="pill pill-dim">${snap.finished ? 'DUEL COMPLETE' : 'LEG ' + snap.legNumber + ' OF ' + RULES.playings}</span>
      <span class="ticker-sums">
        <span style="color:var(--amber-hi)">${escapeHtml(nameX)} <b>${snap.totals.X}</b></span>
        <span style="color:var(--cyan-hi)">${escapeHtml(nameY)} <b>${snap.totals.Y}</b></span>
        ${live}
      </span>
    </div>
    <div class="ticker-cols">
      <span>#</span><span>LEG</span><span>ORDER</span><span>SEAT A BID</span><span>SEAT B BID</span><span>WINNER</span><span>MARGIN</span><span>SCORE AFTER</span>
    </div>
    ${body}`;
}