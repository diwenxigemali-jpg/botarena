// BotArena — visual system: a dark broadcast-booth palette (ink + slate panels, amber for
// Seat A, cyan for Seat B, mint for wins) injected as one stylesheet. No external fonts,
// no images, no network: every pixel is CSS and inline SVG.

export const STYLES = `
:root {
  --ink: #070b12;
  --panel: #111c2e;
  --panel-hi: #16263e;
  --line: #243650;
  --line-hi: #34507a;
  --text: #eef4ff;
  --muted: #8ea2bd;
  --dim: #63778f;
  --amber: #ffb347;
  --amber-hi: #ffd27d;
  --cyan: #4fd6e8;
  --cyan-hi: #9be9f4;
  --mint: #5be39a;
  --rose: #ff7d8f;
  --mono: "Cascadia Mono", "Cascadia Code", Consolas, "SF Mono", Menlo, monospace;
}
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: #04070c; color: var(--text); font-family: "Segoe UI", system-ui, -apple-system, Roboto, Arial, sans-serif; -webkit-font-smoothing: antialiased; }
button, select, input, textarea { font: inherit; color: inherit; }
button { cursor: pointer; }
.mono { font-family: var(--mono); font-variant-numeric: tabular-nums; }

#app {
  width: 1280px; height: 720px; margin: 0 auto; position: relative; overflow: hidden;
  display: flex; flex-direction: column;
  background:
    radial-gradient(900px 420px at 12% -8%, rgba(38, 68, 112, 0.55) 0%, transparent 62%),
    radial-gradient(760px 420px at 102% 112%, rgba(64, 46, 98, 0.42) 0%, transparent 58%),
    linear-gradient(180deg, #0b1220 0%, #080d16 100%);
}
#app::before {
  content: ""; position: absolute; inset: 0; pointer-events: none; opacity: 0.5;
  background-image: linear-gradient(rgba(120, 160, 220, 0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(120, 160, 220, 0.04) 1px, transparent 1px);
  background-size: 40px 40px;
}

#topbar-slot { flex: 0 0 52px; position: relative; z-index: 2; }
#view { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; position: relative; z-index: 2; }
/* ---------------------------------------------------------------- top bar */
.topbar { position: relative; z-index: 2; flex: 0 0 52px; height: 52px; display: flex; align-items: center; gap: 12px; padding: 0 22px; border-bottom: 1px solid #1c2c44; background: linear-gradient(180deg, rgba(12, 21, 35, 0.96), rgba(8, 14, 24, 0.92)); }
.brand { display: flex; align-items: center; gap: 9px; }
.brand-mark { width: 26px; height: 26px; display: block; }
.brand-name { font-size: 21px; font-weight: 800; letter-spacing: 2.6px; }
.brand-tag { font-size: 10px; letter-spacing: 2.1px; color: #7e95b4; font-weight: 800; margin-left: 8px; padding-left: 14px; border-left: 1px solid #2a3d59; text-transform: uppercase; }
.nav { margin-left: auto; display: flex; gap: 3px; background: #0a1320; padding: 4px; border-radius: 11px; border: 1px solid #1e2f48; }
.nav button { border: 0; background: transparent; color: #8ea2bd; font-size: 12px; font-weight: 800; letter-spacing: 0.9px; padding: 7px 13px; border-radius: 8px; text-transform: uppercase; white-space: nowrap; }
.nav button:hover { color: var(--text); background: #14233a; }
.nav button.active { background: linear-gradient(180deg, #ffc76c, #ffab3d); color: #1a1206; box-shadow: 0 2px 12px rgba(255, 179, 71, 0.28); }

/* ---------------------------------------------------------------- masthead: seed + log hash */
.masthead { position: relative; z-index: 2; height: 84px; padding: 8px 18px; display: flex; align-items: center; gap: 28px; border-radius: 12px; border: 1px solid #2d4569; border-left: 4px solid var(--amber); background: linear-gradient(180deg, #13223c 0%, #0d1729 100%); box-shadow: 0 10px 30px rgba(0, 0, 0, 0.25); }
.det-label { font-size: 10px; font-weight: 800; letter-spacing: 2.4px; color: #8ea2bd; margin-bottom: 1px; text-transform: uppercase; }
.det-value { font-family: var(--mono); font-size: 50px; font-weight: 800; line-height: 1.02; letter-spacing: 1px; white-space: nowrap; }
.det-seed .det-value { color: var(--amber-hi); }
.det-hash .det-value { color: var(--cyan-hi); }
.det-right { margin-left: auto; text-align: right; display: flex; flex-direction: column; align-items: flex-end; gap: 4px; }
.det-note { font-size: 11px; color: #93a8c3; line-height: 1.4; }
.det-note b { color: #d7e5f8; font-weight: 700; }

/* ---------------------------------------------------------------- shared bits */
.pill { display: inline-flex; align-items: center; gap: 5px; padding: 3px 9px; border-radius: 999px; font-size: 10px; font-weight: 800; letter-spacing: 1.1px; text-transform: uppercase; white-space: nowrap; }
.pill-ok { background: rgba(91, 227, 154, 0.13); color: #8af2b6; border: 1px solid rgba(91, 227, 154, 0.38); }
.pill-amber { background: rgba(255, 179, 71, 0.15); color: var(--amber-hi); border: 1px solid rgba(255, 179, 71, 0.42); }
.pill-cyan { background: rgba(79, 214, 232, 0.13); color: var(--cyan-hi); border: 1px solid rgba(79, 214, 232, 0.38); }
.pill-dim { background: #16233a; color: #93a8c3; border: 1px solid #2c405e; }
.pill-rose { background: rgba(255, 125, 143, 0.12); color: #ffa3b0; border: 1px solid rgba(255, 125, 143, 0.35); }

.screen { position: relative; z-index: 2; flex: 1 1 auto; min-height: 0; padding: 10px 22px 14px; display: flex; flex-direction: column; }
.panel { background: linear-gradient(170deg, #15243b 0%, #0e1829 100%); border: 1px solid #283d5c; border-radius: 14px; }
.panel-title { font-size: 10.5px; font-weight: 800; letter-spacing: 1.9px; color: #8ea2bd; display: flex; align-items: center; gap: 8px; text-transform: uppercase; white-space: nowrap; }
.panel-title .grow { flex: 1; }

.btn { background: #17273f; border: 1px solid #2f496c; color: #dce9fb; border-radius: 8px; padding: 0 12px; height: 34px; font-size: 12.5px; font-weight: 700; letter-spacing: 0.3px; display: inline-flex; align-items: center; justify-content: center; gap: 6px; white-space: nowrap; }
.btn:hover { background: #1e3355; border-color: #426492; }
.btn.primary { background: linear-gradient(180deg, #ffc76c, #ffab3d); border-color: #ffb347; color: #1a1206; font-weight: 800; }
.btn.primary:hover { filter: brightness(1.06); }
.btn.ghost { background: transparent; }
.btn.small { height: 28px; padding: 0 9px; font-size: 11.5px; }
.btn.icon { width: 34px; padding: 0; }
.btn.active { background: #26406a; border-color: #4f7ab8; color: #fff; }
.btn:disabled { opacity: 0.35; cursor: default; }
.btn svg { width: 12px; height: 12px; fill: currentColor; display: block; }

select.sel, input.inp { background: #0b1525; border: 1px solid #2b4264; border-radius: 8px; padding: 0 9px; height: 34px; font-size: 12.5px; font-weight: 600; color: var(--text); outline: none; }
select.sel:focus, input.inp:focus { border-color: var(--amber); }
input.inp.seed { width: 116px; font-family: var(--mono); font-weight: 700; }
.ctl-label { font-size: 10px; font-weight: 800; letter-spacing: 1.6px; color: #8ea2bd; text-transform: uppercase; margin-right: 3px; }
.controls { flex: 0 0 38px; height: 38px; display: flex; align-items: center; gap: 8px; }
.controls .gap { flex: 1; }
.controls .sep { width: 1px; height: 22px; background: #24364f; margin: 0 3px; }

/* ---------------------------------------------------------------- arena */
.arena-stage { flex: 0 0 318px; height: 318px; display: grid; grid-template-columns: 298px 1fr 298px; gap: 12px; margin-top: 10px; }
.bot-card { padding: 12px 15px 13px; display: flex; flex-direction: column; position: relative; overflow: hidden; }
.bot-card.seat-a { border-top: 3px solid var(--amber); }
.bot-card.seat-b { border-top: 3px solid var(--cyan); }
.bot-card.winner { box-shadow: 0 0 0 2px rgba(91, 227, 154, 0.55), 0 12px 34px rgba(0, 0, 0, 0.35); }
.bot-head { display: flex; align-items: center; justify-content: space-between; }
.bot-slot { font-size: 10.5px; font-weight: 800; letter-spacing: 1.7px; color: #8ea2bd; text-transform: uppercase; }
.bot-name { font-size: 27px; font-weight: 800; letter-spacing: 0.3px; margin-top: 7px; line-height: 1.05; }
.bot-ver { font-size: 11.5px; color: #93a8c3; margin-top: 4px; line-height: 1.3; height: 30px; overflow: hidden; }
.bot-score { margin-top: 4px; display: flex; align-items: baseline; gap: 6px; }
.bot-score .num { font-family: var(--mono); font-size: 44px; font-weight: 800; line-height: 1; }
.bot-score .unit { font-size: 11px; color: #8ea2bd; font-weight: 800; letter-spacing: 1.4px; }
.cap-label { display: flex; justify-content: space-between; font-size: 10.5px; font-weight: 800; letter-spacing: 1.3px; color: #8ea2bd; margin-top: 7px; }
.cap-label b { color: var(--text); font-family: var(--mono); font-size: 12.5px; letter-spacing: 0.4px; }
.cap-pips { display: flex; gap: 2px; margin-top: 5px; }
.cap-pip { width: 7.6px; height: 14px; border-radius: 2px; background: #22334d; }
.seat-a .cap-pip.left { background: linear-gradient(180deg, #ffd98f, #ffb347); }
.seat-b .cap-pip.left { background: linear-gradient(180deg, #a9eef8, #4fd6e8); }
.bot-bid { margin-top: auto; display: flex; align-items: center; justify-content: space-between; background: #0a1423; border: 1px solid #24364f; border-radius: 10px; padding: 5px 10px; min-height: 46px; }
.bot-bid .lbl { font-size: 9.5px; letter-spacing: 1.4px; color: #8ea2bd; font-weight: 800; }
.bot-bid .val { font-family: var(--mono); font-size: 27px; font-weight: 800; line-height: 1.1; }
.bot-bid .tag { font-size: 10px; font-weight: 800; letter-spacing: 1px; }
.bot-bid.won { background: #0e2621; border-color: #2f7d5c; }
.bot-bid.won .tag { color: var(--mint); }
.bot-bid .tag.dim { color: #7e95b4; }
.bot-bid .tag.bad { color: var(--rose); }

.order-card { padding: 11px 16px 10px; display: flex; flex-direction: column; background: radial-gradient(520px 240px at 50% -10%, #1f3454 0%, #0e1828 72%); }
.order-head { display: flex; align-items: center; gap: 10px; height: 34px; }
.order-no { font-size: 22px; font-weight: 800; letter-spacing: 0.6px; white-space: nowrap; }
.order-no b { font-family: var(--mono); font-size: 30px; }
.order-meta { margin-left: auto; display: flex; gap: 6px; }
.stat-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-top: 6px; }
.stat { background: #0b1524; border: 1px solid #22344e; border-radius: 9px; padding: 4px 9px 5px; }
.stat .k { font-size: 9px; letter-spacing: 1.5px; color: #7f95b2; font-weight: 800; }
.stat .v { font-family: var(--mono); font-size: 21px; font-weight: 800; line-height: 1.18; }
.stat .v small { font-size: 10px; color: #8ea2bd; font-family: inherit; font-weight: 700; margin-left: 2px; }
.faceoff { display: grid; grid-template-columns: 1fr 38px 1fr; gap: 7px; align-items: stretch; margin-top: 8px; }
.bidbox { border-radius: 11px; padding: 6px 11px 7px; background: #0b1524; border: 1px solid #24364f; min-height: 84px; }
.bidbox .who { font-size: 10px; font-weight: 800; letter-spacing: 1.3px; color: #8ea2bd; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bidbox .bid { font-family: var(--mono); font-size: 38px; font-weight: 800; line-height: 1.08; }
.bidbox .bid small { font-size: 13px; font-weight: 700; color: #8ea2bd; font-family: inherit; margin-left: 2px; }
.bidbox .sub { font-size: 10.5px; color: #93a8c3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bidbox.a { border-left: 3px solid var(--amber); }
.bidbox.b { border-left: 3px solid var(--cyan); }
.bidbox.winner { background: #0e2621; border-color: #2f7d5c; box-shadow: inset 0 0 0 1px rgba(91, 227, 154, 0.35); }
.bidbox.winner .sub { color: var(--mint); font-weight: 700; }
.bidbox.loser { opacity: 0.78; }
.faceoff .vs { display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 800; color: #63778f; letter-spacing: 1px; }
.verdict { margin-top: 8px; border-radius: 10px; padding: 6px 12px; font-size: 12.5px; font-weight: 700; background: #0d1a2d; border: 1px solid #263a56; color: #cfe0f5; line-height: 1.35; flex: 1; display: flex; align-items: center; min-height: 44px; }
.verdict.win-a { border-color: rgba(255, 179, 71, 0.5); background: rgba(255, 179, 71, 0.09); }
.verdict.win-b { border-color: rgba(79, 214, 232, 0.5); background: rgba(79, 214, 232, 0.09); }
.verdict.none { border-color: #3a4b63; background: #101a2a; color: #a9bcd5; }

.ticker { flex: 1 1 auto; margin-top: 10px; padding: 7px 14px 6px; display: flex; flex-direction: column; min-height: 0; overflow: hidden; }
.ticker-head { display: flex; align-items: center; gap: 10px; height: 22px; flex: 0 0 22px; }
.ticker-sums { margin-left: auto; display: flex; gap: 16px; font-size: 11.5px; color: #a9bcd5; align-items: center; }
.ticker-sums b { font-family: var(--mono); color: var(--text); font-size: 12.5px; }
.ticker-cols, .ticker-row { display: grid; grid-template-columns: 34px 46px 102px 1fr 1fr 1.1fr 0.8fr 1.15fr; align-items: center; padding: 0 4px; column-gap: 4px; }
.ticker-cols { flex: 0 0 20px; height: 20px; font-size: 9.5px; font-weight: 800; letter-spacing: 1.3px; color: #7f95b2; border-bottom: 1px solid #22344e; }
.ticker-row { flex: 0 0 22px; height: 22px; font-size: 11.5px; border-bottom: 1px solid rgba(34, 52, 78, 0.55); font-family: var(--mono); }
.ticker-row .mono { font-size: 11.5px; }
.tk-a { color: var(--amber-hi); font-weight: 700; }
.tk-b { color: var(--cyan-hi); font-weight: 700; }
.tk-mut { color: #7e95b4; }
.tk-win { font-family: "Segoe UI", system-ui, sans-serif; font-weight: 800; font-size: 11px; letter-spacing: 0.2px; }
.ticker-empty { flex: 1; display: flex; align-items: center; justify-content: center; color: #63778f; font-size: 12px; }

/* ---------------------------------------------------------------- replay */
.replay-stage { flex: 1 1 auto; min-height: 0; display: grid; grid-template-columns: 252px 1fr 322px; gap: 12px; margin-top: 10px; }
.nav-panel, .why-panel, .matrix-panel { padding: 10px 12px; display: flex; flex-direction: column; overflow: hidden; min-height: 0; }
.leg-tabs { display: flex; gap: 4px; margin-top: 8px; }
.leg-tabs button { flex: 1; height: 26px; border-radius: 7px; border: 1px solid #2a3f5d; background: #0b1525; color: #8ea2bd; font-size: 9.5px; font-weight: 800; letter-spacing: 0.3px; white-space: nowrap; overflow: hidden; padding: 0 2px; }
.leg-tabs button.active { background: #22395c; color: #fff; border-color: #4c76b3; }
.order-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px; margin-top: 8px; }
.og-chip { height: 29px; border-radius: 6px; background: #0b1525; border: 1px solid #22344e; font-family: var(--mono); font-size: 11px; font-weight: 700; color: #a9bcd5; display: flex; align-items: center; justify-content: center; }
.og-chip.w-a { border-color: rgba(255, 179, 71, 0.55); color: var(--amber-hi); background: rgba(255, 179, 71, 0.09); }
.og-chip.w-b { border-color: rgba(79, 214, 232, 0.55); color: var(--cyan-hi); background: rgba(79, 214, 232, 0.09); }
.og-chip.w-none { color: #63778f; }
.og-chip.current { box-shadow: 0 0 0 2px #ffffff inset; color: #fff; }
.og-legend { display: flex; gap: 10px; font-size: 9.5px; color: #8ea2bd; margin-top: 7px; letter-spacing: 0.5px; }
.og-legend i { display: inline-block; width: 8px; height: 8px; border-radius: 2px; margin-right: 3px; vertical-align: -1px; }
.summary-box { margin-top: auto; border-top: 1px solid #22344e; padding-top: 8px; display: flex; flex-direction: column; gap: 4px; font-size: 11.5px; color: #a9bcd5; }
.summary-line { display: flex; justify-content: space-between; align-items: center; }
.summary-line b { font-family: var(--mono); color: var(--text); }
.summary-result { margin-top: 4px; border-radius: 8px; padding: 6px 9px; background: #0b1525; border: 1px solid #22344e; font-size: 12px; font-weight: 800; color: var(--amber-hi); text-align: center; }

.why-head { display: flex; align-items: center; gap: 8px; height: 30px; flex: 0 0 30px; }
.why-title { font-size: 19px; font-weight: 800; letter-spacing: 0.4px; white-space: nowrap; }
.why-title b { font-family: var(--mono); font-size: 23px; }
.why-meta { margin-left: auto; display: flex; gap: 6px; }
.why-sub { display: flex; gap: 8px; margin-top: 6px; flex-wrap: wrap; }
.chip { display: inline-flex; align-items: center; gap: 5px; background: #0b1525; border: 1px solid #22344e; border-radius: 7px; padding: 3px 8px; font-size: 11px; color: #b9cbe2; font-weight: 600; white-space: nowrap; }
.chip b { font-family: var(--mono); color: var(--text); }
.who-row { display: flex; align-items: center; gap: 9px; margin-top: 7px; border-radius: 10px; padding: 6px 10px; background: #0b1525; border: 1px solid #22344e; min-height: 62px; }
.who-row.a { border-left: 3px solid var(--amber); }
.who-row.b { border-left: 3px solid var(--cyan); }
.who-row.winner { background: #0e2621; border-color: #2f7d5c; }
.who-row.loser { opacity: 0.82; }
.who-seat { font-size: 9.5px; font-weight: 800; letter-spacing: 1.2px; color: #8ea2bd; white-space: nowrap; }
.who-name { font-size: 13px; font-weight: 800; white-space: nowrap; }
.who-sub { font-size: 10.5px; color: #93a8c3; margin-top: 1px; line-height: 1.35; }
.who-sub .ok { color: var(--mint); font-weight: 700; }
.who-sub .bad { color: var(--rose); font-weight: 700; }
.who-bid { margin-left: auto; text-align: right; white-space: nowrap; }
.who-bid .n { font-family: var(--mono); font-size: 27px; font-weight: 800; line-height: 1.05; }
.who-bid .t { font-size: 9.5px; font-weight: 800; letter-spacing: 1px; color: #8ea2bd; }
.who-row.winner .who-bid .t { color: var(--mint); }
.why-verdict { margin-top: 9px; border-radius: 11px; padding: 8px 12px; border: 1px solid #2a405e; background: #0d1a2d; }
.why-verdict.win-a { border-color: rgba(255, 179, 71, 0.5); background: rgba(255, 179, 71, 0.09); }
.why-verdict.win-b { border-color: rgba(79, 214, 232, 0.5); background: rgba(79, 214, 232, 0.09); }
.why-verdict.none { border-color: #46506a; background: #121a2a; }
.wv-head { font-size: 15.5px; font-weight: 800; letter-spacing: 0.3px; }
.wv-head small { font-size: 11px; color: #93a8c3; font-weight: 600; margin-left: 6px; }
.wv-detail { font-size: 11.5px; color: #b9cbe2; margin-top: 2px; line-height: 1.4; }
.why-steps { margin-top: 8px; display: flex; flex-direction: column; gap: 4px; }
.ws { display: flex; gap: 8px; align-items: flex-start; font-size: 11.5px; color: #b9cbe2; line-height: 1.4; }
.ws-n { flex: 0 0 17px; height: 17px; border-radius: 50%; background: #1c3050; border: 1px solid #36547f; color: var(--amber-hi); font-family: var(--mono); font-size: 10px; font-weight: 800; display: flex; align-items: center; justify-content: center; margin-top: 1px; }
.ledger { display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; margin-top: 9px; }
.ledger .cell { background: #0b1525; border: 1px solid #22344e; border-radius: 8px; padding: 4px 8px; }
.ledger .k { font-size: 9px; letter-spacing: 1.3px; color: #7f95b2; font-weight: 800; }
.ledger .v { font-family: var(--mono); font-size: 15px; font-weight: 800; margin-top: 1px; white-space: nowrap; }
.ledger .v small { font-family: "Segoe UI", system-ui, sans-serif; font-size: 10px; color: #8ea2bd; font-weight: 600; }
.why-foot { margin-top: auto; padding-top: 6px; font-size: 10.5px; color: #7f95b2; display: flex; justify-content: space-between; gap: 8px; }
.why-foot b { color: #b9cbe2; font-family: var(--mono); }

.matrix-head, .matrix-row { display: grid; grid-template-columns: 24px 22px 34px 1fr 1fr 30px 38px; align-items: center; column-gap: 3px; padding: 0 2px; font-family: var(--mono); font-size: 10.5px; }
.matrix-head { flex: 0 0 20px; height: 20px; font-family: "Segoe UI", system-ui, sans-serif; font-size: 9px; letter-spacing: 1px; color: #7f95b2; font-weight: 800; border-bottom: 1px solid #22344e; }
.matrix-body { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; justify-content: space-between; margin-top: 3px; }
.matrix-row { height: 13.4px; border-radius: 3px; color: #b9cbe2; }
.matrix-row:nth-child(even) { background: rgba(18, 31, 52, 0.55); }
.matrix-row.cur { background: rgba(255, 179, 71, 0.16); color: #fff; }
.matrix-row .wa { color: var(--amber-hi); }
.matrix-row .wb { color: var(--cyan-hi); }
.matrix-row .wn { color: #63778f; }
.matrix-row .wp { color: var(--mint); text-align: right; }

/* ---------------------------------------------------------------- leaderboard */
.screen-head { flex: 0 0 50px; display: flex; align-items: center; gap: 12px; }
.screen-title { font-size: 25px; font-weight: 800; letter-spacing: 0.4px; white-space: nowrap; }
.screen-sub { font-size: 11.5px; color: #93a8c3; line-height: 1.35; }
.screen-head .pills { margin-left: auto; display: flex; gap: 6px; }
.lb-panel { flex: 0 0 286px; padding: 8px 0 6px; overflow: hidden; }
.lb-row { display: grid; grid-template-columns: 46px 1.12fr 2.12fr 46px 46px 46px 46px 100px 100px 106px; align-items: center; height: 39px; padding: 0 16px; border-top: 1px solid #1c2e47; font-size: 13.5px; }
.lb-row.head { height: 28px; border-top: 0; font-size: 9.5px; letter-spacing: 1.3px; color: #7f95b2; font-weight: 800; }
.lb-row .num { font-family: var(--mono); font-weight: 700; }
.lb-row.top1 { background: linear-gradient(90deg, rgba(255, 179, 71, 0.16), rgba(255, 179, 71, 0.02) 70%); }
.lb-row.top1 .rank { color: var(--amber-hi); }
.lb-row .rank { font-family: var(--mono); font-size: 17px; font-weight: 800; color: #7f95b2; }
.lb-bot { display: flex; flex-direction: column; line-height: 1.15; min-width: 0; overflow: hidden; }
.lb-bot b { font-size: 15.5px; font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lb-bot span { font-size: 10.5px; color: #8ea2bd; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pts-bar { position: relative; height: 26px; border-radius: 6px; background: #0b1525; border: 1px solid #22344e; overflow: hidden; display: flex; align-items: center; padding: 0 7px; }
.pts-bar i { position: absolute; left: 0; top: 0; bottom: 0; background: linear-gradient(90deg, rgba(255, 179, 71, 0.42), rgba(255, 179, 71, 0.14)); }
.pts-bar b { position: relative; font-family: var(--mono); font-size: 14px; font-weight: 800; }
.lb-bottom { flex: 1 1 auto; min-height: 0; margin-top: 10px; display: grid; grid-template-columns: 1.25fr 1fr; gap: 12px; }
.h2h-panel, .method-panel { padding: 9px 12px; display: flex; flex-direction: column; overflow: hidden; }
.h2h-grid { display: grid; grid-template-columns: 96px repeat(6, 1fr); gap: 3px; margin-top: 7px; flex: 1; align-content: start; }
.h2h-h { font-size: 8.5px; letter-spacing: 0.6px; color: #7f95b2; font-weight: 800; display: flex; align-items: center; justify-content: center; height: 21px; text-align: center; white-space: nowrap; }
.h2h-h.row { justify-content: flex-start; font-size: 10px; color: #cfe0f5; letter-spacing: 0.2px; }
.h2h-h.row span { overflow: hidden; text-overflow: ellipsis; }
.h2h-c { height: 28px; border-radius: 5px; background: #0b1525; border: 1px solid #1f3149; display: flex; align-items: center; justify-content: center; font-family: var(--mono); font-size: 11.5px; font-weight: 700; color: #b9cbe2; white-space: nowrap; }
.h2h-c.diag { background: #101b2c; color: #53657c; }
.h2h-c.good { background: rgba(91, 227, 154, 0.11); border-color: rgba(91, 227, 154, 0.3); color: #8af2b6; }
.h2h-c.mid { background: rgba(255, 179, 71, 0.09); border-color: rgba(255, 179, 71, 0.26); color: var(--amber-hi); }
.h2h-c.bad { color: #8ea2bd; }
.method-list { margin: 7px 0 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 4px; font-size: 11.5px; color: #a9bcd5; line-height: 1.32; }
.method-list b { color: #dce9fb; }
.method-foot { margin-top: auto; font-size: 10px; color: #7f95b2; font-family: var(--mono); }

/* ---------------------------------------------------------------- compare */
.cmp-select { flex: 0 0 56px; display: flex; align-items: center; gap: 8px; padding: 0 12px; margin-top: 6px; }
.cmp-select .group { display: flex; align-items: center; gap: 6px; }
.cmp-select select.sel { height: 32px; font-size: 12px; }
.cmp-opps { display: flex; gap: 4px; align-items: center; }
.opp-chip { height: 28px; padding: 0 8px; border-radius: 7px; border: 1px solid #2a3f5d; background: #0b1525; color: #8ea2bd; font-size: 10.5px; font-weight: 700; white-space: nowrap; }
.opp-chip.on { background: rgba(79, 214, 232, 0.13); border-color: rgba(79, 214, 232, 0.5); color: var(--cyan-hi); }
.cmp-results { flex: 1 1 auto; min-height: 0; margin-top: 6px; display: grid; grid-template-columns: 470px 1fr; gap: 12px; }
.cmp-left { display: flex; flex-direction: column; gap: 6px; min-height: 0; }
.cmp-card { padding: 6px 12px 7px; display: flex; flex-direction: column; position: relative; }
.cmp-card.x { border-left: 4px solid var(--amber); }
.cmp-card.y { border-left: 4px solid var(--cyan); }
.cmp-card .k { font-size: 9.5px; font-weight: 800; letter-spacing: 1.6px; color: #8ea2bd; }
.cmp-card .who { display: flex; align-items: baseline; gap: 7px; margin-top: 1px; }
.cmp-card .who b { font-size: 18px; font-weight: 800; }
.cmp-card .who span { font-size: 11px; color: #93a8c3; }
.cmp-card .record { position: absolute; right: 12px; top: 8px; text-align: right; }
.cmp-card .record b { font-family: var(--mono); font-size: 20px; font-weight: 800; letter-spacing: 0.5px; }
.cmp-card .record span { display: block; font-size: 9px; letter-spacing: 1.2px; color: #7f95b2; font-weight: 800; }
.cmp-metrics { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 6px; }
.cmp-metrics .m { background: #0b1525; border: 1px solid #22344e; border-radius: 7px; padding: 3px 8px; }
.cmp-metrics .m i { display: block; font-style: normal; font-size: 8.5px; letter-spacing: 1.2px; color: #7f95b2; font-weight: 800; }
.cmp-metrics .m b { font-family: var(--mono); font-size: 17px; font-weight: 800; }
.cmp-delta { padding: 7px 12px; display: flex; align-items: center; gap: 10px; }
.cmp-delta .big { font-family: var(--mono); font-size: 21px; font-weight: 800; color: var(--mint); white-space: nowrap; }
.cmp-delta .txt { font-size: 11px; color: #a9bcd5; line-height: 1.3; }
.cmp-delta .txt b { color: #fff; }
.opp-table { padding: 6px 12px 8px; }
.opp-row { display: grid; grid-template-columns: 1.05fr 1.25fr 0.72fr 1.25fr 0.72fr 0.62fr; align-items: center; height: 25px; font-size: 10.5px; border-top: 1px solid rgba(34, 52, 78, 0.5); }
.opp-row.head { border-top: 0; font-size: 8.5px; letter-spacing: 1px; color: #7f95b2; font-weight: 800; height: 17px; }
.opp-row .mono { font-size: 10.5px; }
.opp-row .pos { color: var(--mint); font-weight: 700; }
.opp-row .neg { color: var(--rose); font-weight: 700; }
.cmp-breakdown { padding: 5px 12px 6px; flex: 0 0 auto; }
.bd-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-top: 4px; }
.bd { background: #0b1525; border: 1px solid #22344e; border-radius: 7px; padding: 2px 8px 3px; min-width: 0; }
.bd i { display: block; font-style: normal; font-size: 8px; letter-spacing: 0.9px; color: #7f95b2; font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bd b { font-family: var(--mono); font-size: 18px; font-weight: 800; line-height: 1.15; }
.changed-panel { padding: 9px 12px; display: flex; flex-direction: column; overflow: hidden; min-height: 0; }
.changed-table { margin-top: 6px; display: flex; flex-direction: column; }
.chg-row { display: grid; grid-template-columns: 42px 1.12fr 28px 32px 0.95fr 1.55fr 1.55fr 42px; align-items: center; height: 26px; border-top: 1px solid rgba(34, 52, 78, 0.55); font-size: 10.5px; column-gap: 5px; white-space: nowrap; }
.chg-row.head { border-top: 0; height: 20px; font-size: 8px; letter-spacing: 0.8px; color: #7f95b2; font-weight: 800; }
.chg-row .mono { font-size: 10.5px; }
.chg-x { color: var(--amber-hi); }
.chg-y { color: var(--cyan-hi); }
.chg-win { color: var(--mint); font-weight: 700; }
.chg-lose { color: #7e95b4; }
.chg-delta.pos { color: var(--mint); font-weight: 700; }
.chg-delta.neg { color: var(--rose); font-weight: 700; }
.changed-more { margin-top: auto; font-size: 10px; color: #7f95b2; display: flex; justify-content: space-between; }

/* ---------------------------------------------------------------- developer */
.dev-scroll { flex: 1 1 auto; min-height: 0; overflow-y: auto; padding-right: 4px; display: flex; flex-direction: column; gap: 10px; }
.dev-grid { display: grid; grid-template-columns: 1.15fr 1fr; gap: 12px; }
.dev-card { padding: 10px 14px; }
.dev-card h3 { margin: 0 0 6px; font-size: 13px; letter-spacing: 0.4px; }
.dev-card p, .dev-card li { font-size: 11.5px; color: #b9cbe2; line-height: 1.5; margin: 0; }
.dev-card ul { margin: 4px 0 0; padding-left: 16px; display: flex; flex-direction: column; gap: 3px; }
.dev-card code { font-family: var(--mono); font-size: 10.5px; color: var(--amber-hi); background: #0b1525; padding: 1px 4px; border-radius: 4px; }
pre.code { margin: 4px 0 0; background: #0a1321; border: 1px solid #22344e; border-radius: 9px; padding: 9px 11px; font-family: var(--mono); font-size: 10.5px; line-height: 1.45; color: #cfe0f5; overflow-x: auto; white-space: pre; }
.dev-state { display: grid; grid-template-columns: 1fr 1fr; gap: 3px 10px; margin-top: 5px; font-size: 10.5px; }
.dev-state div { display: flex; gap: 5px; align-items: baseline; }
.dev-state b { font-family: var(--mono); color: var(--cyan-hi); font-weight: 700; }

/* ---------------------------------------------------------------- overlay (export / import) */
.overlay { position: absolute; inset: 0; z-index: 60; background: rgba(4, 8, 14, 0.84); display: flex; align-items: center; justify-content: center; }
.modal { width: 780px; max-height: 620px; background: #101b2d; border: 1px solid #38557f; border-radius: 14px; padding: 14px 16px; display: flex; flex-direction: column; gap: 9px; box-shadow: 0 26px 90px rgba(0, 0, 0, 0.65); }
.modal h3 { margin: 0; font-size: 15px; letter-spacing: 0.3px; }
.modal p { margin: 0; font-size: 11.5px; color: #a9bcd5; line-height: 1.45; }
.modal textarea { width: 100%; height: 350px; background: #0a1220; border: 1px solid #2a3f5d; border-radius: 9px; color: #d5e3f7; font-family: var(--mono); font-size: 10.5px; line-height: 1.45; padding: 10px; resize: none; outline: none; }
.modal-actions { display: flex; gap: 8px; align-items: center; }
.modal-actions .msg { margin-left: auto; font-size: 11.5px; color: #8ea2bd; text-align: right; }
.modal-actions .msg.ok { color: var(--mint); font-weight: 700; }
.modal-actions .msg.bad { color: var(--rose); font-weight: 700; }

/* thin scrollbars for the developer / modal textareas */
.dev-scroll::-webkit-scrollbar, .modal textarea::-webkit-scrollbar { width: 8px; }
.dev-scroll::-webkit-scrollbar-thumb, .modal textarea::-webkit-scrollbar-thumb { background: #2a3f5d; border-radius: 4px; }
`;

/** Inject the BotArena stylesheet into the document head (idempotent). */
export function injectStyles() {
  if (document.getElementById('botarena-styles')) return;
  const tag = document.createElement('style');
  tag.id = 'botarena-styles';
  tag.textContent = STYLES;
  document.head.appendChild(tag);
}