// BotArena — entry module.
// Builds the single-page shell (top bar + view), routes between the five screens and
// exposes `window.__botarena` for scripted checks. Everything is local ES modules; there
// is no network request, no build step and no framework.

import { APP, DEFAULT_ARENA_SEED } from './config.js';
import { BUILTIN_BOTS, BOT_VERSIONS, botVersionByKey } from './bots.js';
import { runDuel, snapshotAfter, TOTAL_STEPS } from './engine.js';
import { exportDuelLog, importDuelLog, hashDuelLog } from './duel-log.js';
import { runRoundRobin } from './league.js';
import { compareBotVersions } from './compare.js';
import { injectStyles } from './styles.js';
import { TABS, topbarHtml } from './ui-shell.js';
import { mountArena } from './ui-arena.js';
import { mountReplay } from './ui-replay.js';
import { mountLeaderboard } from './ui-leaderboard.js';
import { mountCompare } from './ui-compare.js';
import { mountDeveloper } from './ui-developer.js';

injectStyles();

const app = document.getElementById('app');
app.innerHTML = '<div id="topbar-slot"></div><main id="view"></main>';
const topbarSlot = document.getElementById('topbar-slot');
const view = document.getElementById('view');

const MOUNTS = {
  arena: mountArena,
  replay: mountReplay,
  leaderboard: mountLeaderboard,
  compare: mountCompare,
  developer: mountDeveloper,
};

let current = null;
let currentTab = null;

/** Parse URL query parameters: shot, step, seed, a, b, x, y, opps. */
function parseParams() {
  const q = new URLSearchParams(location.search);
  const params = {};
  for (const [k, v] of q.entries()) params[k] = v;
  if (params.step !== undefined) {
    const n = Number(params.step);
    params.step = Number.isFinite(n) ? Math.floor(n) : 0;
  }
  if (params.seed !== undefined) {
    const n = Number(params.seed);
    params.seed = Number.isFinite(n) ? Math.max(0, Math.min(0xffffffff, Math.floor(n))) : DEFAULT_ARENA_SEED;
  }
  if (typeof params.opps === 'string') params.opps = params.opps.split(',').filter(Boolean);
  return params;
}

const ctx = {
  navigate(tab, params) {
    switchTab(tab, params || {});
  },
};

/** Tear down the current screen and mount `tab` with `params`. */
function switchTab(tab, params = {}) {
  const def = TABS.find((t) => t.id === tab) || TABS[0];
  if (current) {
    try { current.handle.destroy(); } catch (err) { /* keep routing even if a screen fails to clean up */ }
    current = null;
  }
  topbarSlot.innerHTML = topbarHtml(def.id);
  const handle = MOUNTS[def.id](view, ctx, params);
  current = { tab: def.id, handle };
  currentTab = def.id;
  const markReady = () => {
    if (params.shot) {
      requestAnimationFrame(() => requestAnimationFrame(() => { window.__shotReady = true; }));
    } else {
      window.__shotReady = true;
    }
  };
  markReady();
  return handle;
}

topbarSlot.addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-tab]');
  if (btn && btn.dataset.tab !== currentTab) switchTab(btn.dataset.tab, {});
});

// Scripted checks / power users: inspect state and call the engine from the console.
window.__botarena = {
  get tab() { return currentTab; },
  get state() { return current ? current.handle.getState() : null; },
  get handle() { return current ? current.handle : null; },
  switchTab,
  api: {
    APP,
    DEFAULT_ARENA_SEED,
    TOTAL_STEPS,
    BUILTIN_BOTS,
    BOT_VERSIONS,
    botVersionByKey,
    runDuel,
    snapshotAfter,
    exportDuelLog,
    importDuelLog,
    hashDuelLog,
    runRoundRobin,
    compareBotVersions,
  },
};

const initialParams = parseParams();
const initialTab = typeof initialParams.shot === 'string' && MOUNTS[initialParams.shot] ? initialParams.shot : 'arena';
switchTab(initialTab, initialParams);