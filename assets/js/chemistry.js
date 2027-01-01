/* h4nn3sul · chemistry.js — molar mass, stoichiometry, equation balancer, batch balance, pH, gas law, dilution, periodic table */
(() => {
  'use strict';
  const HS = window.HS;
  const { esc, icon, fmt } = HS;
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const f = (x, sig = 6) => Number.isFinite(x) ? HS.fmt(x, sig) : (x === Infinity ? '∞' : x === -Infinity ? '−∞' : 'nicht definiert');
  const err = msg => `<div class="callout callout--danger">${icon('alertCircle')}<div>${esc(msg)}</div></div>`;
  const warn = msg => `<div class="callout callout--warn">${icon('alert')}<div>${esc(msg)}</div></div>`;
  const tiles = arr => `<div class="result-tiles">${arr.filter(Boolean).map(t => `<div class="res-tile${t.w ? ' res-tile--wide' : ''}"><div class="res-tile__label">${esc(t.l)}</div><div class="res-tile__value">${t.html || esc(t.v)}</div></div>`).join('')}</div>`;
  const ELEMENTS = window.HS_ELEMENTS || [];
  const BY_SYMBOL = window.HS_ELEMENT_BY_SYMBOL || {};
  const CAT_LABELS = {
    alkali: 'Alkalimetalle', alkaline: 'Erdalkalimetalle', transition: 'Übergangsmetalle', 'post-transition': 'Post-Übergangsmetalle',
    metalloid: 'Halbmetalle', nonmetal: 'Nichtmetalle', halogen: 'Halogene', noble: 'Edelgase',
    lanthanide: 'Lanthanoide', actinide: 'Actinoide', unknown: 'Unbekannte Eigenschaften'
  };
  const CAT_ORDER = ['alkali', 'alkaline', 'transition', 'post-transition', 'metalloid', 'nonmetal', 'halogen', 'noble', 'lanthanide', 'actinide', 'unknown'];

  /* ================================================================== *
   * Formula parser (handles parentheses, brackets and hydrates)
   * ================================================================== */
  const SUB = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9' };
  function normalizeFormula(input) {
    let s = String(input || '').trim().replace(/[₀₁₂₃₄₅₆₇₈₉]/g, ch => SUB[ch]);
    s = s.replace(/[\[\{]/g, '(').replace(/[\]\}]/g, ')').replace(/[·•∙⋅*×]/g, '·').replace(/\s+/g, '');
    // allow a leading coefficient like "2H2O" only inside hydrates; strip a leading number of the entire formula
    s = s.replace(/^\d+(?=[A-Za-z(])/, '');
    return s;
  }
  function parseSegment(str) {
    let i = 0, counts = new Map();
    function add(sym, n) { if (!BY_SYMBOL[sym]) throw new Error(`Unbekanntes Element „${sym}“.`); counts.set(sym, (counts.get(sym) || 0) + n); }
    function parseGroup(untilParen) {
      const local = new Map();
      const addLocal = (sym, n) => local.set(sym, (local.get(sym) || 0) + n);
      while (i < str.length) {
        const ch = str[i];
        if (ch === ')') { if (untilParen) return local; throw new Error('Schließende Klammer ohne öffnende Klammer.'); }
        if (ch === '(') {
          i++;
          const inner = parseGroup(true);
          // closing paren should have been consumed by the recursive call
          i++; // consume ')'
          let num = '';
          while (i < str.length && /\d/.test(str[i])) num += str[i++];
          const mult = num ? Number(num) : 1;
          if (!(mult > 0)) throw new Error('Ungültiger Multiplikator in Klammer.');
          inner.forEach((c, sym) => addLocal(sym, c * mult));
          continue;
        }
        if (/[A-Za-z]/.test(ch)) {
          let sym;
          if (/[A-Z]/.test(ch)) {
            if (i + 1 < str.length && /[a-z]/.test(str[i + 1])) {
              const two = ch + str[i + 1];
              if (BY_SYMBOL[two]) { sym = two; i += 2; }
              else { sym = ch; i++; }
            } else { sym = ch; i++; }
          } else {
            // lowercase start: try capitalised two-letter / one-letter symbol
            if (i + 1 < str.length && /[a-z]/.test(str[i + 1]) && BY_SYMBOL[ch.toUpperCase() + str[i + 1]]) { sym = ch.toUpperCase() + str[i + 1]; i += 2; }
            else { sym = ch.toUpperCase(); i++; }
          }
          if (!BY_SYMBOL[sym]) throw new Error(`Unbekanntes Element „${sym}“ (Groß-/Kleinschreibung beachten: Co = Cobalt, CO = Kohlenstoff + Sauerstoff).`);
          let num = '';
          while (i < str.length && /\d/.test(str[i])) num += str[i++];
          const mult = num ? Number(num) : 1;
          if (!(mult > 0)) throw new Error('Ungültiger Index.');
          addLocal(sym, mult);
          continue;
        }
        throw new Error(`Unerwartetes Zeichen „${ch}“ in der Formel.`);
      }
      if (untilParen) throw new Error('Öffnende Klammer ohne schließende Klammer.');
      return local;
    }
    const local = parseGroup(false);
    local.forEach((c, sym) => add(sym, c));
    return counts;
  }
  function parseFormula(input) {
    const s = normalizeFormula(input);
    if (!s) throw new Error('Bitte eine Summenformel eingeben.');
    const parts = s.split('·').filter(p => p.length);
    if (!parts.length) throw new Error('Bitte eine Summenformel eingeben.');
    const total = new Map();
    parts.forEach(part => {
      // leading multiplier for a hydrate segment, e.g. "5H2O" or "5(H2O)"
      let mult = 1, body = part;
      const m = part.match(/^(\d+)(?=[A-Za-z(])/);
      if (m) { mult = Number(m[1]); body = part.slice(m[1].length); }
      if (!(mult > 0)) throw new Error('Ungültiger Faktor vor einem Hydrat-Abschnitt.');
      const counts = parseSegment(body);
      counts.forEach((c, sym) => total.set(sym, (total.get(sym) || 0) + c * mult));
    });
    if (!total.size) throw new Error('Formel enthält keine Elemente.');
    return total;
  }
  function molarMass(counts) {
    let mass = 0;
    counts.forEach((n, sym) => { const el = BY_SYMBOL[sym]; if (!el) throw new Error(`Unbekanntes Element „${sym}“.`); mass += el.mass * n; });
    return mass;
  }
  function formatFormulaHtml(formula) {
    const safe = esc(formula);
    return safe.replace(/([A-Za-z\)\]])(\d+)/g, '$1<sub>$2</sub>');
  }

  /* ================================================================== *
   * Periodic table (build first so molar mass can use selection)
   * ================================================================== */
  const ptableEl = $('#ptable');
  const cellByZ = new Map();
  const cellsByPos = new Map();
  function buildPeriodicTable() {
    if (!ptableEl || !ELEMENTS.length) return;
    const frag = document.createDocumentFragment();
    ELEMENTS.forEach(el => {
      let col, row;
      if (el.group > 0) { col = el.group; row = el.period; }
      else if (el.category === 'lanthanide') { col = 3 + (el.z - 57); row = 9; }
      else { col = 3 + (el.z - 89); row = 10; }
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'ptable__cell'; btn.dataset.cat = el.category; btn.dataset.z = String(el.z);
      btn.style.gridColumn = String(col); btn.style.gridRow = String(row);
      btn.setAttribute('aria-pressed', 'false');
      btn.setAttribute('aria-label', `${el.name}, Symbol ${el.symbol}, Ordnungszahl ${el.z}, Atommasse ${String(el.mass).replace('.', ',')} u, ${CAT_LABELS[el.category] || el.category}`);
      btn.title = `${el.z} · ${el.name} (${el.symbol}) · ${el.mass} u`;
      btn.innerHTML = `<span style="font-size:.45rem;opacity:.75">${el.z}</span><b>${el.symbol}</b>`;
      btn.tabIndex = -1;
      btn.addEventListener('click', () => selectElement(el.z));
      frag.appendChild(btn);
      cellByZ.set(el.z, btn);
      cellsByPos.set(`${col},${row}`, btn);
    });
    // Placeholders pointing to the lanthanide/actinide rows
    [[6, '57–71', 'lanthanide'], [7, '89–103', 'actinide']].forEach(([row, label, cat]) => {
      const ph = document.createElement('div'); ph.className = 'ptable__gap ptable__cell'; ph.dataset.cat = cat;
      ph.style.gridColumn = '3'; ph.style.gridRow = String(row); ph.setAttribute('aria-hidden', 'true');
      ph.innerHTML = `<span style="font-size:.42rem;color:var(--muted)">${label}</span>`;
      ph.style.pointerEvents = 'none'; ph.style.opacity = '0.55';
      frag.appendChild(ph);
    });
    ptableEl.appendChild(frag);
    // Legend
    const legend = $('#ptLegend');
    if (legend) legend.innerHTML = CAT_ORDER.map(c => `<span><i data-cat="${c}"></i>${esc(CAT_LABELS[c])}</span>`).join('');
    // Roving tabindex: first cell focusable
    const first = cellByZ.get(1); if (first) first.tabIndex = 0;
  }
  let selectedZ = null;
  function selectElement(z, { focus = false } = {}) {
    const el = ELEMENTS.find(e => e.z === z); if (!el) return;
    selectedZ = z;
    cellByZ.forEach((btn, zz) => { btn.setAttribute('aria-pressed', String(zz === z)); btn.tabIndex = zz === z ? 0 : -1; });
    if (focus) cellByZ.get(z)?.focus();
    const detail = $('#elementDetail');
    const where = el.group > 0 ? `Gruppe ${el.group} · Periode ${el.period}` : `${el.category === 'lanthanide' ? 'Lanthanoid' : 'Actinoid'} · Periode ${el.period}`;
    detail.innerHTML = `
      <div class="element-detail__head">
        <div class="element-detail__symbol" data-cat="${el.category}">${esc(el.symbol)}</div>
        <div>
          <div class="eyebrow" style="margin-bottom:.2rem">Ordnungszahl ${el.z} · ${esc(CAT_LABELS[el.category] || el.category)}</div>
          <div class="element-detail__name">${esc(el.name)}</div>
          <div class="element-detail__meta">${esc(where)}</div>
        </div>
      </div>
      ${tiles([
        { l: 'Atommasse', v: `${String(el.mass).replace('.', ',')} u` },
        { l: 'Symbol', v: el.symbol },
        { l: 'Kategorie', v: CAT_LABELS[el.category] || el.category, w: true }
      ])}
      <div class="cluster">
        <button class="btn btn--sm btn--primary" type="button" data-el-action="formula"><span data-icon="flask"></span>In Formelrechner übernehmen</button>
        <button class="btn btn--sm" type="button" data-el-action="molar"><span data-icon="calculator"></span>Masse von ${esc(el.symbol)} berechnen</button>
      </div>`;
  }
  function moveCellFocus(z, dc, dr) {
    // Move focus in compass direction based on grid coordinates (wrap into the 18-column table).
    const el = ELEMENTS.find(e => e.z === z); if (!el) return;
    let col, row;
    if (el.group > 0) { col = el.group; row = el.period; } else if (el.category === 'lanthanide') { col = 3 + (el.z - 57); row = 9; } else { col = 3 + (el.z - 89); row = 10; }
    for (let step = 1; step <= 40; step++) {
      col += dc; row += dr;
      if (col < 1) { col = 18; row -= 1; } if (col > 18) { col = 1; row += 1; }
      if (row < 1 || row > 10) return;
      const hit = cellsByPos.get(`${col},${row}`);
      if (hit) { const zz = Number(hit.dataset.z); if (zz) { selectElement(zz, { focus: true }); return; } }
    }
  }
  function applyPeriodicFilter() {
    if (!ptableEl) return;
    const q = ($('#ptSearch').value || '').trim().toLowerCase();
    const cat = $('#ptCat').value;
    let visible = 0;
    ELEMENTS.forEach(el => {
      const matchQ = !q || el.name.toLowerCase().includes(q) || el.symbol.toLowerCase() === q || el.symbol.toLowerCase().startsWith(q) || String(el.z) === q;
      const matchC = cat === 'all' || el.category === cat;
      const on = matchQ && matchC;
      const btn = cellByZ.get(el.z); if (!btn) return;
      btn.classList.toggle('is-dim', !on);
      if (on) visible++;
    });
    const cEl = $('#ptCount');
    if (cEl) cEl.textContent = `${visible} von ${ELEMENTS.length} Elementen${cat !== 'all' ? ' · ' + CAT_LABELS[cat] : ''}${q ? ` · Suche „${q}“` : ''}`;
  }
  if (ptableEl) {
    buildPeriodicTable();
    $('#ptSearch').addEventListener('input', applyPeriodicFilter);
    $('#ptCat').addEventListener('change', applyPeriodicFilter);
    $('#ptSearch').addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const q = e.target.value.trim().toLowerCase();
        const hit = ELEMENTS.find(el => el.symbol.toLowerCase() === q || el.name.toLowerCase() === q) || ELEMENTS.find(el => el.name.toLowerCase().includes(q) || el.symbol.toLowerCase().startsWith(q));
        if (hit) { selectElement(hit.z); cellByZ.get(hit.z)?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
      }
    });
    ptableEl.addEventListener('keydown', e => {
      const btn = e.target.closest('.ptable__cell'); if (!btn || !btn.dataset.z) return;
      const z = Number(btn.dataset.z);
      const moves = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };
      if (moves[e.key]) { e.preventDefault(); moveCellFocus(z, ...moves[e.key]); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectElement(z, { focus: true }); }
    });
    $('#elementDetail').addEventListener('click', e => {
      const btn = e.target.closest('[data-el-action]'); if (!btn || !selectedZ) return;
      const el = ELEMENTS.find(x => x.z === selectedZ); if (!el) return;
      if (btn.dataset.elAction === 'formula') {
        const inp = $('#mmFormula');
        inp.value = (inp.value + el.symbol).replace(/^\+/, '');
        $('#molmasse').scrollIntoView({ block: 'start', behavior: HS.prefersReduced() ? 'auto' : 'smooth' });
        inp.focus(); runMolar();
      } else {
        $('#mmFormula').value = el.symbol; runMolar();
        $('#molmasse').scrollIntoView({ block: 'start', behavior: HS.prefersReduced() ? 'auto' : 'smooth' });
      }
    });
    applyPeriodicFilter();
  }

  /* ================================================================== *
   * 01 · Molar mass calculator
   * ================================================================== */
  function runMolar() {
    const out = $('#mmOut');
    const raw = $('#mmFormula').value.trim();
    try {
      const counts = parseFormula(raw);
      const total = molarMass(counts);
      const rows = Array.from(counts.entries()).map(([sym, n]) => {
        const el = BY_SYMBOL[sym]; const mass = el.mass * n;
        return { sym, name: el.name, n, mass, pct: mass / total * 100, cat: el.category };
      }).sort((a, b) => b.mass - a.mass);
      const totalAtoms = rows.reduce((s, r) => s + r.n, 0);
      const colors = ['var(--accent)', '#3f8ac2', '#3fa36b', '#d98a2b', '#7a6fd6', '#2fa8b5', '#c268a8'];
      const bar = rows.map((r, i) => `<i style="width:${r.pct}%;background:${colors[i % colors.length]}" title="${esc(r.name)}: ${r.pct.toFixed(2)} %"></i>`).join('');
      const compRows = rows.map((r, i) => `<div class="composition-row"><i style="background:${colors[i % colors.length]}"></i><b>${esc(r.sym)}</b><span>${r.n} × ${String(BY_SYMBOL[r.sym].mass).replace('.', ',')} u</span><b>${r.pct.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %</b></div>`).join('');
      const parts = rows.map(r => `${r.sym}${r.n > 1 ? '<sub>' + r.n + '</sub>' : ''}`).join(' ');
      out.innerHTML = tiles([
        { l: 'Molmasse M', v: `${f(total, 8)} g/mol` },
        { l: 'Formel', html: formatFormulaHtml(normalizeFormula(raw)) },
        { l: 'Atome pro Formeleinheit', v: String(totalAtoms) },
        { l: 'Elemente', v: String(rows.length) },
        { l: 'Masse von 1 mol', v: `${f(total, 8)} g` },
        { l: 'Masse von 1 g', v: `${f(1 / total, 6)} mol` }
      ]) + `
        <div style="margin-top:1rem">
          <div class="label" style="margin-bottom:.35rem">Zusammensetzung nach Masse</div>
          <div class="composition-bar">${bar}</div>
          <div class="stack" style="--sp-4:.3rem">${compRows}</div>
        </div>
        <div class="cluster" style="margin-top:1rem">
          <span class="hint" style="margin:0">Molmasse übernehmen als:</span>
          <button class="btn btn--ghost btn--sm" type="button" data-mm-target="stoMma">Reaktant A</button>
          <button class="btn btn--ghost btn--sm" type="button" data-mm-target="stoMmb">Reaktant B</button>
          <button class="btn btn--ghost btn--sm" type="button" data-mm-target="stoMmp">Produkt P</button>
        </div>
        <p class="hint" style="margin-top:.6rem">Aufbau: ${parts} · Atomgewichte nach IUPAC-Standardwerten (gerundet).</p>`;
      out.dataset.mass = String(total);
    } catch (ex) {
      out.innerHTML = err((ex && ex.message) || 'Formel konnte nicht gelesen werden.');
    }
  }
  $('#mmGo').addEventListener('click', runMolar);
  $('#mmFormula').addEventListener('keydown', e => { if (e.key === 'Enter') runMolar(); });
  $$('[data-formula]').forEach(b => b.addEventListener('click', () => { $('#mmFormula').value = b.dataset.formula; runMolar(); }));
  $('#mmOut').addEventListener('click', e => {
    const btn = e.target.closest('[data-mm-target]'); if (!btn) return;
    const target = document.getElementById(btn.dataset.mmTarget); const out = $('#mmOut');
    if (!target || !out.dataset.mass) return;
    target.value = Number(Number(out.dataset.mass).toPrecision(8));
    HS.toast('Molmasse übernommen: ' + f(Number(out.dataset.mass), 6) + ' g/mol', { type: 'success', timeout: 2200 });
    target.classList.add('flash'); setTimeout(() => target.classList.remove('flash'), 900);
  });

  /* ================================================================== *
   * 02 · Stoichiometry
   * ================================================================== */
  function runStoich() {
    const out = $('#stoOut');
    const val = id => Number($('#' + id).value);
    const [a, b, c, ma, mma, mb, mmb, mmp] = ['stoA', 'stoB', 'stoC', 'stoMa', 'stoMma', 'stoMb', 'stoMmb', 'stoMmp'].map(val);
    const actual = val('stoActual');
    if ([a, b, c, ma, mma, mb, mmb, mmp].some(x => !Number.isFinite(x) || x <= 0)) {
      out.innerHTML = err('Alle Koeffizienten, Massen und Molmassen müssen positive Zahlen sein.'); return;
    }
    const na = ma / mma, nb = mb / mmb, xa = na / a, xb = nb / b;
    const extent = Math.min(xa, xb), limiting = xa <= xb ? 'A' : 'B', other = limiting === 'A' ? 'B' : 'A';
    const np = extent * c, mp = np * mmp;
    const excessN = limiting === 'A' ? nb - a === 0 ? 0 : nb - b * extent : na - a * extent;
    const excessMass = limiting === 'A' ? (nb - b * extent) * mmb : (na - a * extent) * mma;
    const pct = actual > 0 ? (actual / mp * 100) : null;
    const steps = [
      `n(A) = m/M = ${f(ma)} g / ${f(mma)} g/mol = ${f(na)} mol`,
      `n(B) = m/M = ${f(mb)} g / ${f(mmb)} g/mol = ${f(nb)} mol`,
      `Ansatz über A: n(A)/a = ${f(na)}/${f(a)} = ${f(xa)} mol · über B: n(B)/b = ${f(nb)}/${f(b)} = ${f(xb)} mol`,
      `Begrenzender Reaktant: ${limiting}${limiting === 'A' ? ' (A wird zuerst verbraucht)' : ' (B wird zuerst verbraucht)'}, Reaktionsumsatz ξ = ${f(extent)} mol`,
      `Theoretisches Produkt: n(P) = c·ξ = ${f(c)} × ${f(extent)} = ${f(np)} mol → m(P) = n·M = ${f(np)} × ${f(mmp)} = ${f(mp)} g`,
      `Überschuss an ${other}: ${f(Math.max(0, excessN))} mol bzw. ${f(Math.max(0, excessMass))} g bleiben übrig`,
      ...(pct != null ? [`Ausbeute = tatsächlich / theoretisch × 100 = ${f(actual)} / ${f(mp)} × 100 = ${f(pct, 4)} %`] : [])
    ];
    out.innerHTML = tiles([
      { l: 'n(A)', v: `${f(na, 6)} mol` },
      { l: 'n(B)', v: `${f(nb, 6)} mol` },
      { l: 'Begrenzender Reaktant', v: limiting },
      { l: 'Reaktionsumsatz ξ', v: `${f(extent, 6)} mol` },
      { l: 'Theoretisches Produkt', v: `${f(mp, 6)} g`, w: true },
      { l: 'n(P)', v: `${f(np, 6)} mol` },
      { l: `Überschuss ${other}`, v: `${f(Math.max(0, excessMass), 6)} g` },
      ...(pct != null ? [{ l: 'Ausbeute', v: `${f(pct, 4)} %` }, { l: 'Tatsächliches Produkt', v: `${f(actual, 6)} g` }] : [])
    ]) + `<div class="steps"><strong>Rechenweg</strong><ol>${steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>` + (pct != null && pct > 100 ? warn('Die Ausbeute liegt über 100 % – prüfe Eingaben (z. B. Restfeuchte, tatsächliche Masse oder Molmassen).') : '');
  }
  $('#stoGo').addEventListener('click', runStoich);

  /* ================================================================== *
   * 03 · Equation balancer (exact rational Gaussian elimination)
   * ================================================================== */
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) { const t = a % b; a = b; b = t; } return a || 1; };
  const lcm = (a, b) => Math.abs(a * b) / gcd(a, b);
  class Frac {
    constructor(n, d = 1) { if (d === 0) throw new Error('Division durch null'); if (d < 0) { n = -n; d = -d; } const g = gcd(n, d); this.n = n / g; this.d = d / g; }
    add(o) { return new Frac(this.n * o.d + o.n * this.d, this.d * o.d); }
    sub(o) { return new Frac(this.n * o.d - o.n * this.d, this.d * o.d); }
    mul(o) { return new Frac(this.n * o.n, this.d * o.d); }
    div(o) { if (o.n === 0) throw new Error('Division durch null'); return new Frac(this.n * o.d, this.d * o.n); }
    isZero() { return this.n === 0; }
    sign() { return Math.sign(this.n); }
  }
  function parseEquation(input) {
    const s = String(input || '').trim().replace(/[⇌↔]/g, '->').replace(/→/g, '->').replace(/--+>/g, '->').replace(/⟶/g, '->');
    const parts = s.split(/->|=/);
    if (parts.length !== 2) throw new Error('Bitte genau eine Pfeilrichtung verwenden, z. B. „Fe2O3 + CO -> Fe + CO2“.');
    const parseSide = side => side.split('+').map(sp => {
      // strip state symbols like (s), (l), (g), (aq) and leading coefficient
      let t = sp.trim().replace(/\((s|l|g|aq|fl|cr|am)\)\s*$/i, '').trim();
      t = t.replace(/^\d+\s*(?=[A-Za-z(])/, '');
      if (!t) throw new Error('Leere Spezies in der Gleichung.');
      return t;
    }).filter(Boolean);
    const left = parseSide(parts[0]), right = parseSide(parts[1]);
    if (!left.length || !right.length) throw new Error('Beide Seiten der Gleichung müssen mindestens einen Stoff enthalten.');
    return { left, right };
  }
  function balanceEquation(input) {
    const { left, right } = parseEquation(input);
    const species = [...left, ...right];
    const comps = species.map(sp => parseFormula(sp));
    const elements = [];
    comps.forEach(c => c.forEach((_, sym) => { if (!elements.includes(sym)) elements.push(sym); }));
    const n = species.length;
    const M = elements.map(sym => species.map((_, j) => {
      const c = comps[j].get(sym) || 0;
      return new Frac(j < left.length ? c : -c);
    }));
    // RREF
    let row = 0; const pivotCols = [];
    for (let col = 0; col < n && row < elements.length; col++) {
      let p = -1;
      for (let r = row; r < elements.length; r++) if (!M[r][col].isZero()) { p = r; break; }
      if (p < 0) continue;
      [M[row], M[p]] = [M[p], M[row]];
      const pv = M[row][col];
      M[row] = M[row].map(v => v.div(pv));
      for (let r = 0; r < elements.length; r++) {
        if (r === row || M[r][col].isZero()) continue;
        const fac = M[r][col];
        M[r] = M[r].map((v, j) => v.sub(fac.mul(M[row][j])));
      }
      pivotCols.push(col); row++;
    }
    const rank = row;
    if (rank === n) throw new Error('Es gibt nur die triviale Lösung – die Gleichung lässt sich so nicht ausgleichen (prüfe die Formeln).');
    const freeCols = [];
    for (let c = 0; c < n; c++) if (!pivotCols.includes(c)) freeCols.push(c);
    if (freeCols.length > 1) throw new Error('Die Gleichung ist mehrdeutig (mehrere unabhängige Ausgleichsmöglichkeiten). Bitte die Reaktion genauer angeben.');
    const fcol = freeCols[0];
    const v = Array.from({ length: n }, () => new Frac(0));
    v[fcol] = new Frac(1);
    for (let i = rank - 1; i >= 0; i--) {
      const pc = pivotCols[i];
      let sum = new Frac(0);
      for (let j = pc + 1; j < n; j++) if (!v[j].isZero()) sum = sum.add(M[i][j].mul(v[j]));
      v[pc] = new Frac(0).sub(sum);
    }
    if (v.some(x => x.isZero())) throw new Error('Keine Lösung, bei der alle Stoffe beteiligt sind – prüfe die Edukte und Produkte.');
    const signs = new Set(v.map(x => x.sign()));
    if (signs.size > 1) throw new Error('Die Gleichung ist so nicht mit positiven Koeffizienten ausgleichbar – prüfe die Stoffe auf beiden Seiten.');
    // integer scaling
    let L = 1; v.forEach(x => { L = lcm(L, x.d); });
    let ints = v.map(x => x.n * (L / x.d));
    let g = ints.reduce((a, b) => gcd(a, b), 0); ints = ints.map(x => x / g);
    if (ints[0] < 0) ints = ints.map(x => -x);
    // verify element balance
    const verify = elements.map((sym, ei) => ({
      sym,
      left: comps.slice(0, left.length).reduce((s, c, j) => s + (c.get(sym) || 0) * ints[j], 0),
      right: comps.slice(left.length).reduce((s, c, j) => s + (c.get(sym) || 0) * ints[left.length + j], 0)
    }));
    if (verify.some(x => x.left !== x.right)) throw new Error('Interner Abgleich fehlgeschlagen – bitte Formeln prüfen.');
    return { left, right, comps, ints, elements, verify };
  }
  function runBalancer() {
    const out = $('#eqOut');
    try {
      const res = balanceEquation($('#eqInput').value);
      const renderSide = (list, offset) => list.map((sp, i) => {
        const coef = res.ints[offset + i];
        return `${coef > 1 ? `<span class="coef">${coef}</span> ` : ''}${formatFormulaHtml(normalizeFormula(sp))}`;
      }).join(' <span style="color:var(--muted)">+</span> ');
      const allOne = res.ints.every(c => c === 1);
      out.innerHTML = `
        <div class="result">
          <div class="result__label">Ausgeglichene Gleichung</div>
          <div class="balanced-eq">${renderSide(res.left, 0)} <span class="eq-arrow">→</span> ${renderSide(res.right, res.left.length)}</div>
        </div>
        <div id="eqVerify" style="margin-top:.7rem">
          <div class="label" style="margin-bottom:.35rem">Atomkontrolle</div>
          <div class="div-table"><table><thead><tr><th>Element</th><th>links</th><th>rechts</th><th>Status</th></tr></thead>
          <tbody>${res.verify.map(v => `<tr><td style="text-align:left">${esc(v.sym)}</td><td>${v.left}</td><td>${v.right}</td><td style="color:var(--success)">✓</td></tr>`).join('')}</tbody></table></div>
        </div>
        ${allOne ? '<p class="hint" style="margin-top:.6rem">Die Gleichung war bereits ausgeglichen.</p>' : ''}`;
    } catch (ex) {
      out.innerHTML = err((ex && ex.message) || 'Gleichung konnte nicht ausgeglichen werden.');
    }
  }
  $('#eqGo').addEventListener('click', runBalancer);
  $('#eqInput').addEventListener('keydown', e => { if (e.key === 'Enter') runBalancer(); });
  $$('[data-eq]').forEach(b => b.addEventListener('click', () => { $('#eqInput').value = b.dataset.eq; runBalancer(); }));

  /* ================================================================== *
   * 04 · Batch balance / energy / cost
   * ================================================================== */
  function runBalance() {
    const out = $('#balOut');
    const [p, y, e, ep, c] = ['balProd', 'balYield', 'balEnergy', 'balEp', 'balCost'].map(id => Number($('#' + id).value));
    if (![p, y, e, ep, c].every(Number.isFinite) || p < 0 || y <= 0 || y > 1 || e < 0 || ep < 0 || c < 0) {
      out.innerHTML = err('Bitte nichtnegative Werte und eine Ausbeute zwischen 0 und 1 eingeben.'); return;
    }
    const feed = p / y, loss = feed - p, kwh = p * e, energyCost = kwh * ep, total = c + energyCost;
    out.innerHTML = tiles([
      { l: 'Einsatzmasse (Feed)', v: `${f(feed, 6)} kg` },
      { l: 'Verlust / Ausschuss', v: `${f(loss, 6)} kg` },
      { l: 'Energiebedarf', v: `${f(kwh, 6)} kWh` },
      { l: 'Energiekosten', v: `${f(energyCost, 6)} €` },
      { l: 'Rohstoffkosten', v: `${f(c, 6)} €` },
      { l: 'Geschätzte Gesamtkosten', v: `${f(total, 6)} €`, w: true },
      { l: 'Spezifische Kosten', v: p > 0 ? `${f(total / p, 6)} €/kg` : '–' }
    ]) + `<div class="steps"><strong>Schritte</strong><ol>
      <li>Feed = Produkt / Ausbeute = ${f(p)} / ${f(y)} = ${f(feed)} kg</li>
      <li>Verlust = Feed − Produkt = ${f(feed)} − ${f(p)} = ${f(loss)} kg</li>
      <li>Energie = Produkt × Intensität = ${f(p)} × ${f(e)} = ${f(kwh)} kWh</li>
      <li>Energiekosten = ${f(kwh)} × ${f(ep)} €/kWh = ${f(energyCost)} €</li>
      <li>Gesamtkosten ≈ Rohstoffe + Energie = ${f(c)} € + ${f(energyCost)} € = ${f(total)} €</li>
    </ol></div>`;
  }
  $('#balGo').addEventListener('click', runBalance);

  /* ================================================================== *
   * 05 · pH calculator
   * ================================================================== */
  const phType = $('#phType'), phKaField = $('#phKaField');
  phType.addEventListener('change', () => { phKaField.hidden = !phType.value.startsWith('weak'); });
  function runPh() {
    const out = $('#phOut');
    const c = Number($('#phConc').value), type = phType.value, ka = Number($('#phKa').value);
    if (!(c > 0) || !Number.isFinite(c)) { out.innerHTML = err('Die Konzentration muss größer als 0 sein.'); return; }
    let pH, h, oh, note = 'Ideale Näherung bei 25 °C (Kw = 1,0·10⁻¹⁴).';
    if (type === 'acid' || type === 'base') {
      if (type === 'acid') { h = c; pH = -Math.log10(c); } else { oh = c; pH = 14 + Math.log10(c); }
      note += type === 'acid' ? ' Vollständige Dissoziation der starken Säure angenommen.' : ' Vollständige Dissoziation der starken Base angenommen.';
    } else {
      if (!(ka > 0) || !Number.isFinite(ka)) { out.innerHTML = err('Bitte eine positive Gleichgewichtskonstante eingeben.'); return; }
      // x from x²/(c−x)=K → x² + Kx − Kc = 0
      const x = (-ka + Math.sqrt(ka * ka + 4 * ka * c)) / 2;
      if (type === 'weakacid') { h = x; pH = -Math.log10(h); note += ` Schwache Säure: [H⁺] = (−Kₐ + √(Kₐ² + 4Kₐc₀))/2, Näherung ohne Wasser-Autoprotolyse (c₀/Kₐ = ${f(c / ka, 3)}).`; }
      else { oh = x; pH = 14 + Math.log10(oh); note += ` Schwache Base: [OH⁻] = (−Kᵦ + √(Kᵦ² + 4Kᵦc₀))/2, Näherung ohne Wasser-Autoprotolyse (c₀/Kᵦ = ${f(c / ka, 3)}).`; }
    }
    h = h ?? 1e-14 / oh; oh = oh ?? 1e-14 / h;
    const pOH = 14 - pH;
    const scale = pH < 3 ? 'stark sauer' : pH < 6.5 ? 'sauer' : pH <= 7.5 ? 'neutral' : pH <= 11 ? 'basisch' : 'stark basisch';
    const word = type === 'acid' ? 'Säure' : type === 'base' ? 'Base' : type === 'weakacid' ? 'schwache Säure' : 'schwache Base';
    out.innerHTML = tiles([
      { l: 'pH-Wert', v: pH.toFixed(4) },
      { l: 'pOH-Wert', v: pOH.toFixed(4) },
      { l: 'c(H⁺)', v: `${f(h, 5)} mol/L` },
      { l: 'c(OH⁻)', v: `${f(oh, 5)} mol/L` },
      { l: 'Einordnung', v: scale }
    ]) + `<div class="steps"><strong>Rechenweg</strong><ol>
      <li>${esc(word)} mit c₀ = ${f(c, 6)} mol/L${type.startsWith('weak') ? `, K = ${f(ka, 5)}` : ''}</li>
      <li>${type === 'acid' ? `[H⁺] = c₀ = ${f(h, 6)} mol/L → pH = −log₁₀([H⁺]) = ${pH.toFixed(4)}` : type === 'base' ? `[OH⁻] = c₀ = ${f(oh, 6)} mol/L → pOH = −log₁₀([OH⁻]) = ${pOH.toFixed(4)} → pH = 14 − pOH = ${pH.toFixed(4)}` : type === 'weakacid' ? `[H⁺] = ${f(h, 6)} mol/L → pH = ${pH.toFixed(4)}` : `[OH⁻] = ${f(oh, 6)} mol/L → pOH = ${pOH.toFixed(4)} → pH = ${pH.toFixed(4)}`}</li>
    </ol></div><p class="hint" style="margin-top:.5rem">${esc(note)}</p>`;
  }
  $('#phGo').addEventListener('click', runPh);

  /* ================================================================== *
   * 06 · Ideal gas law
   * ================================================================== */
  const gasSolve = $('#gasSolve');
  function syncGasInputs() {
    ['gasP', 'gasV', 'gasT', 'gasN'].forEach(id => { $('#' + id).disabled = false; });
    const map = { n: 'gasN', p: 'gasP', V: 'gasV', T: 'gasT' };
    const target = $('#' + map[gasSolve.value]); target.disabled = true; target.placeholder = 'wird berechnet';
  }
  gasSolve.addEventListener('change', () => { syncGasInputs(); runGas(); });
  function runGas() {
    const out = $('#gasOut');
    const p = Number($('#gasP').value), v = Number($('#gasV').value), t = Number($('#gasT').value), n = Number($('#gasN').value), r = Number($('#gasR').value);
    if (!(r > 0)) { out.innerHTML = err('Die Gaskonstante R muss positiv sein.'); return; }
    const solve = gasSolve.value;
    let result, label, unit, formulaText, steps;
    if (solve === 'n') {
      if (!(p > 0 && v > 0 && t > 0)) { out.innerHTML = err('Druck, Volumen und Temperatur (in Kelvin) müssen positiv sein.'); return; }
      result = p * v / (r * t); label = 'Stoffmenge n'; unit = 'mol';
      steps = `n = pV / (RT) = (${f(p)} kPa × ${f(v)} L) / (${f(r)} × ${f(t)} K) = ${f(result, 8)} mol`;
    } else if (solve === 'p') {
      if (!(n > 0 && v > 0 && t > 0)) { out.innerHTML = err('Stoffmenge, Volumen und Temperatur müssen positiv sein.'); return; }
      result = n * r * t / v; label = 'Druck p'; unit = 'kPa';
      steps = `p = nRT / V = (${f(n)} mol × ${f(r)} × ${f(t)} K) / ${f(v)} L = ${f(result, 8)} kPa`;
    } else if (solve === 'V') {
      if (!(n > 0 && p > 0 && t > 0)) { out.innerHTML = err('Stoffmenge, Druck und Temperatur müssen positiv sein.'); return; }
      result = n * r * t / p; label = 'Volumen V'; unit = 'L';
      steps = `V = nRT / p = (${f(n)} mol × ${f(r)} × ${f(t)} K) / ${f(p)} kPa = ${f(result, 8)} L`;
    } else {
      if (!(n > 0 && p > 0 && v > 0)) { out.innerHTML = err('Stoffmenge, Druck und Volumen müssen positiv sein.'); return; }
      result = p * v / (n * r); label = 'Temperatur T'; unit = 'K';
      steps = `T = pV / (nR) = (${f(p)} kPa × ${f(v)} L) / (${f(n)} mol × ${f(r)}) = ${f(result, 8)} K`;
    }
    const extra = solve === 'T' ? [{ l: 'In °C', v: `${f(result - 273.15, 6)} °C` }] : [{ l: 'Temperatur', v: `${f(t, 6)} K${solve !== 'T' ? ` (${f(t - 273.15, 5)} °C)` : ''}` }];
    out.innerHTML = tiles([{ l: label, v: `${f(result, 8)} ${unit}`, w: true }, ...extra, { l: 'Molvolumen Vₘ', v: `${f(solve === 'V' ? result / n : solve === 'n' ? v / result : (n > 0 ? v / n : NaN), 6)} L/mol` }])
      + `<div class="steps"><strong>Rechenweg</strong><ol><li>Ideales Gasgesetz: p·V = n·R·T</li><li>${esc(steps)}</li></ol></div>`;
  }
  $('#gasGo').addEventListener('click', runGas);

  /* ================================================================== *
   * 07 · Dilution
   * ================================================================== */
  function runDilution() {
    const out = $('#dilOut');
    const c1 = Number($('#dilC1').value), c2 = Number($('#dilC2').value), v2 = Number($('#dilV2').value);
    if (!(c1 > 0 && c2 > 0 && v2 > 0) || c2 > c1) { out.innerHTML = err('Bitte positive Werte mit c₂ ≤ c₁ eingeben (Verdünnung führt nicht zu höherer Konzentration).'); return; }
    const v1 = c2 * v2 / c1, solvent = v2 - v1;
    out.innerHTML = tiles([
      { l: 'Stammlösung V₁', v: `${f(v1, 5)} mL` },
      { l: 'Lösungsmittel bis V₂', v: `${f(solvent, 5)} mL` },
      { l: 'Stoffmenge n', v: `${f(c1 * v1 / 1000, 6)} mol` },
      { l: 'Verdünnungsfaktor', v: `${f(c1 / c2, 4)} : 1` }
    ]) + `<div class="steps"><strong>Rechenweg</strong><ol>
      <li>c₁·V₁ = c₂·V₂ → V₁ = c₂·V₂ / c₁</li>
      <li>V₁ = ${f(c2)} mol/L × ${f(v2)} mL / ${f(c1)} mol/L = ${f(v1, 6)} mL</li>
      <li>${f(v1, 5)} mL Stammlösung mit ${f(solvent, 5)} mL Lösungsmittel auf insgesamt ${f(v2, 5)} mL auffüllen.</li>
    </ol></div>`;
  }
  $('#dilGo').addEventListener('click', runDilution);

  /* ================================================================== *
   * Palette commands & init
   * ================================================================== */
  HS.registerCommands([
    { group: 'Diese Seite', label: 'Molmasse berechnen', icon: 'flask', keywords: 'molmasse molare masse formel chemie', run: () => { runMolar(); $('#molmasse').scrollIntoView({ block: 'start' }); } },
    { group: 'Diese Seite', label: 'Reaktionsgleichung ausgleichen', icon: 'sparkles', keywords: 'gleichung ausgleichen balance reaktion chemie', run: () => { runBalancer(); $('#gleichung').scrollIntoView({ block: 'start' }); } },
    { group: 'Diese Seite', label: 'pH-Wert berechnen', icon: 'droplet', keywords: 'ph säure base chemie', run: () => { runPh(); $('#ph').scrollIntoView({ block: 'start' }); } },
    { group: 'Diese Seite', label: 'Periodensystem fokussieren', icon: 'grid', keywords: 'periodensystem elemente pse chemie', run: () => { $('#ptSearch').focus(); $('#periodensystem').scrollIntoView({ block: 'start' }); } },
    { group: 'Diese Seite', label: 'Alle Chemie-Rechner neu berechnen', icon: 'refresh', keywords: 'chemie aktualisieren neu', run: () => { runMolar(); runStoich(); runBalancer(); runBalance(); runPh(); runGas(); runDilution(); HS.toast('Alle Rechner aktualisiert.', { timeout: 1800 }); } }
  ]);

  if (!ELEMENTS.length) {
    const out = $('#mmOut'); if (out) out.innerHTML = err('Elementdaten konnten nicht geladen werden (elements.js).');
  }
  syncGasInputs();
  runMolar();
  runStoich();
  runBalancer();
  runBalance();
  runPh();
  runGas();
  runDilution();
  // keep the gas calculation responsive when a solved-for field changes
  ['#gasP', '#gasV', '#gasT', '#gasN', '#gasR'].forEach(s => $(s).addEventListener('change', () => { if (document.activeElement && document.activeElement.id !== ({ n: 'gasN', p: 'gasP', V: 'gasV', T: 'gasT' })[gasSolve.value]) runGas(); }));
})();
