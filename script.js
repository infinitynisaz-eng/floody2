/* ============================================================
   FLOODY RIVERING — script.js
   Sri Lankan river & flood monitoring dashboard (demo build)

   ARCHITECTURE
   ------------
   1. SNAPSHOT DATA      — frozen demo readings + official flood marks
   2. DATA SOURCE LAYER  — one interface feeds the whole UI
                           (swap in a live HMIS/DMC API later)
   3. RENDERERS          — DOM builders for every section
   4. CHARTS             — Chart.js renderers
   5. MAP                — Leaflet station map
   6. INTERACTIONS       — nav, watchlist, modals, form, clock
   ============================================================ */
'use strict';

/* ============================================================
   1. SNAPSHOT DATA — captured 7 Dec 2026, ~13:05 IST (+05:30)
   Thresholds (alert / minor / major) are the OFFICIAL published
   station marks (Department of Irrigation gauges, mirrored by
   waterlevels.lk). Levels are the snapshot readings.
   ============================================================ */
const SNAPSHOT = {
  capturedAt: '7 Dec 2026, 13:05 IST (+05:30)',
  capturedISO: '2026-12-07T13:05:00+05:30',
  label: 'DEMO SNAPSHOT'
};

const STATIONS = [
  { id: 'kitulgala',    station: 'Kitulgala',        river: 'Kelani Ganga',  lat: 6.989,  lng: 80.411,
    level: 1.89,  alert: 3.0,  minor: 4.0,  major: 6.0,  trendPerHour: -0.01,
    rain24: 51,   rain3: 3.7,  rainSrc: 'Irrigation Dept gauge' },
  { id: 'holombuwa',    station: 'Holombuwa',        river: 'Gurugoda Oya',  lat: 7.185,  lng: 80.275,
    level: 2.30,  alert: 3.0,  minor: 4.0,  major: 6.0,  trendPerHour: 0.34,
    rain24: 42,   rain3: 17,   rainSrc: 'Irrigation Dept gauge' },
  { id: 'glencourse',   station: 'Glencourse',       river: 'Kelani Ganga',  lat: 6.977,  lng: 80.216,
    level: 10.49, alert: 15.0, minor: 15.5, major: 19.0, trendPerHour: 0.06,
    rain24: 36,   rain3: 16,   rainSrc: 'Irrigation Dept gauge' },
  { id: 'hanwella',     station: 'Hanwella',         river: 'Kelani Ganga',  lat: 6.901,  lng: 80.082,
    level: 2.20,  alert: 6.5,  minor: 7.5,  major: 9.5,  trendPerHour: -0.03,
    rain24: 28,   rain3: 19,   rainSrc: 'Irrigation Dept gauge' },
  { id: 'nagalagam',    station: 'Nagalagam Street', river: 'Kelani Ganga',  lat: 6.959,  lng: 79.876,
    level: 0.61,  alert: 1.22, minor: 1.52, major: 2.13, trendPerHour: 0.06,
    rain24: null, rain3: null, rainSrc: 'No gauge on site — Met Dept Colombo, 6 km' },
  { id: 'ratnapura',    station: 'Ratnapura',        river: 'Kalu Ganga',    lat: 6.683,  lng: 80.400,
    level: 1.92,  alert: 5.2,  minor: 7.5,  major: 9.5,  trendPerHour: -0.02,
    rain24: 32,   rain3: 0.3,  rainSrc: 'Irrigation Dept gauge' },
  { id: 'baddegama',    station: 'Baddegama',        river: 'Gin Ganga',     lat: 6.180,  lng: 80.180,
    level: 2.67,  alert: 3.5,  minor: 4.0,  major: 5.0,  trendPerHour: -0.01,
    rain24: 10,   rain3: 0,    rainSrc: 'Irrigation Dept gauge' },
  { id: 'panadugama',   station: 'Panadugama',       river: 'Nilwala Ganga', lat: 6.183,  lng: 80.469,
    level: 5.92,  alert: 5.0,  minor: 6.0,  major: 7.5,  trendPerHour: -0.03,
    rain24: 36,   rain3: 0,    rainSrc: 'Met Dept Akuressa, 1.1 km',
    peak: { level: 6.22, time: '04:36 IST' } },
  { id: 'peradeniya',   station: 'Peradeniya',       river: 'Mahaweli Ganga',lat: 7.257,  lng: 80.593,
    level: 4.60,  alert: 5.0,  minor: 7.0,  major: 9.0,  trendPerHour: -0.02,
    rain24: 99,   rain3: 12,   rainSrc: 'Irrigation Dept gauge' }
];

