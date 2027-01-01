/* h4nn3sul · news.js — briefing studio + curated sources */
(() => {
  'use strict';
  const HS = window.HS;
  const { K, store } = HS;
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));

  /* ---------------- Sources ---------------- */
  const CATS = { deutschland: 'Deutschland', welt: 'Welt', wirtschaft: 'Wirtschaft', wissen: 'Wissen', hintergrund: 'Hintergrund' };
  const SOURCES = [
    { name: 'tagesschau', cat: 'deutschland', lang: 'DE', desc: 'Aktuelle Nachrichten, Liveblog und Hintergründe aus Deutschland und der Welt.', url: 'https://www.tagesschau.de/' },
    { name: 'ZDFheute', cat: 'deutschland', lang: 'DE', desc: 'Nachrichten, Analysen und Videos vom ZDF – täglich aktualisiert.', url: 'https://www.zdf.de/nachrichten' },
    { name: 'Deutschlandfunk', cat: 'deutschland', lang: 'DE', desc: 'Unabhängige Nachrichten, Recherchen und Hintergründe aus dem öffentlich-rechtlichen Radio.', url: 'https://www.deutschlandfunk.de/' },
    { name: 'Süddeutsche Zeitung', cat: 'deutschland', lang: 'DE', desc: 'Eine der größten überregionalen Tageszeitungen – Politik, Wirtschaft, Kultur, Wissen.', url: 'https://www.sueddeutsche.de/' },
    { name: 'FAZ', cat: 'deutschland', lang: 'DE', desc: 'Frankfurter Allgemeine Zeitung: Nachrichten, Analysen und Debatten mit konservativ-liberaler Perspektive.', url: 'https://www.faz.net/aktuell/' },
    { name: 'Die Zeit', cat: 'deutschland', lang: 'DE', desc: 'Wochenzeitung mit tiefen Recherchen, Essays und Hintergrundreportagen.', url: 'https://www.zeit.de/' },
    { name: 'Der Spiegel', cat: 'deutschland', lang: 'DE', desc: 'Investigative Recherchen, Nachrichten und Analysen aus Hamburg.', url: 'https://www.spiegel.de/' },
    { name: 'taz', cat: 'deutschland', lang: 'DE', desc: 'Die Tageszeitung – links-alternative Perspektiven auf Politik und Gesellschaft.', url: 'https://taz.de/' },
    { name: 'Deutsche Welle', cat: 'welt', lang: 'DE · EN', desc: 'Internationale Nachrichten aus deutscher Perspektive – auf Deutsch, Englisch und vielen weiteren Sprachen.', url: 'https://www.dw.com/de/themen/s-9077' },
    { name: 'BBC News', cat: 'welt', lang: 'EN', desc: 'Weltweite Berichterstattung der britischen öffentlich-rechtlichen Rundfunkanstalt.', url: 'https://www.bbc.com/news' },
    { name: 'Reuters', cat: 'welt', lang: 'EN', desc: 'Nachrichtenagentur mit schneller, faktischer Berichterstattung aus aller Welt.', url: 'https://www.reuters.com/' },
    { name: 'AP News', cat: 'welt', lang: 'EN', desc: 'Associated Press: unabhängige Weltnachrichten und Faktenchecks.', url: 'https://apnews.com/' },
    { name: 'The Guardian', cat: 'welt', lang: 'EN', desc: 'Britische Tageszeitung mit internationaler Perspektive, Kommentaren und Live-Blogs.', url: 'https://www.theguardian.com/international' },
    { name: 'Al Jazeera', cat: 'welt', lang: 'EN', desc: 'Internationale Nachrichten mit starkem Fokus auf den Globalen Süden.', url: 'https://www.aljazeera.com/' },
    { name: 'Handelsblatt', cat: 'wirtschaft', lang: 'DE', desc: 'Wirtschafts- und Finanznachrichten aus Deutschland und der Welt.', url: 'https://www.handelsblatt.com/' },
    { name: 'Financial Times', cat: 'wirtschaft', lang: 'EN', desc: 'Globale Wirtschafts-, Finanz- und Politikberichterstattung (Teilweise Paywall).', url: 'https://www.ft.com/' },
    { name: 'manager magazin', cat: 'wirtschaft', lang: 'DE', desc: 'Unternehmen, Märkte und Management – Hintergründe aus der Wirtschaft.', url: 'https://www.manager-magazin.de/' },
    { name: 'heise online', cat: 'wissen', lang: 'DE', desc: 'IT, Technik, Digitalpolitik und Wissenschaft – tagesaktuell.', url: 'https://www.heise.de/' },
    { name: 'Golem.de', cat: 'wissen', lang: 'DE', desc: 'Techniknachrichten, Netzpolitik und Wissenschaft aus Berlin.', url: 'https://www.golem.de/' },
    { name: 'Spektrum der Wissenschaft', cat: 'wissen', lang: 'DE', desc: 'Verständlich aufbereitete Forschung aus Naturwissenschaft und Technik.', url: 'https://www.spektrum.de/' },
    { name: 'Quanta Magazine', cat: 'wissen', lang: 'EN', desc: 'Tiefe, gut erzählte Reportagen aus Mathematik, Physik und Biologie.', url: 'https://www.quantamagazine.org/' },
    { name: 'bpb', cat: 'hintergrund', lang: 'DE', desc: 'Bundeszentrale für politische Bildung: Dossiers, Podcasts und Hintergrundwissen zu Politik und Gesellschaft.', url: 'https://www.bpb.de/themen/' },
    { name: 'Bundesregierung', cat: 'hintergrund', lang: 'DE', desc: 'Offizielle Meldungen, Reden und Hintergründe der Bundesregierung.', url: 'https://www.bundesregierung.de/' },
    { name: 'Statistisches Bundesamt', cat: 'hintergrund', lang: 'DE', desc: 'Offizielle Daten und Fakten zu Bevölkerung, Wirtschaft, Umwelt und Gesellschaft.', url: 'https://www.destatis.de/DE/Startseite.html' }
  ];
  let activeCat = 'alle', activeQuery = '';
  const grid = $('#sourceGrid'), countEl = $('#sourceCount'), emptyEl = $('#sourceEmpty');
  function renderSources() {
    const q = activeQuery.trim().toLowerCase();
    const list = SOURCES.filter(s => {
      const catOk = activeCat === 'alle' || s.cat === activeCat;
      const hay = `${s.name} ${s.desc} ${CATS[s.cat]} ${s.lang}`.toLowerCase();
      return catOk && (!q || q.split(/\s+/).every(w => hay.includes(w)));
    });
    countEl.textContent = `${list.length} von ${SOURCES.length} Quellen`;
    emptyEl.hidden = list.length > 0;
    grid.hidden = list.length === 0;
    grid.innerHTML = list.map(s => `
      <a class="source-card" href="${s.url}" target="_blank" rel="noopener noreferrer">
        <div class="source-card__top">
          <span class="source-card__name">${HS.esc(s.name)}</span>
          <span class="badge">${HS.esc(s.lang)}</span>
        </div>
        <p class="source-card__desc">${HS.esc(s.desc)}</p>
        <div class="source-card__top">
          <span class="badge badge--accent">${HS.esc(CATS[s.cat])}</span>
          <span class="source-card__go">Öffnen ${HS.icon('arrowUpRight')}</span>
        </div>
      </a>`).join('');
  }
  $('#sourceSearch').addEventListener('input', e => { activeQuery = e.target.value; renderSources(); });
  $$('#sourceFilters [data-cat]').forEach(btn => btn.addEventListener('click', () => {
    activeCat = btn.dataset.cat;
    $$('#sourceFilters [data-cat]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    renderSources();
  }));
  $('#sourceReset').addEventListener('click', () => {
    activeCat = 'alle'; activeQuery = ''; $('#sourceSearch').value = '';
    $$('#sourceFilters [data-cat]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cat === 'alle')));
    renderSources();
  });

  /* ---------------- Briefing studio ---------------- */
  const DEFAULTS = { period: 'week', goal: 'sozialkunde', topics: ['deutschland', 'welt', 'politik'], format: 'punkte', sources: true, extra: '' };
  const PERIODS = { day: 'der letzten 24 Stunden', d3: 'der letzten 3 Tage', week: 'der letzten 7 Tage', d14: 'der letzten zwei Wochen', month: 'des letzten Monats' };
  const TOPIC_LABELS = { deutschland: 'Deutschland', welt: 'internationale Nachrichten', politik: 'Politik', wirtschaft: 'Wirtschaft', technik: 'Technik & Digitales', wissenschaft: 'Wissenschaft', klima: 'Klima & Umwelt', kultur: 'Kultur', sport: 'Sport' };
  const GOALS = {
    sozialkunde: 'für den Sozialkundeunterricht (verständlich erklärt, mit relevanten Beispielen und Diskussionsfragen)',
    allgemein: 'für einen allgemeinen, gut verständlichen Überblick',
    kurz: 'als kurzen, prägnanten Überblick in wenigen Sätzen',
    analyse: 'als tiefergehende Analyse mit Ursachen, Zusammenhängen und Ausblick'
  };
  let state = Object.assign({}, DEFAULTS, store.get(K.news, {}) || {});
  state.topics = Array.isArray(state.topics) ? state.topics.filter(t => t in TOPIC_LABELS) : [...DEFAULTS.topics];
  if (!(state.period in PERIODS)) state.period = DEFAULTS.period;
  if (!(state.goal in GOALS)) state.goal = DEFAULTS.goal;
  if (!['punkte', 'absaetze'].includes(state.format)) state.format = DEFAULTS.format;
  state.sources = state.sources !== false;
  state.extra = typeof state.extra === 'string' ? state.extra.slice(0, 400) : '';

  const CLASSIC_PROMPT = 'Fasse die wichtigsten Ereignisse in Deutschland und weltweit aus den letzten Tagen und Wochen zusammen, die für den Sozialkundeunterricht und allgemein besonders relevant sind.';
  let classicOn = false;
  function buildPrompt() {
    const period = PERIODS[state.period];
    const topics = state.topics.length ? state.topics.map(t => TOPIC_LABELS[t]).join(', ') : 'alle wichtigen Themen';
    const format = state.format === 'absaetze' ? 'kurze Absätze mit Zwischenüberschriften' : 'Stichpunkte mit kurzen Zwischenüberschriften';
    const sourceLine = state.sources
      ? 'belege jede zentrale Aussage mit einem Quelllink und nenne das Medium'
      : 'nenne am Ende eine kurze Liste der verwendeten Quellen';
    const extra = state.extra.trim();
    return [
      `Erstelle mir ein aktuelles Nachrichten-Briefing über die wichtigsten Ereignisse ${period}.`,
      '',
      `Themenfokus: ${topics}.`,
      `Ziel: ${GOALS[state.goal]}.`,
      '',
      'Bitte:',
      '- die wichtigsten Meldungen kompakt und sachlich zusammenfassen,',
      '- Hintergründe und Zusammenhänge knapp einordnen,',
      '- unterschiedliche Perspektiven benennen, wo es für das Verständnis wichtig ist,',
      `- das Ganze ${format},`,
      `- ${sourceLine}.`,
      '- am Ende 3 Fragen zum Weiterdenken oder für die Diskussion stellen.',
      ...(extra ? ['', `Zusätzlicher Fokus: ${extra}`] : [])
    ].join('\n');
  }
  function syncControls() {
    $('#newsPeriod').value = state.period;
    $('#newsGoal').value = state.goal;
    $('#newsSources').checked = state.sources;
    $('#newsExtra').value = state.extra;
    $$('#newsTopics [data-topic]').forEach(b => b.setAttribute('aria-pressed', String(state.topics.includes(b.dataset.topic))));
    $$('#newsFormat [data-format]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.format === state.format)));
  }
  const promptEl = $('#promptText'), charsEl = $('#promptChars'), saveEl = $('#newsSaveState');
  function updatePrompt() {
    const text = classicOn ? CLASSIC_PROMPT : buildPrompt();
    promptEl.textContent = text;
    const classicBtn = $('#classicPrompt');
    if (classicBtn) classicBtn.setAttribute('aria-pressed', String(classicOn));
    charsEl.textContent = `${text.length} Zeichen`;
    const ok = store.set(K.news, state);
    saveEl.textContent = ok ? 'Einstellungen lokal gespeichert' : 'Speichern im Browser nicht möglich';
  }
  $('#classicPrompt').addEventListener('click', () => { classicOn = !classicOn; updatePrompt(); });
  $('#newsPeriod').addEventListener('change', e => { classicOn = false; state.period = e.target.value; updatePrompt(); });
  $('#newsGoal').addEventListener('change', e => { classicOn = false; state.goal = e.target.value; updatePrompt(); });
  $('#newsSources').addEventListener('change', e => { classicOn = false; state.sources = e.target.checked; updatePrompt(); });
  let extraTimer;
  $('#newsExtra').addEventListener('input', e => { classicOn = false; state.extra = e.target.value.slice(0, 400); clearTimeout(extraTimer); extraTimer = setTimeout(updatePrompt, 180); });
  $$('#newsTopics [data-topic]').forEach(btn => btn.addEventListener('click', () => {
    classicOn = false;
    const t = btn.dataset.topic; const i = state.topics.indexOf(t);
    if (i >= 0) state.topics.splice(i, 1); else state.topics.push(t);
    btn.setAttribute('aria-pressed', String(i < 0));
    updatePrompt();
  }));
  $$('#newsFormat [data-format]').forEach(btn => btn.addEventListener('click', () => {
    classicOn = false;
    state.format = btn.dataset.format;
    $$('#newsFormat [data-format]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    updatePrompt();
  }));
  $('#newsReset').addEventListener('click', () => {
    classicOn = false;
    state = Object.assign({}, DEFAULTS, { topics: [...DEFAULTS.topics] });
    syncControls(); updatePrompt();
    HS.toast('Briefing-Einstellungen zurückgesetzt.', { timeout: 2400 });
  });
  const copyBtn = $('#copyPrompt');
  copyBtn.addEventListener('click', async () => {
    const ok = await HS.copyText(promptEl.textContent, 'Briefing-Prompt kopiert – jetzt in Grok, ChatGPT oder Perplexity einfügen.');
    if (ok) {
      const original = copyBtn.innerHTML;
      copyBtn.innerHTML = `${HS.icon('check')}<span>Kopiert!</span>`;
      setTimeout(() => { copyBtn.innerHTML = original; }, 1800);
    }
  });

  HS.registerCommands([
    { group: 'Diese Seite', label: 'Briefing-Prompt kopieren', icon: 'copy', keywords: 'briefing prompt kopieren news', hint: 'In die Zwischenablage', run: () => copyBtn.click() },
    { group: 'Diese Seite', label: 'Briefing zurücksetzen', icon: 'rotate', keywords: 'briefing reset standard', run: () => $('#newsReset').click() },
    { group: 'Diese Seite', label: 'Quellen durchsuchen', icon: 'search', keywords: 'quellen suchen filter news', hint: 'Fokus ins Suchfeld', run: () => { $('#sourceSearch').focus(); $('#sourceSearch').scrollIntoView({ block: 'center' }); } },
    { group: 'Diese Seite', label: 'Zu den Quellen springen', icon: 'news', keywords: 'quellen liste', run: () => $('#quellen').scrollIntoView({ block: 'start' }) }
  ]);

  syncControls();
  updatePrompt();
  renderSources();
})();
