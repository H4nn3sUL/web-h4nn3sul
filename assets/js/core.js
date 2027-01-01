/* ==========================================================================
   h4nn3sul · core.js — shared runtime (no dependencies)
   Settings & theme · storage (+legacy migration) · icons · toasts · dialogs
   command palette · focus timer engine · weather · expression engine
   ========================================================================== */
(() => {
  'use strict';
  const doc = document;
  const root = doc.documentElement;
  const $ = (sel, ctx = doc) => ctx.querySelector(sel);
  const $$ = (sel, ctx = doc) => Array.from(ctx.querySelectorAll(sel));

  /* ------------------------------------------------------------------ *
   * Icons (inline SVG, 24px grid, stroke-based)
   * ------------------------------------------------------------------ */
  const ICONS = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
    news: '<path d="M4 4h13v16H5a1 1 0 0 1-1-1z"/><path d="M17 8h3v11a1 1 0 0 1-1 1h-2"/><path d="M7 8h7M7 12h7M7 16h4"/>',
    chart: '<path d="M3 3v18h18"/><path d="m7 14 4-4 3 3 5-6"/>',
    sigma: '<path d="M18 4H6l6 8-6 8h12"/>',
    flask: '<path d="M9 3h6"/><path d="M10 3v6l-5.5 9.5A1.5 1.5 0 0 0 5.8 21h12.4a1.5 1.5 0 0 0 1.3-2.5L14 9V3"/><path d="M7.5 15h9"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
    command: '<path d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3"/>',
    arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    arrowUpRight: '<path d="M7 17 17 7M8 7h9v9"/>',
    play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none"/>',
    pause: '<rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/>',
    rotate: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    volume: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
    mute: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="m16 9 5 5M21 9l-5 5"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
    pencil: '<path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3z"/><path d="m14 5.5 4.5 4.5"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
    sparkles: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    cloud: '<path d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 10.5 3.75 3.75 0 0 1 17.5 18z"/>',
    cloudSun: '<path d="M12 3V1.5M6.5 4.5 5.4 3.4M17.5 4.5l1.1-1.1"/><circle cx="12" cy="8" r="3"/><path d="M7 20a4 4 0 0 1-.5-7.96A5.5 5.5 0 0 1 17 13.5 3.2 3.2 0 0 1 16.5 20z"/>',
    rain: '<path d="M7 16a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 8.5 3.75 3.75 0 0 1 17.5 16z"/><path d="M8 19v2M12 18v3M16 19v2"/>',
    snow: '<path d="M7 15a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 7.5 3.75 3.75 0 0 1 17.5 15z"/><path d="M8 19h.01M12 18h.01M16 19h.01M10 21h.01M14 21h.01"/>',
    lightning: '<path d="M7 15a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 7.5 3.75 3.75 0 0 1 17.5 15z"/><path d="m13 13-3 5h4l-1 4"/>',
    fog: '<path d="M7 13a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 5.5 3.75 3.75 0 0 1 17.5 13z"/><path d="M5 17h14M8 21h8"/>',
    droplet: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
    wind: '<path d="M3 8h10a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7a2.5 2.5 0 1 1-2.5 2.5"/>',
    thermometer: '<path d="M14 14.8V5a2 2 0 1 0-4 0v9.8a4 4 0 1 0 4 0z"/>',
    sunrise: '<path d="M12 3v5M5.6 10.6 4.2 9.2M18.4 10.6l1.4-1.4M2 18h20M6 18a6 6 0 0 1 12 0M8 22h8M4 14h2M18 14h2"/>',
    sunset: '<path d="m8 6 4-4 4 4M12 2v6M5.6 13.6 4.2 12.2M18.4 13.6l1.4-1.4M2 18h20M6 18a6 6 0 0 1 12 0M8 22h8M4 15h2M18 15h2"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 1.5M9 2h6"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/>',
    note: '<path d="M4 4h16v12l-4 4H4z"/><path d="M16 20v-4h4M8 9h8M8 13h5"/>',
    cap: '<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5M22 9v6"/>',
    shuffle: '<path d="M3 7h4l10 10h4M3 17h4l2.5-2.5M14 7h6M17 4l3 3-3 3M17 14l3 3-3 3"/>',
    calculator: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 19h.01M12 19h.01M16 19h.01"/>',
    ruler: '<path d="m3 17 14-14 4 4L7 21z"/><path d="m7 13 2 2M10 10l2 2M13 7l2 2"/>',
    type: '<path d="M4 6V4h16v2M12 4v16M9 20h6"/>',
    sliders: '<path d="M4 6h10M18 6h2M4 12h2M10 12h10M4 18h6M14 18h6"/><circle cx="16" cy="6" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="12" cy="18" r="2"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M4 21h16"/>',
    activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
    mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    alert: '<path d="M12 3 2 20h20z"/><path d="M12 9v5M12 17h.01"/>',
    alertCircle: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5h.01"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.5-4.5L3 9"/><path d="M3 4v5h5"/><path d="M4 13a8 8 0 0 0 14.5 4.5L21 15"/><path d="M21 20v-5h-5"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18z"/>',
    pin: '<path d="M12 21s7-6 7-12a7 7 0 1 0-14 0c0 6 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>',
    wifi: '<path d="M2 8.8a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1" fill="currentColor" stroke="none"/>',
    battery: '<rect x="2" y="7" width="17" height="10" rx="2"/><path d="M22 10v4"/>',
    cpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s-.7-1.6-.7-2.5c0-1 .8-1.5 2-1.5H17a4 4 0 0 0 4-4c0-4.4-4-8-9-8z"/><circle cx="7.5" cy="11" r="1" fill="currentColor" stroke="none"/><circle cx="10.5" cy="7.5" r="1" fill="currentColor" stroke="none"/><circle cx="14.5" cy="7.5" r="1" fill="currentColor" stroke="none"/>',
    keyboard: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
    fileText: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
    zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    coffee: '<path d="M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 9h2a3 3 0 0 1 0 6h-2M8 2v2M12 2v2"/>',
    shield: '<path d="M12 3 4 6v6c0 5 3.4 8.2 8 9 4.6-.8 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    folder: '<path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    book: '<path d="M4 4h6a3 3 0 0 1 3 3v13a2.5 2.5 0 0 0-2.5-2.5H4z"/><path d="M20 4h-6a3 3 0 0 0-3 3v13a2.5 2.5 0 0 1 2.5-2.5H20z"/>',
    hash: '<path d="M5 9h14M5 15h14M10 3 8 21M16 3l-2 18"/>',
    send: '<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6"/>'
  };
  const icon = (name, cls = '') =>
    `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[name] || ICONS.info}</svg>`;

  function hydrateIcons(scope = doc) {
    $$('[data-icon]', scope).forEach(el => {
      const span = doc.createElement('span');
      span.innerHTML = icon(el.dataset.icon, el.dataset.iconClass || '');
      const svg = span.firstElementChild;
      svg.classList.add('icon');
      // preserve classes and data-* attributes (e.g. data-theme-icon)
      for (const attr of Array.from(el.attributes)) {
        if (attr.name === 'data-icon') continue;
        if (attr.name === 'class') svg.classList.add(...attr.value.split(/\s+/).filter(Boolean));
        else svg.setAttribute(attr.name, attr.value);
      }
      el.replaceWith(svg);
    });
  }

  /* ------------------------------------------------------------------ *
   * Storage (namespaced, safe, JSON)
   * ------------------------------------------------------------------ */
  const K = {
    settings: 'hs:settings', tasks: 'hs:tasks', notes: 'hs:notes', deck: 'hs:deck',
    habits: 'hs:habits', countdowns: 'hs:countdowns', clocks: 'hs:clocks', weather: 'hs:weather',
    timer: 'hs:timer', focusLog: 'hs:focusLog', calcHistory: 'hs:calcHistory', news: 'hs:news',
    markets: 'hs:markets', migrated: 'hs:migrated', sound: 'hs:sound'
  };
  const store = {
    get(key, fallback) {
      try { const raw = localStorage.getItem(key); return raw == null ? fallback : JSON.parse(raw); }
      catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); return true; }
      catch { return false; }
    },
    remove(key) { try { localStorage.removeItem(key); } catch {} },
    uid() {
      if (crypto && crypto.randomUUID) return crypto.randomUUID();
      return 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    }
  };
  const safeText = (v, max = 1000) => String(v == null ? '' : v).slice(0, max);

  /* ------------------------------------------------------------------ *
   * Legacy migration (old keys → hs:*)
   * ------------------------------------------------------------------ */
  function migrateLegacy() {
    if (store.get(K.migrated, false)) return;
    let legacyOps = {};
    try { legacyOps = JSON.parse(localStorage.getItem('h4nn3sul.ops.v2') || '{}') || {}; } catch {}
    const raw = k => { try { const v = localStorage.getItem(k); return v == null ? undefined : JSON.parse(v); } catch { return undefined; } };

    // settings
    if (store.get(K.settings, null) == null) {
      const map = { blue: 'ocean', green: 'forest', red: 'ember' };
      if (legacyOps.theme && map[legacyOps.theme]) {
        store.set(K.settings, { theme: 'system', accent: map[legacyOps.theme], sound: !!legacyOps.audio, motion: 'system' });
      }
    }
    // tasks
    if (store.get(K.tasks, null) == null) {
      const merged = [];
      const seen = new Set();
      const push = t => {
        if (!t || typeof t.text !== 'string' || !t.text.trim()) return;
        const key = t.text.trim().toLowerCase() + '|' + (t.done ? '1' : '0');
        if (seen.has(key)) return; seen.add(key);
        merged.push({
          id: typeof t.id === 'string' ? t.id : store.uid(),
          text: safeText(t.text.trim(), 160),
          done: !!t.done,
          priority: ['high', 'normal', 'low'].includes(t.priority) ? t.priority : 'normal',
          due: typeof t.due === 'string' ? t.due : '',
          createdAt: Number(t.createdAt) || Date.now()
        });
      };
      (Array.isArray(legacyOps.tasks) ? legacyOps.tasks : []).forEach(push);
      const homeTasks = raw('h4nn3sul.home.tasks.v2');
      if (Array.isArray(homeTasks)) homeTasks.forEach(push);
      if (merged.length) store.set(K.tasks, merged);
    }
    // notes
    if (store.get(K.notes, null) == null) {
      const homeNote = raw('h4nn3sul.home.note.v2');
      const text = (typeof legacyOps.notes === 'string' && legacyOps.notes) ? legacyOps.notes : (typeof homeNote === 'string' ? homeNote : '');
      if (text) store.set(K.notes, text);
    }
    // flashcards
    if (store.get(K.deck, null) == null && Array.isArray(legacyOps.cards) && legacyOps.cards.length) {
      store.set(K.deck, legacyOps.cards.filter(c => c && c.q && c.a).map(c => ({ q: safeText(c.q, 500), a: safeText(c.a, 1000) })));
    }
    // habits
    if (store.get(K.habits, null) == null) {
      const old = raw('h4nn3sul.habits.v1');
      if (old && Array.isArray(old.items) && old.items.length) {
        const items = old.items.map(n => ({ id: store.uid(), name: safeText(n, 60) }));
        const log = {};
        Object.entries(old.days || {}).forEach(([date, idxs]) => {
          if (!Array.isArray(idxs)) return;
          const ids = idxs.map(i => items[i] && items[i].id).filter(Boolean);
          if (ids.length) log[date] = ids;
        });
        store.set(K.habits, { items, log });
      }
    }
    // countdown
    if (store.get(K.countdowns, null) == null) {
      const old = raw('h4nn3sul.countdown.v1');
      if (old && old.at) store.set(K.countdowns, [{ id: store.uid(), label: safeText(old.label || 'Countdown', 60), at: String(old.at) }]);
    }
    // weather location
    if (store.get(K.weather, null) == null) {
      const old = raw('h4nn3sul.weather.last');
      if (old && Number.isFinite(old.lat) && Number.isFinite(old.lon)) {
        store.set(K.weather, { place: { name: safeText(old.name || 'Mein Ort', 80), lat: old.lat, lon: old.lon }, at: 0, data: null });
      }
    }
    store.set(K.migrated, true);
  }

  /* ------------------------------------------------------------------ *
   * Settings & theme
   * ------------------------------------------------------------------ */
  const ACCENTS = ['ember', 'ocean', 'forest', 'violet', 'ink'];
  const defaultSettings = { theme: 'system', accent: 'ember', sound: false, motion: 'system' };
  let settings = Object.assign({}, defaultSettings, store.get(K.settings, {}) || {});
  if (!['system', 'light', 'dark'].includes(settings.theme)) settings.theme = 'system';
  if (!ACCENTS.includes(settings.accent)) settings.accent = 'ember';
  if (!['system', 'reduced'].includes(settings.motion)) settings.motion = 'system';
  settings.sound = !!settings.sound;

  const mqDark = window.matchMedia('(prefers-color-scheme: dark)');
  const resolvedTheme = () => settings.theme === 'system' ? (mqDark.matches ? 'dark' : 'light') : settings.theme;

  function applySettings() {
    const theme = resolvedTheme();
    root.dataset.theme = theme;
    root.dataset.accent = settings.accent;
    if (settings.motion === 'reduced') root.dataset.motion = 'reduced'; else delete root.dataset.motion;
    doc.querySelectorAll('meta[name="theme-color"]').forEach(m => { m.setAttribute('content', theme === 'dark' ? '#0d0d0f' : '#f4f0e7'); });
    const toggle = $('[data-theme-toggle]');
    if (toggle) {
      toggle.setAttribute('aria-label', theme === 'dark' ? 'Zu hellem Design wechseln' : 'Zu dunklem Design wechseln');
      toggle.setAttribute('title', theme === 'dark' ? 'Hell' : 'Dunkel');
      toggle.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
    }
    doc.dispatchEvent(new CustomEvent('hs:settings', { detail: { settings: { ...settings }, theme } }));
  }
  function saveSettings(patch) {
    settings = Object.assign({}, settings, patch);
    store.set(K.settings, settings);
    applySettings();
  }
  const setTheme = mode => saveSettings({ theme: mode });
  const toggleTheme = () => saveSettings({ theme: resolvedTheme() === 'dark' ? 'light' : 'dark' });
  mqDark.addEventListener && mqDark.addEventListener('change', () => { if (settings.theme === 'system') applySettings(); });

  /* ------------------------------------------------------------------ *
   * Formatting helpers
   * ------------------------------------------------------------------ */
  const nf = (min = 0, max = 2) => new Intl.NumberFormat('de-DE', { minimumFractionDigits: min, maximumFractionDigits: max });
  const nf0 = nf(0, 0), nf2 = nf(2, 2), nf4 = nf(2, 4);
  const fmt = (n, sig = 6) => {
    if (!Number.isFinite(n)) return n === Infinity ? '∞' : n === -Infinity ? '−∞' : 'n/a';
    if (n === 0) return '0';
    if (Math.abs(n) >= 1e9 || Math.abs(n) < 1e-6) return n.toExponential(4).replace('e+', 'e').replace('-', '−');
    const r = Number(n.toPrecision(sig));
    return r.toLocaleString('de-DE', { maximumFractionDigits: 10, useGrouping: false });
  };
  const todayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const dateFromKey = key => { const [y, m, d] = String(key).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
  const DE_DATE = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
  const DE_LONG = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
  const DE_WEEKDAY = new Intl.DateTimeFormat('de-DE', { weekday: 'short' });
  function dueInfo(due) {
    if (!due) return null;
    const d = dateFromKey(due);
    if (isNaN(d)) return null;
    const diff = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date().setHours(0, 0, 0, 0)) / 86400000);
    if (diff < 0) return { text: diff === -1 ? 'Gestern' : `Überfällig (${Math.abs(diff)} T.)`, cls: 'due--overdue', overdue: true };
    if (diff === 0) return { text: 'Heute', cls: 'due--today', today: true };
    if (diff === 1) return { text: 'Morgen', cls: 'due--today', today: false };
    return { text: new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: 'short' }).format(d), cls: '', overdue: false };
  }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const debounce = (fn, ms = 150) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  const prefersReduced = () => settings.motion === 'reduced' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------------------------------ *
   * Toasts
   * ------------------------------------------------------------------ */
  let toastRegion;
  function ensureToastRegion() {
    if (toastRegion) return toastRegion;
    toastRegion = doc.createElement('div');
    toastRegion.className = 'toast-region';
    toastRegion.setAttribute('role', 'status');
    toastRegion.setAttribute('aria-live', 'polite');
    toastRegion.setAttribute('aria-atomic', 'false');
    doc.body.appendChild(toastRegion);
    return toastRegion;
  }
  function toast(msg, opts = {}) {
    const { type = 'info', action = null, timeout = 3800 } = opts;
    const region = ensureToastRegion();
    const el = doc.createElement('div');
    el.className = `toast toast--${type}`;
    el.innerHTML = `${icon(type === 'error' ? 'alertCircle' : type === 'success' ? 'checkCircle' : 'info')}<span></span>`;
    el.querySelector('span').textContent = msg;
    if (action && action.label) {
      const btn = doc.createElement('button');
      btn.type = 'button'; btn.className = 'toast__action'; btn.textContent = action.label;
      btn.addEventListener('click', () => { try { action.onClick && action.onClick(); } finally { dismiss(); } });
      el.appendChild(btn);
    }
    function dismiss() {
      if (!el.isConnected || el.classList.contains('is-leaving')) return;
      el.classList.add('is-leaving');
      setTimeout(() => el.remove(), 220);
    }
    region.appendChild(el);
    if (timeout > 0) setTimeout(dismiss, timeout);
    return { dismiss };
  }

  /* ------------------------------------------------------------------ *
   * Confirm dialog (Promise-based, native <dialog>)
   * ------------------------------------------------------------------ */
  function confirmDialog({ title = 'Sicher?', message = '', confirmLabel = 'Bestätigen', cancelLabel = 'Abbrechen', danger = false } = {}) {
    return new Promise(resolve => {
      const dlg = doc.createElement('dialog');
      dlg.className = 'modal';
      dlg.innerHTML = `
        <div class="modal__head">
          <div><div class="eyebrow">${danger ? 'Achtung' : 'Bestätigung'}</div><h2 class="modal__title" id="hs-confirm-title"></h2></div>
          <button type="button" class="icon-btn icon-btn--ghost icon-btn--sm" data-close aria-label="Schließen">${icon('x')}</button>
        </div>
        <p class="small muted" id="hs-confirm-msg" style="line-height:1.6"></p>
        <div class="modal__foot">
          <button type="button" class="btn" data-close></button>
          <button type="button" class="btn ${danger ? 'btn--danger' : 'btn--primary'}" data-ok></button>
        </div>`;
      dlg.setAttribute('aria-labelledby', 'hs-confirm-title');
      dlg.setAttribute('aria-describedby', 'hs-confirm-msg');
      dlg.querySelector('.modal__title').textContent = title;
      dlg.querySelector('#hs-confirm-msg').textContent = message;
      dlg.querySelector('[data-close].btn').textContent = cancelLabel;
      dlg.querySelector('[data-ok]').textContent = confirmLabel;
      let done = false;
      const finish = v => { if (done) return; done = true; resolve(v); if (dlg.open) dlg.close(); dlg.remove(); };
      dlg.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => finish(false)));
      dlg.querySelector('[data-ok]').addEventListener('click', () => finish(true));
      dlg.addEventListener('cancel', e => { e.preventDefault(); finish(false); });
      dlg.addEventListener('click', e => { if (e.target === dlg) finish(false); });
      doc.body.appendChild(dlg);
      dlg.showModal();
      dlg.querySelector('[data-ok]').focus();
    });
  }

  /* ------------------------------------------------------------------ *
   * Audio helpers
   * ------------------------------------------------------------------ */
  let audioCtx = null;
  function getAudio() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }
  function chime(duration = 0.55) {
    try {
      const ctx = getAudio(); if (!ctx) return;
      const now = ctx.currentTime;
      [[660, 0], [880, 0.16]].forEach(([freq, offset]) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, now + offset);
        g.gain.exponentialRampToValueAtTime(0.07, now + offset + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + offset + duration);
        o.connect(g); g.connect(ctx.destination);
        o.start(now + offset); o.stop(now + offset + duration + 0.05);
      });
    } catch { /* audio optional */ }
  }
  function beep(ok = true) {
    try {
      const ctx = getAudio(); if (!ctx) return;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = ok ? 740 : 220; o.type = 'sine';
      g.gain.value = 0.045;
      o.connect(g); g.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + 0.09);
    } catch {}
  }

  /* ------------------------------------------------------------------ *
   * Shared focus timer engine
   * ------------------------------------------------------------------ */
  const timerSubs = new Set();
  function readTimer() {
    const raw = store.get(K.timer, null);
    const t = { minutes: 25, mode: 'focus', endsAt: 0, remaining: 25 * 60 };
    if (raw && typeof raw === 'object') {
      if (Number.isFinite(raw.minutes) && raw.minutes > 0 && raw.minutes <= 240) t.minutes = raw.minutes;
      if (['focus', 'break'].includes(raw.mode)) t.mode = raw.mode;
      if (Number.isFinite(raw.remaining) && raw.remaining >= 0) t.remaining = Math.min(raw.remaining, t.minutes * 60);
      if (Number.isFinite(raw.endsAt) && raw.endsAt > 0) t.endsAt = raw.endsAt;
    }
    return t;
  }
  let timerState = readTimer();
  if (timerState.endsAt && timerState.endsAt > Date.now()) {
    timerState.remaining = Math.max(0, Math.ceil((timerState.endsAt - Date.now()) / 1000));
  } else if (timerState.endsAt) {
    // completed while the page was closed
    logFocus(timerState.minutes, timerState.mode);
    timerState.endsAt = 0; timerState.remaining = 0;
    store.set(K.timer, timerState);
  } else if (timerState.remaining === 0) {
    timerState.remaining = timerState.minutes * 60;
  }
  function logFocus(minutes, mode) {
    if (mode !== 'focus') return;
    const log = store.get(K.focusLog, []);
    const arr = Array.isArray(log) ? log : [];
    arr.push({ at: new Date().toISOString(), minutes });
    store.set(K.focusLog, arr.slice(-300));
  }
  function timerRemaining() {
    if (timerState.endsAt) return Math.max(0, Math.ceil((timerState.endsAt - Date.now()) / 1000));
    return Math.max(0, Math.round(timerState.remaining));
  }
  function timerSnapshot(extra = {}) {
    const remaining = timerRemaining();
    return {
      minutes: timerState.minutes, mode: timerState.mode, running: timerState.endsAt > 0,
      remaining, total: timerState.minutes * 60, progress: timerState.minutes > 0 ? 1 - remaining / (timerState.minutes * 60) : 0,
      timeText: `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`, ...extra
    };
  }
  function emitTimer(extra) { const snap = timerSnapshot(extra); timerSubs.forEach(fn => { try { fn(snap); } catch (err) { console.error(err); } }); }
  const timerApi = {
    snapshot: () => timerSnapshot(),
    subscribe(fn) { timerSubs.add(fn); fn(timerSnapshot()); return () => timerSubs.delete(fn); },
    start() {
      if (timerState.endsAt) return;
      if (timerState.remaining <= 0) timerState.remaining = timerState.minutes * 60;
      timerState.endsAt = Date.now() + timerState.remaining * 1000;
      store.set(K.timer, timerState);
      if (settings.sound) getAudio();
      emitTimer({ started: true });
    },
    pause() {
      if (!timerState.endsAt) return;
      timerState.remaining = Math.max(0, Math.ceil((timerState.endsAt - Date.now()) / 1000));
      timerState.endsAt = 0;
      store.set(K.timer, timerState);
      emitTimer({ paused: true });
    },
    toggle() { if (timerState.endsAt) this.pause(); else this.start(); },
    reset() {
      timerState.endsAt = 0; timerState.remaining = timerState.minutes * 60;
      store.set(K.timer, timerState); emitTimer({ reset: true });
    },
    setPreset(minutes, mode = 'focus') {
      const m = Math.max(1, Math.min(240, Math.round(Number(minutes) || 25)));
      timerState = { minutes: m, mode: mode === 'break' ? 'break' : 'focus', endsAt: 0, remaining: m * 60 };
      store.set(K.timer, timerState); emitTimer({ preset: true });
    },
    todayMinutes() {
      const log = store.get(K.focusLog, []);
      const key = todayKey();
      if (!Array.isArray(log)) return 0;
      return log.reduce((sum, e) => sum + (e && String(e.at || '').slice(0, 10) === key ? Number(e.minutes) || 0 : 0), 0);
    }
  };
  setInterval(() => {
    if (!timerState.endsAt) return;
    if (timerState.endsAt <= Date.now()) {
      const finishedMinutes = timerState.minutes, finishedMode = timerState.mode;
      timerState.endsAt = 0; timerState.remaining = 0;
      store.set(K.timer, timerState);
      logFocus(finishedMinutes, finishedMode);
      if (settings.sound) chime();
      emitTimer({ completed: true, finishedMode });
      if ('Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification(finishedMode === 'break' ? 'Pause vorbei' : 'Fokus-Session geschafft', {
            body: finishedMode === 'break' ? 'Bereit für den nächsten Fokusblock.' : `${finishedMinutes} Minuten Fokus. Zeit für eine Pause.`,
            icon: 'assets/img/icon-192.png', tag: 'hs-timer'
          });
        } catch {}
      }
    } else {
      emitTimer();
    }
  }, 500);

  /* ------------------------------------------------------------------ *
   * Weather (Open-Meteo, shared cache)
   * ------------------------------------------------------------------ */
  const DEFAULT_PLACE = { name: 'Landau in der Pfalz', lat: 49.1983, lon: 8.1169 };
  const WX = [
    [0, 'Klarer Himmel', 'sun'], [1, 'Überwiegend klar', 'cloudSun'], [2, 'Teilweise bewölkt', 'cloudSun'], [3, 'Bedeckt', 'cloud'],
    [45, 'Nebel', 'fog'], [48, 'Reifnebel', 'fog'], [51, 'Leichter Nieselregen', 'rain'], [53, 'Nieselregen', 'rain'], [55, 'Starker Nieselregen', 'rain'],
    [56, 'Gefrierender Niesel', 'rain'], [57, 'Gefrierender Niesel', 'rain'], [61, 'Leichter Regen', 'rain'], [63, 'Regen', 'rain'], [65, 'Starker Regen', 'rain'],
    [66, 'Gefrierender Regen', 'rain'], [67, 'Gefrierender Regen', 'rain'], [71, 'Leichter Schneefall', 'snow'], [73, 'Schneefall', 'snow'], [75, 'Starker Schneefall', 'snow'],
    [77, 'Schneekörner', 'snow'], [80, 'Leichte Schauer', 'rain'], [81, 'Schauer', 'rain'], [82, 'Starke Schauer', 'rain'], [85, 'Schneeschauer', 'snow'], [86, 'Starke Schneeschauer', 'snow'],
    [95, 'Gewitter', 'lightning'], [96, 'Gewitter mit Hagel', 'lightning'], [99, 'Gewitter mit Hagel', 'lightning']
  ];
  function wxInfo(code, isDay = 1) {
    let found = WX.find(w => w[0] === Number(code)) || [code, 'Unbekannt', 'cloud'];
    let ic = found[2];
    if (Number(code) === 0 && !isDay) ic = 'moon';
    return { text: found[1], icon: ic };
  }
  let wxInflight = null;
  const weather = {
    wxInfo, icon: name => icon(name),
    getPlace() { const c = store.get(K.weather, null); return (c && c.place) || { ...DEFAULT_PLACE }; },
    getCached() { return store.get(K.weather, null); },
    async get({ force = false } = {}) {
      const cached = store.get(K.weather, null);
      const place = (cached && cached.place) || { ...DEFAULT_PLACE };
      const fresh = cached && cached.data && (Date.now() - cached.at < 15 * 60 * 1000);
      if (fresh && !force) return { ...cached, stale: false };
      if (wxInflight && !force) return wxInflight;
      const load = (async () => {
        const ctrl = new AbortController();
        const to = setTimeout(() => ctrl.abort(), 12000);
        try {
          const u = new URL('https://api.open-meteo.com/v1/forecast');
          u.search = new URLSearchParams({
            latitude: place.lat, longitude: place.lon,
            current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,wind_direction_10m',
            daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max',
            timezone: 'auto', forecast_days: '7', temperature_unit: 'celsius', wind_speed_unit: 'kmh'
          });
          const res = await fetch(u, { signal: ctrl.signal });
          if (!res.ok) throw new Error('Wetterdienst antwortet mit Status ' + res.status);
          const data = await res.json();
          const out = { place, at: Date.now(), data };
          store.set(K.weather, out);
          doc.dispatchEvent(new CustomEvent('hs:weather', { detail: out }));
          return { ...out, stale: false };
        } catch (err) {
          if (cached && cached.data) return { ...cached, stale: true, error: err };
          throw err;
        } finally { clearTimeout(to); wxInflight = null; }
      })();
      wxInflight = load;
      return load;
    },
    async setPlace(place) {
      const clean = { name: safeText(place.name, 80), lat: Number(place.lat), lon: Number(place.lon) };
      const prev = store.get(K.weather, null);
      store.set(K.weather, { place: clean, at: 0, data: prev && prev.data ? prev.data : null });
      return this.get({ force: true });
    },
    async searchCity(query) {
      const q = String(query || '').trim();
      if (!q) throw new Error('Bitte einen Ort eingeben.');
      const u = new URL('https://geocoding-api.open-meteo.com/v1/search');
      u.search = new URLSearchParams({ name: q, count: '5', language: 'de', format: 'json' });
      const res = await fetch(u);
      if (!res.ok) throw new Error('Ortssuche fehlgeschlagen (' + res.status + ')');
      const data = await res.json();
      if (!data.results || !data.results.length) throw new Error(`Kein Ort für „${q}“ gefunden.`);
      return data.results.map(r => ({
        name: [r.name, r.admin1, r.country].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(', '),
        shortName: r.name, lat: r.latitude, lon: r.longitude
      }));
    },
    locate() {
      return new Promise((resolve, reject) => {
        if (!navigator.geolocation) return reject(new Error('Standortbestimmung wird von diesem Browser nicht unterstützt.'));
        navigator.geolocation.getCurrentPosition(
          p => resolve({ name: 'Mein Standort', lat: p.coords.latitude, lon: p.coords.longitude }),
          e => reject(new Error(e.code === 1 ? 'Standortfreigabe wurde abgelehnt. Du kannst stattdessen einen Ort suchen.' : 'Standort konnte nicht ermittelt werden.')),
          { timeout: 12000, maximumAge: 300000 }
        );
      });
    }
  };

  /* ------------------------------------------------------------------ *
   * Expression engine — recursive-descent, whitelisted, no eval
   * ------------------------------------------------------------------ */
  const FN = {
    sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, atan2: Math.atan2,
    sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, exp: Math.exp,
    ln: Math.log, log: Math.log10, log10: Math.log10, log2: Math.log2, floor: Math.floor, ceil: Math.ceil, round: Math.round,
    sign: Math.sign, min: Math.min, max: Math.max, pow: Math.pow, mod: (a, b) => ((a % b) + b) % b, hypot: Math.hypot
  };
  const CONSTS = { pi: Math.PI, tau: Math.PI * 2, e: Math.E, phi: (1 + Math.sqrt(5)) / 2 };
  const FUNCTIONS = FN;
  function tokenize(src) {
    const tokens = []; let i = 0; const s = String(src);
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (/[0-9.]/.test(c)) {
        const m = s.slice(i).match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i);
        if (!m) throw new Error('Ungültige Zahl.');
        tokens.push({ t: 'num', v: parseFloat(m[0]) }); i += m[0].length; continue;
      }
      if (/[a-zA-Z_π]/.test(c)) {
        const m = s.slice(i).match(/^[a-zA-Z_π][a-zA-Z0-9_]*/);
        let name = m[0]; if (name === 'π') name = 'pi';
        tokens.push({ t: 'id', v: name.toLowerCase() }); i += m[0].length; continue;
      }
      if ('+-*/^%(),'.includes(c)) { tokens.push({ t: c }); i++; continue; }
      throw new Error(`Unerwartetes Zeichen „${c}“.`);
    }
    return tokens;
  }
  const startsPrimary = tok => tok && (tok.t === 'num' || tok.t === 'id' || tok.t === '(');
  function compile(src) {
    const tokens = tokenize(src);
    if (!tokens.length) throw new Error('Bitte einen Ausdruck eingeben.');
    let pos = 0;
    const peek = () => tokens[pos];
    const eat = t => { if (!tokens[pos] || tokens[pos].t !== t) throw new Error(t === ')' ? 'Schließende Klammer fehlt.' : `Unerwartetes Zeichen in der Nähe von „${tokens[pos] ? (tokens[pos].v ?? tokens[pos].t) : 'Ende'}“.`); return tokens[pos++]; };
    function parseExpr() {
      let left = parseTerm();
      while (peek() && (peek().t === '+' || peek().t === '-')) {
        const op = tokens[pos++].t; const right = parseTerm();
        const l = left; left = op === '+' ? x => l(x) + right(x) : x => l(x) - right(x);
      }
      return left;
    }
    function parseTerm() {
      let left = parseUnary();
      while (peek()) {
        const t = peek().t;
        if (t === '*' || t === '/' || t === '%') {
          pos++; const right = parseUnary(); const l = left, o = t;
          left = o === '*' ? x => l(x) * right(x) : o === '/' ? x => l(x) / right(x) : x => l(x) % right(x);
        } else if (startsPrimary(peek())) {
          const right = parseUnary(); const l = left; left = x => l(x) * right(x);
        } else break;
      }
      return left;
    }
    function parseUnary() {
      const t = peek();
      if (t && t.t === '-') { pos++; const inner = parseUnary(); return x => -inner(x); }
      if (t && t.t === '+') { pos++; return parseUnary(); }
      return parsePower();
    }
    function parsePower() {
      const base = parsePrimary();
      if (peek() && peek().t === '^') { pos++; const exp = parseUnary(); return x => Math.pow(base(x), exp(x)); }
      return base;
    }
    function parsePrimary() {
      const t = peek();
      if (!t) throw new Error('Ausdruck ist unvollständig.');
      if (t.t === 'num') { pos++; const v = t.v; return () => v; }
      if (t.t === '(') { pos++; const inner = parseExpr(); eat(')'); return inner; }
      if (t.t === 'id') {
        pos++; const name = t.v;
        if (peek() && peek().t === '(') {
          if (!FN[name]) throw new Error(`Unbekannte Funktion „${name}“.`);
          pos++; const args = [];
          if (peek() && peek().t !== ')') { args.push(parseExpr()); while (peek() && peek().t === ',') { pos++; args.push(parseExpr()); } }
          eat(')');
          const fn = FN[name];
          return x => fn(...args.map(a => a(x)));
        }
        if (name === 'x') return x => x;
        if (name === 'y') return x => x; // second plotting slot handled by caller substitution
        if (name in CONSTS) { const v = CONSTS[name]; return () => v; }
        if (FN[name]) throw new Error(`Funktion „${name}“ braucht Klammern, z. B. ${name}(x).`);
        throw new Error(`Unbekannte Variable „${name}“. Erlaubt sind x, pi, e.`);
      }
      throw new Error(`Unerwartetes Zeichen „${t.v ?? t.t}“.`);
    }
    const fn = parseExpr();
    if (pos < tokens.length) throw new Error(`Unerwartetes Zeichen „${tokens[pos].v ?? tokens[pos].t}“.`);
    return fn;
  }
  function evalExpr(src, x = 0) {
    const fn = compile(src);
    const val = fn(x);
    if (typeof val !== 'number' || Number.isNaN(val)) return NaN;
    return val;
  }

  /* ------------------------------------------------------------------ *
   * Command palette
   * ------------------------------------------------------------------ */
  const commands = [];
  const pageCommands = [];
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  function registerCommands(list) { list.forEach(c => { if (c && c.label) pageCommands.push(c); }); }
  function scoreCmd(cmd, q) {
    if (!q) return 1;
    const label = norm(cmd.label), keys = norm((cmd.keywords || '') + ' ' + (cmd.hint || ''));
    if (label === q) return 100;
    if (label.startsWith(q)) return 80;
    if (label.includes(q)) return 60;
    if (keys.includes(q)) return 40;
    // subsequence
    let i = 0; for (const ch of label) { if (ch === q[i]) i++; if (i === q.length) return 20; }
    return 0;
  }
  let paletteDialog, paletteInput, paletteList, paletteItems = [], paletteActive = 0, paletteFiltered = [];
  const paletteGroups = ['Seiten', 'Aktionen', 'Diese Seite'];
  function buildPalette() {
    commands.length = 0;
    commands.push(
      { group: 'Seiten', label: 'Startseite', hint: 'Dashboard', icon: 'home', keywords: 'home start übersicht dashboard', run: () => go('index.html') },
      { group: 'Seiten', label: 'Nachrichten', hint: 'News Desk & Quellen', icon: 'news', keywords: 'news nachrichten briefing quellen presse tagesschau', run: () => go('news.html') },
      { group: 'Seiten', label: 'Märkte', hint: 'Charts & Watchlist', icon: 'chart', keywords: 'märkte markets aktien krypto bitcoin tradingview', run: () => go('markets.html') },
      { group: 'Seiten', label: 'Mathe-Labor', hint: 'Plotter, CAS & Rechner', icon: 'sigma', keywords: 'mathe mathematik rechner graphen funktionen', run: () => go('math.html') },
      { group: 'Seiten', label: 'Chemie-Labor', hint: 'Rechner & Periodensystem', icon: 'flask', keywords: 'chemie periodensystem molmasse stoichiometrie', run: () => go('chemistry.html') },
      { group: 'Seiten', label: 'Tools', hint: 'Aufgaben, Karten, Wetter …', icon: 'grid', keywords: 'tools ops aufgaben notizen wetter karten backup einstellungen', run: () => go('ops.html') },
      { group: 'Aktionen', label: 'Fokus-Timer starten / pausieren', icon: 'timer', keywords: 'timer fokus pomodoro start pause', run: () => { timerApi.toggle(); toast(timerApi.snapshot().running ? 'Fokus-Timer läuft.' : 'Fokus-Timer pausiert.'); } },
      { group: 'Aktionen', label: 'Fokus-Timer zurücksetzen', icon: 'rotate', keywords: 'timer fokus reset stoppen', run: () => { timerApi.reset(); toast('Fokus-Timer zurückgesetzt.'); } },
      { group: 'Aktionen', label: 'Design wechseln (hell / dunkel)', icon: 'sun', keywords: 'theme dunkel hell design farbe', run: () => toggleTheme() },
      { group: 'Aktionen', label: 'Akzentfarbe wechseln', icon: 'palette', keywords: 'akzent farbe palette theme', run: () => { const i = ACCENTS.indexOf(settings.accent); saveSettings({ accent: ACCENTS[(i + 1) % ACCENTS.length] }); toast('Akzentfarbe: ' + settings.accent); } },
      { group: 'Aktionen', label: 'Tastenkürzel anzeigen', icon: 'keyboard', keywords: 'shortcuts tastatur hilfe keys', run: () => openShortcuts() }
    );
  }
  function go(href) { window.location.href = href; }
  function runCommand(cmd) {
    closePalette();
    if (typeof cmd.run === 'function') { try { cmd.run(); } catch (e) { console.error(e); toast('Aktion fehlgeschlagen.', { type: 'error' }); } }
    else if (cmd.href) go(cmd.href);
  }
  function scoreAndRender(q) {
    const nq = norm(q.trim());
    const all = [...commands, ...pageCommands];
    const ranked = all.map((c, i) => ({ c, i, s: scoreCmd(c, nq) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s || a.i - b.i);
    paletteFiltered = ranked.map(x => x.c);
    paletteList.innerHTML = '';
    if (!paletteFiltered.length) {
      paletteList.innerHTML = '<div class="palette__empty">Nichts gefunden. Versuche „Timer“, „Notizen“ oder „Mathe“.</div>';
      paletteInput.setAttribute('aria-activedescendant', '');
      return;
    }
    let idx = 0, lastGroup = '';
    paletteFiltered.forEach((c, i) => {
      if (c.group !== lastGroup) {
        lastGroup = c.group;
        const g = doc.createElement('div'); g.className = 'palette__group'; g.setAttribute('role', 'presentation'); g.textContent = c.group; paletteList.appendChild(g);
      }
      const btn = doc.createElement('button');
      btn.type = 'button'; btn.className = 'palette__item'; btn.id = 'pc-' + (idx++); btn.dataset.idx = String(i);
      btn.setAttribute('role', 'option'); btn.setAttribute('aria-selected', 'false');
      btn.innerHTML = `${icon(c.icon || 'arrowRight')}<span class="palette__label"></span>${c.hint ? '<small></small>' : ''}`;
      btn.querySelector('.palette__label').textContent = c.label;
      if (c.hint) btn.querySelector('small').textContent = c.hint;
      btn.addEventListener('click', () => runCommand(c));
      btn.addEventListener('mousemove', () => { if (paletteActive !== i) setPaletteActive(i); });
      paletteList.appendChild(btn);
    });
    paletteActive = 0; setPaletteActive(0);
  }
  function setPaletteActive(i) {
    const items = Array.from(paletteList.querySelectorAll('.palette__item'));
    if (!items.length) return;
    paletteActive = (i + items.length) % items.length;
    items.forEach(el => el.setAttribute('aria-selected', String(Number(el.dataset.idx) === paletteActive)));
    const active = items.find(el => Number(el.dataset.idx) === paletteActive);
    if (active) {
      paletteInput.setAttribute('aria-activedescendant', active.id);
      active.scrollIntoView({ block: 'nearest' });
    }
  }
  function openPalette(query = '') {
    if (!paletteDialog) return;
    paletteInput.value = query || '';
    if (!paletteDialog.open) paletteDialog.showModal();
    scoreAndRender(paletteInput.value);
    paletteInput.focus();
  }
  function closePalette() { if (paletteDialog && paletteDialog.open) paletteDialog.close(); }
  function ensurePalette() {
    paletteDialog = doc.createElement('dialog');
    paletteDialog.className = 'palette';
    paletteDialog.id = 'hs-palette';
    paletteDialog.setAttribute('aria-label', 'Befehlspalette');
    paletteDialog.innerHTML = `
      <div class="palette__search">
        ${icon('search')}
        <input id="hs-palette-input" type="text" role="combobox" aria-expanded="true" aria-controls="hs-palette-list" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="Wohin möchtest du? Tools, Aktionen, Seiten …">
        <button type="button" class="icon-btn icon-btn--ghost icon-btn--sm" data-palette-close aria-label="Palette schließen">${icon('x')}</button>
      </div>
      <div class="palette__list" id="hs-palette-list" role="listbox" aria-label="Befehle"></div>
      <div class="palette__foot"><span><kbd>↑</kbd><kbd>↓</kbd> navigieren</span><span><kbd>↵</kbd> öffnen</span><span><kbd>esc</kbd> schließen</span></div>`;
    doc.body.appendChild(paletteDialog);
    paletteInput = paletteDialog.querySelector('#hs-palette-input');
    paletteList = paletteDialog.querySelector('#hs-palette-list');
    paletteInput.addEventListener('input', () => scoreAndRender(paletteInput.value));
    paletteInput.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); if (paletteFiltered.length) setPaletteActive(paletteActive + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); if (paletteFiltered.length) setPaletteActive(paletteActive - 1); }
      else if (e.key === 'Enter') { e.preventDefault(); const cmd = paletteFiltered[paletteActive]; if (cmd) runCommand(cmd); }
    });
    paletteDialog.addEventListener('click', e => { if (e.target === paletteDialog) closePalette(); });
    paletteDialog.addEventListener('close', () => { buildPalette(); if (paletteInput) paletteInput.value = ''; });
    paletteDialog.querySelector('[data-palette-close]').addEventListener('click', closePalette);
  }

  /* ------------------------------------------------------------------ *
   * Shortcuts dialog
   * ------------------------------------------------------------------ */
  let shortcutsDialog;
  function openShortcuts() {
    if (!shortcutsDialog) {
      shortcutsDialog = doc.createElement('dialog');
      shortcutsDialog.className = 'modal modal--wide';
      shortcutsDialog.setAttribute('aria-labelledby', 'hs-shortcuts-title');
      const rows = [
        ['<kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>K</kbd>', 'Befehlspalette öffnen'],
        ['<kbd>T</kbd>', 'Hell / Dunkel wechseln'],
        ['<kbd>?</kbd>', 'Diese Übersicht öffnen'],
        ['<kbd>Esc</kbd>', 'Dialog schließen'],
        ['Karten: <kbd>Leertaste</kbd>', 'Antwort umdrehen'],
        ['Karten: <kbd>→</kbd> / <kbd>←</kbd>', 'Nächste / bekannte Karte'],
        ['Fokus-Timer', 'Läuft über alle Seiten hinweg weiter']
      ];
      shortcutsDialog.innerHTML = `
        <div class="modal__head">
          <div><div class="eyebrow">Hilfe</div><h2 class="modal__title" id="hs-shortcuts-title">Tastenkürzel</h2></div>
          <button type="button" class="icon-btn icon-btn--ghost icon-btn--sm" data-close aria-label="Schließen">${icon('x')}</button>
        </div>
        <div class="result"><div class="result__rows">
          ${rows.map(([k, v]) => `<div class="result__row"><span class="result__label">${v}</span><span class="result__value">${k}</span></div>`).join('')}
        </div></div>
        <div class="modal__foot"><button type="button" class="btn btn--primary" data-close>Verstanden</button></div>`;
      doc.body.appendChild(shortcutsDialog);
      shortcutsDialog.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => shortcutsDialog.close()));
      shortcutsDialog.addEventListener('click', e => { if (e.target === shortcutsDialog) shortcutsDialog.close(); });
    }
    shortcutsDialog.showModal();
  }

  /* ------------------------------------------------------------------ *
   * Clipboard helper
   * ------------------------------------------------------------------ */
  async function copyText(text, okMsg = 'In die Zwischenablage kopiert.') {
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(text);
      else {
        const ta = doc.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        doc.body.appendChild(ta); ta.select(); const ok = doc.execCommand('copy'); ta.remove();
        if (!ok) throw new Error('copy failed');
      }
      toast(okMsg, { type: 'success' });
      return true;
    } catch {
      toast('Kopieren nicht möglich – bitte Text manuell markieren.', { type: 'error' });
      return false;
    }
  }

  /* ------------------------------------------------------------------ *
   * Tabs helper (accessible tablist)
   * ------------------------------------------------------------------ */
  function initTabs({ tablist, tabs, panels, onChange, initial } = {}) {
    if (!tablist || !tabs.length) return null;
    const activate = (tab, focus = false) => {
      tabs.forEach(t => {
        const on = t === tab; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
        const panel = doc.getElementById(t.getAttribute('aria-controls')); if (panel) panel.hidden = !on;
      });
      if (focus) tab.focus();
      const name = tab.dataset.tab || tab.id;
      if (onChange) onChange(name, tab);
    };
    tabs.forEach(tab => tab.addEventListener('click', () => { activate(tab); if (tab.dataset.tab) { try { history.replaceState(null, '', '#' + tab.dataset.tab); } catch {} } }));
    tablist.addEventListener('keydown', e => {
      const i = tabs.indexOf(doc.activeElement); if (i < 0) return;
      let n = -1;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') n = (i + 1) % tabs.length;
      else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') n = (i - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') n = 0; else if (e.key === 'End') n = tabs.length - 1;
      if (n >= 0) { e.preventDefault(); activate(tabs[n], true); if (tabs[n].dataset.tab) { try { history.replaceState(null, '', '#' + tabs[n].dataset.tab); } catch {} } }
    });
    const wanted = initial || (location.hash ? location.hash.slice(1) : '');
    const start = tabs.find(t => t.dataset.tab === wanted) || tabs[0];
    activate(start);
    return { activate: name => { const t = tabs.find(x => x.dataset.tab === name || x.id === name); if (t) activate(t); } };
  }

  /* ------------------------------------------------------------------ *
   * Boot
   * ------------------------------------------------------------------ */
  function initChrome() {
    // icons
    hydrateIcons();
    // year
    $$('[data-year]').forEach(el => { el.textContent = new Date().getFullYear(); });
    // theme toggle buttons
    doc.addEventListener('click', e => {
      const toggle = e.target.closest('[data-theme-toggle]');
      if (toggle) { e.preventDefault(); toggleTheme(); return; }
      const open = e.target.closest('[data-palette-open]');
      if (open) { e.preventDefault(); openPalette(open.dataset.paletteQuery || ''); return; }
      const shortcut = e.target.closest('[data-shortcuts-open]');
      if (shortcut) { e.preventDefault(); openShortcuts(); return; }
    });
    // form[data-palette-open] (search-like)
    $$('form[data-palette-open]').forEach(form => form.addEventListener('submit', e => { e.preventDefault(); const inp = form.querySelector('input'); openPalette(inp ? inp.value : ''); }));
    // keyboard shortcuts
    doc.addEventListener('keydown', e => {
      const t = e.target; const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (paletteDialog && paletteDialog.open) closePalette(); else openPalette(); return; }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '?') { e.preventDefault(); openShortcuts(); }
      else if (e.key === 't' || e.key === 'T') { if (!e.shiftKey) toggleTheme(); }
    });
    // online/offline indicators
    const syncOnline = () => {
      root.dataset.online = navigator.onLine ? 'true' : 'false';
      $$('[data-online-label]').forEach(el => { el.textContent = navigator.onLine ? 'online' : 'offline'; });
    };
    window.addEventListener('online', syncOnline); window.addEventListener('offline', () => { syncOnline(); toast('Du bist offline. Lokale Tools funktionieren weiter.', { timeout: 4500 }); });
    syncOnline();
    // cross-tab storage sync
    window.addEventListener('storage', e => {
      if (!e.key || !e.key.startsWith('hs:')) return;
      if (e.key === K.settings) { settings = Object.assign({}, defaultSettings, store.get(K.settings, {}) || {}); applySettings(); }
      doc.dispatchEvent(new CustomEvent('hs:storage', { detail: { key: e.key } }));
    });
    // reveal on scroll
    const reveals = $$('.reveal');
    if (reveals.length) {
      if (!('IntersectionObserver' in window) || prefersReduced()) reveals.forEach(el => el.classList.add('is-visible'));
      else {
        const io = new IntersectionObserver(entries => {
          entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('is-visible'); io.unobserve(en.target); } });
        }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
        reveals.forEach(el => io.observe(el));
      }
    }
    // year in header/footer already handled
  }

  function initServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    const ok = location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname);
    if (!ok) return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
    });
  }

  migrateLegacy();
  buildPalette();
  applySettings();

  // Public API
  window.HS = {
    K, store, migrateLegacy, settings: () => ({ ...settings }), ACCENTS,
    setTheme, toggleTheme, saveSettings, resolvedTheme,
    icon, icons: ICONS, hydrateIcons, esc, fmt, nf0, nf2, nf4,
    todayKey, dateFromKey, dueInfo, DE_DATE, DE_LONG, DE_WEEKDAY, debounce, prefersReduced,
    toast, confirm: confirmDialog, copyText, openPalette, closePalette, registerCommands, openShortcuts,
    timer: timerApi, chime, beep, getAudio,
    weather, compile, evalExpr, FN, CONSTS,
    initTabs,
    onReady(fn) { if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', fn, { once: true }); else fn(); }
  };

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', () => { ensurePalette(); initChrome(); initServiceWorker(); }, { once: true });
  else { ensurePalette(); initChrome(); initServiceWorker(); }
})();