/* ---------- status model (5 levels, official marks) ---------- */
const STATUS = {
  normal:   { key: 'normal',   label: 'Normal',      color: 'var(--normal)',   icon: 'circle-check-big' },
  alert:    { key: 'alert',    label: 'Alert',       color: 'var(--alert)',    icon: 'triangle-alert' },
  minor:    { key: 'minor',    label: 'Minor Flood', color: 'var(--minor)',    icon: 'octagon-alert' },
  major:    { key: 'major',    label: 'Major Flood', color: 'var(--major)',    icon: 'siren' },
  critical: { key: 'critical', label: 'Critical',    color: 'var(--critical)', icon: 'skull' }
};

function statusOf(st) {
  if (st.level > st.major)  return STATUS.critical;
  if (st.level >= st.major) return STATUS.major;
  if (st.level >= st.minor) return STATUS.minor;
  if (st.level >= st.alert) return STATUS.alert;
  return STATUS.normal;
}

const fmt = (n, d = 2) => n == null ? '—' : n.toFixed(d);
const sign = n => (n > 0 ? '+' : '') + fmt(n);

/* ============================================================
   2. DATA SOURCE LAYER
   Every renderer reads through this object only. To go live,
   implement the same methods against the official feed, e.g.:

     const HmisLiveSource = {
       async getStations() {
         const res = await fetch('https://<hmis-api>/stations');
         return res.json(); // -> same shape as STATIONS
       }
     };

   Official feeds to integrate (see About section):
   • Dept. of Irrigation — Hydrological Monitoring & Info System (HMIS)
   • Disaster Management Centre (DMC) — flood warning bulletins
   • Dept. of Meteorology — rainfall observations & forecasts
   ============================================================ */
const SnapshotSource = {
  kind: 'snapshot',
  getSnapshotMeta: () => SNAPSHOT,
  getStations:     () => STATIONS,
  getStation:  id  => STATIONS.find(s => s.id === id)
};
const DataSource = SnapshotSource;   // <- swap for HmisLiveSource when available

/* ============================================================
   Utilities — deterministic pseudo-random series for demo charts
   ============================================================ */
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function seedFrom(str) {
  let h = 1779033703;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}

/** Illustrative 24 h level history ending at the snapshot level. */
function history24(st) {
  const rnd = mulberry32(seedFrom(st.id));
  const pts = [];
  if (st.peak) {
    // Panadugama: shaped to match the reported overnight rise that
    // peaked at 6.22 m around 04:36 IST, then receded.
    const peakHour = 15;               // index of 04:00 (series starts 13:00 prev day)
    for (let h = 0; h < 24; h++) {
      let v;
      if (h <= peakHour) {
        const t = h / peakHour;
        v = 4.55 + (st.peak.level - 4.55) * Math.pow(t, 1.6) + (rnd() - 0.5) * 0.12;
      } else {
        const t = (h - peakHour) / (23 - peakHour);
        v = st.peak.level - (st.peak.level - st.level) * Math.pow(t, 0.85) + (rnd() - 0.5) * 0.08;
      }
      pts.push(Math.round(v * 100) / 100);
    }
    return pts;
  }
  // generic: random walk with drift toward the snapshot value
  const vals = new Array(24);
  vals[23] = st.level;
  for (let h = 22; h >= 0; h--) {
    const drift = st.trendPerHour;
    const sigma = Math.max(st.alert * 0.012, 0.02);
    vals[h] = vals[h + 1] - drift + (rnd() - 0.5) * 2 * sigma;
    const floor = st.alert * 0.25;
    if (vals[h] < floor) vals[h] = floor + rnd() * sigma;
  }
  return vals.map(v => Math.round(v * 100) / 100);
}

/** Illustrative 7-day rainfall, anchored to the real 24 h total. */
function rain7(st) {
  const rnd = mulberry32(seedFrom(st.id + ':rain'));
  const days = [];
  for (let d = 6; d >= 0; d--) {
    days.push(d === 0 ? st.rain24 : Math.round(st.rain24 * (0.35 + rnd() * 0.85)));
  }
  return days;
}

