/*
 * Electricity Optimizer - Home Assistant sidebar panel.
 * Plain web component (no build step). Reads the EnergiDataService price
 * sensor straight from `hass.states` and renders an overview plus tabs for
 * EV charging and house battery settings.
 */

const PANEL_JS_VERSION = "0.64.1";

// 24-hour time text field (native <input type=time> follows the browser locale and may show AM/PM).
const timeInput = (attrs, value) =>
  `<input type="text" inputmode="numeric" maxlength="5" placeholder="TT:MM" pattern="^([01]?\\d|2[0-3]):[0-5]\\d$" data-time ${attrs} value="${esc(value || "")}">`;

const normalizeTime = (raw) => {
  const digits = String(raw || "").replace(/[^\d]/g, "");
  if (!digits) return null;
  let h, m;
  if (digits.length <= 2) {
    h = parseInt(digits, 10);
    m = 0;
  } else {
    h = parseInt(digits.slice(0, digits.length - 2), 10);
    m = parseInt(digits.slice(-2), 10);
  }
  if (Number.isNaN(h) || Number.isNaN(m) || h > 23 || m > 59) return null;
  return `${pad2(h)}:${pad2(m)}`;
}; // kept equal to manifest.json (checked by tests), not shown in the UI

const DAY_NAMES = ["Mandag", "Tirsdag", "Onsdag", "Torsdag", "Fredag", "Lørdag", "Søndag"];
const DAY_SHORT = ["man", "tirs", "ons", "tors", "fre", "lør", "søn"];

const TABS = [
  { id: "home", label: "Forsiden", icon: "mdi:view-dashboard" },
  { id: "solar", label: "Solceller", icon: "mdi:solar-power-variant" },
  { id: "ev", label: "Elbiler", icon: "mdi:car-electric" },
  { id: "battery", label: "Hus batteri", icon: "mdi:home-battery" },
  { id: "history", label: "Historik", icon: "mdi:history" },
];

const STYLE = `
  :host {
    display: block;
    height: 100%;
    overflow: auto;
    background: var(--primary-background-color);
    color: var(--primary-text-color);
    font-family: var(--paper-font-body1_-_font-family, Roboto, sans-serif);
    -webkit-font-smoothing: antialiased;
  }
  .toolbar {
    display: flex;
    align-items: center;
    height: 56px;
    padding: 0 16px;
    background: var(--app-header-background-color, var(--primary-color));
    color: var(--app-header-text-color, #fff);
    position: sticky;
    top: 0;
    z-index: 2;
  }
  .toolbar ha-menu-button { margin-right: 8px; }
  .toolbar .title { font-size: 20px; font-weight: 400; flex: 1; }
  .toolbar .version { font-size: 12px; opacity: 0.7; }
  .demo-badge {
    display: inline-block; margin-left: 12px; padding: 2px 10px; border-radius: 10px; vertical-align: middle; cursor: help;
    font-size: 12px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase;
    background: var(--warning-color, #ffa600); color: #fff;
  }
  .demo-badge[hidden] { display: none; }

  .tabs {
    display: flex;
    background: var(--app-header-background-color, var(--primary-color));
    color: var(--app-header-text-color, #fff);
    position: sticky;
    top: 56px;
    z-index: 2;
    box-shadow: 0 2px 4px rgba(0,0,0,0.2);
  }
  .tab {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 12px 8px;
    cursor: pointer;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    font-size: 14px;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    opacity: 0.75;
    border-bottom: 3px solid transparent;
    transition: opacity 120ms, border-color 120ms;
  }
  .tab:hover { opacity: 1; }
  .tab[aria-selected="true"] { opacity: 1; border-bottom-color: currentColor; }
  .tab ha-icon { --mdc-icon-size: 20px; }
  .content { padding: 16px; max-width: 1200px; margin: 0 auto; box-sizing: border-box; }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 12px;
    margin-bottom: 12px;
  }
  .card {
    background: var(--card-background-color, var(--ha-card-background, #fff));
    border-radius: var(--ha-card-border-radius, 12px);
    box-shadow: var(--ha-card-box-shadow, none);
    border: var(--ha-card-border-width, 1px) solid var(--ha-card-border-color, var(--divider-color, #e0e0e0));
    padding: 16px;
    box-sizing: border-box;
    margin-bottom: 12px;
  }
  .grid .card { margin-bottom: 0; }
  .btn.small { padding: 3px 9px; font-size: 12px; min-height: 0; }
  .top { display: grid; grid-template-columns: minmax(0, 1fr) minmax(280px, 360px); gap: 12px; margin-bottom: 12px; align-items: start; }
  .top .card { margin-bottom: 0; }
  .side-inner { display: grid; grid-template-columns: 1fr; gap: 12px; align-content: start; }
  .gauges { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
  .gauges .card.kpi { aspect-ratio: 1 / 1; box-sizing: border-box; justify-content: space-evenly; }
  .gauges .card.kpi .label { align-self: stretch; }
  .status-row .fc-val { font-size: 16px; font-weight: 500; white-space: nowrap; }
  .status-row[data-more] { cursor: pointer; border-radius: 6px; }
  .status-row[data-more]:hover, .status-row[data-more]:focus-visible { background: var(--secondary-background-color); outline: none; }
  .car-live > div[data-more] { cursor: pointer; border-radius: 8px; transition: box-shadow 0.15s; }
  .car-live > div[data-more]:hover, .car-live > div[data-more]:focus-visible { box-shadow: 0 0 0 2px var(--primary-color, #03a9f4); outline: none; }
  tr[data-more] { cursor: pointer; }
  tr[data-more]:hover td, tr[data-more]:focus-visible td { background: var(--secondary-background-color); }
  tr[data-more]:focus-visible { outline: none; }
  .card[data-more] { cursor: pointer; transition: box-shadow 0.15s; }
  .card[data-more]:hover, .card[data-more]:focus-visible { box-shadow: 0 0 0 2px var(--primary-color, #03a9f4); outline: none; }
  .gauges .gauge { max-width: 260px; }
  @media (max-width: 1100px) {
    .top { grid-template-columns: 1fr; }
    .side-inner { grid-template-columns: 1fr 1fr; }
    .gauges { grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); }
  }
  @media (max-width: 700px) {
    .side-inner { grid-template-columns: 1fr; }
  }
  .card h2 {
    margin: 0 0 6px;
    padding-bottom: 5px;
    border-bottom: 1px solid var(--divider-color);
    font-size: 16px;
    font-weight: 500;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .card h2 ha-icon { --mdc-icon-size: 20px; color: var(--secondary-text-color); }
  .kpi { display: flex; flex-direction: column; gap: 4px; }
  .kpi .label { font-size: 13px; color: var(--secondary-text-color); display: flex; align-items: center; gap: 6px; }
  .kpi .label ha-icon { --mdc-icon-size: 18px; }
  .kpi .value { font-size: 28px; font-weight: 500; line-height: 1.1; }
  .kpi .value small { font-size: 13px; font-weight: 400; color: var(--secondary-text-color); margin-left: 4px; }
  .kpi .sub { font-size: 13px; color: var(--secondary-text-color); }
  .kpi.live .value { font-size: 26px; }
  .kpi.live .value.in { color: var(--error-color, #db4437); }
  .kpi.live .value.out { color: var(--success-color, #43a047); }
  .kpi.live .value.sun { color: var(--warning-color, #ffa600); }
  .gauge { display: block; width: 100%; max-width: 230px; margin: 0 auto; overflow: visible; }
  .gauge .track { fill: none; stroke: var(--secondary-background-color, #eee); stroke-width: 13; stroke-linecap: round; }
  .gauge .arc { fill: none; stroke-width: 13; stroke-linecap: round; transition: d 300ms; }
  .gauge .zero { stroke: var(--secondary-text-color); stroke-width: 1.5; opacity: 0.6; }
  .gauge .gv { font-size: 26px; font-weight: 500; fill: var(--primary-text-color); }
  .gauge .gu { font-size: 12px; font-weight: 400; fill: var(--secondary-text-color); }
  .gauge .gs { font-size: 12px; fill: var(--secondary-text-color); }
  .gauge .gt { font-size: 9px; fill: var(--secondary-text-color); }
  .pie .track { fill: none; stroke: var(--secondary-background-color, #eee); }
  .pie .seg { fill: none; stroke-linecap: butt; transition: stroke-dasharray 400ms; }
  .pie .gt text { font-size: 9px; fill: var(--secondary-text-color); }
  .batt .body { fill: var(--secondary-background-color, #eee); stroke: var(--secondary-text-color); stroke-width: 2; }
  .batt .nub { fill: var(--secondary-text-color); }
  .batt .fill { transition: width 400ms; }
  .batt .reserve { stroke: var(--secondary-text-color); stroke-width: 1.5; stroke-dasharray: 3 3; opacity: 0.8; }
  .batt .bv { font-size: 26px; font-weight: 500; fill: var(--primary-text-color); paint-order: stroke; stroke: var(--card-background-color, #fff); stroke-width: 4px; stroke-linejoin: round; }
  .batt .bu { font-size: 12px; font-weight: 400; }
  table.history td.reason { max-width: 240px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .cmdlog td.reason { max-width: 220px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; cursor: help; }
  .batt .bolt { fill: var(--primary-text-color); paint-order: stroke; stroke: var(--card-background-color, #fff); stroke-width: 2px; }
  .badge {
    display: inline-block;
    padding: 2px 10px;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 500;
    color: #fff;
  }
  .badge.low { background: var(--success-color, #43a047); }
  .badge.mid { background: var(--warning-color, #ffa600); }
  .badge.high { background: var(--error-color, #db4437); }
  .badge.neutral { background: var(--secondary-text-color, #727272); }
  .chart-wrap { width: 100%; overflow-x: auto; }
  svg.chart { display: block; max-width: 100%; }
  .bar.low { fill: var(--success-color, #43a047); }
  .bar.mid { fill: var(--warning-color, #ffa600); }
  .bar.high { fill: var(--error-color, #db4437); }
  .bar.tomorrow { opacity: 0.55; }
  .bar.now { stroke: var(--primary-text-color); stroke-width: 2; opacity: 1; }
  .axis { stroke: var(--divider-color, #ccc); stroke-width: 1; }
  .mean { stroke: var(--secondary-text-color); stroke-dasharray: 4 3; stroke-width: 1; }
  .tick { font-size: 10px; fill: var(--secondary-text-color); }
  .tick.hour { font-size: 9px; }
  .legend { display: flex; flex-wrap: wrap; gap: 14px; font-size: 12px; color: var(--secondary-text-color); margin-top: 8px; }
  .legend span::before {
    content: "";
    display: inline-block;
    width: 10px; height: 10px; border-radius: 2px; margin-right: 6px; vertical-align: -1px;
  }
  .legend .l-low::before { background: var(--success-color, #43a047); }
  .legend .l-mid::before { background: var(--warning-color, #ffa600); }
  .legend .l-high::before { background: var(--error-color, #db4437); }
  .legend .l-car::before { background: var(--c); }
  .session { opacity: 0.22; pointer-events: none; }
  .session-edge { stroke-width: 1.5; pointer-events: none; }
  .session-edge.est { stroke-dasharray: 4 3; }
  .session-pill { pointer-events: none; }
  .session-pill-text { font-size: 11px; font-weight: 600; fill: #fff; pointer-events: none; }
  .legend .l-session::before { background: var(--c); opacity: 0.45; }
  .legend [data-legend] { cursor: pointer; user-select: none; border-radius: 4px; padding: 1px 4px; margin: -1px -4px; transition: opacity 0.12s; }
  .legend [data-legend]:hover, .legend [data-legend]:focus-visible { background: var(--secondary-background-color); color: var(--primary-text-color); outline: none; }
  .legend [data-legend].off { opacity: 0.45; text-decoration: line-through; }
  .legend .l-line::before { background: var(--c); }
  .legend .l-mean::before { background: none; border-top: 1px dashed var(--secondary-text-color); height: 0; vertical-align: 4px; border-radius: 0; }
  .legend .l-note { margin-left: auto; }
  /* chart with its legend as a list on the right; both front page charts use the same legend width, so their hours line up */
  .chart-row { display: flex; gap: 12px; align-items: stretch; min-width: 0; }
  .chart-row > .chart-wrap, .chart-row > .empty { flex: 1; min-width: 0; }
  .chart-row > .legend { flex: none; width: 168px; box-sizing: border-box; flex-direction: column; flex-wrap: nowrap; gap: 5px; margin-top: 0; padding: 4px 4px 0; overflow: hidden auto; }
  .chart-row > .legend [data-legend] { margin: 0 -4px; }
  .chart-row > .legend .l-note { margin-left: 0; font-size: 11px; opacity: 0.8; }
  /* the energy chart shows today only: the card is as much narrower as its chart (--x = everything in the card beside the chart) */
  .energy-card { --x: 214px; width: calc((100% - var(--x)) * var(--r, 1) + var(--x)); align-self: flex-start; }
  @media (max-width: 700px) {
    .energy-card { --x: 34px; }
    .chart-row { flex-direction: column; gap: 0; }
    .chart-row > .legend { width: auto; flex-direction: row; flex-wrap: wrap; gap: 4px 14px; margin-top: 8px; padding-top: 0; }
  }
  .legend .l-note::before { display: none; }
  .e-bar { pointer-events: none; }
  .e-hit { fill: transparent; }
  .e-hit:hover { fill: var(--secondary-text-color); fill-opacity: 0.12; }
  .form-section { font-size: 12px; font-weight: 500; text-transform: uppercase; letter-spacing: 0.04em; color: var(--secondary-text-color); margin: 16px 0 6px; display: flex; align-items: center; }
  .form-section:first-of-type { margin-top: 4px; }
  .form-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 10px 16px; align-items: end; }
  .form-grid .field { height: auto; }
  .form-grid .fl { white-space: normal; line-height: 1.25; min-height: 2.5em; align-items: flex-end; display: flex; }
  .form-grid input, .form-grid select { height: 38px; box-sizing: border-box; }
  .form-grid .cmd-field { grid-column: span 2; }
  .form-grid .cmd .btn { height: 38px; }
  .ev-band { opacity: 0.95; }
  .ev-band.dis { opacity: 1; stroke: var(--card-background-color, #fff); stroke-width: 1; }
  .now-mark { stroke: var(--primary-text-color); stroke-width: 1.5; }
  .now-pill { fill: var(--primary-text-color); }
  .now-pill-text { font-size: 11px; font-weight: 600; fill: var(--card-background-color, #fff); }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  tr.tsec td { font-size: 12px; font-weight: 500; text-transform: uppercase; letter-spacing: 0.04em; color: var(--secondary-text-color); padding-top: 14px; padding-bottom: 2px; border-bottom: none; }
  tr.tsec:first-child td { padding-top: 0; }
  th { text-align: left; font-weight: 500; color: var(--secondary-text-color); padding: 6px 4px; border-bottom: 1px solid var(--divider-color); font-size: 12px; text-transform: uppercase; }
  td { padding: 8px 4px; border-bottom: 1px solid var(--divider-color); }
  tr:last-child td { border-bottom: 0; }
  td.num { text-align: right; font-variant-numeric: tabular-nums; }
  .status-list { display: flex; flex-direction: column; gap: 10px; }
  .status-row { display: flex; align-items: center; gap: 12px; }
  .status-row ha-icon { --mdc-icon-size: 24px; color: var(--secondary-text-color); }
  .status-row .t { flex: 1; }
  .status-row .rank { font-size: 22px; font-weight: 500; line-height: 1; min-width: 28px; text-align: right; color: var(--primary-text-color); }
  .status-row .t .n { font-weight: 500; }
  .status-row .t .d { font-size: 13px; color: var(--secondary-text-color); }
  .status-row .t .d .reason { font-size: 12px; opacity: 0.85; }
  .cap-batt { display: inline-flex; align-items: center; gap: 8px; flex-shrink: 0; }
  .cap-batt svg { width: 56px; height: 22px; display: block; }
  .cap-batt .mb-body { fill: none; stroke: var(--secondary-text-color); stroke-width: 1.25; opacity: 0.55; }
  .cap-batt .mb-nub { fill: var(--secondary-text-color); opacity: 0.55; }
  .cap-batt .mb-fill { transition: width 400ms; }
  .cap-batt .mb-mark { stroke: var(--error-color, #db4437); stroke-width: 1.5; }
  .cap-batt .mb-pct { font-size: 13px; font-weight: 500; min-width: 38px; text-align: right; font-variant-numeric: tabular-nums; color: var(--primary-text-color); }
  .status-row.total-top .t .n { font-weight: 600; }
  .empty {
    padding: 32px 16px;
    text-align: center;
    color: var(--secondary-text-color);
  }
  .empty ha-icon { --mdc-icon-size: 48px; display: block; margin: 0 auto 12px; }
  .empty code { background: var(--secondary-background-color); padding: 2px 6px; border-radius: 4px; }
  .planned { list-style: none; margin: 0; padding: 0; }
  .planned li { display: flex; gap: 10px; align-items: flex-start; padding: 8px 0; border-bottom: 1px solid var(--divider-color); }
  .planned li:last-child { border-bottom: 0; }
  .planned ha-icon { --mdc-icon-size: 20px; color: var(--secondary-text-color); margin-top: 1px; }
  .planned .n { font-weight: 500; }
  .planned .d { font-size: 13px; color: var(--secondary-text-color); }
  .chip {
    display: inline-flex; align-items: center; gap: 6px;
    font-size: 12px; padding: 3px 10px; border-radius: 999px;
    background: var(--secondary-background-color); color: var(--secondary-text-color);
    margin-left: auto; font-weight: 400; text-transform: none; letter-spacing: 0;
  }
  .area { fill: var(--warning-color, #ffa600); opacity: 0.25; }
  .line { fill: none; stroke: var(--warning-color, #ffa600); stroke-width: 2; }
  .now-line { stroke: var(--primary-text-color); stroke-width: 1; stroke-dasharray: 3 3; }
  .progress { height: 8px; border-radius: 4px; background: var(--secondary-background-color); overflow: hidden; margin-top: 6px; }
  .progress > div { height: 100%; background: var(--warning-color, #ffa600); border-radius: 4px; transition: width 300ms; }
  .row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .row.between { justify-content: space-between; }
  button.btn {
    font: inherit; font-size: 14px; padding: 8px 14px; border-radius: 8px; cursor: pointer;
    border: 1px solid var(--divider-color); background: var(--card-background-color); color: var(--primary-text-color);
  }
  button.btn.primary { background: var(--primary-color); border-color: var(--primary-color); color: var(--text-primary-color, #fff); }
  button.btn.danger { color: var(--error-color, #db4437); }
  button.btn.active { background: var(--warning-color, #ffa600); border-color: var(--warning-color, #ffa600); color: #fff; }
  button.btn:disabled { opacity: 0.5; cursor: default; }
  .field { display: flex; flex-direction: column; justify-content: flex-end; gap: 4px; font-size: 13px; color: var(--secondary-text-color); height: 100%; }
  .field input, .field select {
    font: inherit; font-size: 14px; color: var(--primary-text-color); background: var(--card-background-color);
    border: 1px solid var(--divider-color); border-radius: 8px; padding: 8px 10px; box-sizing: border-box; width: 100%;
  }
  .field input:focus { outline: 2px solid var(--primary-color); outline-offset: -1px; }
  .fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
  .picker { position: relative; }
  .picker-list {
    position: absolute; left: 0; right: 0; top: 100%; z-index: 5; max-height: 220px; overflow: auto;
    background: var(--card-background-color); border: 1px solid var(--divider-color); border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
  }
  .picker-list div { padding: 8px 10px; cursor: pointer; font-size: 13px; color: var(--primary-text-color); }
  .picker-list div small { display: block; color: var(--secondary-text-color); font-size: 11px; }
  .picker-list div:hover { background: var(--secondary-background-color); }
  .car-live { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px 12px; align-items: start; margin: 4px 0 6px; }
  table.gm { width: 100%; border-collapse: collapse; font-size: 14px; }
  table.gm th { font-size: 12px; font-weight: 400; color: var(--secondary-text-color); padding: 2px 6px 6px; text-align: left; }
  table.gm th.num, table.gm td.num { text-align: right; }
  table.gm td { padding: 6px; border-top: 1px solid var(--divider-color); vertical-align: top; }
  table.gm td:first-child { white-space: nowrap; }
  table.gm td ha-icon { --mdc-icon-size: 18px; color: var(--secondary-text-color); margin-right: 6px; vertical-align: -3px; }
  table.gm tr[data-more] { cursor: pointer; }
  table.gm tr[data-more]:hover td { background: var(--secondary-background-color); }
  .gm-kwh { font-size: 12px; color: var(--secondary-text-color); }
  .car-eff { text-align: center; }
  .car-eff .value { font-size: 28px; font-weight: 500; line-height: 1.1; margin: 22px 0 8px; }
  .car-eff .value small { font-size: 13px; font-weight: 400; color: var(--secondary-text-color); margin-left: 4px; }
  .car-eff .sub { font-size: 13px; color: var(--secondary-text-color); margin-top: 2px; }
  .car-live .label { font-size: 13px; color: var(--secondary-text-color); display: flex; align-items: center; gap: 6px; justify-content: center; }
  .car-live .label ha-icon { --mdc-icon-size: 18px; }
  .soc-bar { position: relative; height: 10px; border-radius: 5px; background: var(--secondary-background-color); margin: 8px 0 4px; overflow: visible; }
  .soc-bar .fill { height: 100%; border-radius: 5px; background: var(--primary-color); }
  .soc-bar .target { position: absolute; top: -3px; width: 2px; height: 16px; background: var(--primary-text-color); }
  .soc-bar .fill.charging { background: var(--success-color, #43a047); }
  .car-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 12px; margin-bottom: 12px; }
  .car-grid .card { margin-bottom: 0; }
  .car-meta { font-size: 13px; color: var(--secondary-text-color); display: flex; flex-direction: column; gap: 3px; margin: 8px 0; }
  .controls { display: flex; flex-wrap: wrap; gap: 10px 16px; margin-top: 10px; align-items: flex-end; }
  .controls .field { flex: 0 1 auto; min-width: 90px; height: auto; }
  .controls .field input, .controls .field select { width: 0; min-width: 100%; }
  .toggle { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--secondary-text-color); cursor: pointer; min-height: 36px; }
  .toggle input { width: auto; }
  .switch { display: flex; align-items: center; gap: 10px; font-size: 14px; font-weight: 500; color: var(--primary-text-color); cursor: pointer; margin: 16px 0 18px; user-select: none; }
  .switch input { position: absolute; opacity: 0; width: 0; height: 0; }
  .switch .slider { position: relative; width: 40px; height: 22px; border-radius: 11px; background: var(--secondary-background-color, #ccc); border: 1px solid var(--divider-color, #bbb); transition: background 150ms; flex: none; box-sizing: border-box; }
  .switch .slider::after { content: ""; position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%; background: var(--card-background-color, #fff); box-shadow: 0 1px 3px rgba(0,0,0,0.35); transition: transform 150ms; }
  .switch input:checked + .slider { background: var(--primary-color, #03a9f4); border-color: var(--primary-color, #03a9f4); }
  .switch input:checked + .slider::after { transform: translateX(18px); }
  .switch input:focus-visible + .slider { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  .switch .info { font-weight: 400; }
  .plan-strip { width: 100%; height: 44px; display: block; margin-top: 8px; }
  .strip-day { stroke: var(--primary-text-color); stroke-width: 1; stroke-dasharray: 2 2; opacity: 0.6; }
  .slot { fill: var(--secondary-background-color); }
  .slot.chosen { fill: var(--success-color, #43a047); }
  .slot.est { opacity: 0.45; }
  .slot.now { stroke: var(--primary-text-color); stroke-width: 1.5; }
  .slot.past { opacity: 0.6; }
  .slot.none { fill: none; stroke: var(--divider-color); stroke-width: 1; stroke-dasharray: 2 2; }
  .err { color: var(--error-color, #db4437); font-size: 13px; margin-top: 6px; }
  .slot.hold { fill: var(--info-color, #039be5); }
  .slot.charge { fill: var(--success-color, #43a047); }
  .slot.normal { fill: var(--secondary-background-color); }
  .legend .l-hold::before { background: var(--info-color, #039be5); }
  .legend .l-charge::before { background: var(--success-color, #43a047); }
  .legend .l-normal::before { background: var(--secondary-background-color); border: 1px solid var(--divider-color); }
  .legend .l-est::before { background: var(--success-color, #43a047); opacity: 0.45; }
  .badge.wait { background: var(--primary-color, #03a9f4); }
  .seg { display: inline-flex; border: 1px solid var(--divider-color); border-radius: 8px; overflow: hidden; }
  .seg button { border: 0; border-right: 1px solid var(--divider-color); border-radius: 0; }
  .seg button:last-child { border-right: 0; }
  .seg button.active { background: var(--primary-color); border-color: var(--primary-color); color: var(--text-primary-color, #fff); }
  .cmd { display: grid; grid-template-columns: 2fr 1fr auto; gap: 8px; align-items: end; }
  .cmd .btn { padding: 8px 10px; }
  .cmd-result { min-height: 0; margin-top: 4px; }
  .cmd-result:empty { display: none; }
  .cmd-result.ok { color: var(--success-color, #43a047); }
  .cmd-result.fail { color: var(--error-color, #db4437); }
  h3 { font-size: 14px; font-weight: 500; margin: 14px 0 6px; color: var(--secondary-text-color); }
  table.sched { margin-top: 8px; }
  table.sched td, table.sched th { padding: 4px 4px; }
  table.sched select { font: inherit; font-size: 13px; padding: 4px 6px; border: 1px solid var(--divider-color); border-radius: 6px; background: var(--card-background-color); color: var(--primary-text-color); max-width: 170px; }
  table.sched input[data-time], table.sched input[type=number] { font: inherit; font-size: 13px; padding: 4px 6px; border: 1px solid var(--divider-color); border-radius: 6px; background: var(--card-background-color); color: var(--primary-text-color); width: 100%; max-width: 110px; box-sizing: border-box; }
  table.sched th:first-child, table.sched td:first-child { width: 30%; }
  table.sched tr.off td:not(:first-child) { opacity: 0.45; }
  table.sched tr.all td { border-bottom: 2px solid var(--divider-color); }
  table.sched tr.today td:first-child { font-weight: 600; color: var(--primary-color); }
  .sched-wrap h3 { margin-top: 12px; }
  button.sched-toggle {
    display: inline-flex; align-items: center; gap: 4px; margin-left: auto; padding: 2px 8px; font: inherit; font-size: 12px;
    border: 1px solid var(--divider-color); border-radius: 8px; background: none; color: var(--secondary-text-color); cursor: pointer;
  }
  button.sched-toggle:hover, button.sched-toggle:focus-visible { color: var(--primary-color); border-color: var(--primary-color); outline: none; }
  button.sched-toggle ha-icon { --mdc-icon-size: 18px; }
  .sched-wrap.collapsed table.sched tbody tr:not(.all):not(.today) { display: none; }
  .car-head { flex-wrap: wrap; row-gap: 6px; }
  .car-head button.btn { padding: 4px 12px; font-size: 13px; font-weight: 400; }
  .hint { font-size: 12px; color: var(--secondary-text-color); }
  table.history { min-width: 720px; }
  table.history tr.running td { background: var(--secondary-background-color); }
  table.cmdlog tr.failed td { background: rgba(219, 68, 55, 0.08); }
  table.cmdlog code { font-size: 12px; }
  table.history tbody tr { transition: background-color 0.12s; }
  table.history tbody tr[data-hrow] { cursor: pointer; }
  table.history tbody tr[data-hrow]:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: -2px; }
  .det-top { display: flex; gap: 6px; margin: 14px 0 10px; }
  .det-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 10px; }
  .det-tile { background: var(--secondary-background-color); border-radius: 10px; padding: 10px 12px; min-width: 0; }
  .det-tile.wide { grid-column: span 2; }
  .det-l { font-size: 12px; color: var(--secondary-text-color); margin-bottom: 2px; }
  .det-v { font-size: 16px; font-weight: 500; overflow-wrap: anywhere; }
  .det-v code { font-size: 13px; }
  .det-s { font-size: 12px; color: var(--secondary-text-color); margin-top: 2px; }
  .det-why { margin-top: 14px; padding: 10px 12px; border: 1px solid var(--divider-color); border-radius: 10px; font-size: 14px; }
  .det-why ul { margin: 6px 0 0; padding-left: 18px; }
  .det-why li { margin: 2px 0; }
  .det-why.err-box { border-color: var(--error-color, #db4437); }
  @media (max-width: 600px) { .det-tile.wide { grid-column: auto; } }
  table.history tbody tr:hover td { background: color-mix(in srgb, var(--primary-color, #03a9f4) 12%, transparent); }
  .rules-toggles { display: flex; flex-direction: column; gap: 2px; margin-top: 10px; }
  .rule-line { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; margin-top: 10px; font-size: 13px; color: var(--secondary-text-color); }
  .rule-line input, .rule-line select {
    font: inherit; font-size: 14px; height: 34px; box-sizing: border-box; padding: 4px 8px; border-radius: 8px;
    border: 1px solid var(--divider-color); background: var(--card-background-color); color: var(--primary-text-color);
  }
  .rule-line input[type=number] { width: 76px; }
  .rule-line input:focus, .rule-line select:focus { outline: 2px solid var(--primary-color); outline-offset: -1px; }
  .rule-line .seg .btn { padding: 6px 12px; }
  .rule-line .info { margin-left: 0; }
  .rules-adv { margin-top: 14px; padding-top: 4px; border-top: 1px solid var(--divider-color); }
  .rules-adv-head { display: flex; align-items: center; margin-top: 14px; font-size: 13px; color: var(--secondary-text-color); }
  .rules-now { margin-top: 12px; padding: 8px 10px; border-radius: 8px; background: var(--secondary-background-color); font-size: 13px; line-height: 1.4; }
  .rules-now strong { color: var(--primary-text-color); font-weight: 500; }
  .rules-now div + div { margin-top: 2px; }
  .rules-now .rules-now-title { font-weight: 500; color: var(--primary-text-color); margin-bottom: 6px; }
  .fl { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
  th .info, h2 .info, h3 .info, .label .info, .toggle .info { text-transform: none; letter-spacing: 0; font-size: 10px; margin-left: 6px; vertical-align: middle; }
  h3 { display: flex; align-items: center; }
  .info {
    position: relative; display: inline-flex; align-items: center; justify-content: center;
    width: 15px; height: 15px; border-radius: 50%; flex: none;
    border: 1px solid var(--secondary-text-color); color: var(--secondary-text-color);
    font-size: 10px; font-weight: 600; font-style: italic; font-family: Georgia, serif;
    cursor: help; user-select: none; margin-left: 4px;
  }
  .info:hover, .info:focus { color: var(--primary-color); border-color: var(--primary-color); outline: none; }
  /* the card's own "i" sits in the card's top right corner; the title keeps room for it */
  .card { position: relative; }
  .card > h2 > .info, .card > .label > .info { position: absolute; top: 12px; right: 12px; margin: 0; }
  .card > h2, .card > .label { padding-right: 24px; }
  .tip {
    position: fixed; z-index: 50; max-width: min(300px, 80vw); white-space: pre-line;
    background: var(--primary-text-color); color: var(--card-background-color, #fff);
    padding: 8px 10px; border-radius: 6px; font-size: 12px; line-height: 1.4;
    box-shadow: 0 2px 8px rgba(0,0,0,0.25); pointer-events: none;
  }
  .content.wide { max-width: 1560px; }
  .with-rules { display: grid; grid-template-columns: minmax(0, 1fr) minmax(300px, 360px); gap: 12px; align-items: start; }
  .with-rules > .rules-main { min-width: 0; }
  .rules-side .card { margin-bottom: 0; }
  @media (max-width: 1100px) {
    .with-rules { grid-template-columns: 1fr; }
  }
  /* front page fitted to a 16:9 screen: a fixed 1600 x 900 layout, zoomed to the space there is */
  .content.home16 { max-width: none; display: flex; justify-content: center; align-items: flex-start; }
  .home-box { width: 1600px; height: 900px; flex: none; zoom: var(--home-zoom, 1); display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 12px; }
  .home-box .card { margin-bottom: 0; }
  .home-box .gauges { grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 10px; flex: none; }
  .home-box .gauges .card.kpi { padding: 10px; }
  .home-box .gauges .card.kpi .label { font-size: 12px; }
  .home-left { display: flex; flex-direction: column; gap: 12px; min-height: 0; min-width: 0; }
  .home-left > .card { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  .home-left > .card .chart-row { flex: 1; min-height: 0; }
  .home-left > .card .chart-wrap { flex: 1; min-height: 0; overflow: hidden; }
  .home-left > .card svg.chart { width: 100%; height: 100%; }
  .home-left > .card { padding: 10px 14px 8px; }
  .home-left > .energy-card { --x: 210px; }
  .home-left > .card .legend { margin-top: 0; gap: 3px; }
  .home-left > .card h2 { margin-bottom: 2px; padding-bottom: 4px; }
  .home-left .grid .card { padding: 10px 14px; }
  .home-left .grid .card h2 { padding-bottom: 4px; }
  .home-left .grid td { padding: 5px 4px; }
  .home-left .grid th { padding: 4px; }
  .home-left .grid .card > .sub { display: none; }
  .home-left .grid { margin-bottom: 0; flex: none; }
  .home-box .side { min-height: 0; overflow: hidden; }
  .home-box .side.scroll { overflow: auto; }
  .home-box .side-inner { transform-origin: top left; width: calc(100% / var(--side-scale, 1)); transform: scale(var(--side-scale, 1)); }
  .page-actions { display: flex; justify-content: flex-end; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 12px; }
  .page-actions .hint { flex: 1 1 240px; margin-right: auto; }
  .page-actions button.btn { display: inline-flex; align-items: center; gap: 6px; }
  .page-actions button.btn ha-icon { --mdc-icon-size: 18px; }
  button.btn.settings-btn ha-icon { color: var(--secondary-text-color); }
  dialog.settings {
    border: none; padding: 0; border-radius: 16px; overflow: hidden;
    width: min(780px, calc(100vw - 32px)); max-height: calc(100vh - 48px);
    background: var(--card-background-color, var(--ha-card-background, #fff)); color: var(--primary-text-color);
    box-shadow: 0 12px 40px rgba(0,0,0,0.35); font: inherit;
  }
  dialog.settings[open] { display: flex; flex-direction: column; }
  dialog.settings::backdrop { background: rgba(0,0,0,0.5); }
  .dlg-head { display: flex; align-items: center; gap: 10px; padding: 14px 12px 14px 20px; border-bottom: 1px solid var(--divider-color); }
  .dlg-head ha-icon { --mdc-icon-size: 22px; color: var(--secondary-text-color); }
  .dlg-head h2 { margin: 0; font-size: 18px; font-weight: 500; flex: 1; }
  button.dlg-close {
    display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; padding: 0;
    border: none; border-radius: 50%; background: none; color: var(--secondary-text-color); cursor: pointer; font-size: 18px;
  }
  button.dlg-close:hover, button.dlg-close:focus-visible { background: var(--secondary-background-color); color: var(--primary-text-color); outline: none; }
  .dlg-body { padding: 4px 20px 24px; overflow: auto; flex: 1; min-height: 0; }
  .dlg-body form + form { margin-top: 20px; padding-top: 4px; border-top: 1px solid var(--divider-color); }
  .dlg-foot { display: flex; justify-content: flex-end; align-items: center; gap: 10px; padding: 12px 20px; border-top: 1px solid var(--divider-color); }
  .set-title { display: flex; align-items: center; gap: 8px; margin: 16px 0 4px; font-size: 15px; font-weight: 500; }
  .set-title ha-icon { --mdc-icon-size: 20px; color: var(--secondary-text-color); }
  .set-title + .hint { margin-bottom: 8px; }
  @media (max-width: 600px) {
    .dlg-body { padding: 4px 14px 20px; }
    .form-grid .cmd-field { grid-column: auto; }
    .cmd { grid-template-columns: 1fr 1fr; }
    .cmd .picker { grid-column: span 2; }
  }
  @media (max-width: 600px) {
    .content { padding: 12px; }
    .tab { font-size: 12px; padding: 10px 4px; }
    .tab span { display: none; }
    .kpi .value { font-size: 24px; }
  }
`;

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** (i) icon with a hover/focus tooltip. */
const I = (tip) => `<span class="info" tabindex="0" data-tip="${esc(tip)}">i</span>`;

