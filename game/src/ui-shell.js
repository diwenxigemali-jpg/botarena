// BotArena — shared UI shell: HTML escaping, inline SVG icons, the top navigation bar,
// the seed + log-hash masthead and small formatting helpers used by every screen.

import { BUILTIN_BOTS, BOT_VERSIONS } from './bots.js';
import { RULES } from './config.js';

export const TABS = [
  { id: 'arena', label: 'Arena' },
  { id: 'replay', label: 'Replay' },
  { id: 'leaderboard', label: 'Leaderboard' },
  { id: 'compare', label: 'Compare' },
  { id: 'developer', label: 'Developer' },
];

const ICONS = {
  play: '<svg viewBox="0 0 12 12"><path d="M2.4 1.4v9.2L10.6 6z"/></svg>',
  pause: '<svg viewBox="0 0 12 12"><path d="M2 1.4h3.1v9.2H2zM6.9 1.4H10v9.2H6.9z"/></svg>',
  back: '<svg viewBox="0 0 12 12"><path d="M1.4 1.4h1.8v9.2H1.4zM10.6 1.4v9.2L4.1 6z"/></svg>',
  fwd: '<svg viewBox="0 0 12 12"><path d="M8.8 1.4h1.8v9.2H8.8zM1.4 1.4v9.2L7.9 6z"/></svg>',
  reset: '<svg viewBox="0 0 12 12"><path d="M6 1.2a4.8 4.8 0 1 0 4.6 6.2H8.9A3.2 3.2 0 1 1 6 2.8c.9 0 1.7.4 2.3 1H6.6v1.6h4.2V1.2H9.2v1.1A4.8 4.8 0 0 0 6 1.2z"/></svg>',
  arrow: '<svg viewBox="0 0 12 12"><path d="M1.5 5.2h6.2L5.4 2.9l1-1L10.8 6 6.4 10.1l-1-1 2.3-2.3H1.5z"/></svg>',
};

export function icon(name) {
  return ICONS[name] || '';
}

/** Escape text for safe insertion into an HTML template. */
export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

/** Top navigation bar; buttons carry data-tab so the shell can delegate clicks. */
export function topbarHtml(activeTab) {
  const nav = TABS.map((t) => `<button data-tab="${t.id}" class="${t.id === activeTab ? 'active' : ''}">${t.label}</button>`).join('');
  return `<header class="topbar">
    <div class="brand">
      <svg class="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
        <path d="M16 2.5 27.7 9.2v13.6L16 29.5 4.3 22.8V9.2z" fill="#12233d" stroke="#ffb347" stroke-width="2.2"/>
        <rect x="10" y="14" width="3.2" height="9" rx="1" fill="#ffb347"/>
        <rect x="14.5" y="10" width="3.2" height="13" rx="1" fill="#ffd27d"/>
        <rect x="19" y="16" width="3.2" height="7" rx="1" fill="#4fd6e8"/>
      </svg>
      <span class="brand-name">BOTARENA</span>
      <span class="brand-tag">Sealed-bid delivery league</span>
    </div>
    <nav class="nav">${nav}</nav>
  </header>`;
}

/**
 * Determinism masthead: the seed and the short log hash in ~50px type (readable in a
 * 1280px-wide screenshot), plus a right-hand slot for verification badges and actions.
 */
export function mastheadHtml(info) {
  return `<section class="masthead">
    <div class="det-block det-seed">
      <div class="det-label">Seed</div>
      <div class="det-value">${escapeHtml(info.seed)}</div>
    </div>
    <div class="det-block det-hash">
      <div class="det-label">Duel-log hash · SHA-256</div>
      <div class="det-value">${escapeHtml(info.hashShort)}</div>
    </div>
    <div class="det-right">${info.rightHtml || ''}</div>
  </section>`;
}

/** Options for a bot select: every built-in latest first, then the other versions grouped. */
export function botSelectOptions(selectedKey) {
  const latest = BUILTIN_BOTS.map((b) => `<option value="${b.key}" ${b.key === selectedKey ? 'selected' : ''}>${escapeHtml(b.name)} v${escapeHtml(b.version)} — ${escapeHtml(b.codename)}</option>`).join('');
  const others = BOT_VERSIONS.filter((v) => !BUILTIN_BOTS.includes(v))
    .map((b) => `<option value="${b.key}" ${b.key === selectedKey ? 'selected' : ''}>${escapeHtml(b.name)} v${escapeHtml(b.version)} — ${escapeHtml(b.codename)}</option>`).join('');
  return latest + others;
}

/** Options for the comparison screen: every version, labelled with bot + version. */
export function versionSelectOptions(selectedKey) {
  return BOT_VERSIONS.map((b) => `<option value="${b.key}" ${b.key === selectedKey ? 'selected' : ''}>${escapeHtml(b.name)} v${escapeHtml(b.version)} · ${escapeHtml(b.codename)}</option>`).join('');
}