const HOURS_24 = Array.from({ length: 24 }, (_, i) => {
  const dt = new Date(Date.parse(SNAPSHOT.capturedISO) - (23 - i) * 3600e3);
  return dt.toLocaleString('en-GB', { timeZone: 'Asia/Colombo', hour: '2-digit', minute: '2-digit' });
});
const DAYS_7 = Array.from({ length: 7 }, (_, i) => {
  const dt = new Date(Date.parse(SNAPSHOT.capturedISO) - (6 - i) * 86400e3);
  return dt.toLocaleString('en-GB', { timeZone: 'Asia/Colombo', weekday: 'short' });
});

/* ============================================================
   3. RENDERERS
   ============================================================ */
const $  = sel => document.querySelector(sel);
const icons = () => window.lucide && lucide.createIcons();

function trendInfo(st) {
  const d3 = st.trendPerHour * 3;
  if (Math.abs(st.trendPerHour) < 0.005) {
    return { cls: 'tr-flat', icon: 'minus', label: 'Stable · 3 h change ' + sign(d3) + ' m' };
  }
  return st.trendPerHour > 0
    ? { cls: 'tr-up', icon: 'trending-up', label: 'Rising · 3 h ' + sign(d3) + ' m' }
    : { cls: 'tr-down', icon: 'trending-down', label: 'Falling · 3 h ' + sign(d3) + ' m' };
}

/* ---------- clock (Asia/Colombo) ---------- */
function startClock() {
  const timeFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Colombo', hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const dateFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Colombo', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const tick = () => {
    const now = new Date();
    $('#clockTime').textContent = timeFmt.format(now) + ' IST';
    $('#clockDate').textContent = dateFmt.format(now);
    const ageMin = Math.max(0, Math.round((now - Date.parse(SNAPSHOT.capturedISO)) / 60e3));
    const age = ageMin < 60 ? ageMin + ' min ago' : Math.round(ageMin / 60) + ' h ago';
    $('#snapshotAge').textContent = 'SNAPSHOT ' + age.toUpperCase();
  };
  tick();
  setInterval(tick, 1000);
}

/* ---------- ticker ---------- */
function renderTicker() {
  const items = [
    { sev: 'var(--alert)',  text: 'NILWALA GANGA @ PANADUGAMA — 0.92 m ABOVE ALERT MARK · FALLING' },
    { sev: 'var(--cyan)',   text: 'GUROGODA OYA @ HOLOMBUWA RISING +0.34 m/h · +1.3 m IN 7 h' },
    { sev: 'var(--cyan)',   text: 'MAHAWELI GANGA @ PERADENIYA — 0.40 m BELOW ALERT AFTER 99 mm RAIN / 24 h' },
    { sev: 'var(--faint)',  text: 'DEMO SNAPSHOT 7 DEC 2026 13:05 IST — NOT AN OFFICIAL WARNING · EMERGENCY 117' }
  ];
  const html = items.map(i =>
    `<span class="tk-item"><span class="tk-sev" style="background:${i.sev};box-shadow:0 0 6px ${i.sev}"></span>${i.text}</span>`
  ).join('');
  $('#tickerTrack').innerHTML = html + html;   // duplicated for the seamless loop
}

/* ---------- hero ---------- */
function renderHeroStats() {
  const sts = DataSource.getStations();
  const aboveAlert = sts.filter(s => statusOf(s).key !== 'normal').length;
  const maxRain = sts.reduce((a, b) => ((b.rain24 || 0) > (a.rain24 || 0) ? b : a));
  const tiles = [
    { v: sts.length,            l: 'Stations reporting' },
    { v: aboveAlert,            l: 'Above alert mark', c: aboveAlert ? 'var(--alert)' : 'var(--normal)' },
    { v: fmt(maxRain.rain24, 0) + '<small> mm</small>', l: 'Max 24 h rain — ' + maxRain.station },
    { v: '13:05',               l: 'Snapshot (IST)' }
  ];
  $('#heroStats').innerHTML = tiles.map(t =>
    `<div class="stat-tile"><b style="${t.c ? 'color:' + t.c : ''}">${t.v}</b><span>${t.l}</span></div>`
  ).join('');
}