const fmtNum = (v, d = 2) =>
  v === null || v === undefined || Number.isNaN(v)
    ? "–"
    : Number(v).toLocaleString("da-DK", { minimumFractionDigits: d, maximumFractionDigits: d });

const pad2 = (n) => String(n).padStart(2, "0");
const fmtTime = (d) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
const fmtDate = (d) => `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}`;

class ElectricityOptimizerPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._tab = "home";
    this._lastKey = null;
    this._cars = null;
    this._history = null;
    this._carsStamp = 0;
    this._battery = undefined; // undefined = not loaded, null = not configured
    this._batteryRuntime = {};
    this._batteryStamp = 0;
    this._editingBattery = false;
    this._batteryError = null;
    this._rules = null;
    this._rulesStamp = 0;
    this._rulesError = null;
    this._editing = null; // null | {} (new car being added)
    this._schedOpen = new Set(); // ids of cars whose weekly schedule is unfolded
    this._rulesAdvanced = false; // "Avanceret" in Regler for opladning is unfolded
    this._formError = null;
    this._built = false;
    try {
      const saved = localStorage.getItem("electricity_optimizer_tab");
      if (saved && TABS.some((t) => t.id === saved)) this._tab = saved;
    } catch (_) {
      /* ignore */
    }
  }

  set hass(hass) {
    this._hass = hass;
    this._maybeRender();
  }
  get hass() {
    return this._hass;
  }

  set panel(panel) {
    this._panel = panel;
    this._maybeRender(true);
  }

  set narrow(narrow) {
    this._narrow = narrow;
    if (this._menuButton) this._menuButton.narrow = narrow;
  }

  get _config() {
    return (this._panel && this._panel.config) || {};
  }

  get _priceEntityId() {
    return this._config.price_entity || "sensor.energi_data_service";
  }

  get _liveEntityIds() {
    const ids = [];
    for (const c of this._cars || []) {
      if (c.soc_entity) ids.push(c.soc_entity);
      if (c.plugged_entity) ids.push(c.plugged_entity);
      if (c.power_entity) ids.push(c.power_entity);
    }
    if (this._rules && this._rules.grid_power_entity) ids.push(this._rules.grid_power_entity);
    const b = this._battery;
    if (b) {
      for (const k of ["soc_entity", "power_entity", "charge_power_entity", "discharge_power_entity", "grid_power_entity", "house_power_entity", "charge_energy_entity", "discharge_energy_entity"]) {
        if (b[k]) ids.push(b[k]);
      }
    }
    return ids;
  }

  get _solarEntityIds() {
    const c = this._config;
    const r = this._rules || {};
    return [
      r.grid_import_energy_entity,
      r.grid_export_energy_entity,
      r.grid_import_energy_month_entity,
      r.grid_export_energy_month_entity,
      r.grid_export_enabled_entity,
      c.solar_power_entity,
      c.solar_energy_today_entity,
      c.solar_energy_total_entity,
      c.solar_energy_month_entity,
      c.solar_forecast_today_entity,
      c.solar_forecast_tomorrow_entity,
    ].filter(Boolean);
  }

  connectedCallback() {
    this._maybeRender(true);
    this._timer = setInterval(() => {
      if (this._tab === "ev" || this._tab === "home") this._loadCars();
      if (this._tab === "battery" || this._tab === "home") this._loadBattery();
      this._maybeRender();
    }, 3000);
    if (typeof ResizeObserver !== "undefined") {
      this._ro = new ResizeObserver(() => {
        const zoom = this._homeZoom;
        const fitChanged = this._tab === "home" && this._homeFit() !== zoom;
        if (this._measureChart() || fitChanged) this._maybeRender(true);
      });
      this._ro.observe(this);
    }
  }

  /** Note the width the chart has to fill; true when it changed (the page must then be drawn again). */
  _measureChart() {
    if (!this._contentEl || this._contentEl.classList.contains("home16")) return false; // the fitted front page has fixed sizes
    const wrap = this._contentEl.querySelector(".chart-wrap");
    if (!wrap) return false;
    const w = wrap.clientWidth;
    if (!w || Math.abs(w - (this._chartWidth || 0)) <= 4) return false;
    this._chartWidth = w;
    return true;
  }

  static HOME_W = 1600;
  static HOME_H = 900;

  /**
   * Zoom factor that makes the 16:9 front page fill the panel without scrolling, or null when the
   * panel is too narrow or upright (phones, narrow windows) - then the ordinary stacked layout is used.
   */
  _homeFit() {
    const K = ElectricityOptimizerPanel;
    const w = this.clientWidth, h = this.clientHeight;
    let zoom = null;
    if (this._contentEl && w >= 1100 && w > h) {
      const top = this._contentEl.getBoundingClientRect().top - this.getBoundingClientRect().top + this.scrollTop;
      const fit = Math.min((w - 32) / K.HOME_W, (h - top - 32) / K.HOME_H);
      zoom = Math.round(Math.max(0.6, fit) * 1000) / 1000; // below 60 % the text gets too small: scroll instead
    }
    this._homeZoom = zoom;
    if (zoom !== null) this.style.setProperty("--home-zoom", String(zoom));
    return zoom;
  }

  /**
   * The fitted front page: the right column (Kapaciteter … Elnet) must end where the left column ends
   * (at the bottom of Dyreste timer). When it is taller it is scaled down until it fits; below
   * SIDE_MIN_SCALE the text would get too small, so it scrolls instead.
   */
  _fitSide() {
    const side = this._contentEl.querySelector(".home-box .side");
    const inner = side && side.firstElementChild;
    if (!inner) return;
    const K = ElectricityOptimizerPanel;
    let scale = 1;
    side.style.setProperty("--side-scale", "1");
    for (let i = 0; i < 5; i++) {
      const need = inner.offsetHeight, avail = side.clientHeight;
      if (!need || !avail) return;
      // the scaled column is wider in its own units, so its text wraps less: repeat until it settles
      const next = Math.min(1, (avail / need) * 0.995);
      if (Math.abs(next - scale) < 0.002) break;
      scale = next;
      side.style.setProperty("--side-scale", String(Math.max(K.SIDE_MIN_SCALE, scale)));
    }
    side.classList.toggle("scroll", scale < K.SIDE_MIN_SCALE);
  }

  static SIDE_MIN_SCALE = 0.72;

  disconnectedCallback() {
    clearInterval(this._timer);
    if (this._ro) this._ro.disconnect();
  }

  _maybeRender(force = false) {
    if (!this._hass) return;
    const st = this._hass.states[this._priceEntityId];
    const now = new Date();
    const solarKey = this._solarEntityIds
      .map((id) => (this._hass.states[id] ? this._hass.states[id].last_updated : "x"))
      .join(",");
    if (this._editing && this._tab === "ev" && !force) return;
    if (this._editingBattery && this._tab === "battery" && !force) return;
    if (!force) {
      const active = this.shadowRoot.activeElement;
      if (active && (active.tagName === "INPUT" || active.tagName === "SELECT")) return;
    }
    const liveKey = this._liveEntityIds
      .map((id) => (this._hass.states[id] ? this._hass.states[id].last_updated : "x"))
      .join(",");
    const key = [
      liveKey,
      this._batteryStamp,
      this._rulesStamp,
      this._tab,
      st ? st.last_updated : "missing",
      solarKey,
      this._solarHistoryStamp || 0,
      this._energyStamp || 0,
      this._legendStamp || 0,
      this._carsStamp,
      this._historyStamp || 0,
      now.getHours(),
      Math.floor(now.getMinutes() / 15),
      this._hass.language,
    ].join("|");
    if (!force && key === this._lastKey) return;
    this._lastKey = key;
    this._render();
  }

  _buildShell() {
    const root = this.shadowRoot;
    root.innerHTML = `
      <style>${STYLE}</style>
      <div class="toolbar">
        <ha-menu-button></ha-menu-button>
        <div class="title">Electricity Optimizer<span class="demo-badge" hidden title="Integrationen kører på demodata: priser, solceller, husbatteri og bil er simulerede, og der sendes ingen kommandoer til rigtige enheder. Slet tjenesten under Enheder og tjenester, og tilføj den igen for at bruge dine egne sensorer.">Demo</span></div>
        <div class="version"></div>
      </div>
      <div class="tabs" role="tablist"></div>
      <div class="content"></div>
      <dialog class="settings" aria-labelledby="dlg-title"></dialog>
      <div class="tip" hidden></div>
    `;
    this._tipEl = root.querySelector(".tip");
    const placeTip = (tip, left, top) => {
      const tw = tip.offsetWidth, th = tip.offsetHeight;
      left = Math.max(8, Math.min(window.innerWidth - tw - 8, left));
      if (top < 8) top = Math.min(window.innerHeight - th - 8, top + th + 24);
      tip.style.left = `${left}px`;
      tip.style.top = `${top}px`;
    };
    const showTip = (ev) => {
      const el = ev.target.closest && ev.target.closest("[data-tip]");
      if (!el || !el.dataset.tip) return;
      const tip = this._tipEl;
      tip.textContent = ElectricityOptimizerPanel._sentences(el.dataset.tip).join("\n");
      tip.hidden = false;
      if ("tipFollow" in el.dataset && typeof ev.clientX === "number") {
        this._tipFollow = el;
        placeTip(tip, ev.clientX - tip.offsetWidth / 2, ev.clientY - tip.offsetHeight - 14);
        return;
      }
      this._tipFollow = null;
      const r = el.getBoundingClientRect();
      placeTip(tip, r.left + r.width / 2 - tip.offsetWidth / 2, r.top - tip.offsetHeight - 8);
    };
    const moveTip = (ev) => {
      if (!this._tipFollow || this._tipEl.hidden) return;
      const tip = this._tipEl;
      placeTip(tip, ev.clientX - tip.offsetWidth / 2, ev.clientY - tip.offsetHeight - 14);
    };
    const hideTip = (ev) => {
      if (ev.target.closest && ev.target.closest("[data-tip]")) {
        this._tipEl.hidden = true;
        this._tipFollow = null;
      }
    };
    this._menuButton = root.querySelector("ha-menu-button");
    this._menuButton.hass = this._hass;
    this._menuButton.narrow = this._narrow;
    this._tabsEl = root.querySelector(".tabs");
    this._contentEl = root.querySelector(".content");
    this._dialogEl = root.querySelector("dialog.settings");
    this._contentEl.addEventListener("change", (ev) => this._onContentChange(ev));
    this._contentEl.addEventListener("keydown", (ev) => {
      if ((ev.key === "Enter" || ev.key === " ") && ev.target.matches && ev.target.matches("[data-more]")) {
        ev.preventDefault();
        this._openMoreInfo(ev.target.dataset.more);
      } else if ((ev.key === "Enter" || ev.key === " ") && ev.target.matches && ev.target.matches("[data-legend]")) {
        ev.preventDefault();
        this._toggleSeries(ev.target.dataset.legend);
      } else if ((ev.key === "Enter" || ev.key === " ") && ev.target.matches && ev.target.matches("[data-hrow]")) {
        ev.preventDefault();
        this._openHistoryDetail(ev.target.dataset.hrow);
      }
    });
    // the settings dialog has the same entity pickers, Test buttons and info tips as the page
    for (const el of [this._contentEl, this._dialogEl]) {
      el.addEventListener("click", (ev) => this._onContentClick(ev));
      el.addEventListener("input", (ev) => this._onContentInput(ev));
      el.addEventListener("focusin", (ev) => this._onContentInput(ev));
      el.addEventListener("mouseover", showTip);
      el.addEventListener("mousemove", moveTip);
      el.addEventListener("mouseout", hideTip);
      el.addEventListener("focusin", showTip);
      el.addEventListener("focusout", hideTip);
      el.addEventListener("scroll", () => (this._tipEl.hidden = true), true);
      el.addEventListener("focusout", (ev) => {
        const list = ev.target.closest && ev.target.closest(".picker") && ev.target.closest(".picker").querySelector(".picker-list");
        if (list) setTimeout(() => (list.hidden = true), 150);
      });
    }
    // a click on the backdrop closes the dialog (not a drag that merely ends there)
    this._dialogEl.addEventListener("mousedown", (ev) => (this._dialogDownOnBackdrop = ev.target === this._dialogEl));
    this._dialogEl.addEventListener("click", (ev) => {
      if (ev.target === this._dialogEl && this._dialogDownOnBackdrop) this._dialogEl.close();
    });
    this._dialogEl.addEventListener("submit", (ev) => ev.preventDefault());
    this._dialogEl.addEventListener("close", () => {
      // the tip lives inside the open dialog (top layer); hand it back to the page
      root.appendChild(this._tipEl);
      this._tipEl.hidden = true;
      this._dialogEl.innerHTML = "";
      this._maybeRender(true);
    });
    this._versionEl = root.querySelector(".version");
    this._demoEl = root.querySelector(".demo-badge");
    this._tabsEl.innerHTML = TABS.map(
      (t) => `
        <button class="tab" role="tab" data-tab="${t.id}" aria-selected="${t.id === this._tab}">
          <ha-icon icon="${t.icon}"></ha-icon><span>${t.label}</span>
        </button>`
    ).join("");
    this._tabsEl.addEventListener("click", (ev) => {
      const btn = ev.target.closest("button.tab");
      if (!btn) return;
      this._tab = btn.dataset.tab;
      try {
        localStorage.setItem("electricity_optimizer_tab", this._tab);
      } catch (_) {
        /* ignore */
      }
      this._maybeRender(true);
    });
    this._built = true;
  }

  _render() {
    if (!this._built) this._buildShell();
    this._menuButton.hass = this._hass;
    this._versionEl.textContent = this._config.version ? `v${this._config.version}` : "";
    this._demoEl.hidden = !this._config.demo;
    for (const b of this._tabsEl.querySelectorAll("button.tab")) {
      b.setAttribute("aria-selected", String(b.dataset.tab === this._tab));
    }
    const data = this._readPrices();
    let html = "";
    const fit = this._tab === "home" && this._homeFit() !== null;
    this._contentEl.classList.toggle("home16", fit);
    this._contentEl.classList.toggle("wide", ["solar", "ev", "battery"].includes(this._tab));
    if (this._tab === "home") html = this._renderHome(data, fit);
    else if (this._tab === "solar") html = this._renderSolar(this._readSolar());
    else if (this._tab === "ev") html = this._renderEv();
    else if (this._tab === "battery") html = this._renderBattery();
    else if (this._tab === "history") html = this._renderHistory();
    if (this._tab === "ev" || this._tab === "home") this._loadCars();
    if (this._tab === "battery" || this._tab === "home") this._loadBattery();
    if (this._tab === "history") this._loadHistory();
    this._loadRules();
    if (this._tab === "solar") {
      this._loadCars();
      this._loadBattery();
    }
    this._contentEl.innerHTML = html;
    if (fit) {
      this._fitSide();
      const K = ElectricityOptimizerPanel;
      const hs = this._homeChartHs || {};
      const next = { ...hs };
      let changed = false;
      for (const [k, sel] of [["e", ".home-left .energy-card .chart-wrap"], ["p", ".home-left .price-card .chart-wrap"]]) {
        const wrap = this._contentEl.querySelector(sel);
        if (!wrap || !wrap.clientWidth) continue;
        const w = k === "e" ? K._energyW(K.HOME_CHART.W, data) : K.HOME_CHART.W;
        const h = Math.max(80, Math.round((w * wrap.clientHeight) / wrap.clientWidth));
        if (Math.abs(h - (hs[k] || K.HOME_CHART_H)) > 1) {
          next[k] = h;
          changed = true;
        }
      }
      if (changed && !this._measuring) {
        {
          this._homeChartHs = next;
          this._measuring = true;
          try {
            this._render();
          } finally {
            this._measuring = false;
          }
        }
      }
    }
    // the chart is drawn to a width measured from the page; when that width differs (another tab, a
    // column that appeared) it is drawn once more to fit
    if (!this._measuring && this._measureChart()) {
      this._measuring = true;
      try {
        this._render();
      } finally {
        this._measuring = false;
      }
    }
  }

  /* ---------- data ---------- */

  _readPrices() {
    const st = this._hass.states[this._priceEntityId];
    if (!st) return { missing: true };
    const a = st.attributes || {};
    const parse = (list, day) =>
      Array.isArray(list)
        ? list
            .map((p) => ({ time: new Date(p.hour), price: Number(p.price), day }))
            .filter((p) => !Number.isNaN(p.time.getTime()) && !Number.isNaN(p.price))
        : [];
    const today = parse(a.raw_today, "today");
    const tomorrow = a.tomorrow_valid ? parse(a.raw_tomorrow, "tomorrow") : [];
    const all = today.concat(tomorrow);
    const now = new Date();
    let current = null;
    for (let i = 0; i < all.length; i++) {
      const next = all[i + 1];
      if (all[i].time <= now && (!next || next.time > now)) {
        current = all[i];
        break;
      }
    }
    const currentPrice =
      st.state !== "unknown" && st.state !== "unavailable" ? Number(st.state) : current ? current.price : null;
    const unit = `${a.currency || "DKK"}/${a.unit || "kWh"}`;
    return {
      missing: false,
      state: st,
      today,
      tomorrow,
      all,
      current,
      currentPrice,
      unit,
      currency: a.currency || "DKK",
      todayMin: a.today_min,
      todayMax: a.today_max,
      todayMean: a.today_mean,
      tomorrowMin: a.tomorrow_min,
      tomorrowMax: a.tomorrow_max,
      tomorrowMean: a.tomorrow_mean,
      tomorrowValid: !!a.tomorrow_valid,
      nextUpdate: a.next_data_update,
      attribution: a.attribution,
    };
  }

  static _level(price, sorted) {
    if (!sorted.length) return "neutral";
    const q = (p) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
    if (price <= q(0.33)) return "low";
    if (price >= q(0.67)) return "high";
    return "mid";
  }

  static _hourly(points) {
    const map = new Map();
    for (const p of points) {
      const h = new Date(p.time);
      h.setMinutes(0, 0, 0);
      const k = h.getTime();
      const e = map.get(k) || { time: h, sum: 0, n: 0 };
      e.sum += p.price;
      e.n += 1;
      map.set(k, e);
    }
    return [...map.values()].map((e) => ({ time: e.time, price: e.sum / e.n })).sort((x, y) => x.time - y.time);
  }

  /* ---------- views ---------- */

  _renderMissing() {
    return `
      <div class="card">
        <div class="empty">
          <ha-icon icon="mdi:database-off-outline"></ha-icon>
          <div>Prissensoren <code>${esc(this._priceEntityId)}</code> blev ikke fundet.</div>
          <div style="margin-top:8px">Installer og opsæt
            <a href="https://github.com/MTrab/energidataservice" target="_blank" rel="noopener">EnergiDataService</a>,
            eller vælg en anden sensor under Indstillinger → Enheder og tjenester → Electricity Optimizer.</div>
        </div>
      </div>`;
  }

  _renderHome(d, fit = false) {
    if (d.missing) return this._renderMissing();
    if (!d.today.length) {
      return `<div class="card"><div class="empty"><ha-icon icon="mdi:timer-sand"></ha-icon>Venter på prisdata fra ${esc(
        this._priceEntityId
      )}…</div></div>`;
    }
    // Cheapest hours: rest of today + tomorrow if available
    const now = new Date();
    const hourly = ElectricityOptimizerPanel._hourly(d.all).filter((h) => h.time.getTime() + 3600000 > now.getTime());
    const cheapest = [...hourly].sort((a, b) => a.price - b.price).slice(0, 4).sort((a, b) => a.time - b.time);
    const expensive = [...hourly].sort((a, b) => b.price - a.price).slice(0, 4).sort((a, b) => a.time - b.time);
    const dayLabel = (t) => (t.getDate() === now.getDate() ? "I dag" : "I morgen");

    const side = `<div class="side"><div class="side-inner">${this._renderCapacityCard()}${this._renderStatusCard(d)}${this._renderSolarForecastCard()}${this._renderGridMoneyCard()}</div></div>`;
    const K = ElectricityOptimizerPanel;
    this._loadEnergyHistory();
    // each chart is drawn to the shape of its own card, so the hours of both stand at the same place
    const hs = this._homeChartHs || {};
    const sizeE = fit ? { W: K.HOME_CHART.W, H: hs.e || K.HOME_CHART_H } : null;
    const sizeP = fit ? { W: K.HOME_CHART.W, H: hs.p || K.HOME_CHART_H } : null;
    const lower = `
      <div class="card price-card">
        <h2><ha-icon icon="mdi:chart-bar"></ha-icon>Elpris ${d.tomorrowValid ? "i dag og i morgen" : "i dag"}${I("Elprisen fra EnergiDataService. Farver efter dagens fordeling: billigste tredjedel grøn, dyreste tredjedel rød. Aksen starter ikke ved 0, men følger dagens laveste og højeste pris, så udsvingene ses tydeligt. Klik på en forklaring til højre for grafen for at skjule eller vise den. Lodret streg = nu med prisen i toppen, stiplet linje = dagens gennemsnit, farvet felt med lodrette kanter = ladeperiode fra start til forventet slut, i bilens farve eller lilla for husbatteriet (ved solopladning flytter slutningen sig med solproduktion og husforbrug), farvede bjælker i bunden = elbilernes og husbatteriets planlagte ladetimer fra nettet (også når Smart opladning/styring er slået fra), og – når 'Hold batteriet i billige timer' er slået til på Hus batteri-siden – blå bjælker i de timer, hvor planen lader husbatteriet aflade (timer, der hverken er på hold eller bruges til netopladning). Morgendagens priser kommer ca. kl. 13.")}</h2>
        <div class="chart-row">
        <div class="chart-wrap">${this._renderChart(d, sizeP)}</div>
        <div class="legend">
          ${this._legendItem("p:low", "l-low", "Billig")}${this._legendItem("p:mid", "l-mid", "Normal")}${this._legendItem("p:high", "l-high", "Dyr")}
          ${this._evPlanSeries()
            .map((c) => this._legendItem(`p:plan:${c.name}`, "l-car", `Ladeplan: ${c.name}`, c.color))
            .join("")}
          ${this._chargingSessions()
            .map((se) => this._legendItem(`p:sess:${se.name}`, "l-session", `Ladeperiode: ${se.name}`, se.color))
            .join("")}
          ${this._batteryDischarge().length ? this._legendItem("p:dis", "l-car", "Afladeplan: Husbatteri", K.BATTERY_DISCHARGE_COLOR) : ""}
          ${this._legendItem("p:mean", "l-mean", "Dagens gennemsnit")}
        </div>
        </div>
      </div>
      ${this._renderEnergyCard(d, sizeE, fit)}

      <div class="grid">
        <div class="card">
          <h2><ha-icon icon="mdi:cash-check"></ha-icon>Billigste timer${I("De fire billigste timer fra nu og frem, i dag og i morgen når morgendagens priser er kendt. Her lægges netopladning af elbiler og husbatteri.")}</h2>
          <table>
            <thead><tr><th>Dag</th><th>Tidsrum</th><th style="text-align:right">${esc(d.unit)}</th></tr></thead>
            <tbody>
              ${cheapest
                .map(
                  (h) =>
                    `<tr><td>${dayLabel(h.time)}</td><td>${fmtTime(h.time)} – ${fmtTime(new Date(h.time.getTime() + 3600000))}</td><td class="num">${fmtNum(h.price)}</td></tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
        <div class="card">
          <h2><ha-icon icon="mdi:cash-remove"></ha-icon>Dyreste timer${I("De fire dyreste timer fra nu og frem. Her bør husbatteriet levere strømmen i stedet for nettet.")}</h2>
          <table>
            <thead><tr><th>Dag</th><th>Tidsrum</th><th style="text-align:right">${esc(d.unit)}</th></tr></thead>
            <tbody>
              ${expensive
                .map(
                  (h) =>
                    `<tr><td>${dayLabel(h.time)}</td><td>${fmtTime(h.time)} – ${fmtTime(new Date(h.time.getTime() + 3600000))}</td><td class="num">${fmtNum(h.price)}</td></tr>`
                )
                .join("")}
            </tbody>
          </table>
          <div class="sub" style="font-size:13px;color:var(--secondary-text-color);margin-top:10px">Her bør husbatteriet levere strøm i stedet for nettet.</div>
        </div>
      </div>`;
    if (!fit) return `<div class="top">${this._renderGauges()}${side}</div>${lower}`;
    // left: the gauges in one row, the price chart and the cheapest/dearest hours; right, from the top: Kapaciteter, then Status
    return `<div class="home-box"><div class="home-left">${this._renderGauges()}${lower}</div>${side}</div>`;
  }

  /** Size the charts are drawn in on the fitted (16:9) front page; the SVG is stretched to the card. */
  static HOME_CHART = { W: 1194, H: 312 };
  /** Height each of the two charts starts with on the fitted front page; measured and corrected after drawing. */
  static HOME_CHART_H = 130;

  /** Small, plain battery for lists: thin outline, rounded fill in the SoC colour, percentage to the right. */
  _renderMiniBattery(pct, aria = "", marker = null) {
    const K = ElectricityOptimizerPanel;
    const p = pct === null || pct === undefined ? null : Math.max(0, Math.min(100, pct));
    const x = 1, y = 3, w = 46, h = 16, pad = 2.5, r = 4;
    const inner = w - 2 * pad;
    const fillW = p === null ? 0 : (inner * p) / 100;
    const mX = marker !== null && marker !== undefined && marker > 0 && marker < 100 ? x + pad + (inner * marker) / 100 : null;
    return `<span class="cap-batt" role="img" aria-label="${esc(aria)} ${p === null ? "ukendt" : `${fmtNum(p, 0)} %`}${mX !== null ? `, mål ${fmtNum(marker, 0)} %` : ""}">
      <svg viewBox="0 0 56 22">
        <rect class="mb-body" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>
        <rect class="mb-nub" x="${x + w + 1.5}" y="${y + h / 2 - 3}" width="2.5" height="6" rx="1.25"/>
        ${fillW > 0 ? `<rect class="mb-fill" style="fill:${K._carSocColor(p)}" x="${x + pad}" y="${y + pad}" width="${fillW.toFixed(1)}" height="${h - 2 * pad}" rx="${r - 1.5}"/>` : ""}
        ${mX !== null ? `<line class="mb-mark" x1="${mX.toFixed(1)}" x2="${mX.toFixed(1)}" y1="${y + 1}" y2="${y + h - 1}"/>` : ""}
      </svg>
      <span class="mb-pct">${p === null ? "–" : `${fmtNum(p, 0)} %`}</span>
    </span>`;
  }

  /** "Gns. pris 1,23 kr/kWh · 40 % sol" for a battery's stored energy, or a note while it is not known yet. */
  static _avgPriceText(cost) {
    if (!cost || cost.avg === null || cost.avg === undefined) return "Gns. pris kendes efter næste opladning";
    const sun = cost.solar_share === null || cost.solar_share === undefined ? "" : ` · ${fmtNum(cost.solar_share * 100, 0)} % sol`;
    return `Gns. pris ${fmtNum(cost.avg, 2)} kr/kWh${sun}`;
  }

  /** Storage you own: total on top, then every enabled car and the house battery - "stored af capacity kWh" and the percentage. */
  _renderCapacityCard() {
    const items = [];
    const add = (icon, name, capacity, soc, cost, target = null, entity = null) => {
      const cap = Number(capacity) || 0;
      const stored = soc === null || soc === undefined ? null : (cap * Math.max(0, Math.min(100, soc))) / 100;
      items.push({ icon, name, cap, stored, target, cost: cost || null, entity: entity || null });
    };
    const b = this._battery;
    if (b) add("mdi:home-battery", "Hus batteri", b.capacity_kwh, this._readBatteryLive().soc, (this._batteryRuntime || {}).cost, null, b.soc_entity);
    for (const car of this._cars || []) {
      // every car counts, also with Smart opladning off - the battery is still yours
      const rt = car.runtime || {};
      const target = Number(rt.plan && rt.plan.target_soc ? rt.plan.target_soc : car.target_soc) || null;
      add("mdi:car-electric", `${car.name || "Elbil"} batteri`, car.capacity_kwh, this._carSoc(car), rt.cost, target, car.soc_entity);
    }
    const row = (icon, name, stored, cap, cls = "", target = null, cost = undefined, entity = null) => {
      const pct = stored === null || cap <= 0 ? null : (stored / cap) * 100;
      const lines = [stored === null ? `ladestand ukendt · ${fmtNum(cap, 1)} kWh` : `${fmtNum(stored, 1)} af ${fmtNum(cap, 1)} kWh`];
      if (cost !== undefined) lines.push(ElectricityOptimizerPanel._avgPriceText(cost));
      return `<div class="status-row ${cls}"${this._more(entity)}><ha-icon icon="${icon}"></ha-icon><div class="t"><div class="n">${esc(name)}</div><div class="d">${lines.map(esc).join("<br>")}</div></div>${this._renderMiniBattery(pct, name, target)}</div>`;
    };
    const rows = [];
    if (items.length) {
      const totalCap = items.reduce((a, it) => a + it.cap, 0);
      const known = items.every((it) => it.stored !== null);
      // the total's price: what is stored right now, weighted by kWh, for the batteries whose price is known
      const priced = items.filter((it) => it.cost && it.stored);
      const pricedKwh = priced.reduce((a, it) => a + it.stored, 0);
      const totalCost = pricedKwh > 0 ? { avg: priced.reduce((a, it) => a + it.stored * it.cost.avg, 0) / pricedKwh, solar_share: null } : null;
      rows.push(row("mdi:sigma", "Samlet kapacitet", known ? items.reduce((a, it) => a + it.stored, 0) : null, totalCap, "total-top", null, totalCost));
      for (const it of items) rows.push(row(it.icon, it.name, it.stored, it.cap, "", it.target, it.cost, it.entity));
    } else {
      rows.push(`<div class="status-row"><ha-icon icon="mdi:battery-off-outline"></ha-icon><div class="t"><div class="n">Ingen lagring sat op</div><div class="d">Tilføj et husbatteri eller en elbil</div></div></div>`);
    }
    return `
      <div class="card">
        <h2><ha-icon icon="mdi:battery-high"></ha-icon>Kapaciteter${I("De lagringskapaciteter du ejer. Øverst den samlede kapacitet, derefter husbatteriet og hver elbil (også med Smart opladning slået fra): hvor mange kWh der er lagret lige nu ud fra ladestanden, af batteristørrelsen fra indstillingerne, og ladestanden i procent. For elbiler vises mål-SoC (fra ugeplanen for i dag) som en rød streg i batteriet. Gns. pris er gennemsnitsprisen pr. kWh for den strøm, der ligger på batteriet lige nu: strøm fra nettet tæller med prisen i den time, den blev ladet, solstrøm tæller som 0 kr (kan ændres under Indstillinger på Solceller-fanen), og strøm fra husbatteriet til bilen tæller med husbatteriets gennemsnitspris. Procenten viser, hvor stor en del der kom fra solen. Opladning andre steder end hjemme ændrer ikke prisen.")}</h2>
        <div class="status-list">${rows.join("")}</div>
      </div>`;
  }

  _renderStatusCard(d) {
    return `
      <div class="card">
        <h2><ha-icon icon="mdi:home-lightning-bolt-outline"></ha-icon>Status${I("Kort overblik over solceller, husbatteri og elbiler lige nu. Detaljer findes på de enkelte faner.")}</h2>
        <div class="status-list">
          ${this._renderSolarStatusRow()}
          ${this._renderBatteryStatusRow()}
          ${this._renderEvStatusRow()}
        </div>
      </div>`;
  }

  /**
   * Half-circle gauge. Bipolar (min < 0 < max): zero on top, negative sweeps left, positive right.
   * Unipolar (min >= 0): sweeps from the left end to the right end.
   */
  _renderGauge(o) {
    const cx = 100, cy = 92, r = 74, sw = 13;
    const pt = (deg) => {
      const a = (deg * Math.PI) / 180;
      return [cx + r * Math.cos(a), cy - r * Math.sin(a)];
    };
    const P = (deg) => pt(deg).map((v) => v.toFixed(2)).join(" ");
    const bipolar = o.min < 0;
    const v = o.value;
    let arc = "";
    if (v !== null && v !== undefined && !Number.isNaN(v)) {
      let startDeg, endDeg, sweep;
      if (bipolar) {
        const frac = Math.max(-1, Math.min(1, v / (v >= 0 ? o.max : -o.min)));
        startDeg = 90;
        endDeg = 90 - frac * 90;
        sweep = frac >= 0 ? 1 : 0;
      } else {
        const frac = Math.max(0, Math.min(1, (v - o.min) / (o.max - o.min || 1)));
        startDeg = 180;
        endDeg = 180 - frac * 180;
        sweep = 1;
      }
      if (!bipolar && Array.isArray(o.segments) && o.segments.length) {
        // stacked segments from the left end, e.g. house load + EV charging
        let from = 180;
        let acc = 0;
        const parts = [];
        for (const seg of o.segments) {
          acc += Math.max(0, seg.value || 0);
          const to = 180 - Math.max(0, Math.min(1, (acc - o.min) / (o.max - o.min || 1))) * 180;
          if (from - to > 0.3) parts.push(`<path class="arc" style="stroke:${seg.color}" d="M ${P(from)} A ${r} ${r} 0 0 1 ${P(to)}"/>`);
          from = to;
        }
        arc = parts.join("");
      } else if (Math.abs(endDeg - startDeg) > 0.3) {
        arc = `<path class="arc" style="stroke:${o.color}" d="M ${P(startDeg)} A ${r} ${r} 0 0 ${sweep} ${P(endDeg)}"/>`;
      }
    }
    const zero = bipolar ? `<line class="zero" x1="${cx}" x2="${cx}" y1="${cy - r - sw / 2 - 2}" y2="${cy - r + sw / 2 + 2}"/>` : "";
    return `<svg class="gauge" viewBox="0 0 200 136" role="img" aria-label="${esc(o.aria || "")}">
      <path class="track" d="M ${P(180)} A ${r} ${r} 0 0 1 ${P(0)}"/>
      ${zero}
      ${arc}
      <text class="gt" x="${cx - r - sw / 2}" y="${cy + 12}" text-anchor="start">${esc(o.leftLabel || "")}</text>
      <text class="gt" x="${cx + r + sw / 2}" y="${cy + 12}" text-anchor="end">${esc(o.rightLabel || "")}</text>
      <text class="gv" style="fill:${o.valueColor || o.color || "var(--primary-text-color)"}" x="${cx}" y="${cy - 2}" text-anchor="middle">${esc(o.valueText)}<tspan class="gu"> ${esc(o.unit || "")}</tspan></text>
      ${ElectricityOptimizerPanel._subLines(o.sub, cx, cy + 35, cy + 28)}
    </svg>`;
  }

  /** Subtext under a gauge: "a · b" becomes two lines (a at yTwo, b 13 below), a single text stays at yOne. */
  static _subLines(sub, cx, yOne, yTwo) {
    const lines = String(sub || "")
      .split(" · ")
      .map((t) => t.trim())
      .filter(Boolean);
    if (lines.length <= 1) return `<text class="gs" x="${cx}" y="${yOne}" text-anchor="middle">${esc(lines[0] || "")}</text>`;
    return lines
      .slice(0, 2)
      .map((t, i) => `<text class="gs" x="${cx}" y="${yTwo + i * 13}" text-anchor="middle"${i ? ' style="font-size:11px"' : ""}>${esc(t)}</text>`)
      .join("");
  }

  static COLOR_IN = "var(--error-color, #db4437)";
  static COLOR_OUT = "var(--success-color, #43a047)";
  static COLOR_SUN = "var(--warning-color, #ffa600)";

  static _kwLabel(w) {
    return `${fmtNum(w / 1000, w % 1000 ? 1 : 0)} kW`;
  }

  /** Battery power: discharge (negative, red) sweeps left, charge (positive, green) sweeps right. */
  /** Value of an energy sensor in kWh, or null when it is not chosen or has no value. */
  _kwhState(entityId) {
    if (!entityId) return null;
    const st = this._numState(entityId);
    return ElectricityOptimizerPanel._toKwh(st.value, st.unit);
  }

  _renderBatteryGauge(batW) {
    const b = this._battery || {};
    const maxCharge = Math.max(100, (Number(b.max_charge_kw) || 5) * 1000);
    const maxDischarge = Math.max(100, (Number(b.max_discharge_kw) || 5) * 1000);
    const K = ElectricityOptimizerPanel;
    const state = batW === null ? (this._battery ? "Ingen effekt-sensor" : "Ikke sat op") : batW > 0 ? "lader" : batW < 0 ? "aflader" : "hviler";
    const inKwh = this._kwhState(b.charge_energy_entity), outKwh = this._kwhState(b.discharge_energy_entity);
    const sub =
      inKwh !== null && outKwh !== null
        ? `${fmtNum(inKwh, 1)} kWh ladet i dag · ${fmtNum(outKwh, 1)} kWh afladet`
        : inKwh !== null
          ? `${fmtNum(inKwh, 1)} kWh ladet i dag · ${state}`
          : outKwh !== null
            ? `${fmtNum(outKwh, 1)} kWh afladet i dag · ${state}`
            : state;
    return this._renderGauge({
      value: batW,
      min: -maxDischarge,
      max: maxCharge,
      color: batW > 0 ? K.COLOR_OUT : batW < 0 ? K.COLOR_IN : "var(--primary-text-color)",
      valueText: batW === null ? "–" : `${batW < 0 ? "−" : ""}${fmtNum(Math.abs(batW), 0)}`,
      unit: "W",
      sub,
      leftLabel: `−${K._kwLabel(maxDischarge)}`,
      rightLabel: `+${K._kwLabel(maxCharge)}`,
      valueColor: "var(--primary-text-color)",
      aria: `Batteri ${batW === null ? "ukendt" : `${fmtNum(batW, 0)} W`} ${sub}`,
    });
  }

  /** Grid power: buying (red) sweeps left, selling (green) sweeps right. */
  _renderGridGauge(gridW) {
    const K = ElectricityOptimizerPanel;
    const limit = 10000;
    const state = gridW === null ? "Ingen net-sensor" : gridW > 0 ? "køber fra nettet" : gridW < 0 ? "sælger til nettet" : "i balance";
    const r = this._rules || {};
    const imp = this._kwhState(r.grid_import_energy_entity), exp = this._kwhState(r.grid_export_energy_entity);
    const sub =
      imp !== null && exp !== null
        ? `${fmtNum(imp, 1)} kWh købt i dag · ${fmtNum(exp, 1)} kWh solgt`
        : imp !== null
          ? `${fmtNum(imp, 1)} kWh købt i dag · ${state}`
          : exp !== null
            ? `${fmtNum(exp, 1)} kWh solgt i dag · ${state}`
            : state;
    return this._renderGauge({
      value: gridW === null ? null : -gridW,
      min: -limit,
      max: limit,
      color: gridW > 0 ? K.COLOR_IN : gridW < 0 ? K.COLOR_OUT : "var(--primary-text-color)",
      valueText: gridW === null ? "–" : `${gridW > 0 ? "−" : ""}${fmtNum(Math.abs(gridW), 0)}`,
      unit: "W",
      sub,
      leftLabel: "Køb",
      rightLabel: "Salg",
      aria: `Elnet ${gridW === null ? "ukendt" : `${fmtNum(gridW, 0)} W`} ${sub}`,
    });
  }

  /** Solar production: 0 → peak, always yellow/orange like the chart. */
  _renderSolarGauge(solar, solarW) {
    const K = ElectricityOptimizerPanel;
    const peak = solar.peakKw ? Math.max(500, solar.peakKw * 1000) : 10000;
    const sub = solar.configured ? (solar.todayKwh !== null ? `${fmtNum(solar.todayKwh, 1)} kWh i dag` : "") : "Ingen sensor – se Solceller";
    return this._renderGauge({
      value: solarW,
      min: 0,
      max: peak,
      color: K.COLOR_SUN,
      valueText: solarW === null ? "–" : fmtNum(solarW, 0),
      unit: "W",
      sub,
      leftLabel: "0",
      rightLabel: K._kwLabel(peak),
      aria: `Solceller ${solarW === null ? "ukendt" : `${fmtNum(solarW, 0)} W`}`,
    });
  }

  static COLOR_EV = "#8e24aa";

  /** What the cars are charging with right now (power sensor, else the commanded current). */
  _evChargingW() {
    let total = 0;
    for (const car of this._cars || []) {
      const rt = car.runtime || {};
      if (car.power_entity) {
        const p = this._numState(car.power_entity);
        const kw = ElectricityOptimizerPanel._toKw(p.value, p.unit);
        if (kw !== null && kw > 0.05) total += kw * 1000;
        continue;
      }
      if (rt.charging) total += (rt.amps || car.max_amps || 0) * 230 * (car.phases || 3);
    }
    return Math.round(total);
  }

  /** Consumption so far today from the energy sensors: solar + bought − sold + battery discharged − battery charged. */
  _consumptionTodayKwh() {
    const s = this._readSolar();
    if (s.importKwh === null) return null;
    const b = this._battery || {};
    const solarKwh = s.todayKwh !== null ? s.todayKwh : this._config && this._config.solar_energy_today_entity ? null : 0;
    if (solarKwh === null) return null;
    const exp = s.exportKwh !== null ? s.exportKwh : 0;
    const batOut = this._kwhState(b.discharge_energy_entity) || 0, batIn = this._kwhState(b.charge_energy_entity) || 0;
    return Math.max(0, solarKwh + s.importKwh - exp + batOut - batIn);
  }

  /** Consumption 0 → 5 kW: house load in blue, EV charging stacked on top in purple. */
  _renderHouseGauge(totalW) {
    const K = ElectricityOptimizerPanel;
    const limit = 5000;
    const hasSensor = (this._battery && this._battery.house_power_entity) || (this._rules && this._rules.house_power_entity);
    const total = totalW === null ? null : Math.abs(totalW);
    const evW = total === null ? 0 : Math.min(total, this._evChargingW());
    const houseW = total === null ? null : total - evW;
    const todayKwh = this._consumptionTodayKwh();
    return this._renderGauge({
      value: total,
      min: 0,
      max: limit,
      color: "var(--primary-color, #03a9f4)",
      segments: total === null ? null : [{ value: houseW, color: "var(--primary-color, #03a9f4)" }, { value: evW, color: K.COLOR_EV }],
      valueText: total === null ? "–" : fmtNum(total, 0),
      unit: "W",
      sub:
        total === null
          ? hasSensor
            ? "Ingen værdi"
            : "Ingen sensor – vælg under Hus batteri"
          : todayKwh !== null
            ? `${fmtNum(todayKwh, 1)} kWh i dag${evW > 0 ? ` · heraf ${fmtNum(evW, 0)} W elbil nu` : ""}`
            : `heraf ${fmtNum(houseW, 0)} W husforbrug${evW > 0 ? ` · ${fmtNum(evW, 0)} W elbil` : ""}`,
      leftLabel: "0",
      rightLabel: K._kwLabel(limit),
      valueColor: "var(--primary-text-color)",
      aria: `Forbrug ${total === null ? "ukendt" : `${fmtNum(total, 0)} W, heraf ${fmtNum(houseW, 0)} W husforbrug`}`,
    });
  }

  /** Battery illustration: a horizontal cell whose fill follows the state of charge, same colours as the SoC gauge. */
  _renderBatteryLevel(soc) {
    const K = ElectricityOptimizerPanel;
    const b = this._battery;
    const minSoc = b ? Number(b.min_soc) || 0 : 0;
    const pct = soc === null ? 0 : Math.max(0, Math.min(100, soc));
    const color = soc === null ? "var(--secondary-text-color)" : soc <= minSoc ? K.COLOR_IN : soc <= minSoc + 10 ? K.COLOR_SUN : K.COLOR_OUT;
    const kwh = b && soc !== null ? (Number(b.capacity_kwh) * pct) / 100 : null;
    const sub = !b ? "Ikke sat op" : kwh === null ? `${fmtNum(b.capacity_kwh, 1)} kWh · reserve ${b.min_soc} %` : `≈ ${fmtNum(kwh, 1)} af ${fmtNum(b.capacity_kwh, 1)} kWh · reserve ${b.min_soc} %`;
    return this._renderBigBattery({ soc, color, marker: b && minSoc > 0 ? minSoc : null, sub, aria: "Hus batteri" });
  }

  /** Car charge power 0 → max (max amps × 230 V × phases), purple like the EV segment on the consumption gauge. */
  _renderCarPowerGauge(car, liveW) {
    const K = ElectricityOptimizerPanel;
    const maxW = Math.max(1000, (Number(car.max_amps) || 16) * 230 * (Number(car.phases) || 3));
    const sub = !car.power_entity ? "Ingen ladeeffekt-sensor" : liveW === null ? "Ingen værdi fra sensoren" : liveW > 50 ? "lader" : "lader ikke";
    return this._renderGauge({
      value: liveW,
      min: 0,
      max: maxW,
      color: K.COLOR_EV,
      valueText: liveW === null ? "–" : fmtNum(liveW, 0),
      unit: "W",
      sub,
      leftLabel: "0",
      rightLabel: K._kwLabel(maxW),
      aria: `${car.name} ladeeffekt ${liveW === null ? "ukendt" : `${fmtNum(liveW, 0)} W`}`,
    });
  }

  /** Car battery colour: red at/below 20 %, orange at/below 40 %, otherwise green. */
  static _carSocColor(soc) {
    const K = ElectricityOptimizerPanel;
    return soc === null ? "var(--secondary-text-color)" : soc <= 20 ? K.COLOR_IN : soc <= 40 ? K.COLOR_SUN : K.COLOR_OUT;
  }

  /** Large battery illustration (same size as a gauge): fill = SoC, optional dashed marker, optional charging bolt. */
  _renderBigBattery(o) {
    const soc = o.soc;
    const pct = soc === null ? 0 : Math.max(0, Math.min(100, soc));
    const lines = [...String(o.sub || "").split(" · "), ...String(o.sub2 || "").split(" · ")].map((t) => t.trim()).filter(Boolean).slice(0, 3);
    const x = 22, y = lines.length >= 3 ? 22 : 30, w = 150, h = 64, pad = 5;
    const inner = w - 2 * pad;
    const fillW = (inner * pct) / 100;
    const y0 = lines.length <= 1 ? 120 : lines.length === 2 ? 113 : 100;
    const mX = o.marker !== null && o.marker !== undefined ? x + pad + (inner * Math.max(0, Math.min(100, o.marker))) / 100 : null;
    return `<svg class="gauge batt" viewBox="0 0 200 128" role="img" aria-label="${esc(o.aria)} ${soc === null ? "ukendt" : `${fmtNum(soc, 0)} %`}">
      <rect class="body" x="${x}" y="${y}" width="${w}" height="${h}" rx="9"/>
      <rect class="nub" x="${x + w + 2}" y="${y + h / 2 - 11}" width="7" height="22" rx="2.5"/>
      ${fillW > 0 ? `<rect class="fill" style="fill:${o.color}" x="${x + pad}" y="${y + pad}" width="${fillW.toFixed(1)}" height="${h - 2 * pad}" rx="5"/>` : ""}
      ${mX !== null ? `<line class="reserve" x1="${mX.toFixed(1)}" x2="${mX.toFixed(1)}" y1="${y + 2}" y2="${y + h - 2}"/>` : ""}
      <text class="bv" x="${x + w / 2}" y="${y + h / 2 + 9}" text-anchor="middle">${soc === null ? "–" : fmtNum(soc, 0)}<tspan class="bu"> %</tspan></text>
      ${o.charging ? `<path class="bolt" transform="translate(${x + 12} ${y + 14}) scale(1.6)" d="M7 0 L0 11 h5 l-1 8 7-11 h-5 z"/>` : ""}
      ${lines.map((t, i) => `<text class="gs" x="100" y="${y0 + i * 12}" text-anchor="middle"${i ? ' style="font-size:11px"' : ""}>${esc(t)}</text>`).join("")}
    </svg>`;
  }

  _houseLiveW() {
    // battery's house sensor first, then the rules' house-level sensor
    const live = this._battery ? this._readBatteryLive() : { gridW: null, houseW: null };
    if (live.houseW !== null) return live.houseW;
    const r = this._rules;
    if (r && r.house_power_entity) {
      const h = this._numState(r.house_power_entity);
      const kw = ElectricityOptimizerPanel._toKw(h.value, h.unit);
      if (kw !== null) return kw * 1000;
    }
    return null;
  }

  /** Self-sufficiency today: share of the house's consumption so far today that was NOT bought from the grid
   *  (solar + battery), from the energy sensors: consumption = solar + import − export. The live share is the subtext. */
  _selfSufficiency(solar) {
    const r = this._rules || {};
    const imp = solar.importKwh, exp = solar.exportKwh, prod = solar.todayKwh;
    let pct = null;
    let sub = "";
    if (!r.grid_import_energy_entity) sub = "Vælg import-sensor på Solceller-fanen";
    else if (prod === null || prod === undefined) sub = "Kræver solcelle-energi i dag";
    else if (imp === null || imp === undefined) sub = "Import-sensoren har ingen værdi";
    else {
      const consumption = prod + imp - (exp || 0);
      if (consumption <= 0) sub = "Intet forbrug i dag endnu";
      else pct = Math.max(0, Math.min(100, (1 - imp / consumption) * 100));
    }
    const houseW = this._houseLiveW();
    const gridW = this._gridLiveW();
    if (pct !== null && houseW !== null && gridW !== null && houseW > 0) {
      const live = Math.max(0, Math.min(100, ((houseW - Math.max(0, gridW)) / houseW) * 100));
      sub = `i dag · lige nu ${fmtNum(live, 0)} %`;
    } else if (pct !== null) sub = "i dag";
    return { pct, sub };
  }

  /** Donut: own power (green) vs bought from the grid (red), percentage in the middle. Same size as the gauges. */
  _renderSelfSufficiencyPie(solar) {
    const K = ElectricityOptimizerPanel;
    const { pct, sub } = this._selfSufficiency(solar);
    return this._renderPie(pct, sub, "Selvforsyning", ["Egen strøm", K.COLOR_OUT], ["Fra nettet", K.COLOR_IN]);
  }

  /** Donut with the percentage in the middle: `main` is the share that counts, `rest` the remainder; each is [label, colour]. */
  _renderPie(pct, sub, aria, main, rest) {
    const K = ElectricityOptimizerPanel;
    const cx = 100, cy = 60, r = 38, sw = 13;
    const circ = 2 * Math.PI * r;
    const own = pct === null ? 0 : (circ * pct) / 100;
    return `<svg class="gauge pie" viewBox="0 0 200 136" role="img" aria-label="${aria} ${pct === null ? "ukendt" : `${fmtNum(pct, 0)} %`}">
      <circle class="track" cx="${cx}" cy="${cy}" r="${r}" style="stroke-width:${sw}"/>
      ${pct !== null ? `<circle class="seg" cx="${cx}" cy="${cy}" r="${r}" style="stroke:${rest[1]};stroke-width:${sw}" stroke-dasharray="${circ.toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"/>` : ""}
      ${own > 0.5 ? `<circle class="seg" cx="${cx}" cy="${cy}" r="${r}" style="stroke:${main[1]};stroke-width:${sw}" stroke-dasharray="${own.toFixed(2)} ${circ.toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"/>` : ""}
      <text class="gv" x="${cx}" y="${cy + 8}" text-anchor="middle" style="font-size:22px">${pct === null ? "–" : fmtNum(pct, 0)}<tspan class="gu"> %</tspan></text>
      ${K._subLines(sub, cx, cy + r + sw / 2 + 23, cy + r + sw / 2 + 20)}
      <g class="gt"><rect x="6" y="5" width="8" height="8" rx="2" style="fill:${main[1]}"/><text x="18" y="12">${main[0]}</text></g>
      <g class="gt"><rect x="${200 - 6 - 60}" y="5" width="8" height="8" rx="2" style="fill:${rest[1]}"/><text x="${200 - 6 - 48}" y="12">${rest[0]}</text></g>
    </svg>`;
  }

  /** The self-sufficiency card, identical on the home tab and the solar tab. */
  _renderSelfSufficiencyCard(solar) {
    return `<div class="card kpi live"${this._more((this._rules || {}).grid_import_energy_entity)}>
          <div class="label"><ha-icon icon="mdi:leaf"></ha-icon>Selvforsyning${I("Hvor stor en del af husets forbrug i dag, der er dækket af egen strøm (solceller og husbatteri) i stedet for køb fra nettet: (forbrug − import) / forbrug, hvor forbrug = solproduktion + import − eksport. Kræver solcelle-energi i dag (Konfigurer) og import-sensoren i dag fra Solceller-fanen; eksport-sensoren gør tallet præcist. Teksten under viser andelen lige nu, hvis der er husforbrugs- og net-sensor.")}</div>
          ${this._renderSelfSufficiencyPie(solar)}
        </div>`;
  }

  /** Own use today: share of today's solar production that was used at home (house, battery, cars) instead of sold. */
  _ownUse(solar) {
    const r = this._rules || {};
    const exp = solar.exportKwh, prod = solar.todayKwh;
    if (!r.grid_export_energy_entity) return { pct: null, sub: "Vælg eksport-sensor på Solceller-fanen" };
    if (prod === null || prod === undefined) return { pct: null, sub: "Kræver solcelle-energi i dag" };
    if (exp === null || exp === undefined) return { pct: null, sub: "Eksport-sensoren har ingen værdi" };
    if (prod <= 0) return { pct: null, sub: "Ingen solproduktion i dag endnu" };
    const used = Math.max(0, Math.min(prod, prod - exp));
    return { pct: (used / prod) * 100, sub: `${fmtNum(used, 1)} af ${fmtNum(prod, 1)} kWh i dag` };
  }

  _renderOwnUseCard(solar) {
    const { pct, sub } = this._ownUse(solar);
    return `<div class="card kpi live"${this._more((this._rules || {}).grid_export_energy_entity)}>
          <div class="label"><ha-icon icon="mdi:home-import-outline"></ha-icon>Egenforbrug${I("Hvor stor en del af dagens solproduktion, du selv har brugt (hus, husbatteri og elbiler) i stedet for at sælge den til nettet: (solproduktion − eksport) / solproduktion. Kræver solcelle-energi i dag og eksport-sensoren i dag under Indstillinger på Solceller-fanen.")}</div>
          ${this._renderPie(pct, sub, "Egenforbrug", ["Brugt selv", ElectricityOptimizerPanel.COLOR_OUT], ["Solgt", "var(--warning-color, #ffa600)"])}
        </div>`;
  }

  _gridLiveW() {
    // battery's grid sensor first, then the rules' house-level sensor
    const live = this._battery ? this._readBatteryLive() : { gridW: null, houseW: null };
    if (live.gridW !== null) return live.gridW;
    const r = this._rules;
    if (r && r.grid_power_entity) {
      const g = this._numState(r.grid_power_entity);
      const kw = ElectricityOptimizerPanel._toKw(g.value, g.unit);
      if (kw !== null) return kw * 1000 * (r.grid_sign === "export_positive" ? -1 : 1);
    }
    return null;
  }

  /** Attributes that make a card open Home Assistant's history dialog for `entityId` on click. */
  _more(entityId) {
    if (!entityId || !this._hass || !this._hass.states[entityId]) return "";
    return ` data-more="${esc(entityId)}" role="button" tabindex="0" title="Klik for at se historik"`;
  }

  _openMoreInfo(entityId) {
    this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
  }

  _renderGauges() {
    const solar = this._readSolar();
    const bat = this._battery ? this._readBatteryLive() : { soc: null, batW: null, gridW: null, houseW: null };
    const gridW = this._gridLiveW();
    const solarW = solar.powerKw === null ? null : Math.round(solar.powerKw * 1000);
    const b = this._battery || {}, r = this._rules || {};
    return `
      <div class="gauges">
        <div class="card kpi live"${this._more(solar.powerEntity)}>
          <div class="label"><ha-icon icon="mdi:solar-power-variant"></ha-icon>Solceller${I("Solcellernes produktion lige nu fra effekt-sensoren under Indstillinger på Solceller-fanen. Skalaen går til anlæggets installerede effekt, eller 10 kW hvis den ikke er angivet.")}</div>
          ${this._renderSolarGauge(solar, solarW)}
        </div>
        <div class="card kpi live"${this._more(b.house_power_entity || r.house_power_entity)}>
          <div class="label"><ha-icon icon="mdi:home-lightning-bolt"></ha-icon>Forbrug${I("Det samlede forbrug lige nu fra husforbrugs-sensoren, inkl. elbil-ladning. Blå = husforbrug, lilla = elbilernes ladning (målt med ladeeffekt-sensor, ellers den satte ladestrøm). Skala 0 til 5 kW. Underteksten viser forbruget i dag: solproduktion + køb − salg (+ afladet − ladet for husbatteriet, når de sensorer er valgt). Kræver import-sensoren i dag fra Solceller-fanen.")}</div>
          ${this._renderHouseGauge(this._houseLiveW())}
        </div>
        <div class="card kpi live"${this._more(b.grid_power_entity || r.grid_power_entity)}>
          <div class="label"><ha-icon icon="mdi:transmission-tower"></ha-icon>Elnet${I("Effekt til og fra elnettet lige nu. Rød mod venstre = køber, grøn mod højre = sælger (minus foran tallet). Skala ±10 kW. Underteksten viser kWh købt og solgt i dag fra import- og eksport-sensorerne på Solceller-fanen.")}</div>
          ${this._renderGridGauge(gridW)}
        </div>
        <div class="card kpi live"${this._more((this._battery || {}).power_entity || (this._battery || {}).charge_power_entity || (this._battery || {}).discharge_power_entity)}>
          <div class="label"><ha-icon icon="mdi:battery-charging"></ha-icon>Batteri${I("Husbatteriets effekt lige nu. Rød mod venstre = aflader (minus foran tallet), grøn mod højre = lader. Underteksten viser kWh ladet og afladet i dag, når energi-sensorerne er valgt under Indstillinger på Hus batteri-siden. Skalaen følger batteriets maks. lade- og afladeeffekt.")}</div>
          ${this._renderBatteryGauge(bat.batW)}
        </div>
        ${this._renderSelfSufficiencyCard(solar)}
        ${this._renderOwnUseCard(solar)}
      </div>`;
  }

  _renderSolarStatusRow() {
    const s = this._readSolar();
    if (!s.configured) {
      return `<div class="status-row"><ha-icon icon="mdi:solar-power-variant"></ha-icon><div class="t"><div class="n">Solceller</div><div class="d">Ingen sensorer valgt – se fanen Solceller</div></div><span class="badge neutral">Ikke sat op</span></div>`;
    }
    const parts = [];
    if (s.powerKw !== null) parts.push(`${fmtNum(Math.round(s.powerKw * 1000), 0)} W lige nu`);
    if (s.todayKwh !== null) parts.push(`${fmtNum(s.todayKwh, 1)} kWh i dag`);
    const producing = s.powerKw !== null && s.powerKw > 0.05;
    const badge = producing ? `<span class="badge low">Producerer</span>` : `<span class="badge wait">Venter på sol</span>`;
    return `<div class="status-row"${this._more(this._config.solar_power_entity || this._config.solar_energy_today_entity)}><ha-icon icon="mdi:solar-power-variant"></ha-icon><div class="t"><div class="n">Solceller</div><div class="d">${parts.length ? parts.map(esc).join("<br>") : "Ingen data"}</div></div>${badge}</div>`;
  }

  /** Own card under Status: expected solar production today and tomorrow from the forecast sensors. */
  _renderSolarForecastCard() {
    const s = this._readSolar();
    const c = this._config || {};
    const kwh = (v) => (v !== null && v !== undefined && !Number.isNaN(v) ? `${fmtNum(v, 1)} kWh` : "–");
    const row = (icon, name, detail, value, entity) =>
      `<div class="status-row"${this._more(entity)}><ha-icon icon="${icon}"></ha-icon><div class="t"><div class="n">${esc(name)}</div>${detail ? `<div class="d">${esc(detail)}</div>` : ""}</div><span class="fc-val">${esc(value)}</span></div>`;
    let rows;
    if (!c.solar_forecast_today_entity && !c.solar_forecast_tomorrow_entity) {
      rows = `<div class="status-row"><ha-icon icon="mdi:weather-partly-cloudy"></ha-icon><div class="t"><div class="d">Vælg prognose-sensorer på fanen Solceller</div></div><span class="badge neutral">Ikke sat op</span></div>`;
    } else {
      const left = s.fcTodayKwh !== null && s.todayKwh !== null ? Math.max(0, s.fcTodayKwh - s.todayKwh) : null;
      rows =
        (c.solar_forecast_today_entity ? row("mdi:weather-sunny", "I dag", left !== null ? `${fmtNum(left, 1)} kWh tilbage` : "", kwh(s.fcTodayKwh), c.solar_forecast_today_entity) : "") +
        (c.solar_forecast_tomorrow_entity ? row("mdi:weather-partly-cloudy", "I morgen", "", kwh(s.fcTomorrowKwh), c.solar_forecast_tomorrow_entity) : "");
    }
    return `
      <div class="card">
        <h2><ha-icon icon="mdi:weather-sunny"></ha-icon>Solprognose${I("Forventet solproduktion i dag og i morgen fra prognose-sensorerne valgt på fanen Solceller, fx Solcast eller Forecast.Solar. 'Tilbage' er dagens prognose minus det, der allerede er produceret. Klik på en række for at se historik.")}</h2>
        <div class="status-list">${rows}</div>
      </div>`;
  }

  /** Under Solprognose: what has been bought from and sold to the grid, in kr, today and this month. */
  _renderGridMoneyCard() {
    const r = this._rules || {};
    const g = (this._context || {}).grid_money || null;
    const kr = (v) => `${fmtNum(v, 2)} kr`;
    const sellKnown = !!(r.export_price_entity || (r.export_price_fixed !== null && r.export_price_fixed !== undefined && r.export_price_fixed !== ""));
    const cell = (b, kind) => {
      if (!b) return `<td class="num">–</td>`;
      if (kind === "imp") return `<td class="num">${kr(b.imp_kr)}<div class="gm-kwh">${fmtNum(b.imp_kwh, 1)} kWh${b.imp_kwh > 0.05 ? ` · ${fmtNum(b.imp_kr / b.imp_kwh, 2)} kr/kWh` : ""}</div></td>`;
      if (kind === "exp") {
        const priced = b.exp_kwh - b.exp_unpriced_kwh;
        const value = priced > 0.005 || b.exp_unpriced_kwh <= 0.005 ? kr(b.exp_kr) : "–";
        return `<td class="num">${value}<div class="gm-kwh">${fmtNum(b.exp_kwh, 1)} kWh${b.exp_unpriced_kwh > 0.05 ? ` · ${fmtNum(b.exp_unpriced_kwh, 1)} kWh uden pris` : priced > 0.05 ? ` · ${fmtNum(b.exp_kr / priced, 2)} kr/kWh` : ""}</div></td>`;
      }
      const net = b.imp_kr - b.exp_kr;
      return `<td class="num"><strong>${kr(net)}</strong></td>`;
    };
    let body;
    if (!g) {
      body = `<div class="status-row"><ha-icon icon="mdi:timer-sand"></ha-icon><div class="t"><div class="d">${
        r.grid_import_energy_entity || r.grid_power_entity || (this._battery && this._battery.grid_power_entity) ? "Måles fra nu – tallene kommer efter næste opdatering" : "Vælg net-sensorer under Indstillinger på fanen Solceller"
      }</div></div></div>`;
    } else {
      const since = g.month_since ? new Date(g.month_since) : null;
      const partMonth = since && (since.getDate() > 1 || since.getHours() > 0 || since.getMinutes() > 5);
      body = `<table class="gm">
          <thead><tr><th></th><th class="num">I dag</th><th class="num">${partMonth ? `Siden ${fmtDate(since)}` : "Denne måned"}</th></tr></thead>
          <tbody>
            <tr${this._more(r.grid_import_energy_entity)}><td><ha-icon icon="mdi:transmission-tower-import"></ha-icon>Købt</td>${cell(g.today, "imp")}${cell(g.month, "imp")}</tr>
            <tr${this._more(r.grid_export_energy_entity)}><td><ha-icon icon="mdi:transmission-tower-export"></ha-icon>Solgt</td>${cell(g.today, "exp")}${cell(g.month, "exp")}</tr>
            <tr class="gm-net"><td><ha-icon icon="mdi:scale-balance"></ha-icon>Netto</td>${cell(g.today, "net")}${cell(g.month, "net")}</tr>
          </tbody>
        </table>
        ${sellKnown ? "" : '<div class="hint" style="margin-top:6px">Vælg en salgspris under Indstillinger på fanen Solceller for at se, hvad den solgte strøm er værd.</div>'}`;
    }
    return `
      <div class="card">
        <h2><ha-icon icon="mdi:cash-multiple"></ha-icon>Elnet – købt og solgt${I(
          "Hvad du har købt fra og solgt til elnettet, i kr. Hvert minut ganges den strøm, der er købt, med elprisen i den time, og den strøm, der er solgt, med salgsprisen. Mængderne tages fra energi-sensorerne Importeret/Eksporteret i dag, ellers fra net-sensoren. Salgsprisen er salgspris-sensoren eller den faste salgspris fra Indstillinger på fanen Solceller. Netto = købt minus solgt. Tallene måles fra det tidspunkt, opdateringen blev installeret."
        )}</h2>
        ${body}
      </div>`;
  }

  _renderChart(d, size = null) {
    const points = d.all;
    if (!points.length) return "";
    const W = size ? size.W : Math.max(320, Math.floor(this._chartWidth || (this._contentEl && this._contentEl.clientWidth - 34) || 640));
    const H = size ? size.H : 250;
    const padL = 44, padR = 8, padT = 24, padB = 20;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;
    const prices = points.map((p) => p.price);
    // the axis follows the prices instead of starting at 0, so the swings are easy to see;
    // with negative prices 0 is kept on the axis
    const hiPrice = Math.max(...prices), loPrice = Math.min(...prices);
    const swing = Math.max(0.05, hiPrice - loPrice);
    const niceStep = [0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 5].find((st) => (swing * 1.15) / st <= 4) || 10;
    const minP = loPrice < 0 ? loPrice - swing * 0.06 : Math.max(0, loPrice - swing * 0.15);
    const maxP = Math.max(minP + niceStep, hiPrice + swing * 0.06, 0); // a little air over the dearest hour
    const range = maxP - minP || 1;
    const y = (v) => padT + innerH - ((v - minP) / range) * innerH;
    const zeroY = y(Math.max(0, minP)); // the bars grow from 0, or from the bottom when the axis starts above 0
    const bw = innerW / points.length;
    const stepMs = points.length > 1 ? Math.max(60000, points[1].time.getTime() - points[0].time.getTime()) : 3600000;
    const sortedToday = d.today.map((p) => p.price).sort((a, b) => a - b);
    const mean = typeof d.todayMean === "number" ? d.todayMean : null;
    const allSessions = this._chargingSessions();

    const hidden = this._hiddenSeries();
    const bars = points
      .map((p, i) => {
        const lvl = ElectricityOptimizerPanel._level(p.price, sortedToday);
        if (hidden.has(`p:${lvl}`)) return "";
        const isNow = d.current && p.time.getTime() === d.current.time.getTime();
        const x = padL + i * bw;
        const top = Math.min(y(p.price), zeroY);
        const h = Math.max(1, Math.abs(y(p.price) - zeroY));
        const cls = `bar ${lvl}${p.day === "tomorrow" ? " tomorrow" : ""}${isNow ? " now" : ""}`;
        const end = new Date(p.time.getTime() + stepMs);
        // charging periods covering this bar go into the same tooltip (the overlay itself ignores the mouse)
        const inSession = allSessions
          .filter((se) => se.end > p.time.getTime() && se.start < end.getTime())
          .map((se) => `\n${se.name}: ${se.source === "solar" ? "lader fra sol" : "netopladning"} ${fmtTime(new Date(se.start))} – ${se.estimated ? "ca. " : ""}${fmtTime(new Date(se.end))}`)
          .join("");
        const label = `${fmtNum(p.price)} ${d.unit}\n${p.day === "today" ? "I dag" : "I morgen"} ${fmtTime(p.time)} – ${fmtTime(end)}${inSession}`;
        return `<rect class="${cls}" x="${(x + 1).toFixed(1)}" y="${top.toFixed(1)}" width="${Math.max(1, bw - 2).toFixed(1)}" height="${h.toFixed(1)}" rx="1.5" data-tip="${esc(label)}" data-tip-follow></rect>`;
      })
      .join("");

    // x ticks: the hour under every bar when there is room (else every 2nd/3rd hour), plus day boundary
    const ticks = [];
    const perHour = points.filter((p) => p.time.getMinutes() === 0).length || 1;
    const hourW = innerW / perHour;
    const every = hourW >= 13 ? 1 : hourW >= 8 ? 2 : 3;
    points.forEach((p, i) => {
      const hr = p.time.getHours();
      const mn = p.time.getMinutes();
      if (mn === 0 && hr % every === 0) {
        const span = points.filter((q) => q.time.getTime() >= p.time.getTime() && q.time.getTime() < p.time.getTime() + 3600000).length || 1;
        const x = padL + i * bw + (bw * span) / 2;
        ticks.push(`<text class="tick hour" x="${x.toFixed(1)}" y="${H - 10}" text-anchor="middle">${pad2(hr)}</text>`);
      }
      if (i > 0 && p.day === "tomorrow" && points[i - 1].day === "today") {
        const x = padL + i * bw;
        ticks.push(`<line class="axis" x1="${x}" x2="${x}" y1="${padT}" y2="${padT + innerH}" stroke-dasharray="2 2"/>`);
        ticks.push(`<text class="tick" x="${x + 4}" y="${padT + 10}">I morgen</text>`);
      }
    });

    // y ticks
    const yTicks = [];
    for (let k = Math.ceil((minP - 1e-9) / niceStep); k * niceStep <= maxP + 1e-9; k++) {
      const v = Math.round(k * niceStep * 1000) / 1000 || 0; // no "-0,00"
      yTicks.push(`<line class="axis" x1="${padL}" x2="${W - padR}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" opacity="0.5"/>`);
      yTicks.push(`<text class="tick" x="${padL - 6}" y="${(y(v) + 3).toFixed(1)}" text-anchor="end">${fmtNum(v, 2)}</text>`);
    }

    const meanLine =
      mean !== null && !hidden.has("p:mean") ? `<line class="mean" x1="${padL}" x2="${W - padR}" y1="${y(mean).toFixed(1)}" y2="${y(mean).toFixed(1)}"/>` : "";

    // time → x (points are equidistant in time)
    const t0 = points[0].time.getTime();
    const slotMs = points.length > 1 ? points[1].time.getTime() - t0 : 3600000;
    const tEnd = t0 + points.length * slotMs;
    const xOf = (t) => padL + Math.min(innerW, Math.max(0, ((t - t0) / slotMs) * bw));

    // planned EV charging: a band per car below the bars
    const series = this._evPlanSeries().filter((c) => !hidden.has(`p:plan:${c.name}`));
    const bandH = 5;
    const evPlan = series
      .map((c, si) => {
        const bandY = padT + innerH - bandH * (si + 1);
        return c.slots
          .filter((sl) => sl.end > t0 && sl.start < tEnd)
          .map((sl) => {
            const x1 = xOf(sl.start), x2 = xOf(sl.end);
            const w = Math.max(1, x2 - x1);
            const label = `${c.name}: planlagt ladning ${fmtTime(new Date(sl.start))} – ${fmtTime(new Date(sl.end))}`;
            return `<rect class="ev-band" x="${x1.toFixed(1)}" y="${bandY}" width="${w.toFixed(1)}" height="${bandH}" fill="${c.color}"><title>${esc(label)}</title></rect>`;
          })
          .join("");
      })
      .join("");

    // when the house battery may discharge (plan with "Hold batteriet i billige timer"): its own band above the charge plans
    const disY = padT + innerH - bandH * (series.length + 1);
    const discharge = hidden.has("p:dis")
      ? ""
      : this._batteryDischarge()
          .filter((sg) => sg.end > t0 && sg.start < tEnd)
          .map((sg) => {
            const x1 = xOf(sg.start), x2 = xOf(sg.end);
            const label = `Husbatteri: aflader efter behov ${fmtTime(new Date(sg.start))} – ${fmtTime(new Date(sg.end))} (ikke på hold)`;
            return `<rect class="ev-band dis" x="${x1.toFixed(1)}" y="${disY}" width="${Math.max(1, x2 - x1).toFixed(1)}" height="${bandH}" fill="${ElectricityOptimizerPanel.BATTERY_DISCHARGE_COLOR}"><title>${esc(label)}</title></rect>`;
          })
          .join("");

    // charging periods (car or battery): light blue box from start to expected end, with edge lines
    const pills = [];
    const sessions = allSessions
      .filter((se) => se.end > t0 && se.start < tEnd && !hidden.has(`p:sess:${se.name}`))
      .map((se, i) => {
        const x1 = xOf(se.start), x2 = xOf(se.end);
        const w = Math.max(2, x2 - x1);
        const endTxt = `${se.estimated ? "ca. " : ""}${fmtTime(new Date(se.end))}`;
        const label = `${se.name} ${fmtTime(new Date(se.start))} – ${endTxt}`;
        const title = `${se.name}: ${se.source === "solar" ? "lader fra sol" : "netopladning"} ${fmtTime(new Date(se.start))} – ${endTxt}${
          se.estimated ? " (forventet slut, ændrer sig med solproduktion og forbrug)" : ""
        }`;
        const c = se.color;
        // the period's label goes into the pill row on top of the chart (same height as the price), in the period's colour
        pills.push({ x: x1, w: label.length * 6.2 + 12, text: label, fill: c, cls: "session-pill" });
        return `<rect class="session" fill="${c}" x="${x1.toFixed(1)}" y="${padT}" width="${w.toFixed(1)}" height="${innerH}" aria-label="${esc(title)}"></rect>
          <line class="session-edge" stroke="${c}" x1="${x1.toFixed(1)}" x2="${x1.toFixed(1)}" y1="${padT}" y2="${padT + innerH}"/>
          <line class="session-edge ${se.estimated ? "est" : ""}" stroke="${c}" x1="${x2.toFixed(1)}" x2="${x2.toFixed(1)}" y1="${padT}" y2="${padT + innerH}"/>`;
      })
      .join("");

    // now marker: vertical line with the current price on top
    let nowMark = "";
    const nowT = Date.now();
    if (nowT >= t0 && nowT <= tEnd) {
      const nx = xOf(nowT);
      const txt = d.currentPrice === null ? "–" : `${fmtNum(d.currentPrice)} ${d.unit}`;
      const pw = txt.length * 6.2 + 12;
      pills.push({ x: nx - pw / 2, w: pw, text: txt, cls: "now-pill", priority: true });
      nowMark = `<line class="now-mark" x1="${nx.toFixed(1)}" x2="${nx.toFixed(1)}" y1="${padT - 2}" y2="${padT + innerH}"/>`;
    }
    // pills on one row: the price stays put; period pills that would collide move to the side (left first, then right)
    const placed = [];
    const fits = (x, w) => x >= padL && x + w <= W - padR && placed.every((q) => x + w + 4 <= q.x || x >= q.x + q.w + 4);
    for (const pl of pills.sort((a, b) => (b.priority ? 1 : 0) - (a.priority ? 1 : 0) || a.x - b.x)) {
      let x = Math.min(W - padR - pl.w, Math.max(padL, pl.x));
      if (!fits(x, pl.w)) {
        const options = placed.flatMap((q) => [q.x - pl.w - 4, q.x + q.w + 4]).sort((a, b) => Math.abs(a - pl.x) - Math.abs(b - pl.x));
        const ok = options.find((o) => fits(o, pl.w));
        if (ok !== undefined) x = ok;
      }
      placed.push({ ...pl, x });
    }
    const pillRow = placed
      .map(
        (pl) => `<rect class="${pl.cls}" ${pl.fill ? `fill="${pl.fill}"` : ""} x="${pl.x.toFixed(1)}" y="2" width="${pl.w.toFixed(1)}" height="18" rx="9"/>
        <text class="${pl.cls}-text" x="${(pl.x + pl.w / 2).toFixed(1)}" y="15" text-anchor="middle">${esc(pl.text)}</text>`
      )
      .join("");

    return `<svg class="chart" preserveAspectRatio="xMinYMid meet" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
      ${yTicks.join("")}
      <line class="axis" x1="${padL}" x2="${W - padR}" y1="${zeroY.toFixed(1)}" y2="${zeroY.toFixed(1)}"/>
      ${bars}
      ${sessions}
      ${evPlan}
      ${discharge}
      ${meanLine}
      ${ticks.join("")}
      ${nowMark}
      ${pillRow}
    </svg>`;
  }

  /** Legend entries the viewer has switched off (kept in the browser). */
  _hiddenSeries() {
    if (!this._hidden) {
      let list = [];
      try {
        list = JSON.parse(window.localStorage.getItem("electricity-optimizer-hidden") || "[]");
      } catch (err) {
        list = [];
      }
      this._hidden = new Set(Array.isArray(list) ? list : []);
    }
    return this._hidden;
  }

  _toggleSeries(key) {
    const hidden = this._hiddenSeries();
    if (!hidden.delete(key)) hidden.add(key);
    try {
      window.localStorage.setItem("electricity-optimizer-hidden", JSON.stringify([...hidden]));
    } catch (err) {
      // private window or blocked storage: the choice just is not remembered
    }
    this._legendStamp = Date.now();
    this._maybeRender(true);
  }

  /** One clickable legend entry: a click hides or shows that series in the chart. */
  _legendItem(key, cls, text, color = null) {
    const off = this._hiddenSeries().has(key);
    return `<span class="${cls}${off ? " off" : ""}" data-legend="${esc(key)}" role="button" tabindex="0" aria-pressed="${!off}" title="Klik for at ${off ? "vise" : "skjule"}"${color ? ` style="--c:${color}"` : ""}>${esc(text)}</span>`;
  }

  static ENERGY_SERIES = [
    { key: "solar", name: "Solceller", color: "var(--warning-color, #ffa600)", area: true },
    { key: "house", name: "Forbrug", color: "var(--info-color, #039be5)" },
    { key: "grid", name: "Elnet", color: "var(--error-color, #db4437)" },
    { key: "battery", name: "Batteri", color: "#8e24aa" },
  ];
  static ENERGY_STEP_MS = 5 * 60000;

  /** The power sensors behind the energy chart: entity, sign (+1/−1) - battery charging and grid import are positive. */
  _energySources() {
    const b = this._battery || {}, r = this._rules || {};
    const src = { solar: [], house: [], grid: [], battery: [] };
    if (this._config.solar_power_entity) src.solar.push([this._config.solar_power_entity, 1]);
    if (b.house_power_entity) src.house.push([b.house_power_entity, 1]);
    else if (r.house_power_entity) src.house.push([r.house_power_entity, 1]);
    if (b.grid_power_entity) src.grid.push([b.grid_power_entity, b.grid_sign === "export_positive" ? -1 : 1]);
    else if (r.grid_power_entity) src.grid.push([r.grid_power_entity, r.grid_sign === "export_positive" ? -1 : 1]);
    if (b.power_entity) src.battery.push([b.power_entity, b.power_sign === "discharge_positive" ? -1 : 1]);
    else {
      if (b.charge_power_entity) src.battery.push([b.charge_power_entity, 1]);
      if (b.discharge_power_entity) src.battery.push([b.discharge_power_entity, -1]);
    }
    return src;
  }

  /** Today's power for sun, consumption, grid and battery from Home Assistant's history, as 5-minute averages (kW). */
  async _loadEnergyHistory() {
    if (!this._hass || !this._hass.callWS || this._energyLoading) return;
    const src = this._energySources();
    const ids = [...new Set(Object.values(src).flat().map(([id]) => id))];
    const sig = ids.join(",");
    const now = Date.now();
    if (!ids.length || (this._energyAt && now - this._energyAt < 2 * 60000 && this._energySig === sig)) return;
    this._energyLoading = true;
    try {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const res = await this._hass.callWS({
        type: "history/history_during_period",
        start_time: start.toISOString(),
        end_time: new Date().toISOString(),
        entity_ids: ids,
        minimal_response: true,
        no_attributes: true,
        significant_changes_only: false,
      });
      const K = ElectricityOptimizerPanel;
      const step = K.ENERGY_STEP_MS;
      const t0 = start.getTime();
      const n = Math.max(1, Math.ceil((now - t0) / step));
      // the time-weighted average of a sensor (a step function) in every bucket
      const averaged = (id) => {
        const unit = (this._hass.states[id] || { attributes: {} }).attributes.unit_of_measurement;
        const pts = ((res && res[id]) || [])
          .map((row) => ({ t: Number(row.lu) * 1000, v: K._toKw(Number(row.s), unit) }))
          .filter((p) => p.v !== null && !Number.isNaN(p.v))
          .sort((a, b) => a.t - b.t);
        const out = new Array(n).fill(null);
        let k = 0, cur = null;
        for (let i = 0; i < n; i++) {
          const a = t0 + i * step, z = Math.min(now, a + step);
          let sum = 0, covered = 0, t = a;
          while (k < pts.length && pts[k].t <= a) cur = pts[k++].v;
          while (k < pts.length && pts[k].t < z) {
            if (cur !== null) { sum += cur * (pts[k].t - t); covered += pts[k].t - t; }
            t = pts[k].t;
            cur = pts[k++].v;
          }
          if (cur !== null && z > t) { sum += cur * (z - t); covered += z - t; }
          out[i] = covered > 0 ? sum / covered : null;
        }
        return out;
      };
      const series = {};
      for (const [key, list] of Object.entries(src)) {
        if (!list.length) continue;
        const parts = list.map(([id, sign]) => averaged(id).map((v) => (v === null ? null : v * sign)));
        series[key] = parts[0].map((_, i) => (parts.some((p) => p[i] !== null) ? parts.reduce((a, p) => a + (p[i] || 0), 0) : null));
      }
      if (series.solar) series.solar = series.solar.map((v) => (v === null ? null : Math.max(0, v)));
      // no consumption sensor: what the house uses = sun + grid − what goes into the battery
      if (!series.house && series.grid) {
        series.house = series.grid.map((g, i) => (g === null ? null : Math.max(0, g + ((series.solar && series.solar[i]) || 0) - ((series.battery && series.battery[i]) || 0))));
        series.houseComputed = true;
      }
      this._energyHistory = { t0, step, n, series };
      this._energyAt = now;
      this._energySig = sig;
      this._energyStamp = now;
      this._maybeRender();
    } catch (err) {
      // eslint-disable-next-line no-console
      console.warn("electricity-optimizer: energy history failed", err);
    } finally {
      this._energyLoading = false;
    }
  }

  /** The card below the price chart: sun, consumption, grid and battery today, on the price chart's time axis. */
  _renderEnergyCard(d, size, fit) {
    const K = ElectricityOptimizerPanel;
    const src = this._energySources();
    const avail = K.ENERGY_SERIES.filter((se) => src[se.key].length || (se.key === "house" && src.grid.length));
    const legend = avail.map((se) => this._legendItem(`e:${se.key}`, "l-line", se.name, se.color)).join("");
    let chart;
    if (!avail.length) {
      chart = `<div class="empty" style="padding:12px">Vælg effekt-sensorer for solceller, elnet eller husbatteri for at se grafen.</div>`;
    } else if (!this._energyHistory || !d.all.length) {
      chart = `<div class="empty" style="padding:12px"><ha-icon icon="mdi:timer-sand"></ha-icon>Henter historik…</div>`;
    } else {
      chart = `<div class="chart-wrap">${this._renderEnergyChart(d, size)}</div>`;
    }
    return `
      <div class="card energy-card" style="--r:${(K._energyW(this._chartFullW(size), d) / this._chartFullW(size)).toFixed(4)}">
        <h2><ha-icon icon="mdi:chart-line"></ha-icon>Energi i dag${I(
          "Solcelleproduktion, forbrug, elnet og husbatteri i dag som søjler: gennemsnitseffekten i hver time (det samme som kWh i timen), fra sensorernes historik i Home Assistant. Elnet over nul = køb, under nul = salg. Batteri over nul = lader, under nul = aflader. Grafen viser kun i dag, og timerne står under de samme timer som i elprisgrafen ovenfor. Klik på en forklaring for at skjule eller vise søjlerne."
        )}</h2>
        <div class="chart-row">
        ${chart}
        ${avail.length ? `<div class="legend">${legend}${src.house.length || !src.grid.length ? "" : '<span class="l-note">Forbrug er beregnet: sol + net − batteri</span>'}</div>` : ""}
        </div>
      </div>`;
  }

  _renderEnergyChart(d, size) {
    const K = ElectricityOptimizerPanel;
    const eh = this._energyHistory;
    // today only; the plot is as wide as today's part of the price chart, so the hours of both still line up
    const points = K._todayPoints(d);
    const W = Math.round(K._energyW(this._chartFullW(size), d));
    const H = size ? size.H : 200;
    const padL = 44, padR = 8, padT = 6, padB = 20;
    const innerW = W - padL - padR, innerH = H - padT - padB;
    const t0 = points[0].time.getTime();
    const slotMs = points.length > 1 ? points[1].time.getTime() - t0 : 3600000;
    const tEnd = t0 + points.length * slotMs;
    const xOf = (t) => padL + Math.min(innerW, Math.max(0, ((t - t0) / (tEnd - t0)) * innerW));
    const hidden = this._hiddenSeries();
    const shown = K.ENERGY_SERIES.filter((se) => eh.series[se.key] && !hidden.has(`e:${se.key}`));
    // one value per price slot (an hour or a quarter): the average power in it, which for an hour is also the kWh
    const perSlot = Math.max(1, Math.round(slotMs / eh.step));
    const slotAvg = (key, si) => {
      const from = Math.round((t0 + si * slotMs - eh.t0) / eh.step);
      let sum = 0, n = 0;
      for (let i = Math.max(0, from); i < from + perSlot && i < eh.n; i++) {
        const v = eh.series[key][i];
        if (v !== null) { sum += v; n++; }
      }
      return n ? sum / n : null;
    };
    const agg = {};
    for (const se of K.ENERGY_SERIES) if (eh.series[se.key]) agg[se.key] = points.map((_, si) => slotAvg(se.key, si));
    let lo = 0, hi = 0;
    for (const se of shown) for (const v of agg[se.key]) if (v !== null) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    if (hi - lo < 0.5) hi = lo + 0.5;
    const span = hi - lo;
    // the curves fill the height: the axis is the data's range plus a little air, ticks at a round step inside it
    const stepKw = [0.5, 1, 2, 2.5, 5, 10, 20, 50].find((st) => span / st <= 4) || 100;
    lo -= lo < 0 ? span * 0.04 : 0;
    hi += span * 0.06;
    const y = (v) => padT + innerH - ((v - lo) / (hi - lo)) * innerH;
    const grid = [];
    for (let v = Math.ceil(lo / stepKw) * stepKw; v <= hi + 1e-9; v += stepKw) {
      grid.push(`<line class="axis" x1="${padL}" x2="${W - padR}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" opacity="${Math.abs(v) < 1e-9 ? 1 : 0.5}"/>`);
      grid.push(`<text class="tick" x="${padL - 6}" y="${(y(v) + 3).toFixed(1)}" text-anchor="end">${fmtNum(Math.abs(v) < 1e-9 ? 0 : v, stepKw < 1 ? 1 : 0)}</text>`);
    }
    grid.push(`<text class="tick" x="2" y="${(padT + 8).toFixed(1)}">kW</text>`);
    // hour ticks under the same hours as the price chart
    const ticks = [];
    const hours = (tEnd - t0) / 3600000;
    const every = innerW / hours >= 13 ? 1 : innerW / hours >= 8 ? 2 : 3;
    for (let t = t0; t < tEnd; t += 3600000) {
      const hr = new Date(t).getHours();
      if (hr % every === 0) ticks.push(`<text class="tick hour" x="${xOf(t + 1800000).toFixed(1)}" y="${H - 7}" text-anchor="middle">${pad2(hr)}</text>`);
      if (hr === 0 && t > t0) ticks.push(`<line class="axis" x1="${xOf(t)}" x2="${xOf(t)}" y1="${padT}" y2="${padT + innerH}" stroke-dasharray="2 2"/>`);
    }
    // grouped bars: every shown series side by side in its slot, up from 0 or down from 0
    const bw = innerW / points.length;
    // a little air between the bars of a slot, and more between the slots
    const gw = Math.max(1, bw * 0.92), each = gw / Math.max(1, shown.length);
    const gap = Math.min(1, each * 0.14);
    const paths = shown
      .map((se, k) =>
        agg[se.key]
          .map((v, si) => {
            if (v === null || Math.abs(v) < 0.005) return "";
            const x = padL + si * bw + (bw - gw) / 2 + k * each + gap / 2;
            const top = Math.min(y(v), y(0)), h = Math.max(1, Math.abs(y(v) - y(0)));
            return `<rect class="e-bar" x="${x.toFixed(1)}" y="${top.toFixed(1)}" width="${Math.max(0.8, each - gap).toFixed(1)}" height="${h.toFixed(1)}" rx="0.8" style="fill:${se.color}"/>`;
          })
          .join("")
      )
      .join("");
    // invisible columns carry the tooltip with every value in that slot
    const word = { grid: (v) => (v >= 0 ? `køb ${fmtNum(v, 2)}` : `salg ${fmtNum(-v, 2)}`), battery: (v) => (v >= 0 ? `lader ${fmtNum(v, 2)}` : `aflader ${fmtNum(-v, 2)}`) };
    const hover = [];
    points.forEach((p, si) => {
      const lines = K.ENERGY_SERIES.filter((se) => agg[se.key] && agg[se.key][si] !== null).map((se) => {
        const v = agg[se.key][si];
        return `${se.name}: ${word[se.key] ? word[se.key](v) : fmtNum(v, 2)} kW`;
      });
      if (!lines.length) return;
      const a = p.time, z = new Date(p.time.getTime() + slotMs);
      hover.push(`<rect class="e-hit" x="${(padL + si * bw).toFixed(1)}" y="${padT}" width="${bw.toFixed(1)}" height="${innerH}" data-tip="${esc(`${fmtTime(a)} – ${fmtTime(z)}\n${lines.join("\n")}`)}" data-tip-follow></rect>`);
    });
    const nowT = Date.now();
    const nowMark = nowT >= t0 && nowT <= tEnd ? `<line class="now-mark" x1="${xOf(nowT).toFixed(1)}" x2="${xOf(nowT).toFixed(1)}" y1="${padT}" y2="${padT + innerH}"/>` : "";
    return `<svg class="chart energy" preserveAspectRatio="xMinYMid meet" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
      ${grid.join("")}${ticks.join("")}${paths}${nowMark}${hover.join("")}
    </svg>`;
  }

  /** Width the price chart is drawn at: fixed on the fitted front page, else the measured width of its box. */
  _chartFullW(size) {
    return size ? size.W : Math.max(320, Math.floor(this._chartWidth || (this._contentEl && this._contentEl.clientWidth - 34) || 640));
  }

  /** The price points of today (all of them when the days cannot be told apart). */
  static _todayPoints(d) {
    const all = (d && d.all) || [];
    const today = all.filter((p) => p.day === "today");
    return today.length ? today : all;
  }

  /** Width of the energy chart: the price chart's width `fullW` cut down to today's share of its plot (paddings 44 + 8 kept). */
  static _energyW(fullW, d) {
    const n = ((d && d.all) || []).length;
    const share = n ? ElectricityOptimizerPanel._todayPoints(d).length / n : 1;
    return 52 + (fullW - 52) * share;
  }

  static EV_COLORS = ["#1e88e5", "#fb8c00", "#00acc1", "#f4511e", "#3949ab"];
  static BATTERY_COLOR = "#8e24aa";
  static BATTERY_DISCHARGE_COLOR = "#2962ff"; // planned discharge in the price chart

  /** Each enabled car's colour in the chart (plan bars, charging period and legend share it). */
  _carColors() {
    const map = new Map();
    for (const car of this._cars || []) {
      map.set(car.id, ElectricityOptimizerPanel.EV_COLORS[map.size % ElectricityOptimizerPanel.EV_COLORS.length]);
    }
    return map;
  }

  /** Current/next charging periods for cars and the house battery (start → expected end), each in its own colour. */
  _chargingSessions() {
    const out = [];
    const push = (name, se, color) => {
      if (!se || !se.start || !se.end) return;
      const start = new Date(se.start).getTime(), end = new Date(se.end).getTime();
      if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return;
      out.push({ name, start, end, estimated: !!se.estimated, source: se.source || "grid", color });
    };
    const colors = this._carColors();
    for (const car of this._cars || []) {
      if (car.enabled === false) continue;
      push(car.name || "Elbil", car.runtime && car.runtime.session, colors.get(car.id));
    }
    if (this._battery && this._batteryRuntime) push("Husbatteri", this._batteryRuntime.session, ElectricityOptimizerPanel.BATTERY_COLOR);
    return out;
  }

  /**
   * When the house battery may discharge according to the plan, with "Hold batteriet i billige timer" on:
   * the slots that are neither held nor used for grid charging, merged into periods.
   */
  _batteryDischarge() {
    const b = this._battery, rt = this._batteryRuntime || {};
    const plan = rt.plan && Array.isArray(rt.plan.plan) ? rt.plan.plan : null;
    if (!b || !b.hold_cheap || !plan) return [];
    const out = [];
    for (const s of [...(rt.recent || []), ...plan]) {
      const start = new Date(s.start).getTime(), end = new Date(s.end).getTime();
      if (s.mode !== "normal" || Number.isNaN(start) || Number.isNaN(end)) continue;
      const last = out[out.length - 1];
      if (last && start <= last.end) last.end = Math.max(last.end, end);
      else out.push({ start, end });
    }
    return out;
  }

  /** Planned charging slots per car and for the house battery (grid charging), for the price chart. */
  _evPlanSeries() {
    const out = [];
    const colors = this._carColors();
    for (const car of this._cars || []) {
      const rt = car.runtime || {};
      const plan = rt.plan && Array.isArray(rt.plan.plan) ? rt.plan.plan : null;
      if (!plan) continue; // also with Smart opladning off: the plan still shows when charging would be
      const slots = [];
      for (const s of plan) {
        if (!s.chosen) continue;
        const start = new Date(s.start).getTime();
        const end = new Date(s.end).getTime();
        if (Number.isNaN(start) || Number.isNaN(end)) continue;
        const last = slots[slots.length - 1];
        if (last && last.end === start) last.end = end;
        else slots.push({ start, end });
      }
      if (!slots.length) continue;
      out.push({ name: car.name || "Elbil", color: colors.get(car.id), slots });
    }
    // the house battery's planned grid charging, in its own colour
    const bplan = this._battery && this._batteryRuntime && this._batteryRuntime.plan;
    if (bplan && Array.isArray(bplan.plan)) {
      const slots = [];
      for (const s of bplan.plan) {
        if (s.mode !== "charge") continue;
        const start = new Date(s.start).getTime();
        const end = new Date(s.end).getTime();
        if (Number.isNaN(start) || Number.isNaN(end)) continue;
        const last = slots[slots.length - 1];
        if (last && last.end === start) last.end = end;
        else slots.push({ start, end });
      }
      if (slots.length) out.push({ name: "Husbatteri", color: ElectricityOptimizerPanel.BATTERY_COLOR, slots });
    }
    return out;
  }

  /* ---------- solar ---------- */

  _numState(entityId) {
    if (!entityId) return { value: null, unit: null, state: null };
    const st = this._hass.states[entityId];
    if (!st || st.state === "unknown" || st.state === "unavailable") return { value: null, unit: null, state: st || null };
    const v = Number(st.state);
    return { value: Number.isNaN(v) ? null : v, unit: st.attributes.unit_of_measurement || null, state: st };
  }

  static _toKw(value, unit) {
    if (value === null) return null;
    const u = (unit || "").toLowerCase();
    if (u === "w") return value / 1000;
    if (u === "mw") return value * 1000;
    return value; // assume kW
  }

  static _toKwh(value, unit) {
    if (value === null) return null;
    const u = (unit || "").toLowerCase();
    if (u === "wh") return value / 1000;
    if (u === "mwh") return value * 1000;
    return value; // assume kWh
  }

  _readSolar() {
    const c = this._config;
    const configured = !!(c.solar_power_entity || c.solar_energy_today_entity);
    const power = this._numState(c.solar_power_entity);
    const today = this._numState(c.solar_energy_today_entity);
    const total = this._numState(c.solar_energy_total_entity);
    const month = this._numState(c.solar_energy_month_entity);
    const r = this._rules || {};
    const imp = this._numState(r.grid_import_energy_entity);
    const exp = this._numState(r.grid_export_energy_entity);
    const impM = this._numState(r.grid_import_energy_month_entity);
    const expM = this._numState(r.grid_export_energy_month_entity);
    const fcToday = this._numState(c.solar_forecast_today_entity);
    const fcTomorrow = this._numState(c.solar_forecast_tomorrow_entity);
    const sun = this._hass.states["sun.sun"];
    const sunAttr = (sun && sun.attributes) || {};
    return {
      configured,
      powerKw: ElectricityOptimizerPanel._toKw(power.value, power.unit),
      powerEntity: c.solar_power_entity,
      todayKwh: ElectricityOptimizerPanel._toKwh(today.value, today.unit),
      totalKwh: ElectricityOptimizerPanel._toKwh(total.value, total.unit),
      monthKwh: ElectricityOptimizerPanel._toKwh(month.value, month.unit),
      importKwh: ElectricityOptimizerPanel._toKwh(imp.value, imp.unit),
      exportKwh: ElectricityOptimizerPanel._toKwh(exp.value, exp.unit),
      importMonthKwh: ElectricityOptimizerPanel._toKwh(impM.value, impM.unit),
      exportMonthKwh: ElectricityOptimizerPanel._toKwh(expM.value, expM.unit),
      fcTodayKwh: ElectricityOptimizerPanel._toKwh(fcToday.value, fcToday.unit),
      fcTomorrowKwh: ElectricityOptimizerPanel._toKwh(fcTomorrow.value, fcTomorrow.unit),
      peakKw: typeof c.solar_peak_kw === "number" ? c.solar_peak_kw : null,
      sunUp: sun ? sun.state === "above_horizon" : null,
      elevation: typeof sunAttr.elevation === "number" ? sunAttr.elevation : null,
      azimuth: typeof sunAttr.azimuth === "number" ? sunAttr.azimuth : null,
      nextRising: sunAttr.next_rising ? new Date(sunAttr.next_rising) : null,
      nextSetting: sunAttr.next_setting ? new Date(sunAttr.next_setting) : null,
      history: this._solarHistory || null,
    };
  }

  async _loadSolarHistory() {
    const entityId = this._config.solar_power_entity;
    if (!entityId || !this._hass || !this._hass.callWS) return;
    const now = Date.now();
    if (this._solarHistoryLoading || (this._solarHistoryAt && now - this._solarHistoryAt < 5 * 60000)) return;
    this._solarHistoryLoading = true;
    try {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const res = await this._hass.callWS({
        type: "history/history_during_period",
        start_time: start.toISOString(),
        end_time: new Date().toISOString(),
        entity_ids: [entityId],
        minimal_response: true,
        no_attributes: true,
        significant_changes_only: false,
      });
      const rows = (res && res[entityId]) || [];
      const unit = (this._hass.states[entityId] || { attributes: {} }).attributes.unit_of_measurement;
      const points = rows
        .map((r) => ({ t: Number(r.lu) * 1000, v: ElectricityOptimizerPanel._toKw(Number(r.s), unit) }))
        .filter((r) => !Number.isNaN(r.v) && r.v !== null);
      // 10-minute buckets over the whole day, last-known value carried forward
      const buckets = [];
      let idx = 0;
      let last = 0;
      for (let m = 0; m < 24 * 60; m += 10) {
        const bt = start.getTime() + m * 60000;
        if (bt > now) break;
        while (idx < points.length && points[idx].t <= bt + 10 * 60000) {
          last = points[idx].v;
          idx++;
        }
        buckets.push({ t: bt, v: Math.max(0, last) });
      }
      this._solarHistory = { start: start.getTime(), buckets };
      this._solarHistoryAt = now;
      this._solarHistoryStamp = now;
      this._maybeRender();
    } catch (err) {
      // eslint-disable-next-line no-console
      console.warn("electricity-optimizer: history fetch failed", err);
    } finally {
      this._solarHistoryLoading = false;
    }
  }

  _renderSolar(s) {
    if (!s.configured) {
      return `
        ${this._settingsButton()}
        <div class="card">
          <div class="empty">
            <ha-icon icon="mdi:solar-power-variant-outline"></ha-icon>
            <div>Der er ikke valgt nogen solcelle-sensorer endnu.</div>
            <div style="margin-top:8px">Tryk på Indstillinger og vælg som minimum sensoren for produktion lige nu (W/kW) og produktion i dag (kWh).</div>
            <div style="margin-top:12px"><button class="btn primary" data-saction="open">Vælg sensorer</button></div>
          </div>
        </div>`;
    }
    this._loadSolarHistory();

    const pct = s.peakKw && s.powerKw !== null ? Math.min(100, Math.round((s.powerKw / s.peakKw) * 100)) : null;
    const fcPct = s.fcTodayKwh && s.todayKwh !== null ? Math.min(100, Math.round((s.todayKwh / s.fcTodayKwh) * 100)) : null;
    const sunBadge = s.sunUp === null ? "" : s.sunUp ? '<span class="badge low">Solen er oppe</span>' : '<span class="badge neutral">Solen er nede</span>';
    const rise = s.nextRising ? fmtTime(s.nextRising) : "–";
    const set = s.nextSetting ? fmtTime(s.nextSetting) : "–";
    const sunTimes = s.sunUp ? `Solnedgang kl. ${set} · Solopgang i morgen kl. ${rise}` : `Solopgang kl. ${rise} · Solnedgang kl. ${set}`;

    const c = this._config || {};
    const r = this._rules || {};
    const producedKwh = s.history ? s.history.buckets.reduce((acc, b) => acc + b.v * (10 / 60), 0) : null;

    return `
      ${this._settingsButton()}
      ${this._withRules(`
      <div class="grid">
        <div class="card kpi"${this._more(c.solar_power_entity)}>
          <div class="label"><ha-icon icon="mdi:solar-power"></ha-icon>Produktion lige nu${I("Aktuel effekt fra solcelle-sensoren under Indstillinger. Procenten er udnyttelsen af den installerede effekt (kWp).")}</div>
          <div class="value">${fmtNum(s.powerKw === null ? null : Math.round(s.powerKw * 1000), 0)}<small>W</small></div>
          ${
            pct !== null
              ? `<div class="sub">${pct} % af ${fmtNum(s.peakKw, 1)} kWp</div><div class="progress"><div style="width:${pct}%"></div></div>`
              : `<div class="sub">${s.peakKw ? "" : "Angiv installeret effekt for at se udnyttelse"}</div>`
          }
        </div>
        <div class="card kpi"${this._more(c.solar_energy_today_entity || c.solar_power_entity)}>
          <div class="label"><ha-icon icon="mdi:counter"></ha-icon>Produceret i dag${I("Energi produceret i dag fra energi-sensoren. Uden sensor anslås den ud fra effektkurven. Procenten er i forhold til dagens prognose.")}</div>
          <div class="value">${fmtNum(s.todayKwh, 1)}<small>kWh</small></div>
          ${
            s.fcTodayKwh
              ? `<div class="sub">${fcPct} % af prognosen på ${fmtNum(s.fcTodayKwh, 1)} kWh</div><div class="progress"><div style="width:${fcPct}%"></div></div>`
              : `<div class="sub">${producedKwh !== null && s.todayKwh === null ? `ca. ${fmtNum(producedKwh, 1)} kWh ud fra effektkurven` : ""}</div>`
          }
        </div>
        <div class="card kpi"${this._more(c.solar_forecast_today_entity || c.solar_forecast_tomorrow_entity)}>
          <div class="label"><ha-icon icon="mdi:weather-sunny"></ha-icon>Prognose${I("Forventet produktion i dag og i morgen fra prognose-sensorerne, fx Solcast eller Forecast.Solar. Bruges til husbatteriets regel om kun at lade fra nettet, når prognosen er lav.")}</div>
          <div class="value">${fmtNum(s.fcTodayKwh, 1)}<small>kWh i dag</small></div>
          <div class="sub">${s.fcTomorrowKwh !== null ? `I morgen: ${fmtNum(s.fcTomorrowKwh, 1)} kWh` : "Ingen prognose-sensor valgt"}</div>
        </div>
        <div class="card kpi"${this._more("sun.sun")}>
          <div class="label"><ha-icon icon="mdi:white-balance-sunny"></ha-icon>Solen${I("Solens højde over horisonten lige nu samt tidspunkt for solopgang og solnedgang fra Home Assistants sol-entitet.")}</div>
          <div class="value">${s.elevation !== null ? `${fmtNum(s.elevation, 0)}°` : "–"}<small>over horisonten</small></div>
          <div class="sub">${sunBadge} ${esc(sunTimes)}</div>
        </div>
        ${this._renderSelfSufficiencyCard(s)}
      </div>

      <div class="card"${this._more(c.solar_power_entity)}>
        <h2><ha-icon icon="mdi:chart-areaspline"></ha-icon>Produktion i dag${I("Effektkurve for i dag ud fra solcelle-sensorens historik i Home Assistant. Lodret streg = nu.")}</h2>
        <div class="chart-wrap">${this._renderSolarChart(s)}</div>
        <div class="legend">
          <span class="l-mid">Effekt (kW)</span>
          ${s.peakKw ? `<span style="margin-left:auto">Toppunkt for anlægget: ${fmtNum(s.peakKw, 1)} kWp</span>` : ""}
        </div>
      </div>

      <div class="grid">
        <div class="card">
          <h2><ha-icon icon="mdi:information-outline"></ha-icon>Anlæg${I("Produktion i dag og denne måned samt importeret og eksporteret strøm i dag og denne måned. Alle sensorerne vælges under Indstillinger øverst på siden.")}</h2>
          <table>
            <tbody>
              <tr class="tsec"><td colspan="2">I dag</td></tr>
              <tr${this._more(c.solar_energy_today_entity)}><td>Produceret i dag</td><td class="num">${s.todayKwh !== null ? `${fmtNum(s.todayKwh, 1)} kWh` : "–"}</td></tr>
              <tr${this._more(r.grid_import_energy_entity)}><td>Importeret i dag</td><td class="num">${s.importKwh !== null ? `${fmtNum(s.importKwh, 1)} kWh` : "–"}</td></tr>
              <tr${this._more(r.grid_export_energy_entity)}><td>Eksporteret i dag</td><td class="num">${s.exportKwh !== null ? `${fmtNum(s.exportKwh, 1)} kWh` : "–"}</td></tr>
              <tr class="tsec"><td colspan="2">Denne måned</td></tr>
              <tr${this._more(c.solar_energy_month_entity)}><td>Produceret denne måned</td><td class="num">${s.monthKwh !== null ? `${fmtNum(s.monthKwh, 0)} kWh` : "–"}</td></tr>
              <tr${this._more(r.grid_import_energy_month_entity)}><td>Importeret denne måned</td><td class="num">${s.importMonthKwh !== null ? `${fmtNum(s.importMonthKwh, 0)} kWh` : "–"}</td></tr>
              <tr${this._more(r.grid_export_energy_month_entity)}><td>Eksporteret denne måned</td><td class="num">${s.exportMonthKwh !== null ? `${fmtNum(s.exportMonthKwh, 0)} kWh` : "–"}</td></tr>
            </tbody>
          </table>
          ${this._renderGridEnergyHint()}
        </div>
        ${this._renderSolarUsageCard()}
      </div>`)}`;
  }

  /** true/false for an on/off entity (switch, binary_sensor, input_boolean or a sensor saying on/off), null if unset or unknown. */
  _isOn(entityId) {
    if (!entityId || !this._hass) return null;
    const st = this._hass.states[entityId];
    if (!st) return null;
    const v = String(st.state).toLowerCase();
    if (["on", "true", "1", "enabled", "yes", "aktiv", "aktiveret"].includes(v)) return true;
    if (["off", "false", "0", "disabled", "no", "inaktiv", "deaktiveret"].includes(v)) return false;
    return null;
  }

  /** Under the Anlæg table: a pointer to the settings dialog while no import/export sensors are chosen. */
  _renderGridEnergyHint() {
    const r = this._rules;
    if (!r) return "";
    if (r.grid_import_energy_entity || r.grid_export_energy_entity || r.grid_import_energy_month_entity || r.grid_export_energy_month_entity) return "";
    return `<div class="hint" style="margin-top:8px">Vælg energi-sensorer (kWh) for import og eksport under Indstillinger øverst på siden.</div>`;
  }

  _renderSolarUsageCard() {
    const rules = this._rules;
    const cars = this._cars || [];
    const todayIdx = (new Date().getDay() + 6) % 7;
    const srcToday = (c) => (Array.isArray(c.schedule) && c.schedule[todayIdx] && c.schedule[todayIdx].source) || c.source;
    const solarCars = cars.filter((c) => srcToday(c) === "solar" || srcToday(c) === "solar_plan");
    const battery = this._battery;
    const carText = solarCars.length
      ? `${solarCars.map((c) => c.name).join(", ")} lader på overskud i dag (${solarCars.length > 1 ? "i den rækkefølge" : "kilde: " + (ElectricityOptimizerPanel.SOURCE_TEXT[srcToday(solarCars[0])] || "")})`
      : cars.length
        ? "Ingen biler bruger sol i dag (kilde pr. dag i ugeplanen under Elbiler)"
        : "Ingen elbiler tilføjet";
    let rows;
    if (!rules) {
      rows = `<div class="status-row"><ha-icon icon="mdi:timer-sand"></ha-icon><div class="t"><div class="d">Henter regler…</div></div></div>`;
    } else if (rules.solar_priority === "battery") {
      rows = `
        <div class="status-row"><span class="rank">1.</span><ha-icon icon="mdi:home-battery"></ha-icon><div class="t"><div class="n">Hus batteri først</div><div class="d">${battery ? `Op til ${rules.solar_priority_over} % har batteriet forrang: under ${rules.ev_buffer_soc || 0} % venter bilen, derover kører den højst med min. ladestrøm.` : "Intet husbatteri sat op – bilen får solstrømmen."}</div></div></div>
        <div class="status-row"><span class="rank">2.</span><ha-icon icon="mdi:car-electric"></ha-icon><div class="t"><div class="n">Elbil</div><div class="d">Over ${rules.solar_priority_over} % vinder bilen og får eksporten plus det, batteriet ellers ville lade med. ${esc(carText)}.</div></div></div>`;
    } else {
      rows = `
        <div class="status-row"><span class="rank">1.</span><ha-icon icon="mdi:car-electric"></ha-icon><div class="t"><div class="n">Elbil først</div><div class="d">Op til ${rules.solar_priority_over} % får bilen eksporten plus det, batteriet lader med; derover vinder batteriet. ${esc(carText)}.</div></div></div>
        <div class="status-row"><span class="rank">2.</span><ha-icon icon="mdi:home-battery"></ha-icon><div class="t"><div class="n">Hus batteri</div><div class="d">${battery ? "Får det overskud, bilen ikke bruger, og bruges i de dyre timer." : "Intet husbatteri sat op."}</div></div></div>`;
    }
    const ctx = this._context || {};
    return `
      <div class="card">
        <h2><ha-icon icon="mdi:lightbulb-on-outline"></ha-icon>Sådan bruges solstrømmen${I("Hvordan solstrømmen fordeles mellem elbiler og husbatteri i dag ud fra Regler for opladning (nederst på Elbiler og Hus batteri) og bilernes kilde i ugeplanen.")} <a class="setup-link hint" href="#" data-goto="ev" style="margin-left:auto">Regler</a></h2>
        <div class="status-list">${rows}</div>
        ${rules ? `<div class="hint" style="margin-top:8px">${this._solarConditionsText(rules)}${ctx.surplus_w !== undefined && ctx.surplus_w !== null ? ` Overskud ved sidste beregning: ${fmtNum(ctx.surplus_w, 0)} W.` : ""}</div>` : ""}
      </div>`;
  }

  _renderSolarChart(s) {
    const W = Math.max(320, Math.floor(this._chartWidth || (this._contentEl && this._contentEl.clientWidth - 34) || 640));
    const H = 220;
    const padL = 40, padR = 8, padT = 10, padB = 26;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;
    const dayMs = 24 * 3600000;
    const x = (t, start) => padL + ((t - start) / dayMs) * innerW;

    if (!s.history) {
      return `<svg class="chart" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><text class="tick" x="${W / 2}" y="${H / 2}" text-anchor="middle">${
        s.powerEntity ? "Henter dagens produktionskurve…" : "Vælg en effekt-sensor for at se kurven"
      }</text></svg>`;
    }
    const { start, buckets } = s.history;
    const maxV = Math.max(s.peakKw || 0, ...buckets.map((b) => b.v), 0.1);
    const y = (v) => padT + innerH - (v / maxV) * innerH;
    const pts = buckets.map((b) => `${x(b.t, start).toFixed(1)},${y(b.v).toFixed(1)}`);
    const lastT = buckets.length ? buckets[buckets.length - 1].t : start;
    const area = pts.length
      ? `<path class="area" d="M${x(buckets[0].t, start).toFixed(1)},${y(0).toFixed(1)} L${pts.join(" L")} L${x(lastT, start).toFixed(1)},${y(0).toFixed(1)} Z"/>`
      : "";
    const line = pts.length ? `<polyline class="line" points="${pts.join(" ")}"/>` : "";

    const xt = [];
    for (let h = 0; h <= 24; h += 3) {
      const xx = padL + (h / 24) * innerW;
      xt.push(`<line class="axis" x1="${xx.toFixed(1)}" x2="${xx.toFixed(1)}" y1="${padT}" y2="${padT + innerH}" opacity="0.5"/>`);
      if (h < 24) xt.push(`<text class="tick" x="${xx.toFixed(1)}" y="${H - 8}" text-anchor="middle">${pad2(h)}</text>`);
    }
    const yt = [];
    for (let i = 0; i <= 4; i++) {
      const v = (maxV * i) / 4;
      yt.push(`<line class="axis" x1="${padL}" x2="${W - padR}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" opacity="0.5"/>`);
      yt.push(`<text class="tick" x="${padL - 6}" y="${(y(v) + 3).toFixed(1)}" text-anchor="end">${fmtNum(v, 1)}</text>`);
    }
    const nowX = x(Date.now(), start);
    const sunLines = [];
    for (const [d, label] of [[s.nextRising, "op"], [s.nextSetting, "ned"]]) {
      if (!d) continue;
      let t = d.getTime();
      // sun.sun exposes the *next* event; if that is tomorrow, shift back one day (≈ today's time)
      if (t > start + dayMs) t -= dayMs;
      if (t < start || t > start + dayMs) continue;
      const xx = x(t, start);
      sunLines.push(`<line class="axis" x1="${xx.toFixed(1)}" x2="${xx.toFixed(1)}" y1="${padT}" y2="${padT + innerH}" stroke-dasharray="4 3"/>`);
      sunLines.push(`<text class="tick" x="${(xx + 3).toFixed(1)}" y="${padT + 10}">Sol ${label}</text>`);
    }
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
      ${yt.join("")}${xt.join("")}
      ${area}${line}
      <line class="now-line" x1="${nowX.toFixed(1)}" x2="${nowX.toFixed(1)}" y1="${padT}" y2="${padT + innerH}"/>
      ${sunLines.join("")}
    </svg>`;
  }

  /* ---------- EV ---------- */

  async _loadCars(force = false) {
    if (!this._hass || !this._hass.callWS) return;
    const now = Date.now();
    if (!force && this._carsLoadedAt && now - this._carsLoadedAt < 2500) return;
    if (this._carsLoading) return;
    this._carsLoading = true;
    try {
      const res = await this._hass.callWS({ type: "electricity_optimizer/cars/list" });
      const cars = res.cars || [];
      const json = JSON.stringify(cars);
      this._carsLoadedAt = Date.now();
      if (this._carsLoadFailed) {
        this._carsLoadFailed = false;
        this._carsError = null;
        this._carsJson = null; // render again without the error
      }
      if (json !== this._carsJson) {
        this._cars = cars;
        this._carsJson = json;
        this._carsStamp = Date.now();
        this._maybeRender();
      }
    } catch (err) {
      // eslint-disable-next-line no-console
      console.warn("electricity-optimizer: cars/list failed", err);
      this._cars = this._cars || [];
      this._carsLoadFailed = true;
      this._carsError = err && err.message ? err.message : String(err);
    } finally {
      this._carsLoading = false;
    }
  }

  async _saveCar(car) {
    const res = await this._hass.callWS({ type: "electricity_optimizer/cars/save", car });
    await this._loadCars(true);
    return res.car;
  }

  static STATUS_TEXT = {
    no_soc: ["SoC ukendt", "neutral"],
    no_prices: ["Ingen priser", "neutral"],
    disabled: ["Smart opladning fra", "neutral"],
    done: ["Klar", "low"],
    not_plugged: ["Ikke tilsluttet", "neutral"],
    plug_unknown: ["Tilslutning ukendt", "neutral"],
    charge_now: ["Lader nu (manuelt)", "mid"],
    below_limit: ["Lader – under prisgrænse", "low"],
    charging: ["Lader – planlagt", "low"],
    waiting: ["Venter på billig strøm", "mid"],
    solar: ["Lader fra sol", "low"],
    solar_wait: ["Venter på sol-overskud", "mid"],
    solar_low: ["Venter på solproduktion", "mid"],
    no_power: ["Starter ikke – 0 W", "high"],
    cmd_failed: ["Start fejlede", "high"],
    battery_first: ["Venter – husbatteri har prioritet", "mid"],
    solar_min: ["Lader fra sol – min. strøm", "low"],
    no_solar_sensor: ["Mangler solcelle-sensor", "neutral"],
    fuse_wait: ["Venter – hovedsikring", "mid"],
    no_grid_sensor: ["Mangler sensor til sol-overskud", "neutral"],
    no_deadline: ["Ingen planlagt dag", "neutral"],
  };

  static SOURCE_TEXT = { solar: "Kun sol", solar_plan: "Sol + billige timer", plan: "Kun billige timer" };

  async _loadRules(force = false) {
    if (!this._hass || !this._hass.callWS) return;
    const now = Date.now();
    if (!force && this._rulesLoadedAt && now - this._rulesLoadedAt < 10000) return;
    if (this._rulesLoading) return;
    this._rulesLoading = true;
    try {
      const res = await this._hass.callWS({ type: "electricity_optimizer/rules/get" });
      this._rulesLoadedAt = Date.now();
      if (this._rulesLoadFailed) {
        this._rulesLoadFailed = false;
        this._rulesError = null;
      }
      this._applyRules(res);
    } catch (err) {
      this._rulesLoadFailed = true;
      this._rulesError = err && err.message ? err.message : String(err);
    } finally {
      this._rulesLoading = false;
    }
  }

  _applyRules(res) {
    const json = JSON.stringify(res.rules || null);
    this._context = res.context || this._context;
    if (json === this._rulesJson) return;
    this._rules = res.rules || null;
    this._rulesJson = json;
    this._rulesStamp = Date.now();
    this._maybeRender();
  }

  async _saveRules(patch) {
    const res = await this._hass.callWS({ type: "electricity_optimizer/rules/save", rules: patch });
    this._rulesLoadedAt = Date.now();
    this._applyRules(res);
    return res;
  }

  /** Split a text into sentences (a full stop followed by a capital letter), keeping "Nr. 1" and "min. ladestrøm" intact. */
  static _sentences(text) {
    return String(text || "")
      .split(/(?<=\.)\s+(?=[A-ZÆØÅ])/)
      .map((t) => t.trim())
      .filter(Boolean);
  }

  /** One sentence describing what the current solar rules mean (shared by the rules card and the solar tab). */
  _solarPriorityText(rules) {
    const limit = rules.solar_priority_over;
    const buffer = rules.ev_buffer_soc || 0;
    return rules.solar_priority === "battery"
      ? `Nr. 1 er husbatteriet. Over ${limit} % vinder bilen og får eksporten plus det, batteriet ellers ville lade med${
          rules.battery_to_ev_above_limit !== false ? ", og batteriet må aflade til bilen (også ved Lad nu)" : ""
        }. Mellem ${buffer} og ${limit} % har batteriet forrang: bilen kører højst med min. ladestrøm. Under ${buffer} % lader bilen ikke fra sol.`
      : `Nr. 1 er elbilen: op til ${limit} % får den eksporten plus det, husbatteriet ellers ville lade med. Derover vinder husbatteriet, og bilen lader ikke fra sol.`;
  }

  _solarConditionsText(rules) {
    const stopMin = rules.solar_stop_minutes === undefined || rules.solar_stop_minutes === null ? rules.solar_min_minutes : rules.solar_stop_minutes;
    const stopW = rules.solar_stop_w === undefined || rules.solar_stop_w === null ? rules.solar_min_w : rules.solar_stop_w;
    const start = [];
    if (rules.solar_min_w !== null) start.push(`solcellerne har produceret mindst ${fmtNum(rules.solar_min_w, 0)} W i ${rules.solar_min_minutes} min`);
    start.push(`der har været overskud nok i ${rules.solar_min_minutes} min`);
    const stop = [];
    if (stopW !== null && stopW !== undefined) stop.push(`produktionen har været under ${fmtNum(stopW, 0)} W i ${stopMin} min`);
    stop.push(`overskuddet har manglet i ${stopMin} min`);
    const src = rules.surplus_source === "solar_house" ? "Overskud = solproduktion − husforbrug; ladestrømmen følger produktionen." : "Overskud = det, der sælges til nettet.";
    return `Elbilen starter fra sol, når ${start.join(", og ")}. Den stopper, når ${stop.join(", eller ")}. ${src}`;
  }

  async _setSolarPriority(first) {
    if (!this._rules || this._rules.solar_priority === first) return;
    try {
      await this._saveRules({ solar_priority: first });
      this._rulesError = null;
    } catch (err) {
      this._rulesError = err && err.message ? err.message : String(err);
    }
    this._maybeRender(true);
  }

  /** The page's boxes to the left and the shared "Regler for opladning" as a column to the right of them. */
  _withRules(main) {
    const rules = this._renderRulesCard();
    if (!rules) return main;
    return `<div class="with-rules"><div class="rules-main">${main}</div><aside class="rules-side">${rules}</aside></div>`;
  }

  /** One or two plain sentences: who gets the sun first. The full explanation is under "Avanceret". */
  _rulesSummary(r) {
    const limit = r.solar_priority_over;
    const buffer = r.ev_buffer_soc || 0;
    if (r.solar_priority !== "battery") return `Elbilen får solstrømmen, til den er ladet op til ${limit} %. Derefter går den til husbatteriet.`;
    return `Husbatteriet får solstrømmen, til det er ladet op til ${limit} %. Derefter går den til elbilen.${
      buffer > 0 ? ` Imens lader bilen højst med min. ladestrøm, og slet ikke når batteriet er under ${buffer} %.` : " Imens lader bilen højst med min. ladestrøm."
    }`;
  }

  /**
   * The shared rules. Everyday choices first (who gets the sun, main fuse, two switches); everything
   * that tunes the solar charging is folded away under "Avanceret". Every field saves at once.
   */
  _renderRulesCard() {
    const r = this._rules;
    if (!r) return "";
    const ctx = this._context || {};
    const gridLive = r.grid_power_entity ? this._numState(r.grid_power_entity) : { value: null };
    const batteryFirst = r.solar_priority === "battery";
    const open = this._rulesAdvanced;
    const num = (key, value, attrs = "", placeholder = "") =>
      `<input type="number" data-rfield="${key}" value="${value === null || value === undefined ? "" : value}" ${attrs}${placeholder ? ` placeholder="${placeholder}"` : ""}>`;
    const toggle = (key, checked, label, tip) => `<label class="toggle"><input type="checkbox" data-rfield="${key}" ${checked ? "checked" : ""}> ${label}${I(tip)}</label>`;
    const prio = (value, label) => `<button type="button" class="btn ${r.solar_priority === value || (value === "ev" && !batteryFirst) ? "active" : ""}" data-raction="prio-set" data-value="${value}" aria-pressed="${value === "battery" ? batteryFirst : !batteryFirst}">${label}</button>`;
    const stopMinutes = r.solar_stop_minutes === undefined ? r.solar_min_minutes : r.solar_stop_minutes;
    const hasFuse = r.max_total_amps !== null && r.max_total_amps !== "" && Number(r.max_total_amps) > 0;

    const advanced = !open
      ? ""
      : `<div class="rules-adv">
          ${
            batteryFirst
              ? `<div class="rule-line">Bilen lader ikke fra sol, når husbatteriet er under ${num("ev_buffer_soc", r.ev_buffer_soc, `min="0" max="${Math.max(0, r.solar_priority_over - 1)}"`)} %${I(
                  "EV buffer. Kun med husbatteri som nr. 1. Under denne ladestand lader elbilen ikke fra sol. Mellem EV buffer og 'indtil'-grænsen har husbatteriet forrang: bilen fortsætter kun med min. ladestrøm og starter kun, hvis solen alene dækker den. Skal være lavere end 'indtil'-grænsen. Skriv 0 for at slå EV buffer fra: så stopper bilen aldrig på grund af bufferen, men kører med min. ladestrøm helt op til grænsen."
                )}</div>
                <div class="rules-toggles">${toggle(
                  "battery_to_ev_above_limit",
                  r.battery_to_ev_above_limit !== false,
                  "Husbatteri må lade bilen over grænsen",
                  "Når husbatteriet er nr. 1 og over 'indtil'-grænsen, må dets afladning bruges til at lade bilen, hvis solen ikke rækker. Bilen får eksporten plus batteriets ledige afladeeffekt (maks. afladeeffekt minus det, batteriet allerede leverer til huset). Når batteriet igen er under grænsen, stopper bilen. Gælder også Lad nu: over grænsen holdes batteriet ikke, så det må lade bilen. Ved eller under grænsen sættes batteriet på hold med hold-kommandoen."
                )}</div>`
              : ""
          }
          <div class="rule-line">Start sol-ladning ved over ${num("solar_min_w", r.solar_min_w, 'min="0" step="100"', "fra")} W i ${num("solar_min_minutes", r.solar_min_minutes, 'min="0" step="0.5"')} min${I(
            "Elbilen starter kun fra sol, når solcellerne producerer mindst så mange watt i mindst så mange minutter. Tomt watt-felt = kun overskuddet afgør starten. Minutterne gælder også sol-overskuddet og forhindrer, at bilen starter på et kort solglimt."
          )}</div>
          <div class="rule-line">Stop sol-ladning ved under ${num("solar_stop_w", r.solar_stop_w, 'min="0" step="100"', "som start")} W i ${num("solar_stop_minutes", stopMinutes, 'min="0" step="0.5"')} min${I(
            "Mens bilen lader fra sol, stopper den, når solcellerne producerer under så mange watt i mindst så mange minutter. Tomt watt-felt = samme grænse som start. Minutterne gælder også, når sol-overskuddet mangler, og forhindrer stop, når en sky passerer."
          )}</div>
          <div class="rule-line">Justér ladestrømmen hvert ${num("amps_interval_seconds", r.amps_interval_seconds, 'min="5" step="5"')} sek${I(
            "Ved solopladning sendes kun start-kommandoen, når bilen starter. Ladestrømmen (A) sendes første gang efter dette antal sekunder og justeres derefter højst så ofte, så laderen ikke bombarderes, når skyer passerer. Gælder kun biler med en strøm-entitet."
          )}</div>
          <div class="rule-line">Sol-overskud beregnes fra <select data-rfield="surplus_source"><option value="grid" ${r.surplus_source === "grid" ? "selected" : ""}>Elnet-sensor (eksport)</option><option value="solar_house" ${r.surplus_source === "solar_house" ? "selected" : ""}>Solproduktion − husforbrug</option></select>${I(
            "Elnet-sensor: overskuddet er det, der sælges til nettet lige nu. Solproduktion − husforbrug: overskuddet er solcellernes produktion minus husets forbrug (minus det, husbatteriet lader med), så ladehastigheden følger produktionen direkte. Kræver solcelle-effekt under Indstillinger på Solceller-fanen og en husforbrugs-sensor. I begge tilfælde trækkes det fra, som husbatteriet aflader med, så bilen ikke lader på batteriet."
          )}</div>
          ${
            r.surplus_source === "solar_house"
              ? `<div class="rules-toggles">${toggle(
                  "house_includes_ev",
                  r.house_includes_ev !== false,
                  "Husforbruget inkluderer elbilens ladning",
                  "Slå til, hvis husforbrugs-sensoren også tæller det, elbilen trækker (typisk for inverterens load-sensor). Så lægges bilens eget træk til overskuddet, mens den lader, så den ikke skruer sig selv ned."
                )}</div>`
              : ""
          }
          <div class="rules-now hint"><div class="rules-now-title">Sådan virker de nuværende regler</div>${ElectricityOptimizerPanel._sentences(
            `${this._solarPriorityText(r)} ${this._solarConditionsText(r)}${hasFuse ? ` Ved fuld hovedsikring (${fmtNum(r.max_total_amps, 0)} A) får ${r.grid_priority === "battery" ? "husbatteriet" : "elbilen"} strømmen først.` : ""}`
          )
            .map((t) => `<div>${esc(t)}</div>`)
            .join("")}</div>
          <div class="hint" style="margin-top:8px">${
            r.surplus_source === "solar_house"
              ? `Husforbrugs-sensor: ${r.house_power_entity ? `<code>${esc(r.house_power_entity)}</code>` : "husbatteriets"}`
              : `Net-sensor: ${r.grid_power_entity ? `<code>${esc(r.grid_power_entity)}</code>${gridLive.value !== null ? ` (${fmtNum(gridLive.value, 0)} W)` : ""}` : "husbatteriets"}`
          } – vælges under Indstillinger på Elbiler-fanen.${
            ctx.surplus_w !== undefined && ctx.surplus_w !== null
              ? ` Sidste beregning: overskud ${fmtNum(ctx.surplus_w, 0)} W${ctx.solar_w !== undefined && ctx.solar_w !== null ? ` · sol ${fmtNum(ctx.solar_w, 0)} W` : ""}${ctx.house_w !== undefined && ctx.house_w !== null ? ` · hus ${fmtNum(ctx.house_w, 0)} W` : ""}.`
              : ""
          }</div>
        </div>`;

    return `
      <div class="card" data-rules>
        <h2><ha-icon icon="mdi:scale-balance"></ha-icon>Regler for opladning${I("Fælles regler for samspillet mellem elbiler og husbatteri. Hvert felt gemmes med det samme. Finjustering af solopladningen ligger under Avanceret.")}</h2>
        <div class="rule-line">Solstrøm går først til${I(
          "Den valgte får solstrømmen først, indtil dens ladestand når procenten til højre; derover får den anden strømmen. Får elbilen strømmen, er det eksporten plus det, husbatteriet ellers ville lade med. Flere biler får sol i den rækkefølge, de står i under Elbiler."
        )}</div>
        <div class="rule-line" style="margin-top:6px"><span class="seg">${prio("ev", "Elbil")}${prio("battery", "Husbatteri")}</span>indtil ${num("solar_priority_over", r.solar_priority_over, 'min="1" max="100"')} %</div>
        <div class="rules-now hint">${esc(this._rulesSummary(r))}</div>
        <div class="rule-line">Hovedsikring ${num("max_total_amps", r.max_total_amps, 'min="0" step="1"', "ingen")} A${I(
          "Maks. strøm pr. fase, som elbiler og husbatteri må trække fra nettet tilsammen. Tom = ingen grænse."
        )}</div>
        ${
          hasFuse
            ? `<div class="rule-line">Ved fuld sikring først til <select data-rfield="grid_priority"><option value="ev" ${r.grid_priority === "battery" ? "" : "selected"}>Elbil</option><option value="battery" ${r.grid_priority === "battery" ? "selected" : ""}>Husbatteri</option></select>${I(
                "Hvem der får strømmen fra nettet først, når elbil og husbatteri tilsammen ville overskride hovedsikringen. Elbil: husbatteriets netopladning holdes tilbage, mens bilen lader. Husbatteri: bilen skrues ned eller venter, mens husbatteriet lader fra nettet."
              )}</div>`
            : ""
        }
        <div class="rules-toggles">
          ${toggle(
            "hold_battery_while_ev_grid_charging",
            r.hold_battery_while_ev_grid_charging,
            "Hold husbatteriet, mens bilen lader fra nettet",
            "Når en elbil lader fra nettet (planlagt, under prisgrænsen eller med Lad nu), sættes husbatteriet på hold, så det ikke aflader ind i bilen i stedet for at gemme strømmen til dyre timer. Kræver, at husbatteriet har en hold-kommando og Smart styring slået til. Undtagelse: med Lad nu, husbatteriet som nr. 1 og 'Husbatteri må lade bilen over grænsen' slået til holdes batteriet ikke, så længe det er over 'indtil'-grænsen."
          )}
          ${toggle(
            "notify_enabled",
            r.notify_enabled !== false,
            "Notifikationer",
            "Vis en notifikation i Home Assistant, når en elbil ikke kan nå sit mål-SoC inden deadline, når en bil skulle lade men ikke er tilsluttet, og når en kommando til bil eller husbatteri fejler. Hændelsen electricity_optimizer_notification sendes altid, så du kan lave automationer."
          )}
        </div>
        <div class="rules-adv-head">Avanceret<button type="button" class="sched-toggle" data-raction="toggle-advanced" aria-expanded="${open}" title="${open ? "Skjul finjusteringen af solopladningen" : "Vis finjusteringen af solopladningen"}">${open ? "Skjul" : "Vis"}<ha-icon icon="mdi:chevron-${open ? "up" : "down"}"></ha-icon></button></div>
        ${advanced}
        ${this._rulesError ? `<div class="err">${esc(this._rulesError)}</div>` : ""}
      </div>`;
  }

  async _onRulesClick(btn, ev) {
    const action = btn.dataset.raction;
    if (action === "prio-set") {
      await this._setSolarPriority(btn.dataset.value === "battery" ? "battery" : "ev");
    } else if (action === "toggle-advanced") {
      this._rulesAdvanced = !this._rulesAdvanced;
      this._maybeRender(true);
    }
  }

  /** One short reason line per car for the status bar (why it is or is not charging right now). */
  _carStatusDetail(car, rt) {
    const r = this._rules;
    const plan = rt.plan;
    switch (rt.status) {
      case "solar_low":
        return r ? `Solproduktion ${fmtNum(rt.solar_w || 0, 0)} W – kræver ${fmtNum(r.solar_min_w, 0)} W i ${r.solar_min_minutes} min` : "";
      case "solar_wait":
        return rt.surplus_w !== undefined ? `Sol-overskud ${fmtNum(rt.surplus_w, 0)} W – kræver ${fmtNum(car.min_amps * 230 * car.phases, 0)} W` : "";
      case "battery_first":
        return r ? (r.solar_priority === "battery" ? `Husbatteriet har forrang op til ${r.solar_priority_over} %` : `Bilen er over ${r.solar_priority_over} % – husbatteriet har forrang`) : "";
      case "solar_min":
        return r ? `Husbatteriet har forrang op til ${r.solar_priority_over} % – bilen kører med min. ladestrøm${rt.amps ? ` (${rt.amps} A)` : ""}` : "";
      case "waiting":
        if (plan && plan.next_start) {
          const ns = new Date(plan.next_start);
          return `Næste planlagte ladning ${ns.getDate() === new Date().getDate() ? "i dag" : "i morgen"} kl. ${fmtTime(ns)}`;
        }
        return "";
      case "solar":
      case "charging":
      case "below_limit":
      case "charge_now":
        return rt.amps ? `${rt.amps} A` : "";
      case "done":
        return `${fmtNum(rt.soc, 0)} % – mål ${rt.target_soc !== undefined ? rt.target_soc : car.target_soc} % nået`;
      case "no_soc":
        return `Ingen værdi fra ${car.soc_entity}`;
      case "no_grid_sensor":
        return "Vælg sensorer under Regler for opladning";
      case "no_solar_sensor":
        return "Vælg solcelle-effekt under Indstillinger på Solceller-fanen";
      case "fuse_wait":
        return "Hovedsikringen er optaget";
      case "no_power":
        return "Start er sendt, men bilen trækker ingen strøm – start gensendes hvert 5. min. Tjek laderen";
      case "cmd_failed":
        return rt.last_action && rt.last_action.error ? `${rt.last_action.error} – prøver igen om et minut` : "Kommandoen blev afvist – prøver igen om et minut";
      case "not_plugged":
        return "Sæt bilen i laderen";
      case "plug_unknown":
        return "Tilsluttet-sensoren har ingen værdi endnu – der startes ikke, før den viser, at bilen er tilsluttet";
      default:
        return "";
    }
  }

  static BATTERY_NOTE = {
    no_soc: "SoC-sensoren har ingen værdi",
    no_prices: "Ingen priser fra EnergiDataService",
    disabled: "Smart styring er slået fra",
    override: "Manuel styring – tryk Auto for at følge planen",
    full: "Batteriet er fyldt til maks-SoC",
    ev_hold: "Holdes, fordi en elbil lader fra nettet (regel)",
    ev_feed: "Lad nu: batteriet er over øvre grænse og må lade bilen (regel)",
    day_off: "Slået fra i ugeplanen i dag – batteriet kører selv",
    fuse_wait: "Venter – hovedsikringen er optaget af elbil (regel)",
    price_hold: "Holdes, fordi strømprisen er for tæt på batteriets gennemsnitspris",
  };

  /** The battery's status note; when a car charges from the grid but the battery cannot be held, say why. */
  _batteryNote(rt) {
    if (rt.mismatch) return rt.mismatch;
    let base = ElectricityOptimizerPanel.BATTERY_NOTE[rt.status] || "";
    if (rt.status === "price_hold" && rt.price_hold) {
      const ph = rt.price_hold;
      base =
        (rt.commands_configured || {}).hold === false
          ? "Strømprisen er for tæt på batteriets gennemsnitspris, men der er ingen hold-kommando – batteriet holdes ikke. Udfyld 'Kommandoer: hold batteriet'."
          : `Holdes: pris nu ${fmtNum(ph.price)} er under gns. pris ${fmtNum(ph.avg)} + prisforskel = ${fmtNum(ph.limit)} kr/kWh`;
    }
    if (!rt.ev_grid_hold_wanted) return base;
    const cmds = rt.commands_configured || {};
    if (rt.status === "disabled") return "Smart styring er slået fra – husbatteriet holdes ikke, selvom en elbil lader fra nettet. Slå Smart styring til for at stoppe afladningen.";
    if (rt.status === "override" && rt.mode !== "hold") return "Manuel styring – husbatteriet holdes ikke, selvom en elbil lader fra nettet. Tryk Auto for at stoppe afladningen.";
    if (rt.status === "no_soc") return "SoC-sensoren har ingen værdi – husbatteriet holdes ikke, selvom en elbil lader fra nettet.";
    if (rt.status === "no_prices") return "Ingen priser fra EnergiDataService – husbatteriet holdes ikke, selvom en elbil lader fra nettet.";
    if (rt.status === "ev_hold" && cmds.hold === false) return "En elbil lader fra nettet, men der er ingen hold-kommando – husbatteriet holdes ikke. Udfyld 'Kommandoer: hold batteriet'.";
    return base;
  }

  /** Shorter wording for the badge in the Status card; the full text stays in the description. */
  static STATUS_BADGE_SHORT = { battery_first: "Venter" };

  _renderEvStatusRow() {
    const cars = this._cars;
    if (!cars || !cars.length) {
      return `<div class="status-row"><ha-icon icon="mdi:car-electric"></ha-icon><div class="t"><div class="n">Elbiler</div><div class="d">Ingen biler tilføjet – se fanen Elbiler</div></div><span class="badge neutral">Ikke sat op</span></div>`;
    }
    const K = ElectricityOptimizerPanel;
    const charging = cars.filter((c) => c.runtime && c.runtime.charging).length;
    const desc = cars
      .map((c) => {
        const v = this._carSoc(c);
        const [text] = K.STATUS_TEXT[(c.runtime || {}).status] || ["–"];
        const detail = c.runtime ? this._carStatusDetail(c, c.runtime) : "";
        return esc(`${c.name}: ${v !== null ? fmtNum(v, 0) + " %" : "–"} – ${text}`) + (detail ? `<br><span class="reason">${esc(detail)}</span>` : "");
      })
      .join("<br>");
    // badge: how many charge, else the most relevant waiting/blocking status, else done
    let badge = `<span class="badge low">Klar</span>`;
    if (charging) badge = `<span class="badge low">${charging} lader</span>`;
    else {
      const active = cars.find((c) => c.runtime && c.runtime.status && !["done", "disabled"].includes(c.runtime.status)) || cars.find((c) => c.runtime && c.runtime.status);
      if (active) {
        const [text, cls] = K.STATUS_TEXT[active.runtime.status] || ["–", "neutral"];
        badge = `<span class="badge ${cls === "mid" ? "wait" : cls}">${esc(K.STATUS_BADGE_SHORT[active.runtime.status] || text)}</span>`;
      }
    }
    // one row for all cars: the history of the car that charges (else the first), its charge power or its SoC
    const shown = cars.find((c) => c.runtime && c.runtime.charging) || cars[0];
    return `<div class="status-row"${this._more(shown.power_entity) || this._more(shown.soc_entity)}><ha-icon icon="mdi:car-electric"></ha-icon><div class="t"><div class="n">Elbiler</div><div class="d">${desc}</div></div>${badge}</div>`;
  }

  _renderEv() {
    if (this._editing) return this._renderCarForm(this._editing);
    const cars = this._cars;
    let body;
    if (cars === null) {
      body = `<div class="card"><div class="empty"><ha-icon icon="mdi:timer-sand"></ha-icon>Henter biler…</div></div>`;
    } else if (!cars.length) {
      body = `<div class="card"><div class="empty"><ha-icon icon="mdi:car-electric-outline"></ha-icon>
        <div>Ingen elbiler er tilføjet endnu.</div>
        <div style="margin-top:12px"><button class="btn primary" data-action="add-car">Tilføj bil</button></div></div></div>`;
    } else {
      body = `<div class="car-grid">${cars.map((c, i) => this._renderCarCard(c, i, cars.length)).join("")}</div>`;
    }
    return `
      ${this._settingsButton(
        `<div class="hint">Bilerne lades i de billigste tidsrum inden deadline. Kommandoer sendes til de valgte start/stop-entiteter.</div>
        ${cars && cars.length ? '<button class="btn primary" data-action="add-car"><ha-icon icon="mdi:plus" style="--mdc-icon-size:18px"></ha-icon> Tilføj bil</button>' : ""}`
      )}
      ${this._withRules(`${this._carsError ? `<div class="err">${esc(this._carsError)}</div>` : ""}${body}`)}`;
  }

  _renderCarCard(car, index = 0, total = 1) {
    const rt = car.runtime || {};
    const [statusText, statusCls] = ElectricityOptimizerPanel.STATUS_TEXT[rt.status] || ["Ukendt", "neutral"];
    const soc = this._carSoc(car);
    const plan = rt.plan || null;
    const now = new Date();
    const dayLabel = (d) => (d.getDate() === now.getDate() ? "i dag" : "i morgen");
    const meta = [];
    if (plan) {
      if (plan.need_kwh > 0) meta.push(`Mangler ${fmtNum(plan.need_kwh, 1)} kWh · ca. ${fmtNum(plan.need_hours, 1)} t ved ${fmtNum(car.max_amps, 0)} A (${fmtNum(car.charge_power_kw, 1)} kW)`);
      if (plan.deadline) {
        const dl = new Date(plan.deadline);
        const dayName = (dl.getTime() - now.getTime()) > 36 * 3600000 ? DAY_NAMES[(dl.getDay() + 6) % 7].toLowerCase() : dayLabel(dl);
        meta.push(`Klar senest ${dayName} kl. ${fmtTime(dl)} til ${plan.target_soc} %${plan.enough_time ? "" : " – ikke nok tid, lader hele vejen"}`);
      } else {
        meta.push("Ingen aktiv dag i ugeplanen – lader kun fra sol, prisgrænse eller Lad nu");
      }
      if (rt.charging && rt.status !== "no_power") meta.push("Lader lige nu");
      else if (plan.next_start) {
        const ns = new Date(plan.next_start);
        meta.push(`Næste planlagte ladning ${dayLabel(ns)} kl. ${fmtTime(ns)}`);
      }
    }
    if (rt.plugged === false) meta.push("Bilen er ikke tilsluttet");
    if (rt.source_today) meta.push(`Kilde i dag: ${ElectricityOptimizerPanel.SOURCE_TEXT[rt.source_today] || rt.source_today}`);
    const liveW = car.power_entity ? (() => { const p = this._numState(car.power_entity); const kw = ElectricityOptimizerPanel._toKw(p.value, p.unit); return kw === null ? null : kw * 1000; })() : null;
    if (rt.charging) {
      const parts = [];
      if (rt.amps) parts.push(`${rt.amps} A`);
      if (liveW !== null) parts.push(`${fmtNum(liveW, 0)} W`);
      if (rt.status === "no_power") meta.push(`Start er sendt${rt.amps ? ` og ${rt.amps} A er sat` : ""}, men bilen trækker ${fmtNum(liveW || 0, 0)} W – start gensendes hvert 5. minut`);
      else meta.push(`${rt.mode === "solar" ? "Lader fra sol" : "Lader"}${parts.length ? " med " + parts.join(" · ") : ""}`);
    } else if (liveW !== null && liveW > 50) {
      meta.push(`Bilen trækker ${fmtNum(liveW, 0)} W`);
    }
    if (rt.charging && rt.battery_assist_w) meta.push(`Husbatteriet må hjælpe med op til ${fmtNum(rt.battery_assist_w, 0)} W, til det er under ${this._rules ? this._rules.solar_priority_over : "–"} %`);
    if (rt.status === "solar_wait" && rt.surplus_w !== undefined) meta.push(`Sol-overskud lige nu ${fmtNum(rt.surplus_w, 0)} W – kræver ${car.min_amps * 230 * car.phases} W${rt.battery_discharge_w ? ` (husbatteriet aflader ${fmtNum(rt.battery_discharge_w, 0)} W, som er trukket fra)` : ""}`);
    if (rt.status === "solar_low" && rt.solar_w !== undefined && this._rules) meta.push(`Solproduktion ${fmtNum(rt.solar_w, 0)} W – kræver ${fmtNum(this._rules.solar_min_w, 0)} W i ${this._rules.solar_min_minutes} min`);
    if (rt.status === "battery_first" && this._rules) meta.push(this._rules.solar_priority === "battery" ? `Husbatteriet har forrang op til ${this._rules.solar_priority_over} %${this._rules.ev_buffer_soc ? ` (bilen venter under ${this._rules.ev_buffer_soc} %)` : ""}` : `Bilen er over ${this._rules.solar_priority_over} % – husbatteriet har forrang`);
    if (rt.status === "solar_min" && this._rules) meta.push(`Husbatteriet har forrang op til ${this._rules.solar_priority_over} % – bilen kører med min. ladestrøm`);
    if (rt.last_action) {
      const la = rt.last_action;
      const actionText = { start: "start", stop: "stop", set_amps: "sæt ladestrøm" }[la.action] || la.action;
      meta.push(`Sidste kommando: ${actionText} kl. ${fmtTime(new Date(la.at))}${la.ok ? " (sendt)" : ` – fejlede: ${la.error || ""}`}`);
    }
    const targetSoc = Number(plan && plan.target_soc ? plan.target_soc : car.target_soc) || 0;
    return `
      <div class="card" data-car="${car.id}">
        <h2 class="car-head"><ha-icon icon="mdi:car-electric"></ha-icon>${esc(car.name)} <span class="hint" style="font-weight:400">#${index + 1}</span>${I("Nummeret er bilens prioritet: ved sol-overskud og ved hovedsikringen får bil #1 strøm først. Flyt rækkefølgen med pilene nederst på kortet. Mærkatet viser bilens status lige nu.")} <span class="badge ${statusCls}" style="margin-left:auto">${statusText}</span><button class="btn ${car.charge_now ? "active" : ""}" data-action="charge-now" title="Starter opladning med det samme uanset plan, mål-SoC og Smart opladning. Kører til bilen er fuld, tages ud af laderen, eller du trykker Stop.">${car.charge_now ? "Stop 'Lad nu'" : "Lad nu"}</button></h2>
        <div class="car-live">
          <div${this._more(car.soc_entity)}>
            <div class="label"><ha-icon icon="mdi:battery-medium"></ha-icon>Batteri${I("Bilens ladestand: rød under 20 %, orange under 40 %, ellers grøn. Den stiplede streg er dagens mål-SoC, og lynet viser, at bilen lader lige nu.")}</div>
            ${this._renderBigBattery({
              soc,
              color: ElectricityOptimizerPanel._carSocColor(soc),
              marker: targetSoc > 0 && targetSoc < 100 ? targetSoc : null,
              sub: `mål ${targetSoc} %`,
              aria: car.name,
              charging: !!rt.charging,
            })}
          </div>
          <div${this._more(car.power_entity)}>
            <div class="label"><ha-icon icon="mdi:ev-station"></ha-icon>Ladeeffekt${I("Bilens faktiske ladeeffekt lige nu fra ladeeffekt-sensoren (vælges under Indstillinger). Skalaen går til maks. ladestrøm × 230 V × antal faser.")}</div>
            ${this._renderCarPowerGauge(car, liveW)}
          </div>
          ${this._renderCarEfficiency(car)}
        </div>
        <div class="car-meta">${meta.map((m) => `<div>${esc(m)}</div>`).join("")}</div>
        ${plan ? this._renderPlanStrip(plan, rt.recent) : ""}
        <label class="switch"><input type="checkbox" data-field="enabled" ${car.enabled ? "checked" : ""}><span class="slider"></span>Smart opladning${I("Til: Electricity Optimizer starter og stopper bilens opladning efter ugeplan og regler. Fra: der sendes ingen kommandoer til bilen, bortset fra når du trykker Lad nu.")}</label>
        <div class="controls" style="margin-top:0">
          <label class="field" style="flex:1 1 130px"><span class="fl">Navn${I("Vises på kortet, i statuslinjen og i prisdiagrammets forklaring.")}</span><input type="text" data-field="name" value="${esc(car.name)}"></label>
          <label class="field"><span class="fl">Batterikapacitet (kWh)${I("Bilens batteristørrelse. Bruges til at beregne, hvor mange kWh og timer der skal lades for at nå mål-SoC.")}</span><input type="number" step="0.1" min="1" data-field="capacity_kwh" value="${car.capacity_kwh}"></label>
          <label class="field"><span class="fl">Faser${I("Antal faser laderen bruger. Effekt = ladestrøm × 230 V × faser.")}</span><select data-field="phases">${[1, 2, 3].map((n) => `<option value="${n}" ${Number(car.phases || 3) === n ? "selected" : ""}>${n} fase${n > 1 ? "r" : ""}</option>`).join("")}</select></label>
          <label class="field"><span class="fl">Prisgrænse (kr/kWh)${I("Bilen lader altid, når prisen lige nu er under denne grænse, uanset planen. Tom = ingen prisgrænse.")}</span><input type="number" step="0.01" data-field="price_limit" value="${car.price_limit === null || car.price_limit === undefined ? "" : car.price_limit}" placeholder="fra"></label>
          <label class="field"><span class="fl">Min. ladestrøm (A)${I("Laveste strøm laderen må sættes til (må ikke være højere end maks.). Ved solopladning startes først, når overskuddet rækker til denne strøm.")}</span><input type="number" min="1" max="64" step="1" data-field="min_amps" value="${car.min_amps}"></label>
          <label class="field"><span class="fl">Maks. ladestrøm (A)${I("Højeste strøm laderen må sættes til. Planen regner med maks. ladestrøm × 230 V × antal faser.")}</span><input type="number" min="1" max="64" step="1" data-field="max_amps" value="${car.max_amps}"></label>
          <label class="toggle"><input type="checkbox" data-field="contiguous" ${car.contiguous ? "checked" : ""}> Sammenhængende opladning${I("Til: netopladningen lægges i én sammenhængende blok af timer – den billigste blok, der er lang nok til at nå mål-SoC inden deadline – så laderen kun startes én gang. Fra: bilen lader i de billigste enkelttimer, også når de ligger spredt. Er der ingen sammenhængende blok, der er lang nok inden deadline, bruges de billigste enkelttimer alligevel. Gælder ikke solopladning og prisgrænsen.")}</label>
        </div>
        ${this._renderSchedule(car)}
        ${total > 1 ? `<div class="row" style="margin-top:12px"><span class="hint">Prioritet</span><span class="seg" style="margin-left:auto"><button class="btn" data-action="move-up" ${index === 0 ? "disabled" : ""} title="Højere prioritet">▲</button><button class="btn" data-action="move-down" ${index === total - 1 ? "disabled" : ""} title="Lavere prioritet">▼</button></span></div>` : ""}
      </div>`;
  }

  /** "Effektivitet" on the car's card, after Batteri and Ladeeffekt: charger energy against the rise in SoC. */
  _renderCarEfficiency(car) {
    const rt = car.runtime || {};
    const e = rt.efficiency || null;
    const need = e ? e.min_kwh : 10;
    let value = "–";
    const subs = [];
    if (!car.power_entity || !e || !e.measurable) {
      subs.push("Kræver en ladeeffekt-sensor (vælges under bilens indstillinger)");
    } else if (e.charge === null) {
      subs.push(`Opladning: måler – ${fmtNum(e.in_kwh, 1)} af ${fmtNum(need, 0)} kWh`);
    } else {
      value = `${fmtNum(e.charge * 100, 0)}<small>%</small>`;
      subs.push(`Opladning ${fmtNum(e.charge * 100, 0)} % (${fmtNum(Math.max(0, 1 - e.charge) * 100, 0)} % tab)`);
      subs.push(`${fmtNum(e.in_kwh, 1)} kWh fra laderen → ${fmtNum(e.stored_kwh, 1)} kWh i batteriet`);
    }
    subs.push(ElectricityOptimizerPanel._avgPriceText(rt.cost));
    const since = e && e.since ? ` Målt siden ${new Date(e.since).toLocaleDateString("da-DK")}.` : "";
    return `<div class="car-eff">
          <div class="label"><ha-icon icon="mdi:battery-heart-variant"></ha-icon>Effektivitet${I(
            `Hvor meget af den strøm, laderen leverer, der ender i bilens batteri. Resten er tab i laderen, kablet og bilens egen lader. Måles som energien fra ladeeffekt-sensoren holdt op mod stigningen i ladestand × batterikapaciteten, så kapaciteten skal passe. Bilens ladestand flytter sig i hele procent, så tallet vises først efter ${fmtNum(need, 0)} kWh og bliver mere præcist med tiden. Opladning andre steder end hjemme tælles ikke med. Gns. pris er gennemsnitsprisen for den strøm, der står på bilens batteri.${since}`
          )}</div>
          <div class="value">${value}</div>
          ${subs.map((t) => `<div class="sub">${esc(t)}</div>`).join("")}
          <div class="row" style="margin-top:8px;gap:6px;justify-content:center">
            <button class="btn small" data-action="reset-efficiency" data-value="efficiency" title="Start målingen af effektivitet forfra">Nulstil måling</button>
            <button class="btn small" data-action="reset-efficiency" data-value="cost" title="Glem gennemsnitsprisen; den beregnes igen ved næste opladning">Nulstil pris</button>
          </div>
        </div>`;
  }

  _renderSchedule(car) {
    const sched = Array.isArray(car.schedule) && car.schedule.length === 7 ? car.schedule : DAY_NAMES.map(() => ({ enabled: true, source: car.source, ready_by: car.ready_by, target_soc: car.target_soc }));
    const today = (new Date().getDay() + 6) % 7;
    const sourceSel = (value) => `<select data-sched="source">${Object.entries(ElectricityOptimizerPanel.SOURCE_TEXT).map(([v, l]) => `<option value="${v}" ${(value || car.source) === v ? "selected" : ""}>${l}</option>`).join("")}</select>`;
    const row = (label, cls, day, e) => `
      <tr class="${cls}${e.enabled || cls === "all" ? "" : " off"}" data-day="${day}">
        <td>${label}</td>
        <td><input type="checkbox" data-sched="enabled" ${e.enabled ? "checked" : ""} title="Skal bilen være klar denne dag?"></td>
        <td>${sourceSel(e.source)}</td>
        <td>${timeInput('data-sched="ready_by"', e.ready_by)}</td>
        <td><input type="number" min="1" max="100" step="1" data-sched="target_soc" value="${e.target_soc}"></td>
      </tr>`;
    const open = this._schedOpen.has(car.id);
    return `
      <div class="sched-wrap${open ? "" : " collapsed"}">
        <h3>Ugeplan<button type="button" class="sched-toggle" data-action="toggle-sched" aria-expanded="${open}" title="${open ? "Vis kun Alle dage og i dag" : "Vis alle ugens dage"}">${open ? "Skjul ugen" : "Vis hele ugen"}<ha-icon icon="mdi:chevron-${open ? "up" : "down"}"></ha-icon></button></h3>
        <table class="sched">
          <thead><tr><th>Dag${I("Rækken Alle dage sætter samme værdi på alle ugedage. Dagens række er fremhævet.")}</th><th>Til${I("Skal bilen lades den dag. Fra = ingen kommandoer den dag.")}</th><th>Kilde${I("Kun sol: lader kun på sol-overskud. Sol + billige timer: sol om dagen og de billigste timer inden deadline. Kun billige timer: kun netopladning i de billigste timer.")}</th><th>Klar senest${I("Tidspunkt hvor mål-SoC skal være nået. Planen vælger de billigste timer inden da. Ligger tidspunktet før nu, gælder næste dag.")}</th><th>Mål-SoC %${I("Ladestand bilen skal nå inden tidspunktet. Er bilen allerede over, sker der ingen opladning.")}</th></tr></thead>
          <tbody>
            ${row("Alle dage", "all", "all", { enabled: sched.every((e) => e.enabled), source: sched[0].source, ready_by: sched[0].ready_by, target_soc: sched[0].target_soc })}
            ${sched.map((e, i) => row(DAY_NAMES[i], i === today ? "today" : "", i, e)).join("")}
          </tbody>
        </table>
        ${open ? '<div class="hint">Slå en dag fra, hvis bilen ikke skal være klar den morgen – så planlægges der frem mod næste aktive dag. Kilde: "Kun sol" lader kun på overskud den dag, "Kun billige timer" bruger kun planen, "Sol + billige timer" begge. "Alle dage" sætter alle syv.</div>' : ""}
      </div>`;
  }

  _readScheduleFromCard(card) {
    const rows = [...card.querySelectorAll("table.sched tbody tr[data-day]")].filter((r) => r.dataset.day !== "all");
    return rows.map((r) => ({
      enabled: r.querySelector('[data-sched="enabled"]').checked,
      source: r.querySelector('[data-sched="source"]').value,
      ready_by: normalizeTime(r.querySelector('[data-sched="ready_by"]').value) || "07:00",
      target_soc: Number(r.querySelector('[data-sched="target_soc"]').value) || 80,
    }));
  }

  /* Shared plan strip used by cars and the battery: same height, hour ticks every 6 h, day boundary
     markers, current slot outlined, estimated (unknown price) slots dimmed. */
  /**
   * The charging heatmap: 24 cells of one hour each - the hour that has passed, the current hour
   * (outlined) and the 22 hours after it.
   * `slots` is the plan (price slots from now on, an hour or a quarter each) and `recent` what the
   * backend remembers of the slots that have passed. A cell takes the highest ranked slot inside
   * its hour, so an hour with one planned quarter shows as planned.
   */
  _renderStrip(slots, recent, classOf, rank, labelOf) {
    const HOUR = 3600000;
    const nowMs = Date.now();
    const thisHour = new Date(nowMs);
    thisHour.setMinutes(0, 0, 0);
    const t0 = thisHour.getTime() - HOUR;
    // the plan wins over what is remembered for the same slot
    const byStart = new Map();
    for (const s of recent || []) byStart.set(new Date(s.start).getTime(), { ...s, past: true });
    for (const s of slots || []) byStart.set(new Date(s.start).getTime(), s);
    const all = [...byStart.entries()].map(([a, s]) => ({ a, b: new Date(s.end).getTime(), s })).filter((m) => m.b > t0 && m.a < t0 + 24 * HOUR);
    if (!all.length) return "";
    const W = 600, H = 44, barH = 20, textY = H - 4, cw = W / 24;
    const rects = [];
    const marks = [];
    for (let i = 0; i < 24; i++) {
      const a = t0 + i * HOUR, b = a + HOUR;
      const d = new Date(a);
      const past = i === 0;
      const members = all.filter((m) => m.a < b && m.b > a).map((m) => m.s);
      let cls = "none";
      let text = "Ingen data";
      if (members.length) {
        const best = members.reduce((p, s) => (rank(s) > rank(p) ? s : p));
        const est = members.every((s) => s.estimated);
        const price = members.reduce((sum, s) => sum + Number(s.price), 0) / members.length;
        cls = `${classOf(best)}${est ? " est" : ""}`;
        text = `${fmtNum(price)}${est ? " (estimat)" : ""} · ${labelOf(best, past)}`;
      }
      const span = `${pad2(d.getHours())}:00–${pad2(new Date(b).getHours())}:00`;
      rects.push(`<rect class="slot ${cls}${past ? " past" : ""}${i === 1 ? " now" : ""}" x="${(i * cw + 0.75).toFixed(1)}" y="${i === 1 ? 0.75 : 0}" width="${(cw - 1.5).toFixed(1)}" height="${i === 1 ? barH - 1.5 : barH}" rx="2"><title>${esc(`${past ? "Forgangen time " : i === 1 ? "Nu " : ""}${span} · ${text}`)}</title></rect>`);
      if (i > 0 && d.getHours() === 0) {
        const xx = (i * cw).toFixed(1);
        marks.push(`<line class="strip-day" x1="${xx}" x2="${xx}" y1="0" y2="${barH + 4}"/>`);
        marks.push(`<text class="tick" x="${(i * cw + 3).toFixed(1)}" y="${textY}">${DAY_SHORT[(d.getDay() + 6) % 7]}</text>`);
      } else if (d.getHours() % 3 === 0) {
        marks.push(`<text class="tick" x="${(i * cw + 0.75).toFixed(1)}" y="${textY}">${pad2(d.getHours())}</text>`);
      }
    }
    return `<svg class="plan-strip" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Opladning time for time: den forgangne time og de næste 23 timer">${rects.join("")}${marks.join("")}</svg>`;
  }

  _renderPlanStrip(plan, recent) {
    const strip = this._renderStrip(
      plan.plan || [],
      recent,
      (s) => (s.chosen ? "chosen" : ""),
      (s) => (s.chosen ? 1 : 0),
      (s, past) => (past ? (s.chosen ? "Ladede" : "Ladede ikke") : s.chosen ? "Planlagt ladning" : "Ingen ladning")
    );
    if (!strip) return "";
    return `${strip}
      <div class="legend"><span class="l-normal">Ingen ladning</span><span class="l-charge">Planlagt ladning</span><span class="l-est">Estimat (pris ukendt)</span><span style="margin-left:auto">1 time tilbage · 23 timer frem</span></div>`;
  }

  static CAR_ERRORS = {
    name_required: "Navn mangler.",
    soc_required: "Vælg en SoC-sensor.",
    start_stop_required: "Vælg både start- og stop-entitet.",
    capacity_power_positive: "Kapacitet og ladestrøm skal være større end 0.",
    min_amps_above_max: "Min. ladestrøm må ikke være højere end maks. ladestrøm.",
    current_entity_number: "Strømgrænse-entiteten skal være en number- eller input_number-entitet.",
    ready_by_invalid: "Ugyldigt klokkeslæt.",
  };

  static BATTERY_ERRORS = {
    soc_required: "Vælg en SoC-sensor.",
    capacity_power_positive: "Kapacitet og effekter skal være større end 0.",
    charge_start_stop_both: "Angiv både start og stop for 'Lad fra nettet' (eller ingen af dem).",
    hold_start_stop_both: "Angiv både start og stop for 'Hold' (eller ingen af dem).",
  };

  /** One entity field with the search-as-you-type picker. */
  _pickerField(label, tip, name, domains, value, placeholder = "sensor.…") {
    return `<label class="field"><span class="fl">${label}${I(tip)}</span><div class="picker"><input name="${name}" data-domains="${domains}" value="${esc(value === undefined || value === null ? "" : value)}" placeholder="${esc(placeholder)}" autocomplete="off"><div class="picker-list" hidden></div></div></label>`;
  }

  /** The car's own sensors. Shown in the settings dialog, and in the form only while a new car is added. */
  _carSensorFields(car) {
    return (
      this._pickerField("SoC-sensor (%)", "Sensor med bilens ladestand i procent, typisk fra bilens egen integration. Uden den kan der ikke planlægges.", "soc_entity", "sensor", car.soc_entity) +
      this._pickerField("Tilsluttet-sensor (valgfri)", "Sensor fra laderen eller bilen, som viser om bilen sidder i laderen. Er bilen ikke tilsluttet, sendes der ingen start-kommando. Kan være en binary_sensor (tændt = tilsluttet) eller en status-sensor med tekst, fx disconnected / awaiting_start / charging. Uden den antages bilen altid tilsluttet.", "plugged_entity", "binary_sensor,sensor", car.plugged_entity, "binary_sensor.… / sensor.…") +
      `<label class="field"><span class="fl">Værdier for ikke tilsluttet (valgfri)${I("Kun nødvendigt, hvis din sensor bruger andre ord end de kendte. Skriv de værdier fra tilsluttet-sensoren, som betyder at bilen IKKE er tilsluttet, adskilt af komma. Tomt felt: off, disconnected, unplugged, not_connected, available m.fl. regnes som ikke tilsluttet.")}</span><input name="unplugged_states" value="${esc(car.unplugged_states || "")}" placeholder="fx disconnected, unknown" autocomplete="off"></label>` +
      this._pickerField("Ladeeffekt-sensor (W, valgfri)", "Bilens eller laderens faktiske effekt. Vises live og bruges i sol-regnestykket, så bilens eget træk ikke tæller som husforbrug.", "power_entity", "sensor", car.power_entity, "sensor.… bilens/laderens effekt")
    );
  }

  /** The charger's entities: start/stop commands and the current limit. */
  _carChargerFields(car) {
    const v = (k) => esc(car[k] === undefined || car[k] === null ? "" : car[k]);
    return (
      this._cmdFields("Start opladning", "start_entity", "start_value", v) +
      this._pickerField("Laderens strøm-entitet (valgfri)", "number-entitet på laderen, som ladestrømmen i ampere sendes til. Ved solopladning sendes den først efter det interval, der er valgt under Regler, og justeres derefter løbende efter overskuddet. Uden den lades altid med maks. ladestrøm.", "current_entity", "number,input_number", car.current_entity, "number.… fx laderens 'charger current limit'") +
      this._cmdFields("Stop opladning", "stop_entity", "stop_value", v)
    );
  }

  _renderCarForm(car) {
    const v = (k, d = "") => esc(car[k] === undefined || car[k] === null ? d : car[k]);
    const isNew = !car.id;
    const errText = ElectricityOptimizerPanel.CAR_ERRORS;
    return `
      <div class="card">
        <h2><ha-icon icon="mdi:car-electric"></ha-icon>${isNew ? "Tilføj bil" : `Rediger ${esc(car.name)}`}</h2>
        <form class="car-form" data-id="${v("id")}">
          <div class="form-section">Bil</div>
          <div class="form-grid">
            <label class="field"><span class="fl">Navn${I("Vises på kortet, i statuslinjen og i prisdiagrammets forklaring.")}</span><input name="name" value="${v("name")}" placeholder="fx Tesla" required></label>
            <label class="field"><span class="fl">Batterikapacitet (kWh)${I("Bilens batteristørrelse. Bruges til at beregne, hvor mange kWh og timer der skal lades for at nå mål-SoC.")}</span><input name="capacity_kwh" type="number" step="0.1" min="1" value="${v("capacity_kwh", 60)}"></label>
            ${isNew ? this._carSensorFields(car) : ""}
          </div>
          <div class="form-section">Lader</div>
          <div class="form-grid">
            ${isNew ? this._carChargerFields(car) : ""}
            <label class="field"><span class="fl">Faser${I("Antal faser laderen bruger. Effekt = ladestrøm × 230 V × faser.")}</span><select name="phases">${[1, 2, 3].map((n) => `<option value="${n}" ${Number(car.phases || 3) === n ? "selected" : ""}>${n} fase${n > 1 ? "r" : ""}</option>`).join("")}</select></label>
            <label class="field"><span class="fl">Min. ladestrøm (A)${I("Laveste strøm laderen må sættes til (må ikke være højere end maks.). Ved solopladning startes først, når overskuddet rækker til denne strøm.")}</span><input name="min_amps" type="number" step="1" min="1" max="64" value="${v("min_amps", 6)}"></label>
            <label class="field"><span class="fl">Maks. ladestrøm (A)${I("Højeste strøm laderen må sættes til. Planen regner med maks. ladestrøm × 230 V × antal faser.")}</span><input name="max_amps" type="number" step="1" min="1" max="64" value="${v("max_amps", 16)}"></label>
          </div>
          <div class="form-section">Plan</div>
          <div class="form-grid">
            <label class="field"><span class="fl">Kilde (alle dage)${I("Startværdi for alle ugedage; kan ændres pr. dag bagefter. Kun sol: kun sol-overskud. Sol + billige timer: sol om dagen og billigste timer inden deadline. Kun billige timer: kun netopladning.")}</span><select name="source">${Object.entries(ElectricityOptimizerPanel.SOURCE_TEXT).map(([val, l]) => `<option value="${val}" ${(car.source || "solar_plan") === val ? "selected" : ""}>${l}</option>`).join("")}</select></label>
            ${isNew ? `<label class="field"><span class="fl">Klar senest (alle dage)${I("Startværdi for alle ugedage. Kan ændres pr. dag i ugeplanen bagefter.")}</span>${timeInput('name="ready_by"', car.ready_by || "07:00")}</label>
            <label class="field"><span class="fl">Mål-SoC % (alle dage)${I("Startværdi for alle ugedage. Kan ændres pr. dag i ugeplanen bagefter.")}</span><input name="target_soc" type="number" min="1" max="100" value="${v("target_soc", 80)}"></label>` : ""}
          </div>
          <div class="hint" style="margin-top:10px">${ElectricityOptimizerPanel.CMD_HINT} Maks. ladestrøm × 230 V × faser er effekten, planen regner med. Ved solopladning justeres strømgrænse-entiteten løbende mellem min. og maks. efter overskuddet; uden strømgrænse-entitet startes solopladning kun, når overskuddet dækker maks. ladestrøm. Ladeeffekt-sensoren bruges til at vise og regne med bilens faktiske forbrug.</div>
          ${this._formError ? `<div class="err">${esc(errText[this._formError] || this._formError)}</div>` : ""}
          <div class="row" style="margin-top:14px">
            <button class="btn primary" type="submit" data-action="save-car">Gem</button>
            <button class="btn" type="button" data-action="cancel-car">Annuller</button>
          </div>
        </form>
      </div>`;
  }

  /* ---------- settings dialog (entities for the solar, EV and battery tabs) ---------- */

  /** The page's top row: optional content to the left, the Indstillinger button to the far right. */
  _settingsButton(extra = "") {
    return `<div class="page-actions">${extra}<button class="btn settings-btn" data-saction="open"><ha-icon icon="mdi:cog"></ha-icon>Indstillinger</button></div>`;
  }

  _settingsSolarForms() {
    const c = this._config;
    const r = this._rules;
    const solar = `<form data-sform="solar">
      <h3 class="set-title"><ha-icon icon="mdi:solar-power-variant"></ha-icon>Solceller</h3>
      <div class="form-grid">
        ${this._pickerField("Produktion lige nu (W/kW)", "Sensor med solcellernes effekt lige nu. Bruges til sol-overskud, gauges og effektkurven.", "solar_power_entity", "sensor", c.solar_power_entity, "sensor.… (valgfri)")}
        ${this._pickerField("Produceret i dag (kWh)", "Energi-sensor med dagens produktion (nulstilles dagligt).", "solar_energy_today_entity", "sensor", c.solar_energy_today_entity, "sensor.… (valgfri)")}
        ${this._pickerField("Produceret denne måned (kWh)", "Energi-sensor med månedens produktion, fx en månedlig utility meter.", "solar_energy_month_entity", "sensor", c.solar_energy_month_entity, "sensor.… (valgfri)")}
        ${this._pickerField("Prognose i dag (kWh)", "Forventet produktion i dag, fx fra Solcast eller Forecast.Solar. Bruges til husbatteriets regel om kun at lade fra nettet, når prognosen er lav.", "solar_forecast_today_entity", "sensor", c.solar_forecast_today_entity, "sensor.… (valgfri)")}
        ${this._pickerField("Prognose i morgen (kWh)", "Forventet produktion i morgen, fx fra Solcast eller Forecast.Solar.", "solar_forecast_tomorrow_entity", "sensor", c.solar_forecast_tomorrow_entity, "sensor.… (valgfri)")}
        <label class="field"><span class="fl">Installeret effekt (kWp)${I("Anlæggets installerede effekt. Bruges til udnyttelses-procenten og skalaen på solcelle-gaugen.")}</span><input name="solar_peak_kw" type="number" step="0.1" min="0" max="1000" value="${esc(typeof c.solar_peak_kw === "number" ? c.solar_peak_kw : "")}" placeholder="fx 6,5 (valgfri)"></label>
      </div>
      <div class="err" hidden></div>
    </form>`;
    if (!r) return solar;
    return `${solar}<form data-sform="rules">
      <h3 class="set-title"><ha-icon icon="mdi:transmission-tower"></ha-icon>Elnet</h3>
      <div class="form-grid">
        ${this._pickerField("Importeret i dag (kWh)", "Energi-sensor med den strøm, der er købt fra nettet i dag (nulstilles dagligt). Vises på Anlæg-kortet.", "grid_import_energy_entity", "sensor", r.grid_import_energy_entity, "sensor.… (valgfri)")}
        ${this._pickerField("Eksporteret i dag (kWh)", "Energi-sensor med den strøm, der er solgt til nettet i dag (nulstilles dagligt). Vises på Anlæg-kortet.", "grid_export_energy_entity", "sensor", r.grid_export_energy_entity, "sensor.… (valgfri)")}
        ${this._pickerField("Importeret denne måned (kWh)", "Energi-sensor med den strøm, der er købt fra nettet denne måned (fx en månedlig utility meter). Vises på Anlæg-kortet.", "grid_import_energy_month_entity", "sensor", r.grid_import_energy_month_entity, "sensor.… (valgfri)")}
        ${this._pickerField("Eksporteret denne måned (kWh)", "Energi-sensor med den strøm, der er solgt til nettet denne måned (fx en månedlig utility meter). Vises på Anlæg-kortet.", "grid_export_energy_month_entity", "sensor", r.grid_export_energy_month_entity, "sensor.… (valgfri)")}
        <label class="field"><span class="fl">Værdi af egen solstrøm (kr/kWh)${I("Hvad en kWh fra dine egne solceller tæller som, når gennemsnitsprisen for strømmen på husbatteriet og i bilerne beregnes. 0 = solstrøm er gratis. Skriv fx din salgspris, hvis du vil regne med det, du kunne have fået ved at sælge strømmen i stedet.")}</span><input name="solar_value_per_kwh" type="number" step="0.01" value="${esc(r.solar_value_per_kwh === null || r.solar_value_per_kwh === undefined ? 0 : r.solar_value_per_kwh)}"></label>
        ${this._pickerField("Salgspris (valgfri)", "Sensor med det, du får for en solgt kWh, i kr/kWh – fx en ekstra EnergiDataService-sensor uden afgifter og tariffer, eller en sensor med din aftalte salgspris. Bruges til Elnet – købt og solgt på Forsiden.", "export_price_entity", "sensor", r.export_price_entity, "sensor.… (valgfri)")}
        <label class="field"><span class="fl">Fast salgspris (kr/kWh)${I("Bruges, når der ikke er valgt en salgspris-sensor. Tom = solgt strøm vises kun i kWh.")}</span><input name="export_price_fixed" type="number" step="0.01" value="${esc(r.export_price_fixed === null || r.export_price_fixed === undefined ? "" : r.export_price_fixed)}" placeholder="fx 0,60"></label>
        ${this._pickerField("Eksport tilladt (tænd/sluk)", "Entitet, der er tændt, når strøm må sendes til elnettet, fx inverterens 'feed-in'-kontakt eller en input_boolean. Status-kortet på Forsiden viser så 'Eksport aktiveret' eller 'Eksport deaktiveret' ved Elnet.", "grid_export_enabled_entity", "switch,binary_sensor,input_boolean,sensor", r.grid_export_enabled_entity, "switch.… (valgfri)")}
      </div>
      <div class="err" hidden></div>
    </form>`;
  }

  _settingsEvForms() {
    const r = this._rules;
    const cars = this._cars || [];
    const carForms = cars.length
      ? cars
          .map(
            (car) => `<form data-sform="car" data-id="${esc(car.id)}">
      <h3 class="set-title"><ha-icon icon="mdi:car-electric"></ha-icon>${esc(car.name)}<button class="btn danger" type="button" style="margin-left:auto" data-saction="delete-car">Slet bil</button></h3>
      <div class="form-grid">
        ${this._carSensorFields(car)}
        ${this._carChargerFields(car)}
      </div>
      <div class="err" hidden></div>
    </form>`
          )
          .join("")
      : `<div class="hint" style="margin-top:16px">Ingen elbiler er tilføjet endnu. Tilføj en bil på Elbiler-fanen, så kan dens sensorer og kommandoer ændres her.</div>`;
    if (!r) return carForms;
    const opt = (key, val, label) => `<option value="${val}" ${r[key] === val ? "selected" : ""}>${label}</option>`;
    return `${carForms}<form data-sform="rules">
      <h3 class="set-title"><ha-icon icon="mdi:transmission-tower"></ha-icon>Sol-overskud</h3>
      <div class="hint">Bruges til at beregne sol-overskud til elbilerne, når husbatteriet ikke har sine egne net- og husforbrugs-sensorer.</div>
      <div class="form-grid">
        ${this._pickerField("Net import/eksport (W)", "Sensor med effekt til og fra nettet. Bruges til at beregne sol-overskud til elbiler, når husbatteriet ikke har sin egen net-sensor.", "grid_power_entity", "sensor", r.grid_power_entity, "sensor.… (valgfri)")}
        <label class="field"><span class="fl">Fortegn for net${I("Om sensoren viser positive tal, når huset køber fra nettet, eller når huset sælger til nettet.")}</span><select name="grid_sign">${opt("grid_sign", "import_positive", "Positiv = køber")}${opt("grid_sign", "export_positive", "Positiv = sælger")}</select></label>
        ${this._pickerField("Husforbrug (W)", "Sensor med husets samlede forbrug. Bruges til sol-overskud, når beregningen er sat til solproduktion minus husforbrug, og husbatteriet ikke har sin egen husforbrugs-sensor.", "house_power_entity", "sensor", r.house_power_entity, "sensor.… (valgfri)")}
      </div>
      <div class="err" hidden></div>
    </form>`;
  }

  _settingsBatteryForms() {
    const b = this._battery;
    if (!b) return `<div class="hint" style="margin-top:16px">Husbatteriet er ikke sat op endnu. Udfyld formularen på Hus batteri-fanen først.</div>`;
    return `<form data-sform="battery">
      <h3 class="set-title"><ha-icon icon="mdi:home-battery"></ha-icon>Hus batteri</h3>
      ${this._batteryEntityFields(b)}
      <div class="err" hidden></div>
    </form>`;
  }

  async _openSettings() {
    const tab = this._tab;
    const builders = { solar: () => this._settingsSolarForms(), ev: () => this._settingsEvForms(), battery: () => this._settingsBatteryForms() };
    if (!builders[tab] || !this._dialogEl) return;
    // never show empty fields for values that just are not loaded yet: saving would then clear them
    if (!this._rules) await this._loadRules(true);
    if (tab === "ev" && this._cars === null) await this._loadCars(true);
    if (tab === "battery" && this._battery === undefined) await this._loadBattery(true);
    const dlg = this._dialogEl;
    const label = TABS.find((t) => t.id === tab).label;
    const body = builders[tab]();
    const canSave = body.includes("data-sform");
    this.shadowRoot.appendChild(this._tipEl);
    dlg.innerHTML = `
      <div class="dlg-head">
        <ha-icon icon="mdi:cog"></ha-icon>
        <h2 id="dlg-title">Indstillinger – ${esc(label)}</h2>
        <button class="dlg-close" type="button" data-saction="close" aria-label="Luk" title="Luk"><ha-icon icon="mdi:close"></ha-icon></button>
      </div>
      <div class="dlg-body">
        ${tab !== "battery" && !this._rules ? `<div class="err">Reglerne kunne ikke hentes${this._rulesError ? `: ${esc(this._rulesError)}` : ""}. Nogle sensorer kan derfor ikke vælges lige nu.</div>` : ""}
        ${body}
      </div>
      <div class="dlg-foot">
        <button class="btn" type="button" data-saction="close">${canSave ? "Annuller" : "Luk"}</button>
        ${canSave ? '<button class="btn primary" type="button" data-saction="save">Gem</button>' : ""}
      </div>`;
    // the dialog is in the top layer, so the info tip must live inside it to be visible
    dlg.appendChild(this._tipEl);
    this._tipEl.hidden = true;
    if (!dlg.open) dlg.showModal();
  }

  /** Has the user changed this input/select since the dialog was opened (or last saved)? */
  static _fieldChanged(el) {
    if (el.tagName === "SELECT") return !(el.selectedOptions[0] && el.selectedOptions[0].defaultSelected);
    return el.value.trim() !== el.defaultValue.trim();
  }

  /** Save every section of the dialog that was changed; it closes only when all of them were saved. */
  async _saveSettings(btn) {
    const dlg = this._dialogEl;
    // the solar sensors go last: saving them reloads the integration
    const order = { car: 0, battery: 0, rules: 1, solar: 2 };
    const forms = [...dlg.querySelectorAll("form[data-sform]")].sort((a, b) => order[a.dataset.sform] - order[b.dataset.sform]);
    const errText = { ...ElectricityOptimizerPanel.CAR_ERRORS, ...ElectricityOptimizerPanel.BATTERY_ERRORS };
    let failed = false;
    let carsSaved = false;
    btn.disabled = true;
    for (const form of forms) {
      const kind = form.dataset.sform;
      const fields = [...form.querySelectorAll("input[name],select[name]")];
      const patch = {};
      for (const el of fields) if (ElectricityOptimizerPanel._fieldChanged(el)) patch[el.name] = el.value.trim();
      const errEl = form.querySelector(".err");
      errEl.hidden = true;
      if (!Object.keys(patch).length) continue;
      try {
        if (kind === "car") {
          await this._hass.callWS({ type: "electricity_optimizer/cars/save", car: { id: form.dataset.id, ...patch } });
          carsSaved = true;
        } else if (kind === "battery") {
          await this._saveBattery(patch);
        } else if (kind === "rules") {
          await this._saveRules(patch);
        } else if (kind === "solar") {
          const res = await this._hass.callWS({ type: "electricity_optimizer/solar/save", solar: patch });
          // show the new sensors at once; Home Assistant hands over the same config when the reload is done
          if (res && res.config) this._panel = { ...this._panel, config: { ...res.config, version: this._config.version } };
        }
        for (const el of fields) {
          if (el.tagName === "SELECT") for (const o of el.options) o.defaultSelected = o.selected;
          else el.defaultValue = el.value;
        }
      } catch (err) {
        failed = true;
        const msg = (err && (err.message || err.code)) || String(err);
        errEl.textContent = errText[msg] || msg;
        errEl.hidden = false;
        errEl.scrollIntoView({ block: "nearest" });
      }
    }
    if (carsSaved) await this._loadCars(true);
    btn.disabled = false;
    if (failed) this._maybeRender(true);
    else if (dlg.open) dlg.close(); // the close handler renders the page again
  }

  /** "Slet bil" in the settings dialog: only that car's section goes, so edits in the other sections stay. */
  async _deleteCarFromSettings(form) {
    const car = (this._cars || []).find((c) => c.id === form.dataset.id);
    if (!car || !window.confirm(`Slet ${car.name}?`)) return;
    const errEl = form.querySelector(".err");
    try {
      await this._hass.callWS({ type: "electricity_optimizer/cars/delete", car_id: car.id });
      this._schedOpen.delete(car.id);
      form.remove();
      await this._loadCars(true);
      this._maybeRender(true);
    } catch (err) {
      errEl.textContent = (err && (err.message || err.code)) || String(err);
      errEl.hidden = false;
    }
  }

  async _onSettingsClick(btn) {
    const action = btn.dataset.saction;
    if (action === "open") await this._openSettings();
    else if (action === "close") this._dialogEl.close();
    else if (action === "save") await this._saveSettings(btn);
    else if (action === "delete-car") await this._deleteCarFromSettings(btn.closest("form"));
  }

  _entityMatches(domains, query) {
    const q = (query || "").toLowerCase();
    const doms = domains.split(",");
    const out = [];
    for (const id of Object.keys(this._hass.states)) {
      const dom = id.split(".")[0];
      if (!doms.includes(dom)) continue;
      const name = (this._hass.states[id].attributes.friendly_name || "").toLowerCase();
      if (q && !id.toLowerCase().includes(q) && !name.includes(q)) continue;
      out.push(id);
      if (out.length >= 40) break;
    }
    return out.sort();
  }

  _onContentInput(ev) {
    const input = ev.target;
    if (!input.matches || !input.matches("input[data-domains]")) return;
    const list = input.parentElement.querySelector(".picker-list");
    const ids = this._entityMatches(input.dataset.domains, input.value);
    list.innerHTML = ids
      .map((id) => `<div data-pick="${esc(id)}">${esc(id)}<small>${esc(this._hass.states[id].attributes.friendly_name || "")}</small></div>`)
      .join("");
    list.hidden = ids.length === 0;
  }

  async _onContentChange(ev) {
    const input = ev.target;
    if (input.dataset && input.dataset.time !== undefined) {
      const t = normalizeTime(input.value);
      input.value = t || input.defaultValue; // invalid -> keep the previous value
    }
    if (input.dataset && input.dataset.bsched) {
      const card = input.closest("[data-battery]");
      const tr = input.closest("tr");
      if (tr.dataset.bday === "all") {
        for (const r of card.querySelectorAll("table.sched tbody tr[data-bday]")) {
          if (r.dataset.bday === "all") continue;
          const target = r.querySelector(`[data-bsched="${input.dataset.bsched}"]`);
          if (input.type === "checkbox") target.checked = input.checked;
          else target.value = input.value;
        }
      }
      try {
        await this._saveBattery({ schedule: this._readBatterySchedule(card) });
        this._batteryError = null;
      } catch (err) {
        this._batteryError = err && err.message ? err.message : String(err);
      }
      this._maybeRender(true);
      return;
    }
    if (input.dataset && input.dataset.rfield) {
      const field = input.dataset.rfield;
      const value = input.type === "checkbox" ? input.checked : input.value;
      try {
        await this._saveRules({ [field]: value });
        this._rulesError = null;
      } catch (err) {
        this._rulesError = err && err.message ? err.message : String(err);
      }
      this._maybeRender(true);
      return;
    }
    if (input.dataset && input.dataset.bfield) {
      const field = input.dataset.bfield;
      const value = input.type === "checkbox" ? input.checked : input.value;
      try {
        await this._saveBattery({ [field]: value });
        this._batteryError = null;
      } catch (err) {
        this._batteryError = err && err.message ? err.message : String(err);
      }
      this._maybeRender(true);
      return;
    }
    const card = input.closest && input.closest("[data-car]");
    if (card && input.dataset.sched) {
      const tr = input.closest("tr");
      if (tr.dataset.day === "all") {
        for (const r of card.querySelectorAll("table.sched tbody tr[data-day]")) {
          if (r.dataset.day === "all") continue;
          const target = r.querySelector(`[data-sched="${input.dataset.sched}"]`);
          if (input.type === "checkbox") target.checked = input.checked;
          else target.value = input.value;
        }
      }
      const schedule = this._readScheduleFromCard(card);
      try {
        await this._saveCar({ id: card.dataset.car, schedule });
      } catch (err) {
        this._carsError = err && err.message ? err.message : String(err);
        this._maybeRender(true);
      }
      return;
    }
    if (!card || !input.dataset.field) return;
    const field = input.dataset.field;
    let value;
    if (input.type === "checkbox") value = input.checked;
    else if (field === "price_limit") value = input.value === "" ? null : Number(input.value);
    else if (field === "target_soc" || field === "min_amps" || field === "max_amps") value = Number(input.value);
    else value = input.value;
    try {
      await this._saveCar({ id: card.dataset.car, [field]: value });
    } catch (err) {
      this._carsError = err && err.message ? err.message : String(err);
      this._maybeRender(true);
    }
  }

  /** "Test" next to a start/stop entity: run it now and show the outcome under the field. */
  async _testCommand(btn) {
    const form = btn.closest("form");
    const entityKey = btn.dataset.testcmd;
    const val = (name) => {
      const el = form && form.querySelector(`[name="${name}"]`);
      return el ? el.value.trim() : "";
    };
    const entityId = val(entityKey);
    const value = val(btn.dataset.valuekey);
    const isStop = /stop/.test(entityKey);
    const startKey = entityKey.replace("stop", "start");
    const out = form.querySelector(`[data-testresult="${entityKey}"]`);
    if (!entityId) {
      out.className = "cmd-result hint fail";
      out.textContent = "Vælg en entitet først.";
      return;
    }
    out.className = "cmd-result hint";
    out.textContent = `Sender til ${entityId}…`;
    btn.disabled = true;
    try {
      await this._hass.callWS({
        type: "electricity_optimizer/command/test",
        entity_id: entityId,
        value: value || null,
        is_stop: isStop,
        start_entity: isStop ? val(startKey) || null : null,
      });
      out.className = "cmd-result hint ok";
      out.textContent = `Sendt kl. ${fmtTime(new Date())} – tjek at laderen reagerer.`;
    } catch (err) {
      out.className = "cmd-result hint fail";
      out.textContent = `Fejlede: ${err && err.message ? err.message : err}`;
    } finally {
      btn.disabled = false;
    }
  }

  async _onContentClick(ev) {
    const goto = ev.target.closest && ev.target.closest("[data-goto]");
    if (goto) {
      ev.preventDefault();
      this._tab = goto.dataset.goto;
      try {
        localStorage.setItem("electricity_optimizer_tab", this._tab);
      } catch (_) {
        /* ignore */
      }
      this._maybeRender(true);
      return;
    }
    const more = ev.target.closest && ev.target.closest("[data-more]");
    if (more && !ev.target.closest(".info, button, a, input, select, label")) {
      this._openMoreInfo(more.dataset.more);
      return;
    }
    const leg = ev.target.closest && ev.target.closest("[data-legend]");
    if (leg) {
      this._toggleSeries(leg.dataset.legend);
      return;
    }
    const hrow = ev.target.closest && ev.target.closest("[data-hrow]");
    if (hrow && !ev.target.closest(".info, button, a, input, select, label")) {
      this._openHistoryDetail(hrow.dataset.hrow);
      return;
    }
    const sbtn = ev.target.closest && ev.target.closest("[data-saction]");
    if (sbtn) {
      await this._onSettingsClick(sbtn);
      return;
    }
    const testBtn = ev.target.closest && ev.target.closest("[data-testcmd]");
    if (testBtn) {
      await this._testCommand(testBtn);
      return;
    }
    const pick = ev.target.closest && ev.target.closest("[data-pick]");
    if (pick) {
      const input = pick.closest(".picker").querySelector("input");
      input.value = pick.dataset.pick;
      pick.parentElement.hidden = true;
      return;
    }
    const bbtn = ev.target.closest && ev.target.closest("[data-baction]");
    if (bbtn) {
      await this._onBatteryClick(bbtn, ev);
      return;
    }
    const rbtn = ev.target.closest && ev.target.closest("[data-raction]");
    if (rbtn) {
      await this._onRulesClick(rbtn, ev);
      return;
    }
    const btn = ev.target.closest && ev.target.closest("[data-action]");
    if (!btn) return;
    const action = btn.dataset.action;
    const card = btn.closest("[data-car]");
    const carId = card ? card.dataset.car : null;
    const car = carId && this._cars ? this._cars.find((c) => c.id === carId) : null;
    try {
      if (action === "add-car") {
        this._editing = {};
        this._formError = null;
        this._maybeRender(true);
      } else if (action === "toggle-sched" && car) {
        if (!this._schedOpen.delete(car.id)) this._schedOpen.add(car.id);
        this._maybeRender(true);
      } else if (action === "cancel-car") {
        this._editing = null;
        this._formError = null;
        this._maybeRender(true);
      } else if (action === "save-car") {
        ev.preventDefault();
        const form = btn.closest("form");
        const data = {};
        for (const el of form.querySelectorAll("input[name],select[name]")) data[el.name] = el.value;
        if (data.ready_by !== undefined) data.ready_by = normalizeTime(data.ready_by) || "07:00";
        if (form.dataset.id) data.id = form.dataset.id;
        try {
          await this._saveCar(data);
          this._editing = null;
          this._formError = null;
        } catch (err) {
          this._formError = (err && (err.message || err.code)) || String(err);
          // keep the typed values
          this._editing = { ...this._editing, ...data };
        }
        this._maybeRender(true);
      } else if (action === "charge-now" && car) {
        await this._saveCar({ id: car.id, charge_now: !car.charge_now });
        this._maybeRender(true);
      } else if (action === "reset-efficiency" && car) {
        await this._hass.callWS({ type: "electricity_optimizer/cars/reset_efficiency", car_id: car.id, what: btn.dataset.value || "efficiency" });
        await this._loadCars(true);
        this._maybeRender(true);
      } else if ((action === "move-up" || action === "move-down") && car) {
        await this._hass.callWS({ type: "electricity_optimizer/cars/move", car_id: car.id, direction: action === "move-up" ? "up" : "down" });
        await this._loadCars(true);
        this._maybeRender(true);
      }
    } catch (err) {
      this._carsError = err && err.message ? err.message : String(err);
      this._maybeRender(true);
    }
  }

  static CMD_HINT =
    "Start: switch/input_boolean tændes, button trykkes, script/automation køres, select får valgt værdien, number sættes til værdien. " +
    "Stop: er det samme switch som start, slukkes den – ellers udføres stop-kommandoen på samme måde. Brug samme entitet begge steder, hvis der kun er én switch. " +
    "Skal en switch slukkes ved start og tændes ved stop (fx en switch der tillader afladning, brugt som hold-kommando), så skriv 'off' i værdifeltet ved start og 'on' ved stop.";

  static CMD_DOMAINS = "switch,button,script,input_boolean,automation,select,input_select,number,input_number";

  _cmdFields(label, entityKey, valueKey, v, tip = ElectricityOptimizerPanel.CMD_HINT) {
    return `
      <div class="field cmd-field"><span class="fl">${label}${I(tip)}</span>
        <div class="cmd">
          <div class="picker"><input name="${entityKey}" data-domains="${ElectricityOptimizerPanel.CMD_DOMAINS}" value="${v(entityKey)}" placeholder="entitet" autocomplete="off"><div class="picker-list" hidden></div></div>
          <input name="${valueKey}" value="${v(valueKey)}" placeholder="værdi (select/number, on/off)">
          <button type="button" class="btn" data-testcmd="${entityKey}" data-valuekey="${valueKey}" title="Send kommandoen nu og se, om den virker">Test</button>
        </div>
        <div class="cmd-result hint" data-testresult="${entityKey}"></div>
      </div>`;
  }

  /* ---------- history ---------- */

  async _loadHistory(force = false) {
    if (!this._hass || !this._hass.callWS) return;
    const now = Date.now();
    if (!force && this._historyLoadedAt && now - this._historyLoadedAt < 10000) return;
    if (this._historyLoading) return;
    this._historyLoading = true;
    try {
      const res = await this._hass.callWS({ type: "electricity_optimizer/history/list" });
      this._historyLoadedAt = Date.now();
      const json = JSON.stringify(res);
      if (json !== this._historyJson) {
        this._history = res;
        this._historyJson = json;
        this._historyStamp = Date.now();
        this._maybeRender();
      }
    } catch (err) {
      this._historyError = err && err.message ? err.message : String(err);
    } finally {
      this._historyLoading = false;
    }
  }

  static _sumHistory(items, since) {
    const out = { kwh: 0, solar: 0, cost: 0, saved: 0, n: 0 };
    for (const e of items) {
      const t = new Date(e.end || e.last || e.start).getTime();
      if (t < since) continue;
      out.kwh += e.kwh || 0;
      out.solar += e.solar_kwh || 0;
      out.cost += e.cost || 0;
      out.saved += e.saved || 0;
      out.n++;
    }
    return out;
  }

  _renderHistory() {
    const h = this._history;
    if (!h) return `<div class="card"><div class="empty"><ha-icon icon="mdi:timer-sand"></ha-icon>Henter historik…</div></div>`;
    const all = [...(h.open || []), ...(h.entries || [])];
    const now = new Date();
    const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const periods = [
      ["I dag", dayStart],
      ["7 dage", now.getTime() - 7 * 864e5],
      ["30 dage", now.getTime() - 30 * 864e5],
    ];
    const kr = (v) => `${fmtNum(v, 2)}<small>kr</small>`;
    const cards = periods
      .map(([label, since]) => {
        const t = ElectricityOptimizerPanel._sumHistory(all, since);
        return `
          <div class="card kpi">
            <div class="label"><ha-icon icon="mdi:calendar-range"></ha-icon>${label}${I(`Summen af ladeperioder, der er afsluttet (eller i gang) i perioden: ${label.toLowerCase()}.`)}</div>
            <div class="value">${fmtNum(t.kwh + t.solar, 1)}<small>kWh ladet</small></div>
            <div class="sub">heraf ${fmtNum(t.solar, 1)} kWh fra sol · ${fmtNum(t.kwh, 1)} kWh fra nettet</div>
            <div class="sub">Betalt ${kr(t.cost)} · sparet <strong>${kr(t.saved)}</strong> · ${t.n} ${t.n === 1 ? "periode" : "perioder"}</div>
          </div>`;
      })
      .join("");
    const src = (e) => (e.source === "solar" ? '<span class="badge low">Sol</span>' : '<span class="badge mid">Net</span>');
    this._histRows = all;
    const rows = all
      .map((e, idx) => {
        const start = new Date(e.start);
        const end = e.end ? new Date(e.end) : null;
        const total = (e.kwh || 0) + (e.solar_kwh || 0);
        const avg = e.kwh > 0 && e.price_kwh !== undefined ? e.price_kwh / e.kwh : e.kwh > 0 ? e.cost / e.kwh : null;
        const soc = e.soc_start !== null && e.soc_start !== undefined && e.soc_end !== null && e.soc_end !== undefined ? `${fmtNum(e.soc_start, 0)} → ${fmtNum(e.soc_end, 0)} %` : "–";
        return `<tr class="${e.running ? "running" : ""}" data-hrow="p:${idx}" role="button" tabindex="0" title="Klik for at se detaljer">
          <td>${fmtDate(start)} ${fmtTime(start)}</td>
          <td>${end ? `${fmtDate(end) === fmtDate(start) ? "" : fmtDate(end) + " "}${fmtTime(end)}` : '<span class="badge wait">i gang</span>'}</td>
          <td>${esc(e.name)}${e.why ? ' <ha-icon icon="mdi:information-outline" style="--mdc-icon-size:14px;color:var(--secondary-text-color)"></ha-icon>' : ""}</td>
          <td>${src(e)}</td>
          <td class="num">${fmtNum(total, 2)}</td>
          <td class="num">${fmtNum(e.cost || 0, 2)}</td>
          <td class="num">${avg === null ? "–" : fmtNum(avg, 2)}</td>
          <td class="num">${fmtNum(e.saved || 0, 2)}</td>
          <td class="num">${soc}</td>
          <td class="reason"${e.why ? ` data-tip="${esc(e.why.split(" · ").join("\n"))}"` : ""}>${esc(e.why ? e.why.split(" · ")[0] : "–")}</td>
        </tr>`;
      })
      .join("");
    return `
      <div class="grid">${cards}</div>
      <div class="card">
        <h2><ha-icon icon="mdi:history"></ha-icon>Ladeperioder${I(
          "Hver periode, hvor en elbil eller husbatteriet har ladet. kWh regnes ud fra ladeeffekt-sensoren (ellers ladestrøm × 230 V × faser) for hvert minut. Betalt = kWh fra nettet × elprisen i den time. Sparet: solstrøm regnes som det, samme energi ville have kostet fra nettet; netopladning regnes i forhold til dagens gennemsnitspris. Der gemmes 90 dage."
        )}</h2>
        ${
          all.length
            ? `<div class="chart-wrap"><table class="history">
          <thead><tr><th>Start</th><th>Slut</th><th>Hvad</th><th>Kilde</th><th style="text-align:right">kWh</th><th style="text-align:right">Betalt kr</th><th style="text-align:right">Gns. kr/kWh</th><th style="text-align:right">Sparet kr</th><th style="text-align:right">SoC</th><th>Årsag</th></tr></thead>
          <tbody>${rows}</tbody></table></div>`
            : `<div class="empty"><ha-icon icon="mdi:battery-clock"></ha-icon>Ingen ladeperioder endnu. De dukker op her, når en bil eller husbatteriet har ladet.</div>`
        }
        ${this._historyError ? `<div class="err">${esc(this._historyError)}</div>` : ""}
      </div>
      ${this._renderCommandLog(h.commands || [])}`;
  }

  /** The details of one line on the Historik page (a charge period "p:<n>" or a sent command "c:<n>") in the dialog. */
  _openHistoryDetail(ref) {
    const [kind, n] = String(ref).split(":");
    const item = (kind === "p" ? this._histRows : this._histCmds || [])[Number(n)];
    const dlg = this._dialogEl;
    if (!item || !dlg) return;
    const when = (d) => `${fmtDate(d)}.${d.getFullYear()} kl. ${fmtTime(d)}`;
    const tile = (label, value, sub = "", cls = "") => `<div class="det-tile ${cls}"><div class="det-l">${esc(label)}</div><div class="det-v">${value}</div>${sub ? `<div class="det-s">${sub}</div>` : ""}</div>`;
    let icon, title, body;
    if (kind === "p") {
      const e = item;
      const start = new Date(e.start);
      const end = e.end ? new Date(e.end) : null;
      const mins = Math.max(0, ((end || new Date()).getTime() - start.getTime()) / 60000);
      const dur = mins >= 60 ? `${Math.floor(mins / 60)} t ${Math.round(mins % 60)} min` : `${Math.round(mins)} min`;
      const grid = e.kwh || 0, solar = e.solar_kwh || 0, total = grid + solar;
      const avg = grid > 0 && e.price_kwh !== undefined ? e.price_kwh / grid : grid > 0 ? e.cost / grid : null;
      const hasSoc = e.soc_start !== null && e.soc_start !== undefined && e.soc_end !== null && e.soc_end !== undefined;
      const avgKw = mins > 0 ? total / (mins / 60) : null;
      icon = e.kind === "battery" ? "mdi:home-battery" : "mdi:car-electric";
      title = `Ladeperiode – ${e.name || ""}`;
      body = `
        <div class="det-top">${e.source === "solar" ? '<span class="badge low">Sol</span>' : '<span class="badge mid">Net</span>'}${e.running ? ' <span class="badge wait">i gang</span>' : ""}</div>
        <div class="det-grid">
          ${tile("Start", esc(when(start)))}
          ${tile("Slut", end ? esc(when(end)) : "I gang")}
          ${tile("Varighed", esc(dur))}
          ${tile("Energi", `${fmtNum(total, 2)} kWh`, solar > 0 && grid > 0 ? `${fmtNum(grid, 2)} kWh fra nettet · ${fmtNum(solar, 2)} kWh fra sol` : solar > 0 ? "fra sol" : "fra nettet")}
          ${tile("Gns. effekt", avgKw === null ? "–" : `${fmtNum(avgKw, 1)} kW`)}
          ${tile("Ladestand", hasSoc ? `${fmtNum(e.soc_start, 0)} → ${fmtNum(e.soc_end, 0)} %` : "–", hasSoc ? `${e.soc_end - e.soc_start >= 0 ? "+" : ""}${fmtNum(e.soc_end - e.soc_start, 0)} procentpoint` : "")}
          ${tile("Betalt", `${fmtNum(e.cost || 0, 2)} kr`)}
          ${tile("Gns. pris", avg === null ? "–" : `${fmtNum(avg, 2)} kr/kWh`, avg === null && solar > 0 ? "solstrøm koster ikke noget" : "")}
          ${tile("Sparet", `${fmtNum(e.saved || 0, 2)} kr`, e.source === "solar" ? "i forhold til at købe samme strøm" : "i forhold til dagens gennemsnitspris")}
        </div>
        ${e.why ? `<div class="det-why"><div class="det-l">Årsag</div><ul>${String(e.why).split(" · ").map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div>` : ""}`;
    } else {
      const c = item;
      const [head, ...rest] = String(c.reason || "").split(" – ");
      const detail = rest.join(" – ");
      icon = "mdi:console-line";
      title = `Kommando – ${c.who || ""}`;
      body = `
        <div class="det-top">${c.ok ? '<span class="badge low">OK</span>' : '<span class="badge high">Fejl</span>'}</div>
        <div class="det-grid">
          ${tile("Tid", esc(when(new Date(c.at))))}
          ${tile("Hvem", esc(c.who || "–"))}
          ${tile("Handling", esc(c.action || "–"))}
          ${tile("Entitet", `<code>${esc(c.entity_id || "–")}</code>`, c.value ? `værdi: ${esc(c.value)}` : "", "wide")}
          ${tile("Service", esc(c.service || "–"))}
        </div>
        ${c.ok ? "" : `<div class="det-why err-box"><div class="det-l">Fejl</div><div>${esc(c.error || "Ukendt fejl")}</div></div>`}
        ${c.reason ? `<div class="det-why"><div class="det-l">Årsag</div><div>${esc(head)}</div>${detail ? `<ul>${detail.split(" · ").map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}</div>` : ""}`;
    }
    this.shadowRoot.appendChild(this._tipEl);
    dlg.innerHTML = `
      <div class="dlg-head">
        <ha-icon icon="${icon}"></ha-icon>
        <h2 id="dlg-title">${esc(title)}</h2>
        <button class="dlg-close" type="button" data-saction="close" aria-label="Luk" title="Luk"><ha-icon icon="mdi:close"></ha-icon></button>
      </div>
      <div class="dlg-body">${body}</div>
      <div class="dlg-foot"><button class="btn" type="button" data-saction="close">Luk</button></div>`;
    dlg.appendChild(this._tipEl);
    this._tipEl.hidden = true;
    if (!dlg.open) dlg.showModal();
  }

  _renderCommandLog(commands) {
    this._histCmds = commands;
    const rows = commands
      .map((c, idx) => {
        const at = new Date(c.at);
        return `<tr class="${c.ok ? "" : "failed"}" data-hrow="c:${idx}" role="button" tabindex="0">
          <td>${fmtDate(at)} ${fmtTime(at)}</td>
          <td>${esc(c.who || "")}</td>
          <td>${esc(c.action || "")}</td>
          <td class="reason"${c.reason ? ` data-tip="${esc(c.reason)}"` : ""}>${esc(c.reason || "–")}</td>
          <td><code>${esc(c.entity_id || "")}</code>${c.value ? ` = ${esc(c.value)}` : ""}</td>
          <td>${esc(c.service || "")}</td>
          <td>${c.ok ? '<span class="badge low">OK</span>' : `<span class="badge high">Fejl</span> ${esc(c.error || "")}`}</td>
        </tr>`;
      })
      .join("");
    return `
      <div class="card">
        <h2><ha-icon icon="mdi:console-line"></ha-icon>Sendte kommandoer${I(
          "Alle kommandoer, integrationen har sendt til ladere og husbatteri: start, stop, ladestrøm og manuelle tests fra formularen. Årsag er, hvorfor kommandoen blev sendt (hold musen over for hele teksten). Service er det kald, Home Assistant fik. OK betyder, at kaldet blev accepteret; om laderen faktisk reagerede, ses på bilens status. De seneste 300 gemmes."
        )}</h2>
        ${
          rows
            ? `<div class="chart-wrap"><table class="history cmdlog">
          <thead><tr><th>Tid</th><th>Hvem</th><th>Handling</th><th>Årsag</th><th>Entitet</th><th>Service</th><th>Resultat</th></tr></thead>
          <tbody>${rows}</tbody></table></div>`
            : `<div class="empty"><ha-icon icon="mdi:console-line"></ha-icon>Ingen kommandoer sendt endnu.</div>`
        }
      </div>`;
  }

  /* ---------- battery ---------- */

  async _loadBattery(force = false) {
    if (!this._hass || !this._hass.callWS) return;
    const now = Date.now();
    if (!force && this._batteryLoadedAt && now - this._batteryLoadedAt < 2500) return;
    if (this._batteryLoading) return;
    this._batteryLoading = true;
    try {
      const res = await this._hass.callWS({ type: "electricity_optimizer/battery/get" });
      this._batteryLoadedAt = Date.now();
      this._batteryError = null;
      this._applyBattery(res);
    } catch (err) {
      this._batteryError = err && err.message ? err.message : String(err);
      if (this._battery === undefined) this._battery = null;
    } finally {
      this._batteryLoading = false;
    }
  }

  _applyBattery(res) {
    const battery = res.battery || null;
    const runtime = res.runtime || {};
    const json = JSON.stringify([battery, runtime]);
    if (json === this._batteryJson) return;
    this._battery = battery;
    this._batteryRuntime = runtime;
    this._batteryJson = json;
    this._batteryStamp = Date.now();
    this._maybeRender();
  }

  async _saveBattery(patch) {
    const res = await this._hass.callWS({ type: "electricity_optimizer/battery/save", battery: patch });
    this._batteryLoadedAt = Date.now();
    this._applyBattery(res);
    return res;
  }

  /** The car's SoC: the sensor's value, or the last value it reported while it is unavailable. */
  _carSoc(car) {
    const live = this._numState(car.soc_entity).value;
    if (live !== null) return live;
    const last = (car.runtime || {}).last_soc;
    return last === null || last === undefined ? null : Number(last);
  }

  /** The house battery's SoC: the sensor's value, or the last value it reported while it is unavailable. */
  _batterySoc() {
    const live = this._numState((this._battery || {}).soc_entity).value;
    if (live !== null) return live;
    const last = (this._batteryRuntime || {}).last_soc;
    return last === null || last === undefined ? null : Number(last);
  }

  _readBatteryLive() {
    const b = this._battery || {};
    const soc = this._batterySoc();
    let batW = null;
    if (b.power_entity) {
      const p = this._numState(b.power_entity);
      batW = ElectricityOptimizerPanel._toKw(p.value, p.unit);
      if (batW !== null) batW = batW * 1000 * (b.power_sign === "discharge_positive" ? -1 : 1);
    } else if (b.charge_power_entity || b.discharge_power_entity) {
      const c = this._numState(b.charge_power_entity), d = this._numState(b.discharge_power_entity);
      const ck = ElectricityOptimizerPanel._toKw(c.value, c.unit), dk = ElectricityOptimizerPanel._toKw(d.value, d.unit);
      if (ck !== null || dk !== null) batW = ((ck || 0) - (dk || 0)) * 1000;
    }
    let gridW = null;
    if (b.grid_power_entity) {
      const g = this._numState(b.grid_power_entity);
      gridW = ElectricityOptimizerPanel._toKw(g.value, g.unit);
      if (gridW !== null) gridW = gridW * 1000 * (b.grid_sign === "export_positive" ? -1 : 1);
    }
    let houseW = null;
    if (b.house_power_entity) {
      const h = this._numState(b.house_power_entity);
      houseW = ElectricityOptimizerPanel._toKw(h.value, h.unit);
      if (houseW !== null) houseW *= 1000;
    }
    return { soc, batW, gridW, houseW };
  }

  static MODE_TEXT = {
    normal: ["Normal", "neutral", "Batteriet lader fra sol og forsyner huset"],
    hold: ["Hold", "wait", "Batteriet spares til dyrere timer senere"],
    charge: ["Lader fra nettet", "low", "Strømmen er billig nu i forhold til senere"],
  };

  _renderBatteryStatusRow() {
    const b = this._battery;
    if (!b) {
      return `<div class="status-row"><ha-icon icon="mdi:home-battery"></ha-icon><div class="t"><div class="n">Hus batteri</div><div class="d">Ikke sat op – se fanen Hus batteri</div></div><span class="badge neutral">Ikke sat op</span></div>`;
    }
    const live = this._readBatteryLive();
    const rt = this._batteryRuntime || {};
    const [modeText, modeCls, modeWhy] = ElectricityOptimizerPanel.MODE_TEXT[rt.mode] || ["–", "neutral", ""];
    const note = this._batteryNote(rt) || modeWhy || "";
    const modeBadge = `<span class="badge ${modeCls === "mid" ? "wait" : modeCls}">${modeText}</span>`;
    const parts = [];
    if (live.soc !== null) parts.push(`${fmtNum(live.soc, 0)} %`);
    if (live.batW !== null) parts.push(live.batW >= 0 ? `lader ${fmtNum(live.batW, 0)} W` : `aflader ${fmtNum(-live.batW, 0)} W`);
    let grid = "";
    const exportOn = this._isOn((this._rules || {}).grid_export_enabled_entity);
    const exportBadge =
      exportOn === true
        ? `<span class="badge low">Eksport aktiveret</span>`
        : exportOn === false
          ? `<span class="badge mid">Eksport deaktiveret</span>`
          : `<span class="badge ${live.gridW > 0 ? "mid" : "low"}">${live.gridW > 0 ? "Import" : "Eksport"}</span>`;
    if (live.gridW !== null) {
      grid = `<div class="status-row"${this._more(b.grid_power_entity || (this._rules || {}).grid_power_entity)}><ha-icon icon="mdi:transmission-tower"></ha-icon><div class="t"><div class="n">Elnet</div><div class="d">${
        live.gridW >= 0 ? `Køber ${fmtNum(live.gridW, 0)} W` : `Sælger ${fmtNum(-live.gridW, 0)} W`
      }${live.houseW !== null ? `<br>huset bruger ${fmtNum(live.houseW, 0)} W` : ""}</div></div>${exportBadge}</div>`;
    }
    return `${grid}<div class="status-row"${this._more(b.power_entity || b.charge_power_entity || b.discharge_power_entity) || this._more(b.soc_entity)}><ha-icon icon="mdi:home-battery"></ha-icon><div class="t"><div class="n">Hus batteri</div><div class="d">${parts.length ? parts.map(esc).join("<br>") : "Ingen data"}${note ? `<br><span class="reason">${esc(note)}</span>` : ""}</div></div>${modeBadge}</div>`;
  }

  _renderBattery() {
    if (this._battery === undefined) {
      return `<div class="card"><div class="empty"><ha-icon icon="mdi:timer-sand"></ha-icon>Henter batteri…</div></div>`;
    }
    if (this._battery === null) this._editingBattery = true;
    if (this._editingBattery) return this._renderBatteryForm(this._battery || this._pendingBatteryForm || {});
    const b = this._battery;
    const rt = this._batteryRuntime || {};
    const live = this._readBatteryLive();
    const plan = rt.plan || null;
    const mode = rt.mode || "normal";
    const [modeText, modeCls, modeWhy] = ElectricityOptimizerPanel.MODE_TEXT[mode] || ["–", "neutral", ""];
    const statusNote = this._batteryNote(rt) || (rt.status === "auto" ? modeWhy : "");
    const cmds = rt.commands_configured || {};
    const why = plan
      ? [
          plan.current_price !== null ? `Pris nu ${fmtNum(plan.current_price)}` : "",
          plan.day_mean !== null && plan.day_mean !== undefined ? `dagens gennemsnit ${fmtNum(plan.day_mean)}` : "",
          plan.later_max !== null && plan.later_max !== undefined ? `dyreste senere ${fmtNum(plan.later_max)}` : "",
        ]
          .filter(Boolean)
          .join(" · ")
      : "";
    const la = rt.last_action;
    const laText = la
      ? `Sidste kommando kl. ${fmtTime(new Date(la.at))}: ${la.ok ? (la.sent && la.sent.length ? la.sent.join(", ") : "ingen entiteter at sende til") : `fejlede – ${la.error || ""}`}`
      : "";

    return `
      ${this._settingsButton()}
      ${this._withRules(`
      <div class="grid">
        <div class="card kpi live"${this._more((this._battery || {}).power_entity || (this._battery || {}).charge_power_entity || (this._battery || {}).discharge_power_entity)}>
          <div class="label"><ha-icon icon="mdi:battery-charging"></ha-icon>Batteri${I("Husbatteriets effekt lige nu. Rød mod venstre = aflader (minus foran tallet), grøn mod højre = lader. Underteksten viser kWh ladet og afladet i dag, når energi-sensorerne er valgt under Indstillinger på Hus batteri-siden. Skalaen følger batteriets maks. lade- og afladeeffekt.")}</div>
          ${this._renderBatteryGauge(live.batW)}
        </div>
        <div class="card kpi live"${this._more((this._battery || {}).soc_entity)}>
          <div class="label"><ha-icon icon="mdi:home-battery"></ha-icon>Batteri procent${I("Husbatteriets ladestand vist som et batteri, der fyldes op: rød ved eller under reserven, orange tæt på reserven, ellers grøn. Den stiplede streg er reserven, og teksten viser de kWh, der cirka er tilbage.")}</div>
          ${this._renderBatteryLevel(live.soc)}
        </div>
        ${this._renderEfficiencyCard(b, rt)}
        <div class="card kpi">
          <div class="label"><ha-icon icon="mdi:state-machine"></ha-icon>Modus lige nu${I("Normal: batteriet styres af sin egen inverter. Hold: batteriet aflader ikke (mens en elbil lader fra nettet, med Hold nu, eller i billige timer hvis det er slået til). Lad fra nettet: batteriet lades i billige timer. Teksten under forklarer hvorfor.")}</div>
          <div class="value"><span class="badge ${modeCls}" style="font-size:16px;padding:4px 14px">${modeText}</span></div>
          <div class="sub">${esc(statusNote)}</div>
          <div class="sub">${esc(why)}</div>
        </div>
      </div>

      <div class="card">
        <h2><ha-icon icon="mdi:chart-timeline"></ha-icon>Plan${I("Modus time for time i 24 felter: den forgangne time, den aktuelle time (med kant) og de næste 22 timer. Manuel-knapperne overstyrer planen, indtil Auto vælges igen. Knapper uden kommandoer er slået fra.")}</h2>
        ${plan ? this._renderBatteryPlanStrip(plan, rt.recent) : '<div class="hint">Ingen plan endnu.</div>'}
        <div class="legend"><span class="l-normal">Normal</span><span class="l-hold">Hold</span><span class="l-charge">Lad fra nettet</span><span class="l-est">Estimat (pris ukendt)</span><span style="margin-left:auto">1 time tilbage · 23 timer frem</span></div>
        <div class="row" style="margin-top:12px">
          <span class="hint">Manuel:</span>
          <span class="seg">
            <button class="btn ${b.override === "auto" ? "active" : ""}" data-baction="override" data-value="auto">Auto</button>
            <button class="btn ${b.override === "normal" ? "active" : ""}" data-baction="override" data-value="normal">Normal</button>
            <button class="btn ${b.override === "hold" ? "active" : ""}" data-baction="override" data-value="hold" ${cmds.hold ? "" : "disabled"}>Hold nu</button>
            <button class="btn ${b.override === "charge" ? "active" : ""}" data-baction="override" data-value="charge" ${cmds.charge ? "" : "disabled"}>Lad fra net nu</button>
          </span>
        </div>
        ${!cmds.hold && !cmds.charge ? '<div class="hint" style="margin-top:8px">Ingen styringskommandoer er sat op – planen vises kun. Tryk Indstillinger øverst på siden for at tilføje.</div>' : ""}
        ${laText ? `<div class="hint" style="margin-top:8px">${esc(laText)}</div>` : ""}
      </div>

      <div class="card" data-battery>
        <h2><ha-icon icon="mdi:tune"></ha-icon>Indstillinger${I("Regler for hvornår batteriet holdes tilbage eller lades fra nettet. Hvert felt gemmes med det samme.")}</h2>
        <label class="switch"><input type="checkbox" data-bfield="enabled" ${b.enabled ? "checked" : ""}><span class="slider"></span>Smart styring${I("Til: Electricity Optimizer sender hold- og lad-kommandoer efter planen. Fra: planen vises, men der sendes ingen kommandoer.")}</label>
        <div class="controls" style="margin-top:0">
          <label class="field"><span class="fl">Min. prisforskel ved netopladning (kr/kWh)${I("Styrer indkøb af strøm – afladning styres af feltet Min. prisforskel ved afladning. Hold: prisen nu skal være under dagens gennemsnit, og en senere time mindst så meget dyrere. Lad fra nettet: en senere time skal være mindst så meget dyrere end nu, efter der er regnet med virkningsgraden.")}</span><input type="number" step="0.05" min="0" data-bfield="spread_threshold" value="${b.spread_threshold}"></label>
          <label class="field"><span class="fl">Reserve-SoC (%)${I("Batteriet aflades ikke under denne ladestand. Vises som streg på ladestands-bjælken.")}</span><input type="number" min="0" max="100" data-bfield="min_soc" value="${b.min_soc}"></label>
          <label class="field"><span class="fl">Maks-SoC ved netopladning (%)${I("Netopladning stopper, når batteriet når denne ladestand.")}</span><input type="number" min="0" max="100" data-bfield="max_soc" value="${b.max_soc}"></label>
          <label class="field"><span class="fl">Virkningsgrad (0–1)${I("Andel af den indkøbte strøm, der kommer ud af batteriet igen. 0,9 = 10 % tab ved op- og afladning. Indgår i prisforskel-reglen for netopladning.")}</span><input type="number" step="0.01" min="0.5" max="1" data-bfield="efficiency" value="${b.efficiency}"></label>
          <label class="field"><span class="fl">Lad kun fra net hvis solprognose &lt; (kWh)${I("Netopladning springes over på dage, hvor solprognosen er over denne grænse, fordi solen forventes at fylde batteriet. Tom = altid tilladt. Kræver prognose-sensorer under Indstillinger på Solceller-fanen.")}</span><input type="number" step="0.5" min="0" data-bfield="grid_charge_max_forecast_kwh" value="${b.grid_charge_max_forecast_kwh === null || b.grid_charge_max_forecast_kwh === undefined ? "" : b.grid_charge_max_forecast_kwh}" placeholder="fra"></label>
          <label class="field"><span class="fl">Min. prisforskel ved afladning (kr/kWh)${I("Batteriet aflader kun, når strømprisen lige nu er mindst så meget over gennemsnitsprisen for den strøm, der ligger på batteriet. Ellers holdes batteriet, så du ikke aflader til samme pris, som du har ladet til. 0 = aflad kun, når prisen er over gennemsnitsprisen. Tom = reglen er slået fra, og batteriet aflader altid. Kræver hold-kommandoer. Gennemsnitsprisen vises under Kapaciteter på forsiden og i kortet Effektivitet.")}</span><input type="number" step="0.05" data-bfield="discharge_min_margin" value="${b.discharge_min_margin === null || b.discharge_min_margin === undefined ? "" : b.discharge_min_margin}" placeholder="fra"></label>
          <label class="toggle"><input type="checkbox" data-bfield="hold_cheap" ${b.hold_cheap ? "checked" : ""}> Hold batteriet i billige timer${I("Fra (standard): batteriet aflader altid, når huset har brug for strømmen, og planen sætter det aldrig på hold. Netopladning i de billigste timer virker som før. Til: i timer, hvor prisen er under dagens gennemsnit og en senere time er mindst prisforskellen dyrere, sættes batteriet på hold, så strømmen gemmes til de dyre timer. Reglen 'Hold husbatteriet, mens bilen lader fra nettet' og knappen Hold nu er uafhængige af denne kontakt.")}</label>
          <label class="toggle"><input type="checkbox" data-bfield="contiguous" ${b.contiguous ? "checked" : ""}> Sammenhængende netopladning${I("Til: netopladningen lægges i én sammenhængende blok af timer – den billigste blok, der er lang nok – så batteriet ikke skifter mellem lad og normal flere gange. Fra: batteriet lader i de billigste enkelttimer, også når de ligger spredt. Er der ikke en lang nok blok af timer, hvor netopladning kan betale sig, bruges den længste. Kan ugeplanens mål-SoC ikke nås i én blok inden klokkeslættet, bruges de billigste enkelttimer alligevel.")}</label>
        </div>
        ${this._renderForecastRuleHint(plan)}
        <div class="hint" style="margin-top:8px">Hold: prisen er under dagens gennemsnit, og en senere time er mindst prisforskellen dyrere. Lad fra nettet: kun på dage hvor det er tilladt, og kun når de dyreste timer bagefter (ganget med virkningsgraden) er mindst prisforskellen dyrere end nu – eller når ugeplanens mål-SoC skal nås inden klokkeslættet.</div>
        ${this._renderBatterySchedule(b, plan)}
        <div class="row" style="margin-top:12px">
          <button class="btn" data-baction="edit">Rediger</button>
          <button class="btn danger" data-baction="delete">Slet</button>
        </div>
        ${this._batteryError ? `<div class="err">${esc(this._batteryError)}</div>` : ""}
      </div>`)}`;
  }

  /** Measured efficiency of the house battery as a KPI card: what comes out of every kWh sent in, and the losses each way. */
  _renderEfficiencyCard(b, rt) {
    const e = rt.efficiency || null;
    const pct = (v) => `${fmtNum(v * 100, 0)} %`;
    const need = e ? e.min_kwh : 3;
    let value = "–";
    const subs = [];
    if (!e || !e.measurable) {
      subs.push("Kræver effekt-sensor eller sensorerne Ladet/Afladet i dag");
    } else {
      if (e.round_trip !== null) value = `${fmtNum(e.round_trip * 100, 0)}<small>%</small>`;
      subs.push(e.charge !== null ? `Opladning ${pct(e.charge)} (${fmtNum(Math.max(0, 1 - e.charge) * 100, 0)} % tab)` : `Opladning: måler – ${fmtNum(e.in_kwh, 1)} af ${fmtNum(need, 0)} kWh`);
      subs.push(e.discharge !== null ? `Afladning ${pct(e.discharge)} (${fmtNum(Math.max(0, 1 - e.discharge) * 100, 0)} % tab)` : `Afladning: måler – ${fmtNum(e.drawn_kwh, 1)} af ${fmtNum(need, 0)} kWh`);
    }
    subs.push(ElectricityOptimizerPanel._avgPriceText(rt.cost));
    const since = e && e.since ? ` Målt siden ${new Date(e.since).toLocaleDateString("da-DK")}: ${fmtNum(e.in_kwh, 1)} kWh ladet, ${fmtNum(e.out_kwh, 1)} kWh afladet.` : "";
    return `<div class="card kpi">
          <div class="label"><ha-icon icon="mdi:battery-heart-variant"></ha-icon>Effektivitet${I(`Det store tal er, hvor meget du får ud af hver kWh, du lader ind (opladning × afladning); planen regner med ${fmtNum(Number(b.efficiency) * 100, 0)} %. Opladning: hvor meget af den strøm, der sendes til batteriet, som ender som ladestand. Afladning: hvor meget af den brugte ladestand, der kommer ud som strøm. Tallene bygger på sensorerne Ladet/Afladet i dag, ellers på effekt-sensoren, og på batteristørrelsen i indstillingerne; en forkert batteristørrelse giver forkerte tal. De vises, når der er målt mindst ${fmtNum(need, 0)} kWh i hver retning. Gns. pris er prisen for den strøm, der ligger på batteriet nu.${since}`)}</div>
          <div class="value">${value}</div>
          ${subs.map((t) => `<div class="sub">${esc(t)}</div>`).join("")}
          <div class="row" style="margin-top:8px;gap:6px">
            <button class="btn small" data-baction="reset_measurement" data-value="efficiency" title="Start målingen af effektivitet forfra">Nulstil måling</button>
            <button class="btn small" data-baction="reset_measurement" data-value="cost" title="Glem gennemsnitsprisen; den beregnes igen ved næste opladning">Nulstil pris</button>
          </div>
        </div>`;
  }

  _renderForecastRuleHint(plan) {
    const fc = plan && plan.forecast;
    if (!fc || fc.limit === null || fc.limit === undefined) return "";
    const hasEntity = !!(this._config.solar_forecast_today_entity || this._config.solar_forecast_tomorrow_entity);
    if (!hasEntity) {
      return `<div class="hint" style="margin-top:6px">Prognose-reglen er sat, men der er ikke valgt nogen solprognose-sensor under Indstillinger på Solceller-fanen. Reglen har derfor ingen effekt.</div>`;
    }
    const part = (label, v, blocked) => (v === null || v === undefined ? `${label}: ingen prognose` : `${label}: ${fmtNum(v, 1)} kWh → ${blocked ? "ingen netopladning" : "netopladning tilladt"}`);
    return `<div class="hint" style="margin-top:6px">Solprognose-regel (grænse ${fmtNum(fc.limit, 1)} kWh): ${part("i dag", fc.today, fc.blocked_today)} · ${part("i morgen", fc.tomorrow, fc.blocked_tomorrow)}.</div>`;
  }

  _renderBatterySchedule(b, plan) {
    const sched = Array.isArray(b.schedule) && b.schedule.length === 7 ? b.schedule : DAY_NAMES.map(() => ({ enabled: true, grid_charge: !!b.grid_charge_enabled, ready_by: "17:00", target_soc: null }));
    const today = (new Date().getDay() + 6) % 7;
    const row = (label, cls, day, e) => `
      <tr class="${cls}${e.enabled || cls === "all" ? "" : " off"}" data-bday="${day}">
        <td>${label}</td>
        <td><input type="checkbox" data-bsched="enabled" ${e.enabled ? "checked" : ""} title="Smart styring denne dag"></td>
        <td><select data-bsched="grid_charge" title="Kilde denne dag"><option value="solar" ${e.grid_charge ? "" : "selected"}>Kun sol</option><option value="solar_grid" ${e.grid_charge ? "selected" : ""}>Sol + billige timer</option></select></td>
        <td>${timeInput('data-bsched="ready_by"', e.ready_by)}</td>
        <td><input type="number" min="1" max="100" step="1" data-bsched="target_soc" value="${e.target_soc === null || e.target_soc === undefined ? "" : e.target_soc}" placeholder="–"></td>
      </tr>`;
    const dl = plan && plan.deadline ? new Date(plan.deadline) : null;
    const next = dl
      ? `Næste mål: ${plan.target_soc} % senest ${DAY_NAMES[(dl.getDay() + 6) % 7].toLowerCase()} kl. ${fmtTime(dl)}${plan.target_hours ? ` (ca. ${fmtNum(plan.target_hours, 1)} t netopladning)` : ""}`
      : "Intet mål-SoC sat – kun prisforskel-reglen lader fra nettet";
    return `
      <div class="sched-wrap">
        <h3>Ugeplan</h3>
        <table class="sched">
          <thead><tr><th>Dag${I("Rækken Alle dage sætter samme værdi på alle ugedage. Dagens række er fremhævet.")}</th><th>Til${I("Smart styring den dag. Fra = ingen kommandoer den dag.")}</th><th>Kilde${I("Kun sol: aldrig netopladning den dag. Sol + billige timer: må lade fra nettet efter prisforskel-reglen og mål-SoC.")}</th><th>Fuldt senest${I("Tidspunkt hvor mål-SoC skal være nået, med netopladning i de billigste timer inden.")}</th><th>Mål-SoC %${I("Ladestand batteriet skal nå inden tidspunktet. Tom = kun prisforskel-reglen afgør netopladning.")}</th></tr></thead>
          <tbody>
            ${row("Alle dage", "all", "all", { enabled: sched.every((e) => e.enabled), grid_charge: sched.every((e) => e.grid_charge), ready_by: sched[0].ready_by, target_soc: sched[0].target_soc })}
            ${sched.map((e, i) => row(DAY_NAMES[i], i === today ? "today" : "", i, e)).join("")}
          </tbody>
        </table>
        <div class="hint">Til: smart styring den dag. Kilde: "Kun sol" lader aldrig fra nettet den dag; "Sol + billige timer" må lade fra nettet efter prisforskel-reglen og mål-SoC. Mål-SoC (valgfrit): batteriet fyldes til dette niveau i de billigste timer inden klokkeslættet – fx 100 % senest kl. 17 før aftenens dyre timer. ${esc(next)}</div>
      </div>`;
  }

  _readBatterySchedule(card) {
    const rows = [...card.querySelectorAll("table.sched tbody tr[data-bday]")].filter((r) => r.dataset.bday !== "all");
    return rows.map((r) => ({
      enabled: r.querySelector('[data-bsched="enabled"]').checked,
      grid_charge: r.querySelector('[data-bsched="grid_charge"]').value === "solar_grid",
      ready_by: normalizeTime(r.querySelector('[data-bsched="ready_by"]').value) || "17:00",
      target_soc: r.querySelector('[data-bsched="target_soc"]').value === "" ? null : Number(r.querySelector('[data-bsched="target_soc"]').value),
    }));
  }

  _renderBatteryPlanStrip(plan, recent) {
    const label = { normal: "Normal", hold: "Hold", charge: "Lad fra nettet" };
    const order = { normal: 0, hold: 1, charge: 2 };
    return this._renderStrip(plan.plan || [], recent, (s) => s.mode, (s) => order[s.mode] || 0, (s) => label[s.mode] || s.mode);
  }

  /** The battery's sensors and command entities. Shown in the settings dialog, and in the form only during the first setup. */
  _batteryEntityFields(b) {
    const v = (k, d = "") => esc(b[k] === undefined || b[k] === null ? d : b[k]);
    const sel = (k, opts, d) => `<select name="${k}">${opts.map(([val, lab]) => `<option value="${val}" ${(b[k] || d) === val ? "selected" : ""}>${lab}</option>`).join("")}</select>`;
    return `
          <div class="form-section">Sensorer</div>
          <div class="form-grid">
            ${this._pickerField("Batteri-SoC (%)", "Sensor med batteriets ladestand i procent. Påkrævet.", "soc_entity", "sensor", b.soc_entity)}
            ${this._pickerField("Batteri-effekt (W, fortegn)", "Én sensor med batteriets effekt, hvor fortegnet viser retningen. Vælg fortegn i feltet ved siden af. Har batteriet separate sensorer, så brug de to felter nedenfor i stedet.", "power_entity", "sensor", b.power_entity, "sensor.… (valgfri)")}
            <label class="field"><span class="fl">Fortegn for batteri-effekt${I("Om sensoren viser positive tal, når batteriet lader, eller når det aflader.")}</span>${sel("power_sign", [["charge_positive", "Positiv = lader"], ["discharge_positive", "Positiv = aflader"]], "charge_positive")}</label>
            ${this._pickerField("…eller ladeeffekt (W)", "Sensor med effekten ind i batteriet, hvis batteriet har separate sensorer for op- og afladning.", "charge_power_entity", "sensor", b.charge_power_entity, "sensor.… (valgfri)")}
            ${this._pickerField("…og afladeeffekt (W)", "Sensor med effekten ud af batteriet, hvis batteriet har separate sensorer for op- og afladning.", "discharge_power_entity", "sensor", b.discharge_power_entity, "sensor.… (valgfri)")}
            ${this._pickerField("Ladet i dag (kWh)", "Sensor med energien ladet ind i batteriet i dag. Vises på kortet Batteri og bruges til Forbrug i dag på forsiden.", "charge_energy_entity", "sensor", b.charge_energy_entity, "sensor.… (valgfri)")}
            ${this._pickerField("Afladet i dag (kWh)", "Sensor med energien afladet fra batteriet i dag. Vises på kortet Batteri og bruges til Forbrug i dag på forsiden.", "discharge_energy_entity", "sensor", b.discharge_energy_entity, "sensor.… (valgfri)")}
            ${this._pickerField("Net import/eksport (W)", "Sensor med effekt til og fra nettet. Vises på Forsiden og bruges til sol-overskud for elbiler.", "grid_power_entity", "sensor", b.grid_power_entity, "sensor.… (valgfri)")}
            <label class="field"><span class="fl">Fortegn for net${I("Om sensoren viser positive tal, når huset køber fra nettet, eller når huset sælger til nettet.")}</span>${sel("grid_sign", [["import_positive", "Positiv = køber"], ["export_positive", "Positiv = sælger"]], "import_positive")}</label>
            ${this._pickerField("Husforbrug (W)", "Sensor med husets samlede forbrug. Vises på Forsiden.", "house_power_entity", "sensor", b.house_power_entity, "sensor.… (valgfri)")}
          </div>
          <div class="form-section">Kommandoer: lad fra nettet (valgfri)${I("Kommandoer der tvinger batteriet til at lade fra nettet, fx en switch som force charge eller en select med værdien Charge. Uden dem vises planen kun.")}</div>
          <div class="form-grid">
            ${this._cmdFields("Start", "charge_start_entity", "charge_start_value", v)}
            ${this._cmdFields("Stop", "charge_stop_entity", "charge_stop_value", v)}
          </div>
          <div class="form-section">Kommandoer: hold batteriet – ingen afladning (valgfri)${I("Kommandoer der stopper afladning, fx en switch som stop discharge eller en select med værdien Hold. Start skal SLÅ AFLADNINGEN FRA, stop skal slå den til igen. Er din switch en 'afladning tilladt'-switch, så vælg den begge steder og skriv 'off' i værdifeltet ved start og 'on' ved stop. Uden dem vises planen kun.")}</div>
          <div class="form-grid">
            ${this._cmdFields("Start", "hold_start_entity", "hold_start_value", v)}
            ${this._cmdFields("Stop", "hold_stop_entity", "hold_stop_value", v)}
          </div>
          <div class="hint" style="margin-top:10px">${ElectricityOptimizerPanel.CMD_HINT} Eksempel med select: start = select.inverter_mode / "Charge", stop = select.inverter_mode / "Self-use". Eksempel med en switch, der tillader afladning, som hold-kommando: start = switch.discharge_enabled / "off", stop = switch.discharge_enabled / "on".</div>`;
  }

  _renderBatteryForm(b) {
    const v = (k, d = "") => esc(b[k] === undefined || b[k] === null ? d : b[k]);
    const errText = ElectricityOptimizerPanel.BATTERY_ERRORS;
    const isNew = !this._battery;
    return `
      <div class="card">
        <h2><ha-icon icon="mdi:home-battery"></ha-icon>${isNew ? "Sæt husbatteri op" : "Rediger husbatteri"}</h2>
        <form class="battery-form">
          <div class="form-section">Batteri</div>
          <div class="form-grid">
            <label class="field"><span class="fl">Kapacitet (kWh)${I("Batteriets brugbare størrelse. Bruges til at beregne, hvor mange timer netopladning tager.")}</span><input name="capacity_kwh" type="number" step="0.1" min="0.1" value="${v("capacity_kwh", 10)}"></label>
            <label class="field"><span class="fl">Maks. ladeeffekt (kW)${I("Højeste effekt batteriet kan lade med. Bruges til planens timeberegning, hovedsikringen og skalaen på Batteri effekt-gaugen.")}</span><input name="max_charge_kw" type="number" step="0.1" min="0.1" value="${v("max_charge_kw", 5)}"></label>
            <label class="field"><span class="fl">Maks. afladeeffekt (kW)${I("Højeste effekt batteriet kan aflade med. Bruges til skalaen på Batteri effekt-gaugen.")}</span><input name="max_discharge_kw" type="number" step="0.1" min="0.1" value="${v("max_discharge_kw", 5)}"></label>
          </div>
          ${isNew ? this._batteryEntityFields(b) : '<div class="hint" style="margin-top:10px">Batteriets sensorer og kommandoer vælges under Indstillinger øverst på Hus batteri-fanen.</div>'}
          ${this._batteryFormError ? `<div class="err">${esc(errText[this._batteryFormError] || this._batteryFormError)}</div>` : ""}
          <div class="row" style="margin-top:14px">
            <button class="btn primary" type="submit" data-baction="save">Gem</button>
            ${isNew ? "" : '<button class="btn" type="button" data-baction="cancel">Annuller</button>'}
            ${isNew ? "" : '<button class="btn danger" type="button" data-baction="delete">Fjern batteri</button>'}
          </div>
        </form>
      </div>`;
  }

  async _onBatteryClick(btn, ev) {
    const action = btn.dataset.baction;
    try {
      if (action === "reset_measurement") {
        this._applyBattery(await this._hass.callWS({ type: "electricity_optimizer/battery/reset_measurement", what: btn.dataset.value }));
        this._maybeRender(true);
      } else if (action === "edit") {
        this._editingBattery = true;
        this._batteryFormError = null;
        this._maybeRender(true);
      } else if (action === "cancel") {
        this._editingBattery = false;
        this._batteryFormError = null;
        this._maybeRender(true);
      } else if (action === "save") {
        ev.preventDefault();
        const form = btn.closest("form");
        const data = {};
        for (const el of form.querySelectorAll("input[name],select[name]")) data[el.name] = el.value;
        try {
          await this._saveBattery(data);
          this._editingBattery = false;
          this._batteryFormError = null;
          this._pendingBatteryForm = null;
        } catch (err) {
          this._batteryFormError = (err && (err.message || err.code)) || String(err);
          if (this._battery) this._battery = { ...this._battery, ...data };
          else this._pendingBatteryForm = data;
        }
        this._maybeRender(true);
      } else if (action === "delete") {
        if (!window.confirm("Fjern husbatteriet fra Electricity Optimizer?")) return;
        const res = await this._hass.callWS({ type: "electricity_optimizer/battery/delete" });
        this._applyBattery(res);
        this._editingBattery = true;
        this._pendingBatteryForm = null;
        this._maybeRender(true);
      } else if (action === "override") {
        await this._saveBattery({ override: btn.dataset.value });
        this._maybeRender(true);
      }
    } catch (err) {
      this._batteryError = err && err.message ? err.message : String(err);
      this._maybeRender(true);
    }
  }

}

if (!customElements.get("electricity-optimizer-panel")) {
  customElements.define("electricity-optimizer-panel", ElectricityOptimizerPanel);
}
