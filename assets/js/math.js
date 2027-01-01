/* h4nn3sul · math.js — plotter, polynomial explorer, CAS, calculator, division, binomial, vectors, matrices, statistics */
(() => {
  'use strict';
  const HS = window.HS;
  const { K, store, esc, icon, fmt } = HS;
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const f = (x, sig = 7) => Number.isFinite(x) ? HS.fmt(x, sig) : (x === Infinity ? '∞' : x === -Infinity ? '−∞' : 'nicht definiert');
  const err = msg => `<div class="callout callout--danger">${icon('alertCircle')}<div>${esc(msg)}</div></div>`;
  const tiles = arr => `<div class="result-tiles">${arr.filter(Boolean).map(t => `<div class="res-tile${t.w ? ' res-tile--wide' : ''}"><div class="res-tile__label">${esc(t.l)}</div><div class="res-tile__value">${t.html || esc(t.v)}</div></div>`).join('')}</div>`;
  const debounce = HS.debounce;

  /* ================================================================== *
   * Canvas sizing & palette
   * ================================================================== */
  const PALETTE = ['--accent', '#3f8ac2', '#3fa36b', '#7a6fd6'];
  function cssVar(name, fallback) {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }
  function paletteColor(i) {
    if (i === 0) return cssVar('--accent', '#bf431d');
    const dark = document.documentElement.dataset.theme === 'dark';
    const light = ['#bf431d', '#2f7dbb', '#2f9a63', '#7259cc'];
    const night = ['#ff7a4d', '#6fb2f0', '#5ecb93', '#a08cff'];
    return (dark ? night : light)[i % 4];
  }
  function setupCanvas(cv) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = cv.clientWidth || 600, h = cv.clientHeight || 240;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }
  function niceStep(range, target = 8) {
    const raw = range / target;
    const mag = Math.pow(10, Math.floor(Math.log10(raw || 1)));
    const norm = raw / mag;
    const step = norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10;
    return step * mag;
  }
  function gridAndAxes(ctx, w, h, view, colors) {
    const { x0, x1, y0, y1 } = view;
    const sx = x => ((x - x0) / (x1 - x0)) * w;
    const sy = y => h - ((y - y0) / (y1 - y0)) * h;
    const stepX = niceStep(x1 - x0), stepY = niceStep(y1 - y0, 6);
    ctx.lineWidth = 1;
    ctx.font = '10px ui-monospace, monospace';
    ctx.strokeStyle = colors.grid; ctx.fillStyle = colors.muted;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    const startX = Math.ceil(x0 / stepX) * stepX;
    for (let x = startX; x <= x1 + stepX * 1e-9; x += stepX) {
      const px = Math.round(sx(x)) + 0.5;
      ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke();
      if (Math.abs(x) > stepX * 1e-6) ctx.fillText(f(x, 4), px, Math.min(Math.max(sy(0) + 4, 4), h - 14));
    }
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    const startY = Math.ceil(y0 / stepY) * stepY;
    for (let y = startY; y <= y1 + stepY * 1e-9; y += stepY) {
      const py = Math.round(sy(y)) + 0.5;
      ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(w, py); ctx.stroke();
      if (Math.abs(y) > stepY * 1e-6) ctx.fillText(f(y, 4), Math.min(Math.max(sx(0) - 5, 28), w - 4), py);
    }
    // axes
    ctx.strokeStyle = colors.axis; ctx.lineWidth = 1.5;
    if (y0 <= 0 && y1 >= 0) { const py = Math.round(sy(0)) + 0.5; ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(w, py); ctx.stroke(); }
    if (x0 <= 0 && x1 >= 0) { const px = Math.round(sx(0)) + 0.5; ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke(); }
    return { sx, sy };
  }
  function themeColors() {
    const cs = getComputedStyle(document.documentElement);
    return {
      grid: cs.getPropertyValue('--line').trim() || 'rgba(0,0,0,.08)',
      axis: cs.getPropertyValue('--muted').trim() || '#888',
      muted: cs.getPropertyValue('--muted').trim() || '#888',
      text: cs.getPropertyValue('--text').trim() || '#111'
    };
  }
  function drawCurve(ctx, w, h, sx, sy, fn, color, view) {
    ctx.strokeStyle = color; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath();
    let pen = false, prevY = null, badRun = 0;
    const x0 = view.x0, x1 = view.x1, y0 = view.y0, y1 = view.y1;
    const spanY = y1 - y0;
    for (let px = 0; px <= w; px++) {
      const x = x0 + (px / w) * (x1 - x0);
      let y;
      try { y = fn(x); } catch { y = NaN; }
      if (!Number.isFinite(y)) { pen = false; prevY = null; badRun = 0; continue; }
      if (prevY !== null && (Math.abs(y - prevY) > spanY * 3 || (Math.abs(y - prevY) > spanY * 0.8 && (y > y1 + spanY || y < y0 - spanY)))) { pen = false; }
      const py = sy(y);
      if (!Number.isFinite(py) || Math.abs(py) > h * 40) { pen = false; prevY = y; continue; }
      if (!pen) { ctx.moveTo(px, py); pen = true; } else ctx.lineTo(px, py);
      prevY = y;
    }
    ctx.stroke();
    // highlight zero crossings of y=0 axis crossings? keep simple
  }
  let plotRaf = 0;
  const scheduleNow = fn => { cancelAnimationFrame(plotRaf); plotRaf = requestAnimationFrame(fn); };

  /* ================================================================== *
   * 01 · Interactive function plotter
   * ================================================================== */
  const plotCanvas = $('#plotCanvas');
  const plotRows = $('#plotRows');
  const plotLegend = $('#plotLegend');
  const plotReadout = $('#plotReadout');
  const plotStatus = $('#plotStatus');
  const plotState = {
    view: { x0: -10, x1: 10, y0: -10, y1: 10 },
    manualY: false,
    exprs: [
      { src: 'x^2 - 2', fn: null, error: null },
      { src: 'sin(x) * 2', fn: null, error: null }
    ],
    hoverX: null,
    drag: null
  };
  function compilePlotExprs() {
    let errors = 0, valid = 0;
    plotState.exprs.forEach(e => {
      e.fn = null; e.error = null;
      if (!e.src.trim()) return;
      try { e.fn = HS.compile(e.src); valid++; }
      catch (ex) { e.error = ex.message; errors++; }
    });
    plotStatus.textContent = errors ? `${errors} Ausdruck${errors > 1 ? 'e' : ''} konnte nicht gelesen werden – prüfe Schreibweise und Klammern.` : (valid ? '' : 'Gib eine Funktion ein, z. B. x^2 - 2 oder sin(x).');
    plotStatus.style.color = errors ? 'var(--danger)' : '';
    renderPlotLegend();
    renderPlotRowsState();
  }
  function renderPlotLegend() {
    plotLegend.innerHTML = plotState.exprs.map((e, i) => {
      if (!e.src.trim()) return '';
      const color = paletteColor(i);
      return `<span><i class="legend-swatch" style="background:${color}"></i><span class="mono">${esc(e.src)}${e.error ? ' ⚠' : ''}</span></span>`;
    }).join('');
  }
  const plotRowEls = [];
  function makePlotRow(expr, index) {
    const row = document.createElement('div');
    row.className = 'cluster';
    row.style.flexWrap = 'nowrap';
    row.style.gap = '.5rem';
    row.innerHTML = `<i class="legend-swatch" style="background:${paletteColor(index)}"></i>
      <label class="visually-hidden" for="plotExpr${index}">Funktion ${index + 1}</label>
      <input class="input input--sm mono" id="plotExpr${index}" value="${esc(expr.src)}" placeholder="f(x) = …" autocomplete="off" spellcheck="false" style="flex:1;min-width:0">
      <span class="hint" data-row-err style="margin:0;color:var(--danger);flex:none;max-width:40%"></span>
      <button class="icon-btn icon-btn--ghost icon-btn--sm" type="button" aria-label="Funktion ${index + 1} entfernen" data-remove>${icon('x')}</button>`;
    const input = row.querySelector('input');
    input.addEventListener('input', debounce(() => {
      plotState.exprs[index].src = input.value; compilePlotExprs(); plotState.manualY = false; $('#plotYmin').value = ''; $('#plotYmax').value = ''; renderPlot();
    }, 220));
    row.querySelector('[data-remove]').addEventListener('click', () => {
      if (plotState.exprs.length <= 1) { plotState.exprs[0] = { src: '', fn: null, error: null }; input.value = ''; }
      else { plotState.exprs.splice(index, 1); rebuildPlotRows(); }
      compilePlotExprs(); plotState.manualY = false; renderPlot();
    });
    return row;
  }
  function rebuildPlotRows() {
    plotRows.innerHTML = '';
    plotRowEls.length = 0;
    plotState.exprs.forEach((e, i) => { const row = makePlotRow(e, i); plotRowEls.push(row); plotRows.appendChild(row); });
  }
  function renderPlotRowsState() {
    plotRowEls.forEach((row, i) => {
      const e = plotState.exprs[i]; if (!row || !e) return;
      row.querySelector('[data-row-err]').textContent = e.error || '';
      row.querySelector('input').setAttribute('aria-invalid', e.error ? 'true' : 'false');
    });
  }
  $('#plotAdd').addEventListener('click', () => {
    if (plotState.exprs.length >= 4) { HS.toast('Maximal vier Funktionen gleichzeitig.', { timeout: 2200 }); return; }
    plotState.exprs.push({ src: '', fn: null, error: null });
    rebuildPlotRows(); compilePlotExprs(); renderPlot();
    const last = plotRows.querySelector('input:last-of-type'); const inputs = plotRows.querySelectorAll('input'); if (inputs.length) inputs[inputs.length - 1].focus();
  });
  function readPlotRangeFromInputs() {
    let x0 = parseFloat($('#plotXmin').value), x1 = parseFloat($('#plotXmax').value);
    if (!Number.isFinite(x0)) x0 = -10; if (!Number.isFinite(x1)) x1 = 10; if (x1 <= x0) { HS.toast('x max muss größer als x min sein.', { type: 'error' }); x1 = x0 + 1; }
    plotState.view.x0 = x0; plotState.view.x1 = x1;
    const y0 = parseFloat($('#plotYmin').value), y1 = parseFloat($('#plotYmax').value);
    if (Number.isFinite(y0) && Number.isFinite(y1) && y1 > y0) { plotState.view.y0 = y0; plotState.view.y1 = y1; plotState.manualY = true; }
    else { plotState.manualY = false; }
  }
  function autoY() {
    const { x0, x1 } = plotState.view;
    const fns = plotState.exprs.filter(e => e.fn).map(e => e.fn);
    if (!fns.length) { plotState.view.y0 = -10; plotState.view.y1 = 10; return; }
    let lo = Infinity, hi = -Infinity;
    const N = 300;
    for (const fn of fns) {
      for (let i = 0; i <= N; i++) {
        const x = x0 + (x1 - x0) * (i / N);
        let y; try { y = fn(x); } catch { continue; }
        if (!Number.isFinite(y)) continue;
        if (y < lo) lo = y; if (y > hi) hi = y;
      }
    }
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) { lo = -10; hi = 10; }
    if (Math.abs(hi - lo) < 1e-9) { lo -= 1; hi += 1; }
    // Avoid monstrous ranges caused by vertical asymptotes: clamp to a sensible window around zero
    if (hi - lo > 1e6) { lo = -10; hi = 10; }
    const pad = (hi - lo) * 0.1;
    plotState.view.y0 = lo - pad; plotState.view.y1 = hi + pad;
    if (!plotState.manualY) { $('#plotYmin').value = ''; $('#plotYmax').value = ''; }
  }
  function syncAxisInputs() {
    $('#plotXmin').value = Number(plotState.view.x0.toFixed(4));
    $('#plotXmax').value = Number(plotState.view.x1.toFixed(4));
    if (plotState.manualY) { $('#plotYmin').value = Number(plotState.view.y0.toFixed(4)); $('#plotYmax').value = Number(plotState.view.y1.toFixed(4)); }
  }
  function renderPlot() {
    let ctx, w, h;
    try { ({ ctx, w, h } = setupCanvas(plotCanvas)); } catch { return; }
    if (!plotState.manualY) autoY();
    const colors = themeColors();
    const { sx, sy } = gridAndAxes(ctx, w, h, plotState.view, colors);
    plotState.exprs.forEach((e, i) => { if (e.fn) drawCurve(ctx, w, h, sx, sy, e.fn, paletteColor(i), plotState.view); });
    // Hover crosshair + points
    if (plotState.hoverX != null) {
      const px = sx(plotState.hoverX);
      ctx.strokeStyle = colors.muted; ctx.globalAlpha = 0.5; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke(); ctx.globalAlpha = 1;
      plotState.exprs.forEach((e, i) => {
        if (!e.fn) return; let y; try { y = e.fn(plotState.hoverX); } catch { return; }
        if (!Number.isFinite(y)) return;
        const py = sy(y); if (py < -20 || py > h + 20) return;
        ctx.fillStyle = paletteColor(i); ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = colors.axis; ctx.lineWidth = 1.5; ctx.stroke();
      });
    }
    updateReadout();
  }
  function updateReadout() {
    if (plotState.hoverX == null) {
      plotReadout.textContent = 'Maus über das Diagramm · Scrollen zoomt · Ziehen verschiebt';
      return;
    }
    const parts = [`x = ${f(plotState.hoverX, 4)}`];
    plotState.exprs.forEach(e => {
      if (!e.fn) return;
      let y; try { y = e.fn(plotState.hoverX); } catch { y = NaN; }
      parts.push(`f(x) = ${f(y, 4)}`);
    });
    plotReadout.textContent = parts.join(' · ');
  }
  plotCanvas.addEventListener('pointermove', ev => {
    const rect = plotCanvas.getBoundingClientRect();
    const w = rect.width, h = rect.height;
    const px = ev.clientX - rect.left, py = ev.clientY - rect.top;
    const { x0, x1, y0, y1 } = plotState.view;
    if (plotState.drag) {
      const dx = (px - plotState.drag.px) / w * (x1 - x0);
      const dy = (py - plotState.drag.py) / h * (y1 - y0);
      plotState.view.x0 = plotState.drag.x0 - dx; plotState.view.x1 = plotState.drag.x1 - dx;
      plotState.view.y0 = plotState.drag.y0 + dy; plotState.view.y1 = plotState.drag.y1 + dy;
      plotState.manualY = true;
      syncAxisInputs();
      scheduleNow(renderPlot);
      return;
    }
    plotState.hoverX = x0 + (Math.max(0, Math.min(1, px / w))) * (x1 - x0);
    scheduleNow(() => { drawBaseAndHover(); });
  });
  function drawBaseAndHover() {
    let ctx, w, h;
    try { ({ ctx, w, h } = setupCanvas(plotCanvas)); } catch { return; }
    const colors = themeColors();
    const { sx, sy } = gridAndAxes(ctx, w, h, plotState.view, colors);
    plotState.exprs.forEach((e, i) => { if (e.fn) drawCurve(ctx, w, h, sx, sy, e.fn, paletteColor(i), plotState.view); });
    if (plotState.hoverX != null) {
      const px = sx(plotState.hoverX);
      ctx.strokeStyle = colors.muted; ctx.globalAlpha = 0.55; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke(); ctx.globalAlpha = 1;
      plotState.exprs.forEach((e, i) => {
        if (!e.fn) return; let y; try { y = e.fn(plotState.hoverX); } catch { return; }
        if (!Number.isFinite(y)) return;
        const py = sy(y); if (py < -20 || py > h + 20) return;
        ctx.fillStyle = paletteColor(i); ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = colors.axis; ctx.lineWidth = 1.5; ctx.stroke();
      });
    }
    updateReadout();
  }
  plotCanvas.addEventListener('pointerdown', ev => {
    plotCanvas.setPointerCapture(ev.pointerId);
    const rect = plotCanvas.getBoundingClientRect();
    plotState.drag = { px: ev.clientX - rect.left, py: ev.clientY - rect.top, x0: plotState.view.x0, x1: plotState.view.x1, y0: plotState.view.y0, y1: plotState.view.y1 };
    plotCanvas.style.cursor = 'grabbing';
  });
  plotCanvas.addEventListener('pointerup', ev => {
    if (plotState.drag) { plotState.drag = null; plotCanvas.style.cursor = ''; try { plotCanvas.releasePointerCapture(ev.pointerId); } catch {} }
  });
  plotCanvas.addEventListener('pointercancel', () => { plotState.drag = null; plotCanvas.style.cursor = ''; });
  plotCanvas.addEventListener('pointerleave', () => { if (!plotState.drag) { plotState.hoverX = null; scheduleNow(drawBaseAndHover); } });
  plotCanvas.addEventListener('wheel', ev => {
    ev.preventDefault();
    const rect = plotCanvas.getBoundingClientRect();
    const fx = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
    const fy = Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height));
    const zoom = ev.deltaY < 0 ? 0.86 : 1 / 0.86;
    const v = plotState.view;
    const xAt = v.x0 + fx * (v.x1 - v.x0);
    const yAt = v.y1 - fy * (v.y1 - v.y0);
    v.x0 = xAt - (xAt - v.x0) * zoom; v.x1 = xAt + (v.x1 - xAt) * zoom;
    if (!plotState.manualY) { const span = v.y1 - v.y0; plotState.view.y0 = yAt - (yAt - v.y0) * zoom; plotState.view.y1 = yAt + (v.y1 - yAt) * zoom; plotState.manualY = true; }
    else { v.y0 = yAt - (yAt - v.y0) * zoom; v.y1 = yAt + (v.y1 - yAt) * zoom; }
    syncAxisInputs();
    scheduleNow(renderPlot);
  }, { passive: false });
  ['#plotXmin', '#plotXmax', '#plotYmin', '#plotYmax'].forEach(sel => $(sel).addEventListener('change', () => { readPlotRangeFromInputs(); renderPlot(); }));
  ['#plotXmin', '#plotXmax', '#plotYmin', '#plotYmax'].forEach(sel => $(sel).addEventListener('input', debounce(() => {
    const y0 = parseFloat($('#plotYmin').value), y1 = parseFloat($('#plotYmax').value);
    if (Number.isFinite(y0) && Number.isFinite(y1) && y1 > y0) { readPlotRangeFromInputs(); renderPlot(); }
  }, 350)));
  $('#plotReset').addEventListener('click', () => {
    $('#plotXmin').value = -10; $('#plotXmax').value = 10; $('#plotYmin').value = ''; $('#plotYmax').value = '';
    plotState.view = { x0: -10, x1: 10, y0: -10, y1: 10 }; plotState.manualY = false; plotState.hoverX = null;
    renderPlot();
  });

  /* ================================================================== *
   * 02 · Polynomial explorer
   * ================================================================== */
  const polyCanvas = $('#polyCanvas');
  function parseList(str) { return String(str).split(/[\s,;]+/).filter(Boolean).map(Number); }
  function polyVal(c, x) { return c.reduce((v, a) => v * x + a, 0); }
  function drawSimplePoly(c, xmin, xmax) {
    const { ctx, w, h } = setupCanvas(polyCanvas);
    const ys = Array.from({ length: 400 }, (_, i) => polyVal(c, xmin + (xmax - xmin) * i / 399)).filter(Number.isFinite);
    let lo = Math.min(0, ...ys), hi = Math.max(0, ...ys);
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) { lo = -10; hi = 10; }
    if (hi - lo > 1e6) { const mid = (hi + lo) / 2; lo = mid - 50; hi = mid + 50; }
    if (lo === hi) { lo -= 1; hi += 1; }
    const pad = (hi - lo) * 0.1; lo -= pad; hi += pad;
    const colors = themeColors();
    const { sx, sy } = gridAndAxes(ctx, w, h, { x0: xmin, x1: xmax, y0: lo, y1: hi }, colors);
    drawCurve(ctx, w, h, sx, sy, x => polyVal(c, x), cssVar('--accent', '#bf431d'), { x0: xmin, x1: xmax, y0: lo, y1: hi });
  }
  function analyzePoly() {
    const out = $('#polyOut');
    const cRaw = parseList($('#polyCoef').value);
    const win = parseList($('#polyWindow').value);
    if (cRaw.length < 2 || cRaw.some(x => !Number.isFinite(x)) || win.length !== 2 || win[0] >= win[1]) {
      out.innerHTML = err('Gib gültige Koeffizienten (mind. zwei Zahlen) und ein aufsteigendes Intervall x min < x max ein.');
      return;
    }
    let c = cRaw.slice();
    while (c.length > 1 && Math.abs(c[0]) < 1e-12) c.shift();
    const degree = c.length - 1;
    const deriv = c.slice(0, -1).map((a, i) => a * (degree - i));
    const anti = c.map((a, i) => a / (degree - i + 1));
    // Simpson rule
    const n = 2000, dx = (win[1] - win[0]) / n;
    let sum = polyVal(c, win[0]) + polyVal(c, win[1]);
    for (let i = 1; i < n; i++) sum += (i % 2 ? 4 : 2) * polyVal(c, win[0] + i * dx);
    const integral = sum * dx / 3;
    // Real roots by sign change + Newton polish
    const roots = [];
    const steps = 2000;
    let x = win[0], y = polyVal(c, x);
    for (let i = 1; i <= steps; i++) {
      const nx = win[0] + (win[1] - win[0]) * i / steps, ny = polyVal(c, nx);
      if (y === 0) roots.push(x);
      else if (y * ny < 0) {
        let a = x, b = nx, fa = y;
        for (let k = 0; k < 60; k++) { const m = (a + b) / 2, fm = polyVal(c, m); if (fa * fm <= 0) b = m; else { a = m; fa = fm; } }
        let r = (a + b) / 2;
        for (let k = 0; k < 8; k++) { const df = polyVal(deriv, r); if (Math.abs(df) < 1e-14) break; r -= polyVal(c, r) / df; }
        roots.push(r);
      }
      x = nx; y = ny;
    }
    // remove near-duplicates
    const uniq = [];
    roots.forEach(r => { if (!uniq.some(u => Math.abs(u - r) < 1e-6)) uniq.push(r); });
    // y-intercept, extrema approx
    const extrema = [];
    if (deriv.length >= 2) {
      const d0 = deriv.reduce((v, a) => v * win[0] + a, 0);
      let px = win[0], py = d0;
      for (let i = 1; i <= 1000; i++) {
        const nx = win[0] + (win[1] - win[0]) * i / 1000, ny = polyVal(deriv, nx);
        if (py * ny < 0) {
          let a = px, b = nx, fa = py;
          for (let k = 0; k < 50; k++) { const m = (a + b) / 2, fm = polyVal(deriv, m); if (fa * fm <= 0) b = m; else { a = m; fa = fm; } }
          const xm = (a + b) / 2; extrema.push({ x: xm, y: polyVal(c, xm) });
        }
        px = nx; py = ny;
      }
    }
    out.innerHTML = tiles([
      { l: 'Grad', v: String(degree) },
      { l: 'f(x) Koeffizienten', v: c.map(v => f(v, 6)).join(', '), w: true },
      { l: 'f′(x)', v: deriv.length ? deriv.map(v => f(v, 6)).join(', ') : '0', w: true },
      { l: 'Stammfunktion F(x)', v: anti.map(v => f(v, 6)).join(', ') + ' + C', w: true },
      { l: 'f(0)', v: f(polyVal(c, 0)) },
      { l: '∫ über Intervall (Simpson)', v: f(integral) },
      { l: 'Reelle Nullstellen im Intervall', v: uniq.length ? uniq.map(r => f(r, 6)).join(', ') : 'keine gefunden', w: true }
    ]) + (uniq.length ? '' : '<p class="hint" style="margin-top:.6rem">Hinweis: Berührpunkte (doppelte Nullstellen) werden durch die Vorzeichensuche nicht erkannt.</p>')
      + (extrema.length ? `<p class="hint" style="margin-top:.4rem">Approximative Extremstellen: ${extrema.map(e => `(${f(e.x, 5)} | ${f(e.y, 5)})`).join(', ')}</p>` : '');
    try { drawSimplePoly(c, win[0], win[1]); } catch {}
  }
  $('#polyGo').addEventListener('click', analyzePoly);
  $('#polyCoef').addEventListener('keydown', e => { if (e.key === 'Enter') analyzePoly(); });
  $('#polyWindow').addEventListener('keydown', e => { if (e.key === 'Enter') analyzePoly(); });
  $('#polyExport').addEventListener('click', () => {
    const c = parseList($('#polyCoef').value).filter(Number.isFinite);
    if (!c.length) return;
    const degree = c.length - 1;
    let expr = '';
    c.forEach((a, i) => {
      const p = degree - i; if (a === 0) return;
      const abs = Math.abs(a);
      const coeff = (abs === 1 && p > 0) ? '' : f(abs, 8);
      const term = p === 0 ? f(abs, 8) : `${coeff}x${p > 1 ? '^' + p : ''}`;
      expr += (expr ? (a < 0 ? ' - ' : ' + ') : (a < 0 ? '-' : '')) + term;
    });
    setPlotExprs([expr || '0']);
    HS.toast('Polynom an den Plotter gesendet.', { type: 'success', timeout: 2200 });
    $('#plotter').scrollIntoView({ block: 'start', behavior: HS.prefersReduced() ? 'auto' : 'smooth' });
  });
  function setPlotExprs(list) {
    plotState.exprs = list.slice(0, 4).map(src => ({ src, fn: null, error: null }));
    rebuildPlotRows(); compilePlotExprs();
    plotState.manualY = false; $('#plotYmin').value = ''; $('#plotYmax').value = '';
    readPlotRangeFromInputs(); renderPlot();
  }

  /* ================================================================== *
   * 03 · CAS explorer (Nerdamer)
   * ================================================================== */
  const casOut = $('#casOut');
  function casRow(label, value) { return `<div class="cas-row"><div class="cas-row__label">${esc(label)}</div><div class="cas-row__value">${esc(value)}</div></div>`; }
  function runCas() {
    const e = $('#casExpr').value.trim(), lo = $('#casLo').value, hi = $('#casHi').value;
    if (!e) { casOut.innerHTML = err('Bitte eine Funktion f(x) eingeben.'); return; }
    if (!window.nerdamer) { casOut.innerHTML = err('Die Mathe-Bibliothek Nerdamer konnte nicht geladen werden. Prüfe deine Internetverbindung und lade die Seite neu.'); return; }
    try {
      const rows = [];
      const guard = (label, fn) => { try { rows.push(casRow(label, fn())); } catch (ex) { rows.push(casRow(label, 'nicht lösbar: ' + (ex.message || ex))); } };
      guard('f′(x)', () => nerdamer(`diff(${e},x)`).toString());
      guard('Stammfunktion', () => nerdamer(`integrate(${e},x)`).toString() + ' + C');
      guard('f(x) = 0', () => { const r = nerdamer(`solve(${e},x)`).toString(); return r ? r.replace(/\s*,\s*/g, '  ·  ') : 'keine Lösung gefunden'; });
      guard(`∫ [${lo}; ${hi}]`, () => {
        const a = Number(String(lo).replace(',', '.')), b = Number(String(hi).replace(',', '.'));
        if (!Number.isFinite(a) || !Number.isFinite(b)) throw new Error('Grenzen müssen Zahlen sein.');
        // nerdamer's defint() rejects numeric bounds in this build ("variable expected").
        // Evaluate the antiderivative at the bounds instead.
        const F = nerdamer(`integrate((${e}),x)`);
        const upper = F.evaluate({ x: a === b ? a : b });
        const lower = F.evaluate({ x: a });
        const delta = nerdamer(`(${upper.text()})-(${lower.text()})`).evaluate();
        const sym = delta.toString();
        let num = '';
        try {
          const v = delta.text('decimals');
          if (v && v !== sym) num = `  ≈  ${v}`;
        } catch {}
        return sym + num;
      });
      casOut.innerHTML = rows.join('');
    } catch (ex) {
      casOut.innerHTML = err('Berechnung fehlgeschlagen: ' + (ex.message || ex) + ' – prüfe die Schreibweise (* für Mal, ^ für Potenzen).');
    }
  }
  $('#casGo').addEventListener('click', runCas);
  $('#casExpr').addEventListener('keydown', e => { if (e.key === 'Enter') runCas(); });
  $$('#casExamples button').forEach(b => b.addEventListener('click', () => { $('#casExpr').value = b.dataset.expr; runCas(); }));

  /* ================================================================== *
   * 04 · Expression calculator (shared history)
   * ================================================================== */
  const calcExpr = $('#calcExpr'), calcValue = $('#calcValue'), calcHistoryEl = $('#calcHistory'), calcNote = $('#calcNote');
  function calcHistory() { const h = store.get(K.calcHistory, []); return Array.isArray(h) ? h.filter(x => x && typeof x.expr === 'string') : []; }
  function renderCalcHistory() {
    const h = calcHistory();
    if (!h.length) { calcHistoryEl.innerHTML = '<p class="hint" style="text-align:left;margin:0">Noch keine Berechnungen.</p>'; return; }
    calcHistoryEl.innerHTML = h.slice().reverse().map((item, i) => `<button type="button" data-hist="${h.length - 1 - i}" title="In die Eingabe übernehmen"><span>${esc(item.expr)}</span> = <strong>${esc(item.value)}</strong></button>`).join('');
  }
  function doCalc() {
    const src = calcExpr.value.trim();
    if (!src) { calcNote.textContent = 'Bitte einen Ausdruck eingeben.'; return; }
    try {
      const val = HS.evalExpr(src, 0);
      if (Number.isNaN(val)) throw new Error('Das Ergebnis ist keine gültige Zahl (z. B. Wurzel aus negativer Zahl).');
      const text = HS.fmt(val, 12);
      calcValue.textContent = text;
      calcNote.textContent = src + ' = ' + text;
      calcNote.style.color = '';
      calcValue.classList.remove('flash'); void calcValue.offsetWidth; calcValue.classList.add('flash');
      const h = calcHistory(); h.push({ expr: src, value: text, at: Date.now() });
      store.set(K.calcHistory, h.slice(-40)); renderCalcHistory();
      try { calcExpr.setCustomValidity(''); calcExpr.removeAttribute('aria-invalid'); } catch {}
    } catch (ex) {
      calcValue.textContent = '–'; calcNote.textContent = 'Fehler: ' + (ex.message || ex); calcNote.style.color = 'var(--danger)';
      calcExpr.setAttribute('aria-invalid', 'true');
    }
  }
  $('#calcGo').addEventListener('click', doCalc);
  calcExpr.addEventListener('keydown', e => { if (e.key === 'Enter') doCalc(); });
  $$('[data-calc]').forEach(b => b.addEventListener('click', () => { calcExpr.value = b.dataset.calc; doCalc(); }));
  calcHistoryEl.addEventListener('click', e => {
    const btn = e.target.closest('[data-hist]'); if (!btn) return;
    const h = calcHistory(); const item = h[Number(btn.dataset.hist)]; if (!item) return;
    calcExpr.value = item.expr; calcExpr.focus(); doCalc();
  });
  $('#calcClearHistory').addEventListener('click', async () => {
    if (!calcHistory().length) return;
    const ok = await HS.confirm({ title: 'Verlauf löschen?', message: 'Alle gespeicherten Berechnungen auf diesem Gerät werden entfernt.', confirmLabel: 'Löschen', danger: true });
    if (!ok) return;
    store.set(K.calcHistory, []); renderCalcHistory(); HS.toast('Verlauf gelöscht.', { timeout: 2000 });
  });
  document.addEventListener('hs:storage', e => { if (e.detail.key === K.calcHistory) renderCalcHistory(); });

  /* ================================================================== *
   * 05 · Synthetic division
   * ================================================================== */
  function runDivision() {
    const out = $('#divOut');
    const c = parseList($('#divCoef').value), a = Number($('#divA').value);
    if (c.length < 2 || c.some(x => !Number.isFinite(x)) || !Number.isFinite(a)) {
      out.innerHTML = err('Gib mindestens zwei gültige Koeffizienten und einen gültigen Wert für a ein.'); return;
    }
    const q = [c[0]];
    const steps = [['Übernehmen', f(c[0])]];
    for (let i = 1; i < c.length; i++) {
      const mult = q[i - 1] * a;
      const sum = c[i] + mult;
      steps.push([`${f(q[i - 1])} × ${f(a)} = ${f(mult)}; ${f(c[i])} + (${f(mult)}) = ${f(sum)}`, '']);
      q.push(sum);
    }
    const rem = q.pop();
    const colCount = c.length + 1;
    const head = '<tr><th></th>' + c.map(v => `<th>${esc(f(v))}</th>`).join('') + '</tr>';
    // Display rows: row0 coefficient row, row1 bring-down + products, row2 sums (quotient + remainder)
    const row1 = ['', '–', ...q.map(v => f(v * a))]; // products aligned under columns 2..
    // Build aligned synthetic table: first column label, then c[0..n-1] then remainder column
    const qRow = c.map((_, i) => i < q.length ? f(q[i]) : '').concat([]);
    let html = '<div class="div-table"><table><tbody>';
    html += `<tr><td></td>${c.map(v => `<td>${f(v)}</td>`).join('')}<td style="color:var(--muted)">| Rest</td></tr>`;
    html += `<tr><td style="color:var(--muted)">· ${f(a)}</td><td></td>${q.map(v => `<td>${f(v * a)}</td>`).join('')}<td></td></tr>`;
    html += `<tr><td style="color:var(--muted)">Ergebnis</td><td>${f(q[0])}</td>${q.slice(1).map(v => `<td>${f(v)}</td>`).join('')}<td class="rem">${f(rem)}</td></tr>`;
    html += '</tbody></table></div>';
    html += `<div class="steps"><ol>${steps.slice(1).map(([t]) => `<li>${esc(t)}</li>`).join('')}</ol></div>`;
    const quotientPoly = q.length ? q.map((v, i) => {
      const p = q.length - 1 - i; if (v === 0) return '';
      const abs = Math.abs(v);
      const coef = (abs === 1 && p > 0) ? '' : f(abs, 6);
      const term = p === 0 ? f(abs, 6) : `${coef}x${p > 1 ? '^' + p : ''}`;
      return (p === q.length - 1 ? (v < 0 ? '-' : '') : (v < 0 ? ' - ' : ' + ')) + term;
    }).join('') : '0';
    out.innerHTML = html + tiles([
      { l: 'Quotient Q(x)', v: quotientPoly, w: true },
      { l: 'Koeffizienten Q', v: q.map(v => f(v)).join(', '), w: true },
      { l: 'Rest', v: f(rem) },
      { l: 'f(a)', v: f(polyVal(c, a)) }
    ]) + `<p class="hint" style="margin-top:.5rem">Nach dem Restsatz gilt: f(a) = Rest = ${esc(f(rem))} – ${Math.abs(rem) < 1e-9 ? 'also ist (x − ' + esc(f(a)) + ') ein Linearfaktor.' : 'also kein Linearfaktor.'}</p>`;
  }
  $('#divGo').addEventListener('click', runDivision);
  ['#divCoef', '#divA'].forEach(s => $(s).addEventListener('keydown', e => { if (e.key === 'Enter') runDivision(); }));

  /* ================================================================== *
   * 06 · Binomial distribution
   * ================================================================== */
  const binCanvas = $('#binCanvas');
  function runBinomial() {
    const out = $('#binOut');
    const n = Number($('#binN').value), p = Number($('#binP').value), k = Number($('#binK').value);
    if (!Number.isInteger(n) || !Number.isInteger(k) || n < 0 || k < 0 || k > n || !(p >= 0 && p <= 1)) {
      out.innerHTML = err('Es gilt: n und k ganzzahlig mit 0 ≤ k ≤ n und 0 ≤ p ≤ 1.'); return;
    }
    const logC = (n, k) => { let s = 0; for (let i = 1; i <= k; i++) s += Math.log(n - k + i) - Math.log(i); return s; };
    const pmf = j => p === 0 ? (j === 0 ? 1 : 0) : p === 1 ? (j === n ? 1 : 0) : Math.exp(logC(n, j) + j * Math.log(p) + (n - j) * Math.log(1 - p));
    const exact = pmf(k);
    let cum = 0; for (let j = 0; j <= k; j++) cum += pmf(j);
    let upper = 0; for (let j = k; j <= n; j++) upper += pmf(j);
    let binom = 1; for (let i = 1; i <= k; i++) binom = binom * (n - i + 1) / i;
    const mean = n * p, variance = n * p * (1 - p), sd = Math.sqrt(variance);
    out.innerHTML = tiles([
      { l: `P(X = ${k})`, v: f(exact, 8) },
      { l: `P(X ≤ ${k})`, v: f(cum, 8) },
      { l: `P(X ≥ ${k})`, v: f(upper, 8) },
      { l: 'Binomialkoeffizient', v: `${HS.fmt(binom, 10)}` },
      { l: 'Erwartungswert μ', v: f(mean, 6) },
      { l: 'Varianz σ²', v: f(variance, 6) },
      { l: 'Standardabw. σ', v: f(sd, 6) }
    ]) + `<div class="output" style="margin-top:.7rem">P(X = ${k}) = C(${n}; ${k}) · ${f(p, 5)}^${k} · ${f(1 - p, 5)}^${n - k} = ${f(exact, 8)}</div>`;
    // Bar chart
    const wrap = $('#binBarsWrap');
    if (n <= 80) {
      wrap.hidden = false;
      const { ctx, w, h } = setupCanvas(binCanvas);
      const colors = themeColors();
      const pad = { l: 30, r: 10, t: 10, b: 22 };
      const pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;
      const vals = Array.from({ length: n + 1 }, (_, j) => pmf(j));
      const max = Math.max(...vals, 1e-9);
      const bw = pw / (n + 1);
      ctx.font = '10px ui-monospace, monospace'; ctx.fillStyle = colors.muted; ctx.strokeStyle = colors.grid;
      ctx.beginPath(); ctx.moveTo(pad.l, pad.t); ctx.lineTo(pad.l, pad.t + ph); ctx.lineTo(pad.l + pw, pad.t + ph); ctx.stroke();
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillText('0', pad.l - 5, pad.t + ph); ctx.fillText(f(max, 3), pad.l - 5, pad.t + 6);
      const labelEvery = Math.max(1, Math.ceil((n + 1) / 12));
      vals.forEach((v, j) => {
        const bh = (v / max) * ph;
        const x = pad.l + j * bw;
        ctx.fillStyle = j === k ? cssVar('--accent', '#bf431d') : 'color-mix(in srgb, ' + cssVar('--muted', '#888') + ' 45%, transparent)';
        ctx.globalAlpha = j === k ? 1 : 0.55;
        ctx.fillRect(x + Math.min(1.5, bw * 0.12), pad.t + ph - bh, Math.max(1, bw - Math.min(3, bw * 0.24)), bh);
        ctx.globalAlpha = 1;
        if (j % labelEvery === 0 || j === k) { ctx.fillStyle = j === k ? cssVar('--text', '#111') : colors.muted; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(String(j), x + bw / 2, pad.t + ph + 5); }
      });
    } else wrap.hidden = true;
  }
  $('#binGo').addEventListener('click', runBinomial);
  ['#binN', '#binP', '#binK'].forEach(s => $(s).addEventListener('keydown', e => { if (e.key === 'Enter') runBinomial(); }));

  /* ================================================================== *
   * 07 · Vectors
   * ================================================================== */
  function runVector() {
    const out = $('#vecOut');
    const a = parseList($('#vecA').value), b = parseList($('#vecB').value);
    if (![2, 3].includes(a.length) || a.length !== b.length || [...a, ...b].some(x => !Number.isFinite(x))) {
      out.innerHTML = err('Bitte zwei Vektoren mit gleicher Dimension angeben: x,y (2D) oder x,y,z (3D).'); return;
    }
    const dot = a.reduce((s, x, i) => s + x * b[i], 0);
    const la = Math.hypot(...a), lb = Math.hypot(...b);
    const angle = la && lb ? Math.acos(Math.max(-1, Math.min(1, dot / (la * lb)))) * 180 / Math.PI : null;
    const diff = a.map((x, i) => x - b[i]);
    const sum = a.map((x, i) => x + b[i]);
    const items = [
      { l: 'Skalarprodukt a · b', v: f(dot) },
      { l: '|a|', v: f(la) },
      { l: '|b|', v: f(lb) },
      { l: 'Winkel α', v: angle === null ? 'nicht definiert (Nullvektor)' : angle.toFixed(4) + '°' },
      { l: 'a + b', v: `(${sum.map(x => f(x)).join(' | ')})`, w: true },
      { l: 'a − b', v: `(${diff.map(x => f(x)).join(' | ')})`, w: true },
      { l: 'Abstand |a − b|', v: f(Math.hypot(...diff)) },
      { l: 'Einheitsvektor â', v: la ? `(${a.map(x => f(x / la, 5)).join(' | ')})` : 'nicht definiert' }
    ];
    if (a.length === 3) {
      const cross = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      items.push({ l: 'Kreuzprodukt a × b', v: `(${cross.map(x => f(x)).join(' | ')})`, w: true });
      items.push({ l: '|a × b| (Parallelogrammfläche)', v: f(Math.hypot(...cross)) });
      items.push({ l: 'Spatprodukt (a × b) · a', v: f(cross.reduce((s, x, i) => s + x * a[i], 0)) });
    }
    out.innerHTML = tiles(items);
  }
  $('#vecGo').addEventListener('click', runVector);
  ['#vecA', '#vecB'].forEach(s => $(s).addEventListener('keydown', e => { if (e.key === 'Enter') runVector(); }));

  /* ================================================================== *
   * 08 · Matrices 3×3
   * ================================================================== */
  function readMatrix(sel) {
    const vals = $$(`${sel} input`).map(i => parseFloat(String(i.value).replace(',', '.')));
    if (vals.length !== 9 || vals.some(v => !Number.isFinite(v))) return null;
    return [vals.slice(0, 3), vals.slice(3, 6), vals.slice(6, 9)];
  }
  const det3 = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  function matHtml(m) {
    if (typeof m === 'number') return `<div class="result__big mono">${esc(f(m))}</div>`;
    return `<div class="output mono" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.35rem .9rem;max-width:28rem">${m.flat().map(v => `<span style="text-align:right">${esc(f(v, 7))}</span>`).join('')}</div>`;
  }
  function runMatrix() {
    const out = $('#matOut'), op = $('#matOp').value;
    const A = readMatrix('#matA'), B = readMatrix('#matB');
    if (!A) { out.innerHTML = err('Matrix A enthält ungültige Werte – bitte nur Zahlen eingeben.'); return; }
    if (!B && op !== 'detA' && op !== 'invA' && op !== 'transA') { out.innerHTML = err('Matrix B enthält ungültige Werte – bitte nur Zahlen eingeben.'); return; }
    let res, label = '';
    const add = (X, Y, sign) => X.map((r, i) => r.map((v, j) => v + sign * Y[i][j]));
    switch (op) {
      case 'detA': res = det3(A); label = 'det(A)'; break;
      case 'detB': res = det3(B); label = 'det(B)'; break;
      case 'transA': res = A[0].map((_, j) => A.map(r => r[j])); label = 'Aᵀ'; break;
      case 'add': res = add(A, B, 1); label = 'A + B'; break;
      case 'sub': res = add(A, B, -1); label = 'A − B'; break;
      case 'mul': res = A.map((r, i) => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j])); label = 'A · B'; break;
      case 'invA': {
        const d = det3(A);
        if (Math.abs(d) < 1e-12) { out.innerHTML = err('A ist nicht invertierbar (det A = 0).'); return; }
        const cof = [
          [A[1][1] * A[2][2] - A[1][2] * A[2][1], -(A[1][0] * A[2][2] - A[1][2] * A[2][0]), A[1][0] * A[2][1] - A[1][1] * A[2][0]],
          [-(A[0][1] * A[2][2] - A[0][2] * A[2][1]), A[0][0] * A[2][2] - A[0][2] * A[2][0], -(A[0][0] * A[2][1] - A[0][1] * A[2][0])],
          [A[0][1] * A[1][2] - A[0][2] * A[1][1], -(A[0][0] * A[1][2] - A[0][2] * A[1][0]), A[0][0] * A[1][1] - A[0][1] * A[1][0]]
        ];
        res = cof.map(r => r.map(v => v / d)); // cof rows above are already the adjugate
        label = 'A⁻¹'; break;
      }
      default: res = A;
    }
    out.innerHTML = `<div class="result"><div class="result__label">${esc(label)}</div>${matHtml(res)}</div>` + (op === 'detA' || op === 'detB' || op === 'invA' ? '' : `<p class="hint" style="margin-top:.5rem">det(A) = ${esc(f(det3(A)))} · det(B) = ${esc(f(det3(B)))}</p>`);
  }
  $('#matGo').addEventListener('click', runMatrix);
  $('#matOp').addEventListener('change', runMatrix);

  /* ================================================================== *
   * 09 · Statistics
   * ================================================================== */
  function runStats() {
    const out = $('#statOut');
    const raw = $('#statData').value;
    const nums = raw.split(/[\s,;]+/).filter(Boolean).map(s => Number(String(s).replace(',', '.'))).filter(Number.isFinite);
    if (nums.length < 2) { out.innerHTML = err('Bitte mindestens zwei gültige Zahlen eingeben (getrennt durch Komma, Leerzeichen oder Zeilenumbrüche).'); return; }
    const sorted = nums.slice().sort((a, b) => a - b);
    const n = nums.length;
    const sum = nums.reduce((s, x) => s + x, 0);
    const mean = sum / n;
    const median = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
    const sq = nums.reduce((s, x) => s + (x - mean) ** 2, 0);
    const varPop = sq / n, varSample = n > 1 ? sq / (n - 1) : 0;
    const quantile = q => {
      const pos = (n - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos);
      return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
    };
    const q1 = quantile(0.25), q3 = quantile(0.75), iqr = q3 - q1;
    const loFence = q1 - 1.5 * iqr, hiFence = q3 + 1.5 * iqr;
    const outliers = sorted.filter(x => x < loFence || x > hiFence);
    // mode(s)
    const counts = new Map(); nums.forEach(x => counts.set(x, (counts.get(x) || 0) + 1));
    const maxCount = Math.max(...counts.values());
    const modes = maxCount > 1 ? [...counts.entries()].filter(([, c]) => c === maxCount).map(([v]) => v) : [];
    out.innerHTML = tiles([
      { l: 'Anzahl n', v: String(n) },
      { l: 'Summe', v: f(sum, 8) },
      { l: 'Mittelwert x̄', v: f(mean, 8) },
      { l: 'Median', v: f(median, 8) },
      { l: 'Minimum', v: f(sorted[0], 8) },
      { l: 'Maximum', v: f(sorted[n - 1], 8) },
      { l: 'Spannweite', v: f(sorted[n - 1] - sorted[0], 8) },
      { l: 'Varianz (Stichprobe)', v: f(varSample, 8) },
      { l: 'Std.abw. s (Stichprobe)', v: f(Math.sqrt(varSample), 8) },
      { l: 'Varianz σ² (Grundges.)', v: f(varPop, 8) },
      { l: 'Std.abw. σ', v: f(Math.sqrt(varPop), 8) },
      { l: 'Q1 · Median · Q3', v: `${f(q1, 5)} · ${f(median, 5)} · ${f(q3, 5)}` },
      { l: 'Interquartilsabstand IQR', v: f(iqr, 6) },
      { l: 'Modus', v: modes.length ? modes.map(v => f(v, 5)).join(', ') : 'keiner (alle verschieden)' },
      { l: 'Ausreißer (1,5·IQR)', v: outliers.length ? outliers.map(v => f(v, 5)).join(', ') : 'keine', w: true },
      { l: 'Sortiert', v: sorted.map(v => f(v, 5)).join(', '), w: true }
    ]);
  }
  $('#statGo').addEventListener('click', runStats);
  $('#statClear').addEventListener('click', () => { $('#statData').value = ''; $('#statOut').innerHTML = ''; $('#statData').focus(); });

  /* ================================================================== *
   * 10 · Quadratic solver
   * ================================================================== */
  let lastQuad = null;
  function runQuadratic() {
    const out = $('#quadOut');
    const a = Number($('#quadA').value), b = Number($('#quadB').value), c = Number($('#quadC').value);
    if (![a, b, c].every(Number.isFinite)) { out.innerHTML = err('Bitte gültige Zahlen für a, b und c eingeben.'); return; }
    if (a === 0) {
      if (b === 0) { out.innerHTML = c === 0 ? tiles([{ l: 'Lösung', v: 'unendlich viele (0 = 0)', w: true }]) : err('Keine Lösung: b = 0 und c ≠ 0.'); return; }
      out.innerHTML = tiles([{ l: 'Keine quadratische Gleichung (a = 0)', v: 'linear', w: true }, { l: 'Lösung', v: 'x = ' + f(-c / b, 8) }]);
      lastQuad = null; return;
    }
    const disc = b * b - 4 * a * c;
    const vx = -b / (2 * a), vy = c - b * b / (4 * a);
    let roots = [], rootHtml = '';
    if (disc > 1e-12) {
      const r1 = (-b + Math.sqrt(disc)) / (2 * a), r2 = (-b - Math.sqrt(disc)) / (2 * a);
      const lo = Math.min(r1, r2), hi = Math.max(r1, r2);
      roots = [lo, hi]; rootHtml = `x₁ = ${f(lo, 8)} · x₂ = ${f(hi, 8)}`;
    } else if (Math.abs(disc) <= 1e-12) {
      roots = [-b / (2 * a)]; rootHtml = `x = ${f(-b / (2 * a), 8)} (doppelte Nullstelle)`;
    } else {
      const re = -b / (2 * a), im = Math.sqrt(-disc) / (2 * a);
      rootHtml = `x = ${f(re, 6)} ± ${f(Math.abs(im), 6)} i`;
    }
    lastQuad = { a, b, c };
    out.innerHTML = tiles([
      { l: 'Diskriminante D = b² − 4ac', v: f(disc, 8) },
      { l: 'Anzahl reeller Lösungen', v: disc > 1e-12 ? '2' : Math.abs(disc) <= 1e-12 ? '1' : '0' },
      { l: 'Nullstellen', v: rootHtml, w: true },
      { l: 'Scheitelpunkt S', v: `(${f(vx, 6)} | ${f(vy, 6)})`, w: true },
      { l: 'Öffnung', v: a > 0 ? 'nach oben (Minimum)' : 'nach unten (Maximum)' },
      { l: 'Faktorform', v: disc >= -1e-12 ? `${f(a, 6)}·(x − (${f(roots[0] ?? -b / (2 * a), 6)}))${roots[1] !== undefined ? `·(x − (${f(roots[1], 6)}))` : '²'}` : 'keine reelle Faktorisierung', w: true }
    ]);
  }
  $('#quadGo').addEventListener('click', runQuadratic);
  ['#quadA', '#quadB', '#quadC'].forEach(s => $(s).addEventListener('keydown', e => { if (e.key === 'Enter') runQuadratic(); }));
  $('#quadToPlot').addEventListener('click', () => {
    runQuadratic();
    if (!lastQuad) { HS.toast('Das ist keine quadratische Gleichung.', { timeout: 2200 }); return; }
    const { a, b, c } = lastQuad;
    const term = (v, p) => {
      if (v === 0) return '';
      const abs = Math.abs(v), coef = abs === 1 && p > 0 ? '' : f(abs, 8);
      return p === 0 ? f(abs, 8) : `${coef}x${p > 1 ? '^' + p : ''}`;
    };
    let expr = '';
    [[a, 2], [b, 1], [c, 0]].forEach(([v, p]) => {
      if (v === 0) return;
      if (p === 2) expr += (v < 0 ? '-' : '') + term(v, p);
      else expr += (v < 0 ? ' - ' : ' + ') + term(v, p);
    });
    setPlotExprs([expr || '0']);
    $('#plotter').scrollIntoView({ block: 'start', behavior: HS.prefersReduced() ? 'auto' : 'smooth' });
  });

  /* ================================================================== *
   * Palette commands & init
   * ================================================================== */
  HS.registerCommands([
    { group: 'Diese Seite', label: 'Plotter zurücksetzen', icon: 'rotate', keywords: 'plotter graph zoom reset mathe', run: () => $('#plotReset').click() },
    { group: 'Diese Seite', label: 'Polynom analysieren', icon: 'sigma', keywords: 'polynom koefﬁzienten analysis', run: () => { analyzePoly(); $('#polynom').scrollIntoView({ block: 'start' }); } },
    { group: 'Diese Seite', label: 'CAS berechnen (Ableitung, Integral, Nullstellen)', icon: 'sparkles', keywords: 'cas nerdamer ableitung integral lösen', run: () => { runCas(); $('#cas').scrollIntoView({ block: 'start' }); } },
    { group: 'Diese Seite', label: 'Ausdrucksrechner fokussieren', icon: 'calculator', keywords: 'rechner calculator taschenrechner', run: () => { calcExpr.focus(); calcExpr.select(); $('#rechner').scrollIntoView({ block: 'start' }); } },
    { group: 'Diese Seite', label: 'Statistik auswerten', icon: 'chart', keywords: 'statistik mittelwert median varianz', run: () => { runStats(); $('#statistik').scrollIntoView({ block: 'start' }); } }
  ]);

  // boot
  if (plotCanvas) {
    try { setupCanvas(plotCanvas); } catch {}
    rebuildPlotRows();
    readPlotRangeFromInputs();
    compilePlotExprs();
    renderPlot();
    window.addEventListener('resize', debounce(renderPlot, 160));
  }
  analyzePoly();
  renderCalcHistory();
  runDivision();
  runBinomial();
  runVector();
  runMatrix();
  runStats();
  runQuadratic();
  // Redraw canvases when theme/accent changes
  document.addEventListener('hs:settings', () => {
    renderPlot();
    const c = parseList($('#polyCoef').value), win = parseList($('#polyWindow').value);
    if (c.length >= 2 && win.length === 2 && win[0] < win[1]) { try { drawSimplePoly(c, win[0], win[1]); } catch {} }
    runBinomial();
  });
})();