function renderFeatured(st) {
  const s = statusOf(st);
  const tr = trendInfo(st);
  const pct = Math.min(97, Math.max(4, (st.level / (st.major * 1.08)) * 100));
  const aT = (st.alert / (st.major * 1.08)) * 100;
  const mT = (st.minor / (st.major * 1.08)) * 100;
  const MjT = (st.major / (st.major * 1.08)) * 100;
  $('#heroFeatured').innerHTML = `
    <div class="gauge-row">
      <div class="gauge" aria-hidden="true">
        <div class="gauge-water" style="height:${pct}%">
          <div class="gauge-wave">
            <svg viewBox="0 0 120 10" preserveAspectRatio="none">
              <path d="M0 5 Q7.5 0 15 5 T30 5 T45 5 T60 5 T75 5 T90 5 T105 5 T120 5 V10 H0 Z" fill="rgba(120,220,255,.5)"/>
            </svg>
          </div>
        </div>
        <div class="gauge-marks">
          <i style="bottom:${aT}%"><b>A</b></i>
          <i style="bottom:${mT}%"><b>MN</b></i>
          <i style="bottom:${MjT}%"><b>MJ</b></i>
        </div>
      </div>
      <div class="gauge-meta">
        <span class="gauge-station">${st.station}</span>
        <span class="gauge-river">${st.river}</span>
        <span class="gauge-level">${fmt(st.level)} <small>m</small></span>
        <span class="gauge-delta ${tr.cls}"><i data-lucide="${tr.icon}"></i>${tr.label}</span>
        <span class="lg lg-${s.key}" style="align-self:flex-start"><i data-lucide="${s.icon}"></i>${s.label}</span>
      </div>
    </div>`;
  icons();
}

/* ---------- watchlist ---------- */
function renderWatchlist(selectedId) {
  $('#watchlist').innerHTML = DataSource.getStations().map(st => {
    const s = statusOf(st);
    return `
    <li>
      <button class="watch-item ${st.id === selectedId ? 'is-selected' : ''}" data-station="${st.id}" aria-pressed="${st.id === selectedId}">
        <span class="led" style="background:${s.color};box-shadow:0 0 8px ${s.color}" aria-hidden="true"></span>
        <span>
          <span class="wi-name">${st.station}</span>
          <span class="wi-river">${st.river}</span>
        </span>
        <span class="wi-level">${fmt(st.level)} <small>m</small></span>
      </button>
    </li>`;
  }).join('');
}

/* ---------- situation rail & alert grid ---------- */
function alertCards() {
  const pan  = DataSource.getStation('panadugama');
  const hol  = DataSource.getStation('holombuwa');
  const per  = DataSource.getStation('peradeniya');
  return [
    {
      sev: 'var(--alert)', sevLabel: 'ALERT', time: '13:05 IST',
      title: `${pan.river} at ${pan.station} — above alert mark`,
      body: `Level is <b>${fmt(pan.level)} m</b>, <b>${fmt(pan.level - pan.alert)} m above</b> the alert mark and <b>${fmt(pan.minor - pan.level)} m below</b> minor flood. Falling ${fmt(Math.abs(pan.trendPerHour))} m/h after a ${fmt(pan.peak.level)} m peak at ${pan.peak.time} that briefly crossed the minor flood mark.`,
      readings: [`Now <b>${fmt(pan.level)} m</b>`, `Alert ${fmt(pan.alert)} m`, `Minor ${fmt(pan.minor)} m`, 'Trend ↓ falling']
    },
    {
      sev: 'var(--cyan)', sevLabel: 'WATCH', time: '13:05 IST',
      title: `${hol.river} at ${hol.station} — rising rapidly`,
      body: `Level up <b>+1.3 m in 7 hours</b> and still climbing at <b>+${fmt(hol.trendPerHour)} m/h</b> after ${fmt(hol.rain24, 0)} mm of rain in 24 h. Now ${fmt(hol.alert - hol.level)} m below the alert mark — the rise is expected downstream at Glencourse and Hanwella first.`,
      readings: [`Now <b>${fmt(hol.level)} m</b>`, `Alert ${fmt(hol.alert)} m`, `Rain ${fmt(hol.rain24, 0)} mm/24h`, 'Trend ↑ rising']
    },
    {
      sev: 'var(--cyan)', sevLabel: 'WATCH', time: '13:05 IST',
      title: `${per.river} at ${per.station} — heavy catchment rain`,
      body: `<b>${fmt(per.rain24, 0)} mm of rain in 24 h</b> over the catchment (12 mm in the last 3 h). The river is ${fmt(per.alert - per.level)} m below the alert mark and falling slowly, but street water is possible in Peradeniya and Kandy after showers like these.`,
      readings: [`Now <b>${fmt(per.level)} m</b>`, `Alert ${fmt(per.alert)} m`, `Rain ${fmt(per.rain24, 0)} mm/24h`, 'Trend ↓ falling']
    }
  ];
}

