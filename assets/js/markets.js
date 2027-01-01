/* h4nn3sul · markets.js — TradingView chart, CoinGecko watchlist, Fear & Greed */
(() => {
  'use strict';
  const HS = window.HS;
  const { K, store, esc, icon } = HS;
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));

  const stored = store.get(K.markets, {}) || {};
  const state = { symbol: stored.symbol || 'BITSTAMP:BTCUSD', range: stored.range || '12M', cur: stored.cur === 'usd' ? 'usd' : 'eur' };
  function saveState() {
    const m = store.get(K.markets, {}) || {};
    m.symbol = state.symbol; m.range = state.range; m.cur = state.cur;
    store.set(K.markets, m);
  }

  /* ------------------------------------------------------------------ *
   * TradingView chart (click-to-load iframe)
   * ------------------------------------------------------------------ */
  const SYMBOL_LABELS = {};
  $$('#chartSymbol option').forEach(o => { SYMBOL_LABELS[o.value] = o.textContent; });
  if (!SYMBOL_LABELS[state.symbol]) state.symbol = 'BITSTAMP:BTCUSD';
  const RANGE_LABELS = { '1D': '1 Tag', '5D': '5 Tage', '1M': '1 Monat', '3M': '3 Monate', '12M': '1 Jahr', '60M': '5 Jahre', 'ALL': 'Max' };
  if (!RANGE_LABELS[state.range]) state.range = '12M';

  const symbolSel = $('#chartSymbol'), placeholder = $('#chartPlaceholder'), placeholderTitle = $('#chartPlaceholderTitle');
  const placeholderText = $('#chartPlaceholderText'), loadBtn = $('#chartLoad'), frame = $('#chartFrame');
  const loadingEl = $('#chartLoading'), unloadBtn = $('#chartUnload'), external = $('#chartExternal');
  let chartLoaded = false;

  function updatePlaceholder() {
    placeholderTitle.textContent = `Chart von TradingView laden`;
    placeholderText.textContent = `${SYMBOL_LABELS[state.symbol]} · ${RANGE_LABELS[state.range]}. Der Chart wird erst auf Klick geladen – so bleibt die Seite schnell.`;
  }
  function updateExternal() {
    const sym = state.symbol.split(':')[1] || state.symbol;
    external.href = `https://www.tradingview.com/chart/?symbol=${encodeURIComponent(state.symbol)}`;
  }
  function chartUrl() {
    const theme = HS.resolvedTheme() === 'dark' ? 'dark' : 'light';
    const p = new URLSearchParams({
      frameElementId: 'hs_tv_chart',
      symbol: state.symbol,
      interval: 'D',
      range: state.range,
      hidesidetoolbar: '1',
      hide_side_toolbar: '1',
      symboledit: '1',
      saveimage: '0',
      toolbarbg: theme === 'dark' ? '0d0d0f' : 'f4f0e7',
      studies: '[]',
      theme,
      style: '1',
      timezone: 'Europe/Berlin',
      withdateranges: '1',
      allow_symbol_change: '1',
      locale: 'de_DE'
    });
    return `https://www.tradingview.com/widgetembed/?${p.toString()}`;
  }
  function syncChartControls() {
    symbolSel.value = state.symbol;
    $$('#chartRange button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.range === state.range)));
    updatePlaceholder(); updateExternal();
  }
  function loadChart() {
    if (chartLoaded) return;
    chartLoaded = true;
    placeholder.hidden = true;
    frame.hidden = false;
    loadingEl.hidden = false;
    unloadBtn.hidden = false;
    frame.src = chartUrl();
    frame.addEventListener('load', () => { loadingEl.hidden = true; }, { once: true });
    // Safety: hide the overlay after a few seconds even if load never fires
    setTimeout(() => { loadingEl.hidden = true; }, 6000);
  }
  function unloadChart() {
    chartLoaded = false;
    frame.hidden = true; frame.src = 'about:blank';
    loadingEl.hidden = true;
    placeholder.hidden = false;
    unloadBtn.hidden = true;
  }
  symbolSel.addEventListener('change', () => {
    state.symbol = symbolSel.value; saveState(); syncChartControls();
    if (chartLoaded) { loadingEl.hidden = false; frame.src = chartUrl(); } else updatePlaceholder();
  });
  $$('#chartRange button').forEach(b => b.addEventListener('click', () => {
    state.range = b.dataset.range; saveState(); syncChartControls();
    if (chartLoaded) { loadingEl.hidden = false; frame.src = chartUrl(); }
  }));
  loadBtn.addEventListener('click', loadChart);
  unloadBtn.addEventListener('click', () => { unloadChart(); loadBtn.focus(); });
  // Reload chart when the theme changes while a chart is shown
  document.addEventListener('hs:settings', () => { if (chartLoaded) { loadingEl.hidden = false; frame.src = chartUrl(); } });

  /* ------------------------------------------------------------------ *
   * CoinGecko watchlist
   * ------------------------------------------------------------------ */
  const COINS = [
    ['bitcoin', 'Bitcoin', 'BTC'], ['ethereum', 'Ethereum', 'ETH'], ['tether', 'Tether', 'USDT'], ['ripple', 'XRP', 'XRP'],
    ['solana', 'Solana', 'SOL'], ['cardano', 'Cardano', 'ADA'], ['dogecoin', 'Dogecoin', 'DOGE'], ['polkadot', 'Polkadot', 'DOT'],
    ['chainlink', 'Chainlink', 'LINK'], ['litecoin', 'Litecoin', 'LTC'], ['avalanche-2', 'Avalanche', 'AVAX']
  ];
  const coinBody = $('#coinBody'), coinStatus = $('#coinStatus'), coinError = $('#coinError'), coinRefresh = $('#coinRefresh');
  const CACHE_MS = 5 * 60 * 1000;
  const priceFmt = cur => new Intl.NumberFormat('de-DE', { style: 'currency', currency: cur.toUpperCase(), maximumFractionDigits: cur === 'eur' ? 2 : 2, minimumFractionDigits: 2 });
  function compactFmt(n, cur) {
    try { return new Intl.NumberFormat('de-DE', { style: 'currency', currency: cur.toUpperCase(), notation: 'compact', maximumFractionDigits: 2 }).format(n); }
    catch { return String(n); }
  }
  function coinCache() {
    const m = store.get(K.markets, {}) || {};
    const c = m.coins;
    if (!c || c.cur !== state.cur || !Array.isArray(c.data)) return null;
    return c;
  }
  function saveCoins(data) {
    const m = store.get(K.markets, {}) || {};
    m.coins = { cur: state.cur, at: Date.now(), data };
    store.set(K.markets, m);
  }
  function renderCoinSkeleton() {
    coinBody.innerHTML = COINS.slice(0, 8).map((c, i) => `<tr aria-hidden="true"><td class="num">${i + 1}</td><td><div class="skeleton" style="height:1.2rem;width:7.5rem"></div></td><td class="num"><div class="skeleton" style="height:1.1rem;width:5rem;margin-left:auto"></div></td><td class="num"><div class="skeleton" style="height:1.1rem;width:3.4rem;margin-left:auto"></div></td><td class="num"><div class="skeleton" style="height:1.1rem;width:4.2rem;margin-left:auto"></div></td></tr>`).join('');
  }
  function renderCoins(list, { at, stale } = {}) {
    const fmt = priceFmt(state.cur);
    coinBody.innerHTML = list.map((c, i) => {
      const ch = c.price_change_percentage_24h;
      const dir = ch == null ? 'flat' : ch > 0.05 ? 'up' : ch < -0.05 ? 'down' : 'flat';
      const arrow = dir === 'up' ? '▲' : dir === 'down' ? '▼' : '■';
      const chText = ch == null ? '–' : `${dir === 'up' ? '+' : ''}${Number(ch).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`;
      const price = c.current_price == null ? '–' : fmt.format(c.current_price);
      const img = c.image
        ? `<img src="${esc(c.image)}" alt="" width="24" height="24" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'market-coin__fallback',textContent:'${esc((c.symbol || '').toUpperCase().slice(0, 3))}'}))">`
        : `<span class="market-coin__fallback">${esc((c.symbol || '').toUpperCase().slice(0, 3))}</span>`;
      return `<tr>
        <td class="num muted">${i + 1}</td>
        <td><span class="market-coin">${img}<span>${esc(c.name || c.id)} <span class="muted mono" style="font-weight:400;font-size:.68rem">${esc((c.symbol || '').toUpperCase())}</span></span></span></td>
        <td class="num" style="font-size:var(--text-sm);color:var(--text)">${esc(price)}</td>
        <td class="num"><span class="change change--${dir}">${arrow} ${esc(chText)}</span></td>
        <td class="num">${c.market_cap == null ? '–' : esc(compactFmt(c.market_cap, state.cur))}</td>
      </tr>`;
    }).join('');
    const time = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' }).format(at || new Date());
    coinStatus.textContent = `${list.length} Coins · Stand ${time}${stale ? ' · zwischengespeichert' : ''}`;
  }
  function renderCoinError(err, cached) {
    if (cached && cached.data) {
      renderCoins(cached.data, { at: cached.at, stale: true });
      coinError.hidden = false;
      coinError.innerHTML = `<div class="callout callout--warn" style="margin-top:.8rem">${icon('alert')}<div><strong>Live-Daten gerade nicht erreichbar.</strong> Angezeigt werden die zuletzt geladenen Kurse. <button class="link link-quiet" type="button" data-retry style="background:none;border:0;padding:0;font:inherit;cursor:pointer;border-bottom:1px solid currentColor">Erneut versuchen</button></div></div>`;
    } else {
      coinBody.innerHTML = '';
      coinStatus.textContent = 'Keine Daten verfügbar';
      coinError.hidden = false;
      coinError.innerHTML = `<div class="callout callout--danger" style="margin-top:.8rem">${icon('alertCircle')}<div><strong>Kurse konnten nicht geladen werden.</strong> ${esc(err && err.message ? err.message : 'Netzwerk oder API nicht erreichbar.')} <button class="link link-quiet" type="button" data-retry style="background:none;border:0;padding:0;font:inherit;cursor:pointer;border-bottom:1px solid currentColor">Erneut versuchen</button></div></div>`;
    }
    const retry = coinError.querySelector('[data-retry]');
    if (retry) retry.addEventListener('click', () => loadCoins(true));
  }
  let coinsInflight = null;
  async function loadCoins(force = false) {
    const cached = coinCache();
    const fresh = cached && Date.now() - cached.at < CACHE_MS;
    if (fresh && !force) { renderCoins(cached.data, { at: cached.at }); coinError.hidden = true; return; }
    if (coinsInflight && !force) return coinsInflight;
    if (cached) renderCoins(cached.data, { at: cached.at, stale: true }); else renderCoinSkeleton();
    coinError.hidden = true;
    coinStatus.textContent = 'Kurse werden geladen …';
    coinRefresh.disabled = true;
    const p = (async () => {
      const ctrl = new AbortController();
      const to = setTimeout(() => ctrl.abort(), 12000);
      try {
        const u = new URL('https://api.coingecko.com/api/v3/coins/markets');
        u.search = new URLSearchParams({
          vs_currency: state.cur, ids: COINS.map(c => c[0]).join(','), order: 'market_cap_desc',
          per_page: String(COINS.length), page: '1', sparkline: 'false', price_change_percentage: '24h'
        });
        const res = await fetch(u, { signal: ctrl.signal, headers: { accept: 'application/json' } });
        if (!res.ok) throw new Error(res.status === 429 ? 'CoinGecko begrenzt gerade die Anfragen (429).' : `CoinGecko antwortet mit Status ${res.status}.`);
        const data = await res.json();
        if (!Array.isArray(data) || !data.length) throw new Error('Leere Antwort von CoinGecko.');
        saveCoins(data);
        renderCoins(data, { at: Date.now() });
        coinError.hidden = true;
      } catch (err) {
        const msg = err && err.name === 'AbortError' ? 'Zeitüberschreitung bei der Anfrage.' : (err && err.message ? err.message : 'Netzwerkfehler.');
        renderCoinError({ message: msg }, coinCache());
      } finally { clearTimeout(to); coinRefresh.disabled = false; coinsInflight = null; }
    })();
    coinsInflight = p;
    return p;
  }
  coinRefresh.addEventListener('click', () => loadCoins(true));
  $$('.segmented [data-cur]').forEach(b => b.addEventListener('click', () => {
    if (state.cur === b.dataset.cur) return;
    state.cur = b.dataset.cur; saveState();
    $$('.segmented [data-cur]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    loadCoins(false);
  }));

  /* ------------------------------------------------------------------ *
   * Fear & Greed index
   * ------------------------------------------------------------------ */
  const fngBody = $('#fngBody'), fngUpdated = $('#fngUpdated'), fngRefresh = $('#fngRefresh');
  const FNG_CACHE_MS = 30 * 60 * 1000;
  const FNG_CLASSES = [
    [0, 'Extreme Angst', 'var(--danger)'], [25, 'Angst', '#e06a3b'], [45, 'Neutral', '#d1a12c'],
    [55, 'Gier', '#6aa64a'], [75, 'Extreme Gier', 'var(--success)']
  ];
  function fngClass(v) { let out = FNG_CLASSES[0]; for (const c of FNG_CLASSES) if (v >= c[0]) out = c; return out; }
  function fngCache() {
    const m = store.get(K.markets, {}) || {};
    const f = m.fng;
    if (!f || !Array.isArray(f.data) || !f.data.length) return null;
    return f;
  }
  function saveFng(data) {
    const m = store.get(K.markets, {}) || {};
    m.fng = { at: Date.now(), data };
    store.set(K.markets, m);
  }
  function gaugeSvg(value) {
    // Semi-circle gauge: arc from 180° (left) to 0° (right)
    const cx = 80, cy = 76, r = 58;
    const clamped = Math.max(0, Math.min(100, Number(value) || 0));
    const ang = Math.PI * (1 - clamped / 100);
    const nx = cx + Math.cos(ang) * (r - 14), ny = cy - Math.sin(ang) * (r - 14);
    const arc = `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`;
    const valAng = Math.PI * (1 - clamped / 100);
    const ex = cx + Math.cos(valAng) * r, ey = cy - Math.sin(valAng) * r;
    return `<svg viewBox="0 0 160 96" role="img" aria-label="Fear and Greed Index: ${clamped} von 100">
      <defs>
        <linearGradient id="fngGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#d9534f"/><stop offset="25%" stop-color="#e07b39"/>
          <stop offset="50%" stop-color="#d6a72c"/><stop offset="75%" stop-color="#7fb24f"/><stop offset="100%" stop-color="#3a9d6a"/>
        </linearGradient>
      </defs>
      <path d="${arc}" fill="none" stroke="var(--surface-3)" stroke-width="11" stroke-linecap="round"/>
      <path d="${arc}" fill="none" stroke="url(#fngGrad)" stroke-width="11" stroke-linecap="round" pathLength="100" stroke-dasharray="${clamped} 100"/>
      <line x1="${cx}" y1="${cy}" x2="${ex}" y2="${ey}" stroke="var(--text)" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="${cx}" cy="${cy}" r="5" fill="var(--text)"/>
      <circle cx="${cx}" cy="${cy}" r="2" fill="var(--bg)"/>
      <text x="13" y="92" font-size="7" fill="var(--muted)" font-family="var(--font-mono)">0</text>
      <text x="141" y="92" font-size="7" fill="var(--muted)" font-family="var(--font-mono)">100</text>
    </svg>`;
  }
  function renderFng(list, { at, stale } = {}) {
    const latest = list[0];
    const val = Math.round(Number(latest.value));
    const cls = fngClass(val);
    const history = list.slice(0, 7).reverse();
    fngBody.innerHTML = `
      <div class="gauge-wrap">
        <div class="gauge">${gaugeSvg(val)}</div>
        <div class="gauge__value" style="color:${cls[2]}">${val}</div>
        <div class="gauge__label" style="color:${cls[2]}">${esc(latest.value_classification || cls[1])}</div>
        <span class="hint" style="text-align:center">${esc(latest.value_classification ? translateFng(latest.value_classification) : cls[1])}</span>
      </div>
      <div class="history-bars" role="img" aria-label="Verlauf der letzten ${history.length} Tage">
        ${history.map(d => {
          const v = Math.max(0, Math.min(100, Number(d.value) || 0));
          const dt = new Date(Number(d.timestamp) * 1000);
          return `<div title="${dt.toLocaleDateString('de-DE')}: ${v}"><i><b style="height:${v}%"></b></i><span>${String(dt.getDate()).padStart(2, '0')}.${String(dt.getMonth() + 1).padStart(2, '0')}</span><span>${v}</span></div>`;
        }).join('')}
      </div>`;
    const time = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(at || new Date());
    fngUpdated.textContent = `Stand ${time}${stale ? ' · zwischengespeichert' : ''} · Quelle: alternative.me`;
    fngUpdated.style.color = stale ? 'var(--muted)' : '';
  }
  function translateFng(label) {
    const map = { 'Extreme Fear': 'Extreme Angst', 'Fear': 'Angst', 'Neutral': 'Neutral', 'Greed': 'Gier', 'Extreme Greed': 'Extreme Gier' };
    return map[label] || label;
  }
  function renderFngSkeleton() {
    fngBody.innerHTML = `<div class="gauge-wrap" aria-hidden="true"><div class="skeleton" style="width:11rem;height:6.3rem;border-radius:12px"></div><div class="skeleton" style="width:3.5rem;height:2rem;margin-top:.4rem"></div><div class="skeleton" style="width:6rem;height:1rem"></div></div>
      <div class="history-bars" aria-hidden="true">${Array.from({ length: 7 }, () => '<div><i class="skeleton" style="width:100%"></i><span></span></div>').join('')}</div>`;
  }
  function renderFngError(err, cached) {
    if (cached) {
      renderFng(cached.data, { at: cached.at, stale: true });
      const note = document.createElement('p');
      note.className = 'hint'; note.style.marginTop = '.6rem';
      note.innerHTML = `${icon('alert')} Live-Aktualisierung fehlgeschlagen – zuletzt geladene Werte werden angezeigt. <button class="link link-quiet" type="button" data-fng-retry style="background:none;border:0;padding:0;font:inherit;cursor:pointer;border-bottom:1px solid currentColor">Erneut versuchen</button>`;
      fngBody.appendChild(note);
      const r = note.querySelector('[data-fng-retry]'); if (r) r.addEventListener('click', () => loadFng(true));
    } else {
      fngBody.innerHTML = `<div class="state state--compact" style="border:0;padding:.5rem 0">${icon('alertCircle')}<strong>Index nicht erreichbar</strong><span class="small muted">${esc(err && err.message ? err.message : 'alternative.me antwortet nicht.')}</span><button class="btn btn--sm" type="button" data-fng-retry>Erneut versuchen</button></div>`;
      const r = fngBody.querySelector('[data-fng-retry]'); if (r) r.addEventListener('click', () => loadFng(true));
      fngUpdated.textContent = 'Keine Daten';
    }
  }
  let fngInflight = null;
  async function loadFng(force = false) {
    const cached = fngCache();
    const fresh = cached && Date.now() - cached.at < FNG_CACHE_MS;
    if (fresh && !force) { renderFng(cached.data, { at: cached.at }); return; }
    if (fngInflight && !force) return fngInflight;
    if (cached) renderFng(cached.data, { at: cached.at, stale: true }); else { renderFngSkeleton(); fngUpdated.textContent = 'Wird geladen …'; }
    fngRefresh.disabled = true;
    const p = (async () => {
      const ctrl = new AbortController(); const to = setTimeout(() => ctrl.abort(), 12000);
      try {
        const res = await fetch('https://api.alternative.me/fng/?limit=7&format=json', { signal: ctrl.signal, headers: { accept: 'application/json' } });
        if (!res.ok) throw new Error(`alternative.me antwortet mit Status ${res.status}.`);
        const json = await res.json();
        if (!json || !Array.isArray(json.data) || !json.data.length) throw new Error('Leere Antwort von alternative.me.');
        saveFng(json.data);
        renderFng(json.data, { at: Date.now() });
      } catch (err) {
        renderFngError({ message: err && err.name === 'AbortError' ? 'Zeitüberschreitung.' : (err && err.message) || 'Netzwerkfehler.' }, fngCache());
      } finally { clearTimeout(to); fngRefresh.disabled = false; fngInflight = null; }
    })();
    fngInflight = p;
    return p;
  }
  fngRefresh.addEventListener('click', () => loadFng(true));

  /* ------------------------------------------------------------------ *
   * Palette commands
   * ------------------------------------------------------------------ */
  HS.registerCommands([
    { group: 'Diese Seite', label: 'TradingView-Chart laden', icon: 'chart', keywords: 'chart tradingview laden aktie bitcoin', run: () => { loadChart(); $('#chart-title').scrollIntoView({ block: 'start' }); } },
    { group: 'Diese Seite', label: 'Krypto-Kurse aktualisieren', icon: 'refresh', keywords: 'krypto coins coingecko aktualisieren', run: () => { loadCoins(true); $('#watchlist-title').scrollIntoView({ block: 'start' }); } },
    { group: 'Diese Seite', label: 'Fear & Greed aktualisieren', icon: 'refresh', keywords: 'fear greed sentiment angst gier', run: () => loadFng(true) },
    { group: 'Diese Seite', label: 'Währung EUR / USD wechseln', icon: 'refresh', keywords: 'euro dollar währung', run: () => { const b = document.querySelector(`.segmented [data-cur="${state.cur === 'eur' ? 'usd' : 'eur'}"]`); if (b) b.click(); } }
  ]);

  /* ------------------------------------------------------------------ *
   * Init
   * ------------------------------------------------------------------ */
  $$('.segmented [data-cur]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.cur === state.cur)));
  syncChartControls();
  loadCoins(false);
  loadFng(false);
})();