/** Human line for a seat badge. */
export function seatPill(seat) {
  if (seat === 'A') return `<span class="pill pill-amber">Seat A · tie priority</span>`;
  return `<span class="pill pill-cyan">Seat B</span>`;
}

/** Why an order was won or lost, as a headline + one-sentence detail + tone. */
export function explainVerdict(outcome, leg, log) {
  const nameOf = (seat) => log.bots[leg.seats[seat]].name;
  if (!outcome) {
    return { tone: 'none', headline: 'Order not revealed yet', detail: 'Press Play or Step to reveal both sealed bids for this order.' };
  }
  if (outcome.reason === 'lower-bid') {
    const w = outcome.winnerSeat;
    const l = w === 'A' ? 'B' : 'A';
    return {
      tone: w === 'A' ? 'a' : 'b',
      headline: nameOf(w) + ' wins the order',
      detail: 'Lower valid bid: ' + outcome.price + ' < ' + outcome.bids[l].bid + '. ' + nameOf(w) + ' spends ' + outcome.size + ' capacity and earns +' + outcome.margin + ' points (bid ' + outcome.price + ' − cost ' + outcome.cost + ').',
    };
  }
  if (outcome.reason === 'tie-priority') {
    const w = outcome.winnerSeat;
    return {
      tone: w === 'A' ? 'a' : 'b',
      headline: nameOf(w) + ' wins on tie priority',
      detail: 'Both bots bid ' + outcome.price + '. Equal valid bids go to Seat A, so ' + nameOf(w) + ' (Seat A) takes the order: +' + outcome.margin + ' points, capacity ' + outcome.capBefore[w] + ' → ' + outcome.capAfter[w] + '.',
    };
  }
  if (outcome.reason === 'only-valid') {
    const w = outcome.winnerSeat;
    const l = w === 'A' ? 'B' : 'A';
    return {
      tone: w === 'A' ? 'a' : 'b',
      headline: nameOf(w) + ' wins unopposed',
      detail: nameOf(l) + ' ' + noteText(outcome.bids[l], outcome) + ', so ' + nameOf(w) + '\'s valid bid of ' + outcome.price + ' wins: +' + outcome.margin + ' points (bid ' + outcome.price + ' − cost ' + outcome.cost + ').',
    };
  }
  return {
    tone: 'none',
    headline: 'No valid bid — order unclaimed',
    detail: nameOf('A') + ' ' + noteText(outcome.bids.A, outcome) + '; ' + nameOf('B') + ' ' + noteText(outcome.bids.B, outcome) + '. Nobody spends capacity or scores.',
  };
}

/** Plain-language note for a bid record ({ bid, valid, note }). */
export function noteText(bidRecord, outcome) {
  switch (bidRecord.note) {
    case 'valid': return 'bid ' + bidRecord.bid + ' is valid (' + outcome.cost + ' < ' + bidRecord.bid + ' ≤ ' + outcome.ceiling + ')';
    case 'pass': return 'passed';
    case 'below-cost': return 'bid ' + bidRecord.bid + ' is not above cost ' + outcome.cost;
    case 'above-ceiling': return 'bid ' + bidRecord.bid + ' is above ceiling ' + outcome.ceiling;
    case 'no-capacity': return 'lacks capacity';
    case 'not-integer': return 'bid was not a whole number';
    default: return 'bid could not be used';
  }
}

/** Short text for a bid cell (used in tables). */
export function bidCell(bidRecord) {
  if (bidRecord.valid) return String(bidRecord.bid);
  if (bidRecord.note === 'pass') return 'pass';
  if (bidRecord.bid !== null) return bidRecord.bid + '✕';
  return '—';
}

/** A timestamp-free, deterministic file name for a duel export. */
export function exportFileName(log, botAKey, botBKey) {
  return 'botarena_' + log.seed + '_' + botAKey + '_vs_' + botBKey + '.json';
}

/** Trigger a browser download of a text file (Blob URL, nothing leaves the page). */
export function downloadText(filename, text) {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Rule chips shared by Arena and Developer. */
export function ruleChips() {
  return `<span class="chip"><b>${RULES.ordersPerDuel}</b> orders</span>
    <span class="chip">size <b>${RULES.minOrderSize}–${RULES.maxOrderSize}</b></span>
    <span class="chip">ceiling <b>${RULES.minCeiling}–${RULES.maxCeiling}</b></span>
    <span class="chip">capacity <b>${RULES.startCapacity}</b></span>
    <span class="chip">cost <b>${RULES.costPerUnit}</b>/unit</span>`;
}