function renderRail() {
  $('#railAlerts').innerHTML = alertCards().slice(0, 2).map(c => `
    <article class="alert-card" style="--sev:${c.sev}">
      <div class="ac-head">
        <span class="ac-sev">${c.sevLabel}</span>
        <span class="ac-time mono">${c.time}</span>
      </div>
      <div class="ac-title">${c.title}</div>
      <div class="ac-body">${c.body}</div>
    </article>`).join('');
}

function renderAlertGrid() {
  $('#alertGrid').innerHTML = alertCards().map(c => `
    <article class="alert-card" style="--sev:${c.sev}">
      <div class="ac-head">
        <span class="ac-sev">${c.sevLabel}</span>
        <span class="ac-time mono">${c.time}</span>
      </div>
      <div class="ac-title">${c.title}</div>
      <div class="ac-body">${c.body}</div>
      <div class="ac-readings">${c.readings.map(r => `<span>${r}</span>`).join('')}</div>
    </article>`).join('');
}

/* ---------- station cards ---------- */
function renderStationCards() {
  $('#stationGrid').innerHTML = DataSource.getStations().map((st, i) => {
    const s = statusOf(st);
    const tr = trendInfo(st);
    const scale = st.major * 1.08;
    const pct = Math.min(97, Math.max(3, (st.level / scale) * 100));
    const tk = v => Math.min(97, (v / scale) * 100);
    const change3h = st.trendPerHour * 3;
    const prev = st.level - change3h;
    return `
    <article class="station-card glass" style="--sev:${s.color};animation-delay:${i * 55}ms">
      <div class="sc-head">
        <span class="sc-icon"><i data-lucide="waves"></i></span>
        <div class="sc-names">
          <h3>${st.station}</h3>
          <span class="sc-river">${st.river}</span>
        </div>
        <span class="lg lg-${s.key}"><i data-lucide="${s.icon}"></i>${s.label}</span>
      </div>
      <div class="sc-reading">
        <span class="sc-level">${fmt(st.level)} <small>m</small></span>
        <span class="sc-trend ${tr.cls}"><i data-lucide="${tr.icon}"></i>${tr.label}</span>
      </div>
      <div>
        <div class="sc-gauge" role="img" aria-label="Water level ${fmt(st.level)} metres, status ${s.label}">
          <div class="sc-gauge-fill" style="width:${pct}%"></div>
          <span class="sc-gauge-tick" style="left:${tk(st.alert)}%"><i>A ${fmt(st.alert, 1)}</i></span>
          <span class="sc-gauge-tick" style="left:${tk(st.minor)}%"><i>MN ${fmt(st.minor, 1)}</i></span>
          <span class="sc-gauge-tick" style="left:${tk(st.major)}%"><i>MJ ${fmt(st.major, 1)}</i></span>
        </div>
        <div class="sc-thresh">
          <div class="t-alert"><b>${fmt(st.alert)} m</b><span>Alert</span></div>
          <div class="t-minor"><b>${fmt(st.minor)} m</b><span>Minor</span></div>
          <div class="t-major"><b>${fmt(st.major)} m</b><span>Major</span></div>
        </div>
      </div>
      <div class="sc-foot">
        <span class="sc-updated">PREV ${fmt(prev)} m · 13:05 IST</span>
        <button class="sc-maplink" data-focus="${st.id}"><i data-lucide="locate-fixed"></i>MAP</button>
      </div>
    </article>`;
  }).join('');
  icons();
}

/* ---------- rainfall cards ---------- */
function renderRainCards() {
  $('#rainCards').innerHTML = DataSource.getStations().map(st => {
    const heavy = (st.rain24 || 0) >= 60;
    const barPct = st.rain24 == null ? 0 : Math.min(100, (st.rain24 / 100) * 100);
    return `
    <div class="rain-card glass">
      <div class="rc-head">
        <i data-lucide="cloud-rain"></i>
        <span class="rc-station">${st.station}</span>
        <span class="rc-src">${st.rainSrc.toUpperCase()}</span>
      </div>
      <div class="rc-value">${st.rain24 == null ? '—' : fmt(st.rain24, 0) + ' <small>mm / 24 h</small>'}</div>
      <div class="rc-sub">${st.rain3 != null ? 'Last 3 h: ' + fmt(st.rain3, 1) + ' mm · ' : ''}${st.rain24 == null ? 'No on-site gauge in snapshot' : (heavy ? 'Heavy — flood-producing rain' : 'Moderate accumulations')}</div>
      <div class="rc-bar ${heavy ? 'rc-heavy' : ''}"><i style="width:${barPct}%"></i></div>
    </div>`;
  }).join('');
  icons();
}

/* ============================================================
   4. CHARTS
   ============================================================ */
Chart.defaults.font.family = "'JetBrains Mono', monospace";
Chart.defaults.font.size = 10;
Chart.defaults.color = '#8b9bb8';
Chart.defaults.borderColor = 'rgba(26,37,64,.55)';
Chart.defaults.animation.duration = 900;
Chart.defaults.animation.easing = 'easeOutQuart';

const gridCfg = { color: 'rgba(26,37,64,.45)', drawTicks: false };
const legendCfg = { labels: { boxWidth: 10, boxHeight: 2, padding: 14, font: { size: 10 } } };

function thresholdDataset(label, value, color) {
  return {
    type: 'line', label, data: Array(24).fill(value),
    borderColor: color, borderDash: [6, 5], borderWidth: 1.4,
    pointRadius: 0, fill: false, tension: 0
  };
}

function renderLevelChart(st) {
  const s = statusOf(st);
  $('#levelChartTitle').textContent = `24-HOUR WATER LEVEL — ${st.station.toUpperCase()}`;
  return new Chart($('#levelChart'), {
    data: {
      labels: HOURS_24,
      datasets: [
        {
          type: 'line', label: 'Water level (m)',
          data: history24(st),
          borderColor: s.color, borderWidth: 2,
          pointRadius: 0, pointHoverRadius: 4,
          tension: 0.35, fill: true,
          backgroundColor: ctx => {
            const g = ctx.chart.ctx.createLinearGradient(0, 0, 0, ctx.chart.height);
            g.addColorStop(0, 'rgba(34,211,238,.22)');
            g.addColorStop(1, 'rgba(34,211,238,0)');
            return g;
          }
        },
        thresholdDataset('Alert ' + fmt(st.alert, 1) + ' m', st.alert, '#fbbf24'),
        thresholdDataset('Minor ' + fmt(st.minor, 1) + ' m', st.minor, '#fb923c'),
        thresholdDataset('Major ' + fmt(st.major, 1) + ' m', st.major, '#f87171')
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: legendCfg },
      scales: {
        x: { grid: gridCfg, ticks: { maxTicksLimit: 8, font: { size: 9 } } },
        y: { grid: gridCfg, title: { display: true, text: 'metres', font: { size: 9 } } }
      }
    }
  });
}

function renderTrendChart() {
  const sts = DataSource.getStations();
  const d3 = sts.map(s => Math.round(s.trendPerHour * 3 * 1000) / 1000);
  new Chart($('#trendChart'), {
    type: 'bar',
    data: {
      labels: sts.map(s => s.station),
      datasets: [{
        label: '3-hour change (m)',
        data: d3,
        backgroundColor: d3.map(v => v >= 0.1 ? 'rgba(251,146,60,.75)' : v > 0 ? 'rgba(251,191,36,.7)' : 'rgba(34,211,238,.65)'),
        borderColor: d3.map(v => v >= 0.1 ? '#fb923c' : v > 0 ? '#fbbf24' : '#22d3ee'),
        borderWidth: 1, borderRadius: 5, maxBarThickness: 26
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 8.5 }, maxRotation: 55, minRotation: 40 } },
        y: { grid: gridCfg, title: { display: true, text: 'm / 3 h', font: { size: 9 } } }
      }
    }
  });
}

function renderRainCharts() {
  const sts = DataSource.getStations().filter(s => s.rain24 != null);
  new Chart($('#rain24Chart'), {
    type: 'bar',
    data: {
      labels: sts.map(s => s.station),
      datasets: [{
        label: 'mm / 24 h',
        data: sts.map(s => s.rain24),
        backgroundColor: sts.map(s => s.rain24 >= 60 ? 'rgba(248,113,113,.7)' : s.rain24 >= 30 ? 'rgba(34,211,238,.6)' : 'rgba(52,211,153,.55)'),
        borderColor: sts.map(s => s.rain24 >= 60 ? '#f87171' : s.rain24 >= 30 ? '#22d3ee' : '#34d399'),
        borderWidth: 1, borderRadius: 5, maxBarThickness: 30
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 8.5 }, maxRotation: 55, minRotation: 40 } },
        y: { grid: gridCfg, title: { display: true, text: 'mm', font: { size: 9 } } }
      }
    }
  });

  const focus = DataSource.getStation('peradeniya');
  new Chart($('#rain7Chart'), {
    type: 'line',
    data: {
      labels: DAYS_7,
      datasets: [{
        label: `Daily rain — ${focus.station} (demo series)`,
        data: rain7(focus),
        borderColor: '#2dd4bf', borderWidth: 2, tension: 0.35,
        pointRadius: 3, pointBackgroundColor: '#2dd4bf',
        fill: true,
        backgroundColor: ctx => {
          const g = ctx.chart.ctx.createLinearGradient(0, 0, 0, ctx.chart.height);
          g.addColorStop(0, 'rgba(45,212,191,.25)');
          g.addColorStop(1, 'rgba(45,212,191,0)');
          return g;
        }
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: legendCfg },
      scales: {
        x: { grid: gridCfg },
        y: { grid: gridCfg, title: { display: true, text: 'mm / day', font: { size: 9 } } }
      }
    }
  });
}

/* ============================================================
   5. MAP — Leaflet + OpenStreetMap/CARTO dark tiles
   ============================================================ */
let map, markers = {};
function renderMap() {
  map = L.map('map', { scrollWheelZoom: true, attributionControl: true }).setView([7.45, 80.35], 8);

  // Dark basemap: Esri World Dark Gray (free for web use with attribution).
  const esriAttr = 'Esri, HERE, Garmin, FAO, NOAA, USGS, © OpenStreetMap contributors';
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
    attribution: esriAttr, maxZoom: 16
  }).addTo(map);
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 16, pane: 'shadowPane'
  }).addTo(map);

  // Fallback: if the basemap cannot load (blocked network), switch to a
  // labelled grid mode so the map never renders as a blank black canvas.
  let tileFails = 0;
  map.on('tileerror', () => {
    if (++tileFails !== 8) return;
    const el = document.getElementById('map');
    el.classList.add('map-offline');
    const note = document.createElement('div');
    note.className = 'offline-note';
    note.textContent = 'BASEMAP UNAVAILABLE — GRID MODE';
    el.appendChild(note);
  });

  DataSource.getStations().forEach(st => {
    const s = statusOf(st);
    const isAlert = s.key !== 'normal';
    const icon = L.divIcon({
      className: '',
      html: `<div class="map-marker ${isAlert ? 'mm-alert' : ''}" style="--c:${s.color}"><span class="mm-ring"></span><span class="mm-dot"></span></div>`,
      iconSize: [26, 26], iconAnchor: [13, 13], popupAnchor: [0, -14]
    });
    const tr = trendInfo(st);
    const mk = L.marker([st.lat, st.lng], { icon, title: `${st.station} — ${st.river}` })
      .addTo(map)
      .bindPopup(`
        <div class="pp-name">${st.station}</div>
        <div class="pp-river">${st.river}</div>
        <div class="pp-level" style="color:${s.color}">${fmt(st.level)} m</div>
        <div>${tr.label} · 24 h rain: ${st.rain24 == null ? 'n/a' : fmt(st.rain24, 0) + ' mm'}</div>
        <div style="margin-top:4px;color:var(--faint);font-size:10px">SNAPSHOT 13:05 IST · DEMO DATA</div>
      `);
    markers[st.id] = mk;
  });
}

/* ============================================================
   6. INTERACTIONS
   ============================================================ */
let levelChartInst = null;
let selectedId = 'panadugama';

function selectStation(id, { fly = false } = {}) {
  selectedId = id;
  const st = DataSource.getStation(id);
  renderFeatured(st);
  renderWatchlist(id);
  $('#stationSelect').value = id;

  if (levelChartInst) levelChartInst.destroy();
  levelChartInst = renderLevelChart(st);

  if (fly && map) {
    map.flyTo([st.lat, st.lng], 10, { duration: 0.9 });
    setTimeout(() => markers[id] && markers[id].openPopup(), 950);
  }
}

function initInteractions() {
  // watchlist + station-card map buttons (event delegation)
  document.addEventListener('click', e => {
    const w = e.target.closest('[data-station]');
    if (w) { selectStation(w.dataset.station); return; }
    const f = e.target.closest('[data-focus]');
    if (f) {
      selectStation(f.dataset.focus, { fly: true });
      document.getElementById('monitoring').scrollIntoView({ behavior: 'smooth' });
    }
  });

  $('#stationSelect').addEventListener('change', e => selectStation(e.target.value, { fly: true }));

  // mobile nav
  const nav = $('#mainnav'), toggle = $('#navToggle');
  toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    toggle.innerHTML = `<i data-lucide="${open ? 'x' : 'menu'}"></i>`;
    icons();
  });
  nav.addEventListener('click', e => {
    if (e.target.closest('a')) {
      nav.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.innerHTML = '<i data-lucide="menu"></i>';
      icons();
    }
  });

  // scrollspy
  const links = [...document.querySelectorAll('.navlink')];
  const spy = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (en.isIntersecting) {
        links.forEach(l => l.classList.toggle('is-active', l.getAttribute('href') === '#' + en.target.id));
      }
    });
  }, { rootMargin: '-38% 0px -55% 0px' });
  ['home', 'monitoring', 'rivers', 'rainfall', 'alerts', 'about'].forEach(id => {
    const el = document.getElementById(id);
    if (el) spy.observe(el);
  });

  // modals
  let lastFocus = null;
  const openModal = id => {
    const m = document.getElementById(id);
    if (!m) return;
    lastFocus = document.activeElement;
    m.hidden = false;
    document.body.style.overflow = 'hidden';
    m.querySelector('.modal-close').focus();
  };
  const closeModal = m => {
    m.hidden = true;
    document.body.style.overflow = '';
    if (lastFocus) lastFocus.focus();
  };
  document.addEventListener('click', e => {
    const opener = e.target.closest('[data-modal]');
    if (opener) { openModal(opener.dataset.modal); return; }
    if (e.target.closest('[data-close]')) { closeModal(e.target.closest('.modal')); return; }
    if (e.target.classList && e.target.classList.contains('modal')) closeModal(e.target);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') document.querySelectorAll('.modal:not([hidden])').forEach(closeModal);
  });

  // contact form (demo: validate + store locally, no server)
  const form = $('#contactForm');
  form.addEventListener('submit', e => {
    e.preventDefault();
    let ok = true;
    const fields = {
      name:    v => v.trim().length >= 2,
      email:   v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()),
      message: v => v.trim().length >= 10
    };
    Object.entries(fields).forEach(([name, valid]) => {
      const input = form.elements[name];
      const good = valid(input.value);
      input.closest('.field').classList.toggle('is-invalid', !good);
      if (!good) ok = false;
    });
    const status = $('#contactStatus');
    if (!ok) { status.textContent = 'Please fix the highlighted fields.'; status.style.color = 'var(--major)'; return; }
    const box = JSON.parse(localStorage.getItem('fr_contact_messages') || '[]');
    box.push({ name: form.elements.name.value.trim(), email: form.elements.email.value.trim(), message: form.elements.message.value.trim(), at: new Date().toISOString() });
    localStorage.setItem('fr_contact_messages', JSON.stringify(box));
    status.style.color = 'var(--mint)';
    status.textContent = `Saved locally (${box.length} stored). Demo build — nothing was sent to a server.`;
    form.reset();
  });
}

/* ============================================================
   INIT
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {
  startClock();
  renderTicker();
  renderHeroStats();
  renderStationCards();
  renderRainCards();
  renderRail();
  renderAlertGrid();
  renderMap();

  $('#stationSelect').innerHTML = DataSource.getStations()
    .map(s => `<option value="${s.id}">${s.station} — ${s.river}</option>`).join('');

  renderWatchlist(selectedId);
  renderFeatured(DataSource.getStation(selectedId));
  levelChartInst = renderLevelChart(DataSource.getStation(selectedId));
  renderTrendChart();
  renderRainCharts();

  initInteractions();
  icons();
});
