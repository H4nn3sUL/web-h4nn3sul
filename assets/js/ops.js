/* h4nn3sul · ops.js — tasks, focus, notes, flashcards, daily tools, calculator, text, settings, backup, voice, diagnostics */
(() => {
  'use strict';
  const HS = window.HS;
  const { K, store, esc, icon, fmt, nf0, nf2 } = HS;
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const toast = HS.toast;
  const uid = store.uid;
  const reduced = () => HS.prefersReduced();
  const tabs = $$('.ops-nav [role="tab"]');
  const panels = $$('.ops-panels [role="tabpanel"]');
  let tabsApi = null;
  let activeTab = tabs[0] ? tabs[0].dataset.tab : '';
  const activateTab = name => { if (tabsApi) tabsApi.activate(name); };

  /* ================================================================== *
   * AUFGABEN
   * ================================================================== */
  const taskListEl = $('#taskList');
  let taskFilter = 'all';
  let editingTaskId = null;
  const PRIO = { high: 0, normal: 1, low: 2 };

  function loadTasks() {
    const raw = store.get(K.tasks, []);
    if (!Array.isArray(raw)) return [];
    return raw.filter(t => t && typeof t.text === 'string' && t.text.trim()).map(t => ({
      id: typeof t.id === 'string' && t.id ? t.id : uid(),
      text: t.text.trim().slice(0, 160),
      done: !!t.done,
      priority: ['high', 'normal', 'low'].includes(t.priority) ? t.priority : 'normal',
      due: typeof t.due === 'string' ? t.due : '',
      createdAt: Number(t.createdAt) || Date.now()
    }));
  }
  const saveTasks = list => store.set(K.tasks, list);

  function sortedTasks(list) {
    return list.slice().sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      if (PRIO[a.priority] !== PRIO[b.priority]) return PRIO[a.priority] - PRIO[b.priority];
      if (a.due !== b.due) { if (!a.due) return 1; if (!b.due) return -1; return a.due < b.due ? -1 : 1; }
      return b.createdAt - a.createdAt;
    });
  }

  function updateTaskNav() {
    const open = loadTasks().filter(t => !t.done).length;
    const el = $('#navTaskCount'); if (el) el.textContent = open ? String(open) : '';
  }

  function renderTasks() {
    const all = loadTasks();
    const open = all.filter(t => !t.done), done = all.filter(t => t.done);
    const overdue = open.filter(t => { const d = HS.dueInfo(t.due); return d && d.overdue; }).length;
    $('#taskStats').textContent = `${open.length} offen · ${done.length} erledigt${overdue ? ` · ${overdue} überfällig` : ''}`;
    updateTaskNav();
    $('#taskClearDone').disabled = !done.length;
    const list = taskFilter === 'open' ? open : taskFilter === 'done' ? done : sortedTasks(all);
    const emptyEl = $('#taskEmpty');
    if (!list.length) {
      taskListEl.innerHTML = '';
      emptyEl.hidden = false;
      $('#taskEmptyTitle').textContent = all.length === 0 ? 'Noch keine Aufgaben' : taskFilter === 'done' ? 'Nichts erledigt' : taskFilter === 'open' ? 'Alles erledigt' : 'Keine Aufgaben';
      $('#taskEmptyText').textContent = all.length === 0 ? 'Schreib oben deine erste Aufgabe – sie erscheint auch auf der Startseite.' : taskFilter === 'done' ? 'Sobald du eine Aufgabe abhakst, taucht sie hier auf.' : taskFilter === 'open' ? 'Stark! Du hast gerade keine offenen Aufgaben.' : 'Wechsle den Filter, um andere Aufgaben zu sehen.';
      return;
    }
    emptyEl.hidden = true;
    taskListEl.innerHTML = sortedTasks(list).map(t => {
      const due = HS.dueInfo(t.due);
      const editing = editingTaskId === t.id;
      const prioCls = t.priority === 'high' ? 'priority--high' : t.priority === 'low' ? 'priority--low' : 'priority--normal';
      const prioText = t.priority === 'high' ? 'Hoch' : t.priority === 'low' ? 'Niedrig' : 'Normal';
      return `<div class="task-item${t.done ? ' is-done' : ''}" data-id="${esc(t.id)}">
        <input type="checkbox" ${t.done ? 'checked' : ''} data-task-toggle aria-label="${t.done ? 'Als offen markieren' : 'Als erledigt markieren'}: ${esc(t.text)}">
        <div>
          ${editing
            ? `<input class="input task-edit-input" data-edit-input value="${esc(t.text)}" maxlength="160" aria-label="Aufgabe bearbeiten">`
            : `<div class="task-item__title" data-task-title>${esc(t.text)}</div>`}
          <div class="task-item__meta">
            <span class="priority ${prioCls}">${prioText}</span>
            ${due ? `<span class="due ${due.cls}">${icon('calendar')}${esc(due.text)}</span>` : ''}
          </div>
        </div>
        <div class="task-item__actions">
          <button class="icon-btn icon-btn--ghost icon-btn--sm" type="button" data-task-edit aria-label="Aufgabe bearbeiten" title="Bearbeiten">${icon('pencil')}</button>
          <button class="icon-btn icon-btn--ghost icon-btn--sm" type="button" data-task-del aria-label="Aufgabe löschen" title="Löschen">${icon('trash')}</button>
        </div>
      </div>`;
    }).join('');
    if (editingTaskId) {
      const inp = taskListEl.querySelector('[data-edit-input]');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    }
  }

  function commitTaskEdit(id, value) {
    if (editingTaskId !== id) return;
    editingTaskId = null;
    const list = loadTasks(); const t = list.find(x => x.id === id);
    if (!t) return;
    const txt = String(value || '').trim().slice(0, 160);
    if (txt && txt !== t.text) { t.text = txt; saveTasks(list); toast('Aufgabe aktualisiert.', { timeout: 1600 }); }
    renderTasks();
  }

  $('#taskForm').addEventListener('submit', e => {
    e.preventDefault();
    const input = $('#taskText');
    const text = input.value.trim().slice(0, 160);
    if (!text) { input.focus(); return; }
    const list = loadTasks();
    list.push({ id: uid(), text, done: false, priority: $('#taskPriority').value, due: $('#taskDue').value || '', createdAt: Date.now() });
    saveTasks(list);
    input.value = ''; $('#taskDue').value = ''; $('#taskPriority').value = 'normal';
    if (taskFilter === 'done') { taskFilter = 'all'; syncTaskFilter(); }
    renderTasks(); input.focus();
  });

  function syncTaskFilter() {
    $$('#taskFilter [data-filter]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === taskFilter)));
  }
  $('#taskFilter').addEventListener('click', e => {
    const b = e.target.closest('[data-filter]'); if (!b) return;
    taskFilter = b.dataset.filter; syncTaskFilter(); renderTasks();
  });

  taskListEl.addEventListener('change', e => {
    const cb = e.target.closest('[data-task-toggle]'); if (!cb) return;
    const item = cb.closest('[data-id]'); if (!item) return;
    const list = loadTasks(); const t = list.find(x => x.id === item.dataset.id); if (!t) return;
    t.done = cb.checked; saveTasks(list); renderTasks();
  });
  taskListEl.addEventListener('click', e => {
    const item = e.target.closest('[data-id]'); if (!item) return;
    const id = item.dataset.id;
    if (e.target.closest('[data-task-edit]')) { editingTaskId = id; renderTasks(); return; }
    if (e.target.closest('[data-task-del]')) {
      const list = loadTasks(); const idx = list.findIndex(x => x.id === id); if (idx < 0) return;
      const removed = list.splice(idx, 1)[0]; saveTasks(list); renderTasks();
      toast('Aufgabe gelöscht: ' + removed.text.slice(0, 40), { action: { label: 'Rückgängig', onClick: () => { const l = loadTasks(); l.push(removed); saveTasks(l); renderTasks(); } }, timeout: 5000 });
    }
  });
  taskListEl.addEventListener('keydown', e => {
    const inp = e.target.closest('[data-edit-input]'); if (!inp) return;
    const id = inp.closest('[data-id]').dataset.id;
    if (e.key === 'Enter') { e.preventDefault(); commitTaskEdit(id, inp.value); }
    else if (e.key === 'Escape') { e.preventDefault(); editingTaskId = null; renderTasks(); }
  });
  taskListEl.addEventListener('focusout', e => {
    const inp = e.target.closest('[data-edit-input]'); if (!inp) return;
    if (editingTaskId) commitTaskEdit(inp.closest('[data-id]').dataset.id, inp.value);
  });
  $('#taskClearDone').addEventListener('click', async () => {
    const done = loadTasks().filter(t => t.done); if (!done.length) return;
    const ok = await HS.confirm({ title: 'Erledigte Aufgaben löschen?', message: `${done.length} erledigte Aufgabe${done.length === 1 ? '' : 'n'} werden dauerhaft entfernt.`, confirmLabel: 'Löschen', danger: true });
    if (!ok) return;
    saveTasks(loadTasks().filter(t => !t.done)); renderTasks(); toast('Erledigte Aufgaben gelöscht.', { timeout: 2000 });
  });

  /* ================================================================== *
   * FOKUS (shared timer engine)
   * ================================================================== */
  const C_RING = 2 * Math.PI * 52;
  const opTimerToggle = $('#opTimerToggle');
  let lastTimerSnap = null;

  function setTimerToggle(running) {
    opTimerToggle.innerHTML = icon(running ? 'pause' : 'play') + `<span>${running ? 'Pause' : 'Start'}</span>`;
    opTimerToggle.setAttribute('aria-label', running ? 'Timer pausieren' : 'Timer starten');
  }
  function syncPresetChips(snap) {
    $$('[data-op-preset]').forEach(b => {
      const mode = b.dataset.mode || 'focus';
      b.setAttribute('aria-pressed', String(Number(b.dataset.opPreset) === snap.minutes && mode === snap.mode));
    });
  }
  function focusDayOf(e) { return String((e && e.at) || '').slice(0, 10); }
  function addDaysKey(delta) { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + delta); return HS.todayKey(d); }
  function readFocusLog() { const l = store.get(K.focusLog, []); return Array.isArray(l) ? l.filter(e => e && e.at) : []; }

  function renderFocusStats() {
    const log = readFocusLog();
    const sk = HS.todayKey();
    const today = log.filter(e => focusDayOf(e) === sk);
    const todayMin = today.reduce((s, e) => s + (Number(e.minutes) || 0), 0);
    const weekKeys = new Set(); for (let i = 0; i < 7; i++) weekKeys.add(addDaysKey(-i));
    const weekMin = log.reduce((s, e) => weekKeys.has(focusDayOf(e)) ? s + (Number(e.minutes) || 0) : s, 0);
    const days = new Set(log.map(focusDayOf));
    let streak = 0; let start = days.has(sk) ? 0 : -1;
    if (days.has(addDaysKey(start))) { for (let i = start; ; i--) { if (days.has(addDaysKey(i))) streak++; else break; } }
    $('#focusTodayMin').textContent = `${nf0.format(todayMin)} min`;
    $('#focusTodaySessions').textContent = String(today.length);
    $('#focusWeekMin').textContent = `${nf0.format(weekMin)} min`;
    $('#focusStreak').textContent = `${streak} ${streak === 1 ? 'Tag' : 'Tage'}`;
    const nav = $('#navFocusCount'); if (nav) nav.textContent = todayMin ? `${nf0.format(todayMin)} min` : '';
    const listEl = $('#focusLogList');
    if (!log.length) { listEl.innerHTML = '<p class="hint" style="margin:0">Noch keine abgeschlossenen Fokus-Sessions. Starte den Timer oben und bleib dran.</p>'; return; }
    const fmtD = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    listEl.innerHTML = `<div class="task-list">${log.slice(-8).reverse().map(e => `<div class="task-item" style="grid-template-columns:auto minmax(0,1fr) auto"><span class="dot dot--accent" style="margin-top:.45rem"></span><div><div class="task-item__title">${esc(String(e.minutes))} Minuten Fokus</div><div class="task-item__meta"><span class="due">${icon('clock')}${esc(fmtD.format(new Date(e.at)))}</span></div></div></div>`).join('')}</div>`;
  }

  function handleTimerSnap(snap) {
    lastTimerSnap = snap;
    $('#opTimerTime').textContent = snap.timeText;
    $('#opTimerMode').textContent = snap.mode === 'break' ? 'Pause' : 'Fokus';
    const bar = $('#opTimerBar');
    if (bar) bar.setAttribute('stroke-dashoffset', String((C_RING * Math.min(1, Math.max(0, snap.progress))).toFixed(2)));
    setTimerToggle(snap.running);
    const status = $('#opTimerStatus');
    if (snap.completed) toast(snap.finishedMode === 'break' ? 'Pause vorbei – bereit für den nächsten Block.' : 'Fokus-Session geschafft! Nimm dir eine Pause.', { type: 'success', timeout: 4500 });
    status.textContent = snap.running ? (snap.mode === 'break' ? 'Pause läuft – durchatmen.' : 'Fokus läuft – bleib dran.') : snap.remaining === snap.total ? 'Bereit, wenn du es bist.' : snap.remaining === 0 ? 'Session abgeschlossen.' : 'Pausiert – weiter, wenn du bereit bist.';
    syncPresetChips(snap);
    if (snap.completed || snap.started || snap.paused || snap.reset || snap.preset) renderFocusStats();
  }
  HS.timer.subscribe(handleTimerSnap);

  opTimerToggle.addEventListener('click', () => HS.timer.toggle());
  $('#opTimerReset').addEventListener('click', () => HS.timer.reset());
  $$('[data-op-preset]').forEach(b => b.addEventListener('click', () => HS.timer.setPreset(Number(b.dataset.opPreset), b.dataset.mode || 'focus')));
  $('#opTimerCustomGo').addEventListener('click', () => {
    const v = Number($('#opTimerCustom').value);
    if (!Number.isFinite(v) || v < 1 || v > 240) { toast('Bitte eine Minutenzahl zwischen 1 und 240 eingeben.', { type: 'error' }); return; }
    HS.timer.setPreset(Math.round(v), 'focus'); $('#opTimerCustom').value = '';
  });
  $('#opTimerCustom').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#opTimerCustomGo').click(); } });

  function syncNotifyUI() {
    const btn = $('#notifyBtn'), txt = $('#notifyBtnText');
    if (!('Notification' in window)) { btn.disabled = true; txt.textContent = 'Nicht unterstützt'; return; }
    if (Notification.permission === 'granted') { btn.disabled = true; txt.textContent = 'Benachrichtigungen aktiv'; }
    else if (Notification.permission === 'denied') { btn.disabled = true; txt.textContent = 'Im Browser blockiert'; }
    else { btn.disabled = false; txt.textContent = 'Benachrichtigungen erlauben'; }
  }
  $('#notifyBtn').addEventListener('click', async () => {
    if (!('Notification' in window)) return;
    try {
      const perm = await Notification.requestPermission();
      syncNotifyUI();
      if (perm === 'granted') toast('Benachrichtigungen aktiviert.', { type: 'success' }); else toast('Benachrichtigungen wurden nicht erlaubt.', { timeout: 2400 });
    } catch { toast('Berechtigung konnte nicht angefragt werden.', { type: 'error' }); }
  });
  $('#focusClearLog').addEventListener('click', async () => {
    const log = readFocusLog(); if (!log.length) return;
    const ok = await HS.confirm({ title: 'Fokus-Protokoll leeren?', message: 'Alle gespeicherten Fokus-Sessions werden gelöscht. Der Timer selbst bleibt unverändert.', confirmLabel: 'Leeren', danger: true });
    if (!ok) return;
    store.set(K.focusLog, []); renderFocusStats(); toast('Fokus-Protokoll geleert.', { timeout: 2000 });
  });

  /* ================================================================== *
   * NOTIZEN (shared with home)
   * ================================================================== */
  const notesArea = $('#notesArea');
  const notesPreview = $('#notesPreview');
  let notesPreviewOn = false;
  let notesLoaded = false;

  function notesValue() { const v = store.get(K.notes, ''); return typeof v === 'string' ? v : ''; }
  function updateNotesStats() {
    const val = notesArea.value;
    const words = val.trim() ? val.trim().split(/\s+/).length : 0;
    $('#notesStats').textContent = `${nf0.format(val.length)} Zeichen · ${nf0.format(words)} Wörter`;
  }
  const saveNotesSoon = HS.debounce(() => {
    const ok = store.set(K.notes, notesArea.value);
    $('#notesStatus').textContent = ok ? `Gespeichert · ${new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date())}` : 'Speichern fehlgeschlagen – Browser-Speicher voll?';
    $('#notesStatus').style.color = ok ? '' : 'var(--danger)';
    if (notesPreviewOn) notesPreview.innerHTML = mdToHtml(notesArea.value);
  }, 350);

  function inlineMd(s) {
    return s
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  }
  function mdToHtml(src) {
    const raw = String(src == null ? '' : src).replace(/\r\n?/g, '\n');
    if (!raw.trim()) return '<p class="faint" style="margin:0">Die Vorschau erscheint, sobald du etwas schreibst.</p>';
    const lines = raw.split('\n');
    const out = []; let para = [], list = null, code = null;
    const flushPara = () => { if (para.length) { out.push('<p>' + inlineMd(para.join('<br>')) + '</p>'); para = []; } };
    const closeList = () => { if (list) { out.push(`</${list}>`); list = null; } };
    for (const line of lines) {
      const fence = /^```/.test(line.trim());
      if (code !== null) { if (fence) { out.push('<pre><code>' + code.join('\n') + '</code></pre>'); code = null; } else code.push(esc(line)); continue; }
      if (fence) { flushPara(); closeList(); code = []; continue; }
      if (!line.trim()) { flushPara(); closeList(); continue; }
      let m;
      if ((m = line.match(/^(#{1,3})\s+(.*)$/))) { flushPara(); closeList(); const lv = m[1].length; out.push(`<h${lv}>${inlineMd(esc(m[2]))}</h${lv}>`); continue; }
      if ((m = line.match(/^\s*[-*+]\s+(.*)$/))) { flushPara(); if (list !== 'ul') { closeList(); out.push('<ul>'); list = 'ul'; } out.push('<li>' + inlineMd(esc(m[1])) + '</li>'); continue; }
      if ((m = line.match(/^\s*\d+[.)]\s+(.*)$/))) { flushPara(); if (list !== 'ol') { closeList(); out.push('<ol>'); list = 'ol'; } out.push('<li>' + inlineMd(esc(m[1])) + '</li>'); continue; }
      if ((m = line.match(/^>\s?(.*)$/))) { flushPara(); closeList(); out.push('<blockquote>' + inlineMd(esc(m[1])) + '</blockquote>'); continue; }
      if (/^(-{3,}|\*{3,})$/.test(line.trim())) { flushPara(); closeList(); out.push('<hr>'); continue; }
      closeList(); para.push(esc(line));
    }
    flushPara(); closeList();
    if (code !== null) out.push('<pre><code>' + code.join('\n') + '</code></pre>');
    return out.join('');
  }

  notesArea.value = notesValue(); updateNotesStats(); notesLoaded = true;
  notesArea.addEventListener('input', () => { updateNotesStats(); $('#notesStatus').textContent = 'Speichert …'; $('#notesStatus').style.color = ''; saveNotesSoon(); if (notesPreviewOn) notesPreview.innerHTML = mdToHtml(notesArea.value); });
  $('#notesPreviewToggle').addEventListener('click', () => {
    notesPreviewOn = !notesPreviewOn;
    const btn = $('#notesPreviewToggle');
    btn.setAttribute('aria-pressed', String(notesPreviewOn));
    btn.classList.toggle('btn--primary', notesPreviewOn);
    notesArea.hidden = notesPreviewOn; notesPreview.hidden = !notesPreviewOn;
    if (notesPreviewOn) notesPreview.innerHTML = mdToHtml(notesArea.value);
    if (!notesPreviewOn) notesArea.focus();
  });
  $('#notesCopy').addEventListener('click', async () => {
    if (!notesArea.value.trim()) { toast('Die Notiz ist leer.', { timeout: 2000 }); return; }
    const ok = await HS.copyText(notesArea.value);
    toast(ok ? 'Notiz kopiert.' : 'Kopieren nicht möglich – bitte manuell markieren.', { type: ok ? 'success' : 'error', timeout: 2600 });
  });
  $('#notesDownload').addEventListener('click', () => {
    const blob = new Blob([notesArea.value], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `notiz-${HS.todayKey()}.md`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Notiz als .md heruntergeladen.', { timeout: 2200 });
  });
  $('#notesDelete').addEventListener('click', async () => {
    if (!notesArea.value) return;
    const ok = await HS.confirm({ title: 'Notiz leeren?', message: 'Der gesamte Inhalt der Notiz wird gelöscht. Das lässt sich nicht rückgängig machen.', confirmLabel: 'Leeren', danger: true });
    if (!ok) return;
    notesArea.value = ''; updateNotesStats(); notesPreview.innerHTML = mdToHtml(''); store.set(K.notes, ''); $('#notesStatus').textContent = 'Geleert'; toast('Notiz geleert.', { timeout: 2000 });
  });

  /* ================================================================== *
   * LERNEN (flashcards)
   * ================================================================== */
  const flashcard = $('#flashcard');
  const studyArea = $('#studyArea');
  const studyEmpty = $('#studyEmpty');
  const studyDone = document.createElement('div');
  studyDone.className = 'state'; studyDone.hidden = true;
  studyArea.insertBefore(studyDone, flashcard);
  let deck = [];
  let queue = [];
  let flipped = false;
  let currentCardId = null;

  function loadDeck() {
    const raw = store.get(K.deck, []);
    if (!Array.isArray(raw)) return [];
    return raw.filter(c => c && (c.q || c.a)).map(c => ({ id: typeof c.id === 'string' && c.id ? c.id : uid(), q: String(c.q || ''), a: String(c.a || ''), known: !!c.known }));
  }
  const saveDeck = () => store.set(K.deck, deck);
  const currentCard = () => deck.find(c => c.id === queue[0]) || null;

  function renderStudy() {
    const total = deck.length, knownCount = deck.filter(c => c.known).length;
    $('#studyBadge').textContent = `${knownCount} / ${total} gewusst`;
    const prog = $('#studyProgress');
    prog.setAttribute('aria-valuenow', String(total ? Math.round(knownCount / total * 100) : 0));
    prog.firstElementChild.style.width = (total ? knownCount / total * 100 : 0) + '%';
    $('#deckCount').textContent = total ? `${total} Karte${total === 1 ? '' : 'n'} · ${total - knownCount} offen` : '0 Karten';
    const nav = $('#navDeckCount'); if (nav) nav.textContent = total ? `${knownCount}/${total}` : '';
    studyEmpty.hidden = total > 0; studyArea.hidden = total === 0;
    if (!total) return;
    const current = currentCard();
    const controls = flashcard.nextElementSibling;
    if (!current) {
      flashcard.hidden = true; if (controls && controls.classList.contains('cluster')) controls.hidden = true;
      studyDone.hidden = false;
      studyDone.innerHTML = `${icon('checkCircle')}<strong>Alle Karten gewusst – stark!</strong><span>Du hast alle ${total} Karten dieser Runde gemeistert. Setze den Fortschritt zurück, um von vorn zu üben, oder füge neue Karten hinzu.</span><button class="btn btn--sm btn--primary" type="button" id="studyRestart">Neue Runde starten</button>`;
      const rb = $('#studyRestart'); if (rb) rb.addEventListener('click', resetDeckProgress);
      return;
    }
    studyDone.hidden = true; flashcard.hidden = false; if (controls && controls.classList.contains('cluster')) controls.hidden = false;
    if (currentCardId !== current.id) { currentCardId = current.id; flipped = false; }
    $('#cardFrontQ').textContent = current.q; $('#cardBackA').textContent = current.a;
    flashcard.classList.toggle('is-flipped', flipped);
    flashcard.setAttribute('aria-pressed', String(flipped));
  }
  function renderDeckList() {
    const el = $('#deckList');
    if (!deck.length) { el.innerHTML = '<p class="hint" style="margin:0">Noch keine Karten im Stapel.</p>'; return; }
    el.innerHTML = deck.map(c => `<div class="task-item" data-card="${esc(c.id)}"><span class="dot${c.known ? ' dot--accent' : ''}" style="margin-top:.45rem" aria-hidden="true"></span><div><div class="task-item__title">${esc(c.q)}</div><div class="small muted" style="margin-top:.15rem;overflow-wrap:anywhere">${esc(c.a)}</div></div><div class="task-item__actions"><span class="badge" style="margin-right:.3rem">${c.known ? 'Gewusst' : 'Offen'}</span><button class="icon-btn icon-btn--ghost icon-btn--sm" type="button" data-card-del="${esc(c.id)}" aria-label="Karte löschen" title="Löschen">${icon('trash')}</button></div></div>`).join('');
  }
  function flipCard() {
    if (!currentCard()) return;
    flipped = !flipped;
    flashcard.classList.toggle('is-flipped', flipped);
    flashcard.setAttribute('aria-pressed', String(flipped));
  }
  function markKnown() {
    const c = currentCard(); if (!c) return;
    c.known = true;
    queue = queue.filter(id => id !== c.id);
    flipped = false; currentCardId = null;
    saveDeck(); renderStudy(); renderDeckList();
    if (!queue.length) toast('Runde geschafft – alle Karten gewusst!', { type: 'success', timeout: 3000 });
  }
  function markAgain() {
    const c = currentCard(); if (!c) return;
    if (queue.length > 1) { queue.shift(); queue.push(c.id); }
    flipped = false; currentCardId = null; renderStudy();
  }
  function shuffleQueue() {
    for (let i = queue.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [queue[i], queue[j]] = [queue[j], queue[i]]; }
    flipped = false; currentCardId = null; renderStudy();
    if (queue.length > 1) toast('Karten gemischt.', { timeout: 1600 });
  }
  async function resetDeckProgress(skipConfirm = false) {
    if (!deck.length) return;
    if (!skipConfirm && deck.some(c => c.known)) {
      const ok = await HS.confirm({ title: 'Lernfortschritt zurücksetzen?', message: 'Alle Karten gelten wieder als offen und werden erneut abgefragt.', confirmLabel: 'Zurücksetzen' });
      if (!ok) return;
    }
    deck.forEach(c => { c.known = false; });
    queue = deck.map(c => c.id);
    saveDeck(); renderStudy(); renderDeckList();
    toast('Neue Runde – viel Erfolg!', { timeout: 2000 });
  }
  function reloadDeckFromStore() {
    deck = loadDeck();
    const unknown = deck.filter(c => !c.known).map(c => c.id);
    queue = queue.filter(id => unknown.includes(id));
    unknown.forEach(id => { if (!queue.includes(id)) queue.push(id); });
    renderStudy(); renderDeckList();
  }

  flashcard.addEventListener('click', flipCard);
  flashcard.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flipCard(); } });
  $('#cardKnown').addEventListener('click', markKnown);
  $('#cardAgain').addEventListener('click', markAgain);
  $('#cardShuffle').addEventListener('click', shuffleQueue);
  $('#deckResetKnown').addEventListener('click', () => { if (deck.length) resetDeckProgress(); });
  $('#cardForm').addEventListener('submit', e => {
    e.preventDefault();
    const q = $('#cardQ').value.trim(), a = $('#cardA').value.trim();
    if (!q || !a) return;
    const card = { id: uid(), q: q.slice(0, 500), a: a.slice(0, 1000), known: false };
    deck.push(card); queue.push(card.id); saveDeck();
    $('#cardQ').value = ''; $('#cardA').value = ''; $('#cardQ').focus();
    renderStudy(); renderDeckList(); toast('Karte hinzugefügt.', { type: 'success', timeout: 1800 });
  });
  $('#deckList').addEventListener('click', e => {
    const btn = e.target.closest('[data-card-del]'); if (!btn) return;
    const id = btn.dataset.cardDel;
    const c = deck.find(x => x.id === id); if (!c) return;
    deck = deck.filter(x => x.id !== id); queue = queue.filter(x => x !== id);
    saveDeck(); renderStudy(); renderDeckList();
    toast('Karte gelöscht.', { action: { label: 'Rückgängig', onClick: () => { deck.push(c); if (!c.known) queue.push(c.id); saveDeck(); renderStudy(); renderDeckList(); } }, timeout: 4500 });
  });
  document.addEventListener('keydown', e => {
    if (activeTab !== 'lernen' || e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    if (flashcard.hidden || studyArea.hidden) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); markAgain(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); markKnown(); }
  });
  deck = loadDeck();
  queue = deck.filter(c => !c.known).map(c => c.id);
  renderStudy(); renderDeckList();

  /* ================================================================== *
   * ALLTAG · Wetter
   * ================================================================== */
  const wxBody = $('#wxBody');
  let pendingPlaces = [];

  function clearWxError() { const el = $('#wxError'); el.hidden = true; el.innerHTML = ''; }
  function setWxError(msg, title = 'Wetter konnte nicht geladen werden.') {
    const el = $('#wxError'); el.hidden = false;
    el.innerHTML = `<div class="callout callout--danger">${icon('alertCircle')}<div><strong>${esc(title)}</strong><br>${esc(msg)}<div style="margin-top:.5rem"><button class="btn btn--sm" type="button" data-wx-retry>Erneut versuchen</button></div></div></div>`;
  }
  function compass(deg) {
    const dirs = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'];
    const d = Number(deg); if (!Number.isFinite(d)) return '';
    return dirs[Math.round(((d % 360) + 360) % 360 / 45) % 8];
  }
  function renderWeather(res) {
    if (!res || !res.data || !res.data.current) return;
    const cur = res.data.current, d = res.data.daily || {};
    const place = res.place || HS.weather.getPlace();
    const wxi = HS.weather.wxInfo(cur.weather_code, cur.is_day);
    wxBody.hidden = false;
    $('#wxPlace').textContent = place.name || 'Mein Ort';
    $('#wxIcon').innerHTML = icon(wxi.icon);
    $('#wxTemp').textContent = `${Math.round(cur.temperature_2m)}°`;
    $('#wxDesc').textContent = wxi.text;
    $('#wxFeels').textContent = `${Math.round(cur.apparent_temperature)} °C`;
    $('#wxWind').textContent = `${Math.round(cur.wind_speed_10m)} km/h${Number.isFinite(cur.wind_direction_10m) ? ' · ' + compass(cur.wind_direction_10m) : ''}`;
    $('#wxHumidity').textContent = `${Math.round(cur.relative_humidity_2m)} %`;
    const pop = d.precipitation_probability_max && d.precipitation_probability_max[0];
    $('#wxPrecip').textContent = pop != null ? `${Math.round(pop)} %` : '–';
    const hhmm = iso => (iso && String(iso).length >= 16) ? String(iso).slice(11, 16) : '–';
    $('#wxSunrise').textContent = hhmm(d.sunrise && d.sunrise[0]);
    $('#wxSunset').textContent = hhmm(d.sunset && d.sunset[0]);
    const days = (d.time || []).slice(0, 7);
    $('#wxForecast').innerHTML = days.map((t, i) => {
      const w = HS.weather.wxInfo((d.weather_code || [])[i], 1);
      const name = i === 0 ? 'Heute' : HS.DE_WEEKDAY.format(new Date(t + 'T12:00:00'));
      const hi = Math.round((d.temperature_2m_max || [])[i]), lo = Math.round((d.temperature_2m_min || [])[i]);
      const pp = (d.precipitation_probability_max || [])[i];
      return `<div class="forecast-day" title="${esc(w.text)}${pp != null ? ' · Regen ' + Math.round(pp) + ' %' : ''}">
        <span class="forecast-day__name">${esc(name)}</span>${icon(w.icon)}
        <span class="forecast-day__temps"><strong>${Number.isFinite(hi) ? hi + '°' : '–'}</strong> ${Number.isFinite(lo) ? lo + '°' : '–'}</span>
      </div>`;
    }).join('');
    const when = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' }).format(new Date(res.at || Date.now()));
    $('#wxStatus').textContent = `Stand ${when} Uhr · Open-Meteo${res.stale ? ' · zwischengespeicherte Daten (offline?)' : ''}`;
    wxBody.dataset.loaded = '1';
  }
  async function loadWeather(force = false) {
    clearWxError();
    if (!wxBody.dataset.loaded) $('#wxStatus').textContent = 'Wetter wird geladen …';
    const btn = $('#wxRefresh'); btn.disabled = true;
    try {
      const res = await HS.weather.get({ force });
      renderWeather(res);
    } catch (err) {
      wxBody.hidden = true;
      $('#wxStatus').textContent = 'Keine Wetterdaten verfügbar.';
      setWxError((err && err.message) || 'Unbekannter Fehler.');
    } finally { btn.disabled = false; }
  }
  async function applyPlace(place) {
    clearWxError(); pendingPlaces = [];
    $('#wxStatus').textContent = `Wetter für ${place.shortName || place.name} wird geladen …`;
    $('#wxLocate').disabled = true; $('#wxRefresh').disabled = true;
    try {
      const res = await HS.weather.setPlace(place);
      renderWeather(res);
      toast(`Wetterort: ${place.shortName || place.name}`, { type: 'success', timeout: 2200 });
    } catch (err) {
      wxBody.hidden = true;
      $('#wxStatus').textContent = 'Keine Wetterdaten verfügbar.';
      setWxError((err && err.message) || 'Wetterdaten konnten nicht geladen werden.');
    } finally { $('#wxLocate').disabled = false; $('#wxRefresh').disabled = false; }
  }
  function showPlaceChooser(results) {
    pendingPlaces = results;
    const el = $('#wxError'); el.hidden = false;
    el.innerHTML = `<div class="callout">${icon('pin')}<div><strong>Mehrere Orte gefunden – welchen meinst du?</strong><div class="chip-group" style="margin-top:.5rem">${results.map((r, i) => `<button class="chip" type="button" data-pick="${i}">${esc(r.name)}</button>`).join('')}</div></div></div>`;
  }
  $('#wxForm').addEventListener('submit', async e => {
    e.preventDefault();
    const q = $('#wxCity').value.trim(); if (!q) return;
    const btn = e.target.querySelector('button[type="submit"]');
    clearWxError(); btn.disabled = true; $('#wxStatus').textContent = `Suche „${q}“ …`;
    try {
      const results = await HS.weather.searchCity(q);
      if (results.length === 1) { $('#wxCity').value = ''; await applyPlace(results[0]); }
      else { showPlaceChooser(results); $('#wxStatus').textContent = `${results.length} Treffer – bitte Ort auswählen.`; }
    } catch (err) {
      $('#wxStatus').textContent = 'Ortssuche fehlgeschlagen.';
      setWxError((err && err.message) || 'Ortssuche fehlgeschlagen.', 'Ort nicht gefunden.');
    } finally { btn.disabled = false; }
  });
  $('#wxError').addEventListener('click', e => {
    const pick = e.target.closest('[data-pick]'); if (pick) { const p = pendingPlaces[Number(pick.dataset.pick)]; if (p) applyPlace(p); return; }
    if (e.target.closest('[data-wx-retry]')) loadWeather(true);
  });
  $('#wxRefresh').addEventListener('click', () => loadWeather(true));
  $('#wxLocate').addEventListener('click', async () => {
    clearWxError();
    $('#wxLocate').disabled = true; $('#wxStatus').textContent = 'Standort wird ermittelt …';
    try { const place = await HS.weather.locate(); await applyPlace(place); }
    catch (err) { toast((err && err.message) || 'Standort konnte nicht ermittelt werden.', { type: 'error', timeout: 4200 }); $('#wxStatus').textContent = 'Standort nicht verfügbar – nutze die Ortssuche.'; $('#wxLocate').disabled = false; }
  });
  document.addEventListener('hs:weather', e => { if (e.detail && e.detail.data) renderWeather(e.detail); });

  /* ================================================================== *
   * ALLTAG · Weltuhren
   * ================================================================== */
  const ZONES = [
    ['Europe/Berlin', 'Berlin', 'Deutschland'], ['Europe/London', 'London', 'Großbritannien'], ['Europe/Paris', 'Paris', 'Frankreich'],
    ['Europe/Madrid', 'Madrid', 'Spanien'], ['Europe/Rome', 'Rom', 'Italien'], ['Europe/Vienna', 'Wien', 'Österreich'],
    ['Europe/Zurich', 'Zürich', 'Schweiz'], ['Europe/Warsaw', 'Warschau', 'Polen'], ['Europe/Stockholm', 'Stockholm', 'Schweden'],
    ['Europe/Athens', 'Athen', 'Griechenland'], ['Europe/Lisbon', 'Lissabon', 'Portugal'], ['Europe/Istanbul', 'Istanbul', 'Türkei'],
    ['Europe/Moscow', 'Moskau', 'Russland'], ['Atlantic/Reykjavik', 'Reykjavik', 'Island'],
    ['America/New_York', 'New York', 'USA'], ['America/Chicago', 'Chicago', 'USA'], ['America/Denver', 'Denver', 'USA'],
    ['America/Los_Angeles', 'Los Angeles', 'USA'], ['America/Toronto', 'Toronto', 'Kanada'], ['America/Vancouver', 'Vancouver', 'Kanada'],
    ['America/Mexico_City', 'Mexiko-Stadt', 'Mexiko'], ['America/Sao_Paulo', 'São Paulo', 'Brasilien'], ['America/Buenos_Aires', 'Buenos Aires', 'Argentinien'],
    ['Pacific/Honolulu', 'Honolulu', 'USA'], ['Africa/Cairo', 'Kairo', 'Ägypten'], ['Africa/Lagos', 'Lagos', 'Nigeria'],
    ['Africa/Johannesburg', 'Johannesburg', 'Südafrika'], ['Africa/Nairobi', 'Nairobi', 'Kenia'], ['Asia/Dubai', 'Dubai', 'VAE'],
    ['Asia/Karachi', 'Karatschi', 'Pakistan'], ['Asia/Kolkata', 'Mumbai / Delhi', 'Indien'], ['Asia/Bangkok', 'Bangkok', 'Thailand'],
    ['Asia/Singapore', 'Singapur', 'Singapur'], ['Asia/Hong_Kong', 'Hongkong', 'China'], ['Asia/Shanghai', 'Shanghai', 'China'],
    ['Asia/Seoul', 'Seoul', 'Südkorea'], ['Asia/Tokyo', 'Tokio', 'Japan'], ['Australia/Sydney', 'Sydney', 'Australien'],
    ['Australia/Melbourne', 'Melbourne', 'Australien'], ['Pacific/Auckland', 'Auckland', 'Neuseeland']
  ];
  // K.clocks is a plain array of IANA zone strings (shared with home.js)
  const DEFAULT_CLOCKS = ['Europe/Berlin', 'Europe/London', 'America/New_York', 'Asia/Tokyo'];
  const cityFor = tz => { const z = ZONES.find(x => x[0] === tz); return z ? z[1] : String(tz).split('/').pop().replace(/_/g, ' '); };
  const tzFormatters = new Map();
  function tzFmt(tz) {
    if (!tzFormatters.has(tz)) {
      try {
        tzFormatters.set(tz, {
          time: new Intl.DateTimeFormat('de-DE', { timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          date: new Intl.DateTimeFormat('de-DE', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short' }),
          offset: new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' })
        });
      } catch { tzFormatters.set(tz, null); }
    }
    return tzFormatters.get(tz);
  }
  function tzOffset(tz) {
    const f = tzFmt(tz); if (!f) return '';
    try { const part = f.offset.formatToParts(new Date()).find(p => p.type === 'timeZoneName'); return part ? part.value.replace('GMT', 'UTC') : ''; } catch { return ''; }
  }
  function loadClocks() {
    const raw = store.get(K.clocks, null);
    if (!Array.isArray(raw)) return DEFAULT_CLOCKS.slice();
    return raw.filter(tz => typeof tz === 'string' && tzFmt(tz));
  }
  let clocks = loadClocks();
  const saveClocks = () => store.set(K.clocks, clocks);
  function renderClocks() {
    const grid = $('#clockGrid');
    if (!clocks.length) grid.innerHTML = '<p class="hint" style="margin:0">Keine Uhren ausgewählt – füge oben eine Zeitzone hinzu.</p>';
    else grid.innerHTML = clocks.map(tz => `<div class="clock-card" data-tz="${esc(tz)}">
      <button class="icon-btn icon-btn--ghost icon-btn--sm clock-card__remove" type="button" data-clock-remove aria-label="Uhr entfernen: ${esc(cityFor(tz))}" title="Entfernen">${icon('x')}</button>
      <div class="clock-card__city">${esc(cityFor(tz))} <span style="letter-spacing:0;text-transform:none">· ${esc(tzOffset(tz))}</span></div>
      <div class="clock-card__time" data-clock-time>–:–:–</div>
      <div class="clock-card__date" data-clock-date></div>
    </div>`).join('');
    const sel = $('#clockZone');
    const active = new Set(clocks);
    const avail = ZONES.filter(z => !active.has(z[0]));
    sel.innerHTML = avail.length ? avail.map(z => `<option value="${esc(z[0])}">${esc(z[1])} — ${esc(z[2])}</option>`).join('') : '<option value="">Alle Zeitzonen hinzugefügt</option>';
    sel.disabled = !avail.length;
    tickClocks();
  }
  function tickClocks() {
    const now = new Date();
    document.querySelectorAll('#clockGrid [data-tz]').forEach(card => {
      const f = tzFmt(card.dataset.tz); if (!f) return;
      const t = card.querySelector('[data-clock-time]'), d = card.querySelector('[data-clock-date]');
      if (t) t.textContent = f.time.format(now);
      if (d) d.textContent = f.date.format(now);
    });
  }
  $('#clockForm').addEventListener('submit', e => {
    e.preventDefault();
    const tz = $('#clockZone').value; if (!tz) return;
    const z = ZONES.find(x => x[0] === tz); if (!z) return;
    if (clocks.includes(tz)) { toast('Diese Zeitzone ist bereits vorhanden.', { timeout: 2000 }); return; }
    clocks.push(tz); saveClocks(); renderClocks();
    toast(`Weltuhr hinzugefügt: ${z[1]}`, { type: 'success', timeout: 1800 });
  });
  $('#clockGrid').addEventListener('click', e => {
    const btn = e.target.closest('[data-clock-remove]'); if (!btn) return;
    const tz = btn.closest('[data-tz]').dataset.tz;
    if (!clocks.includes(tz)) return;
    clocks = clocks.filter(c => c !== tz); saveClocks(); renderClocks();
    toast(`Uhr entfernt: ${cityFor(tz)}`, { action: { label: 'Rückgängig', onClick: () => { if (!clocks.includes(tz)) clocks.push(tz); saveClocks(); renderClocks(); } }, timeout: 4500 });
  });

  /* ================================================================== *
   * ALLTAG · Countdowns
   * ================================================================== */
  function loadCountdowns() {
    const raw = store.get(K.countdowns, []);
    if (!Array.isArray(raw)) return [];
    return raw.filter(c => c && c.at && Number.isFinite(new Date(c.at).getTime())).map(c => ({ id: typeof c.id === 'string' && c.id ? c.id : uid(), label: String(c.label || 'Countdown').slice(0, 60), at: new Date(c.at).toISOString() }));
  }
  let countdowns = loadCountdowns();
  const saveCountdowns = () => store.set(K.countdowns, countdowns);
  function renderCountdowns() {
    countdowns.sort((a, b) => new Date(a.at) - new Date(b.at));
    const list = $('#cdList'), empty = $('#cdEmpty');
    if (!countdowns.length) { list.innerHTML = ''; empty.hidden = false; return; }
    empty.hidden = true;
    const fmtDate = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    list.innerHTML = countdowns.map(c => `<div class="countdown-item" data-cd="${esc(c.id)}">
      <div><div class="countdown-item__label">${esc(c.label)}</div><div class="countdown-item__date">${esc(fmtDate.format(new Date(c.at)))} Uhr</div></div>
      <div class="countdown-item__actions"><span class="countdown-item__time" data-cd-time>…</span><button class="icon-btn icon-btn--ghost icon-btn--sm" type="button" data-cd-del aria-label="Countdown löschen: ${esc(c.label)}" title="Löschen">${icon('trash')}</button></div>
    </div>`).join('');
    tickCountdowns();
  }
  function tickCountdowns() {
    const now = Date.now();
    document.querySelectorAll('#cdList [data-cd]').forEach(item => {
      const c = countdowns.find(x => x.id === item.dataset.cd); if (!c) return;
      const diff = new Date(c.at).getTime() - now;
      const timeEl = item.querySelector('[data-cd-time]');
      if (diff <= 0) { item.classList.add('countdown-item--done'); timeEl.textContent = 'Jetzt!'; return; }
      item.classList.remove('countdown-item--done');
      const totalSec = Math.floor(diff / 1000), d = Math.floor(totalSec / 86400), h = Math.floor((totalSec % 86400) / 3600), m = Math.floor((totalSec % 3600) / 60), s = totalSec % 60;
      timeEl.textContent = d > 0 ? `${d} T. ${String(h).padStart(2, '0')} Std.` : `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    });
  }
  $('#cdForm').addEventListener('submit', e => {
    e.preventDefault();
    const label = $('#cdLabel').value.trim(), atVal = $('#cdAt').value;
    const dt = atVal ? new Date(atVal) : null;
    if (!label) { $('#cdLabel').focus(); return; }
    if (!dt || !Number.isFinite(dt.getTime())) { toast('Bitte ein gültiges Datum mit Uhrzeit wählen.', { type: 'error' }); return; }
    countdowns.push({ id: uid(), label: label.slice(0, 60), at: dt.toISOString() });
    saveCountdowns(); $('#cdLabel').value = ''; $('#cdAt').value = ''; renderCountdowns();
    toast('Countdown angelegt.', { type: 'success', timeout: 1800 });
  });
  $('#cdList').addEventListener('click', e => {
    const btn = e.target.closest('[data-cd-del]'); if (!btn) return;
    const id = btn.closest('[data-cd]').dataset.cd;
    const removed = countdowns.find(c => c.id === id); if (!removed) return;
    countdowns = countdowns.filter(c => c.id !== id); saveCountdowns(); renderCountdowns();
    toast(`Countdown gelöscht: ${removed.label.slice(0, 30)}`, { action: { label: 'Rückgängig', onClick: () => { countdowns.push(removed); saveCountdowns(); renderCountdowns(); } }, timeout: 4500 });
  });

  /* ================================================================== *
   * ALLTAG · Gewohnheiten
   * ================================================================== */
  function loadHabits() {
    const raw = store.get(K.habits, null);
    const out = { items: [], log: {} };
    if (!raw || typeof raw !== 'object') return out;
    if (Array.isArray(raw.items)) raw.items.forEach(n => { if (n && typeof n.name === 'string' && n.name.trim()) out.items.push({ id: typeof n.id === 'string' && n.id ? n.id : uid(), name: n.name.trim().slice(0, 60) }); });
    if (raw.log && typeof raw.log === 'object') {
      const valid = new Set(out.items.map(i => i.id));
      Object.entries(raw.log).forEach(([date, ids]) => { if (Array.isArray(ids)) { const clean = ids.filter(id => valid.has(id)); if (clean.length) out.log[date] = Array.from(new Set(clean)); } });
    }
    return out;
  }
  let habits = loadHabits();
  const saveHabits = () => store.set(K.habits, habits);
  const todayIds = () => Array.isArray(habits.log[HS.todayKey()]) ? habits.log[HS.todayKey()] : [];

  function habitStreak(id) {
    const has = key => Array.isArray(habits.log[key]) && habits.log[key].includes(id);
    let streak = 0;
    let start = has(HS.todayKey()) ? 0 : -1;
    for (let i = start; i > -3660; i--) { if (has(addDaysKey(i))) streak++; else break; }
    let best = 0, run = 0, prev = null;
    const keys = Object.keys(habits.log).filter(k => habits.log[k].includes(id)).sort();
    keys.forEach(k => {
      const t = new Date(k + 'T12:00:00').getTime();
      run = (prev !== null && Math.round((t - prev) / 86400000) === 1) ? run + 1 : 1;
      if (run > best) best = run; prev = t;
    });
    return { streak, best };
  }
  function renderHabits() {
    const list = $('#habitList'), empty = $('#habitEmpty');
    const doneIds = todayIds();
    const doneCount = habits.items.filter(i => doneIds.includes(i.id)).length;
    const nav = $('#navHabitCount'); if (nav) nav.textContent = habits.items.length ? `${doneCount}/${habits.items.length}` : '';
    $('#habitSummary').textContent = habits.items.length ? `${doneCount} von ${habits.items.length} heute erledigt` : 'Noch keine Gewohnheiten angelegt';
    if (!habits.items.length) { list.innerHTML = ''; empty.hidden = false; return; }
    empty.hidden = true;
    const dayFmt = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit' });
    list.innerHTML = habits.items.map(item => {
      const done = doneIds.includes(item.id);
      const dots = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i);
        const key = HS.todayKey(d);
        const on = Array.isArray(habits.log[key]) && habits.log[key].includes(item.id);
        dots.push(`<i class="${on ? 'on' : ''}" title="${esc(dayFmt.format(d))}${on ? ' · erledigt' : ''}"></i>`);
      }
      const { streak, best } = habitStreak(item.id);
      return `<div class="habit-row" data-habit="${esc(item.id)}">
        <input type="checkbox" ${done ? 'checked' : ''} data-habit-toggle aria-label="${done ? 'Für heute abwählen' : 'Für heute abhaken'}: ${esc(item.name)}">
        <div class="habit-row__name">${esc(item.name)}</div>
        <div class="habit-dots" aria-label="Letzte 7 Tage">${dots.join('')}</div>
        <div class="cluster" style="gap:.35rem;flex-wrap:nowrap">
          <span class="habit-streak" title="Längste Serie: ${best} ${best === 1 ? 'Tag' : 'Tage'}">${streak > 0 ? `${streak} T.` : '–'}</span>
          <button class="icon-btn icon-btn--ghost icon-btn--sm" type="button" data-habit-del aria-label="Gewohnheit löschen: ${esc(item.name)}" title="Löschen">${icon('trash')}</button>
        </div>
      </div>`;
    }).join('');
  }
  function toggleHabit(id, on) {
    const key = HS.todayKey();
    const cur = Array.isArray(habits.log[key]) ? habits.log[key].slice() : [];
    const idx = cur.indexOf(id);
    if (on && idx < 0) cur.push(id);
    if (!on && idx >= 0) cur.splice(idx, 1);
    if (cur.length) habits.log[key] = cur; else delete habits.log[key];
    saveHabits(); renderHabits();
  }
  $('#habitForm').addEventListener('submit', e => {
    e.preventDefault();
    const input = $('#habitInput'); const name = input.value.trim();
    if (!name) { input.focus(); return; }
    if (habits.items.some(i => i.name.toLowerCase() === name.toLowerCase())) { toast('Diese Gewohnheit gibt es schon.', { timeout: 2000 }); return; }
    habits.items.push({ id: uid(), name: name.slice(0, 60) }); saveHabits(); input.value = ''; renderHabits(); input.focus();
  });
  $('#habitList').addEventListener('change', e => {
    const cb = e.target.closest('[data-habit-toggle]'); if (!cb) return;
    toggleHabit(cb.closest('[data-habit]').dataset.habit, cb.checked);
  });
  $('#habitList').addEventListener('click', async e => {
    const btn = e.target.closest('[data-habit-del]'); if (!btn) return;
    const id = btn.closest('[data-habit]').dataset.habit;
    const item = habits.items.find(i => i.id === id); if (!item) return;
    const ok = await HS.confirm({ title: 'Gewohnheit löschen?', message: `„${item.name}“ und der zugehörige Verlauf werden entfernt.`, confirmLabel: 'Löschen', danger: true });
    if (!ok) return;
    habits.items = habits.items.filter(i => i.id !== id);
    Object.keys(habits.log).forEach(k => { habits.log[k] = habits.log[k].filter(x => x !== id); if (!habits.log[k].length) delete habits.log[k]; });
    saveHabits(); renderHabits(); toast('Gewohnheit gelöscht.', { timeout: 1800 });
  });
  $('#habitResetToday').addEventListener('click', async () => {
    const key = HS.todayKey();
    if (!habits.log[key] || !habits.log[key].length) return;
    const ok = await HS.confirm({ title: 'Heutige Häkchen zurücksetzen?', message: 'Alle Gewohnheiten gelten für heute wieder als offen. Frühere Tage bleiben erhalten.', confirmLabel: 'Zurücksetzen' });
    if (!ok) return;
    delete habits.log[key]; saveHabits(); renderHabits(); toast('Heutige Häkchen zurückgesetzt.', { timeout: 1800 });
  });

  /* ================================================================== *
   * RECHNER · Taschenrechner (shared history with math.js)
   * ================================================================== */
  const opCalcExpr = $('#opCalcExpr');
  function readCalcHistory() { const h = store.get(K.calcHistory, []); return Array.isArray(h) ? h.filter(x => x && typeof x.expr === 'string') : []; }
  function renderOpCalcHistory() {
    const el = $('#opCalcHistory'), h = readCalcHistory();
    if (!h.length) { el.innerHTML = '<p class="hint" style="margin:0;text-align:right">Noch keine Berechnungen.</p>'; return; }
    el.innerHTML = h.slice(-12).reverse().map((item, i) => { const idx = h.length - 1 - i; return `<button type="button" data-op-hist="${idx}" title="In die Eingabe übernehmen"><span>${esc(item.expr)}</span> = <strong>${esc(item.value)}</strong></button>`; }).join('');
  }
  function doOpCalc() {
    const src = opCalcExpr.value.trim();
    const valEl = $('#opCalcValue'), noteEl = $('#opCalcNote');
    if (!src) { noteEl.textContent = 'Bitte einen Ausdruck eingeben.'; noteEl.style.color = ''; return; }
    try {
      const val = HS.evalExpr(src, 0);
      if (Number.isNaN(val)) throw new Error('Das Ergebnis ist keine gültige Zahl (z. B. Wurzel aus negativer Zahl).');
      const text = HS.fmt(val, 12);
      valEl.textContent = text;
      noteEl.textContent = `${src} = ${text}`; noteEl.style.color = '';
      valEl.classList.remove('flash'); void valEl.offsetWidth; valEl.classList.add('flash');
      opCalcExpr.removeAttribute('aria-invalid');
      const h = readCalcHistory(); h.push({ expr: src, value: text, at: Date.now() });
      store.set(K.calcHistory, h.slice(-40)); renderOpCalcHistory();
    } catch (ex) {
      valEl.textContent = '–'; noteEl.textContent = 'Fehler: ' + ((ex && ex.message) || ex); noteEl.style.color = 'var(--danger)';
      opCalcExpr.setAttribute('aria-invalid', 'true');
    }
  }
  $('#opCalcGo').addEventListener('click', doOpCalc);
  opCalcExpr.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); doOpCalc(); } });
  $$('[data-opcalc]').forEach(b => b.addEventListener('click', () => { opCalcExpr.value = b.dataset.opcalc; doOpCalc(); opCalcExpr.focus(); }));
  $('#opCalcHistory').addEventListener('click', e => {
    const btn = e.target.closest('[data-op-hist]'); if (!btn) return;
    const h = readCalcHistory(); const item = h[Number(btn.dataset.opHist)]; if (!item) return;
    opCalcExpr.value = item.expr; opCalcExpr.focus(); doOpCalc();
  });
  $('#opCalcClearHistory').addEventListener('click', async () => {
    if (!readCalcHistory().length) return;
    const ok = await HS.confirm({ title: 'Verlauf löschen?', message: 'Alle gespeicherten Berechnungen auf diesem Gerät werden entfernt (auch im Mathe-Labor sichtbar).', confirmLabel: 'Löschen', danger: true });
    if (!ok) return;
    store.set(K.calcHistory, []); renderOpCalcHistory(); toast('Verlauf gelöscht.', { timeout: 1800 });
  });

  /* ================================================================== *
   * RECHNER · Einheiten
   * ================================================================== */
  const UNIT_CATS = {
    laenge: { label: 'Länge', def: ['m', 'km'], units: [['m', 'Meter', 1], ['km', 'Kilometer', 1000], ['dm', 'Dezimeter', 0.1], ['cm', 'Zentimeter', 0.01], ['mm', 'Millimeter', 0.001], ['µm', 'Mikrometer', 1e-6], ['nm', 'Nanometer', 1e-9], ['mi', 'Meilen', 1609.344], ['yd', 'Yard', 0.9144], ['ft', 'Fuß', 0.3048], ['in', 'Zoll', 0.0254], ['nmi', 'Seemeilen', 1852]] },
    masse: { label: 'Masse', def: ['kg', 'g'], units: [['kg', 'Kilogramm', 1], ['g', 'Gramm', 0.001], ['mg', 'Milligramm', 1e-6], ['µg', 'Mikrogramm', 1e-9], ['t', 'Tonne', 1000], ['lb', 'Pfund (lb)', 0.45359237], ['oz', 'Unze (oz)', 0.028349523125], ['st', 'Stone', 6.35029318], ['ct', 'Karat', 0.0002]] },
    temperatur: { label: 'Temperatur', def: ['c', 'f'], units: [['c', 'Grad Celsius', 1], ['f', 'Grad Fahrenheit', 1], ['k', 'Kelvin', 1]] },
    volumen: { label: 'Volumen', def: ['l', 'ml'], units: [['l', 'Liter', 1], ['ml', 'Milliliter', 0.001], ['m3', 'Kubikmeter', 1000], ['cm3', 'Kubikzentimeter', 0.001], ['gal', 'Gallone (US)', 3.785411784], ['qt', 'Quart (US)', 0.946352946], ['pt', 'Pint (US)', 0.473176473], ['cup', 'Tasse (US)', 0.2365882365], ['floz', 'Flüssigunze (US)', 0.0295735295625], ['ft3', 'Kubikfuß', 28.316846592]] },
    flaeche: { label: 'Fläche', def: ['m2', 'km2'], units: [['m2', 'Quadratmeter', 1], ['km2', 'Quadratkilometer', 1e6], ['cm2', 'Quadratzentimeter', 1e-4], ['mm2', 'Quadratmillimeter', 1e-6], ['ha', 'Hektar', 10000], ['a', 'Ar', 100], ['ft2', 'Quadratfuß', 0.09290304], ['in2', 'Quadratzoll', 0.00064516], ['mi2', 'Quadratmeile', 2589988.110336], ['acre', 'Acre', 4046.8564224]] },
    geschwindigkeit: { label: 'Geschwindigkeit', def: ['kmh', 'ms'], units: [['ms', 'Meter pro Sekunde', 1], ['kmh', 'Kilometer pro Stunde', 0.2777777778], ['mph', 'Meilen pro Stunde', 0.44704], ['kn', 'Knoten', 0.5144444444], ['fts', 'Fuß pro Sekunde', 0.3048], ['mach', 'Mach (ca.)', 340.29]] },
    zeit: { label: 'Zeit', def: ['h', 'min'], units: [['s', 'Sekunden', 1], ['ms', 'Millisekunden', 0.001], ['min', 'Minuten', 60], ['h', 'Stunden', 3600], ['d', 'Tage', 86400], ['w', 'Wochen', 604800], ['mon', 'Monate (30 T.)', 2592000], ['y', 'Jahre (365 T.)', 31536000]] },
    daten: { label: 'Datenmengen', def: ['mb', 'gb'], units: [['b', 'Byte', 1], ['kb', 'Kilobyte (1000)', 1000], ['mb', 'Megabyte', 1e6], ['gb', 'Gigabyte', 1e9], ['tb', 'Terabyte', 1e12], ['kib', 'Kibibyte (1024)', 1024], ['mib', 'Mebibyte', 1048576], ['gib', 'Gibibyte', 1073741824], ['tib', 'Tebibyte', 1099511627776], ['bit', 'Bit', 0.125]] },
    energie: { label: 'Energie', def: ['kwh', 'mj'], units: [['j', 'Joule', 1], ['kj', 'Kilojoule', 1000], ['mj', 'Megajoule', 1e6], ['cal', 'Kalorien', 4.184], ['kcal', 'Kilokalorien', 4184], ['wh', 'Wattstunde', 3600], ['kwh', 'Kilowattstunde', 3.6e6], ['ev', 'Elektronenvolt', 1.602176634e-19], ['btu', 'BTU', 1055.05585262]] },
    druck: { label: 'Druck', def: ['bar', 'psi'], units: [['pa', 'Pascal', 1], ['kpa', 'Kilopascal', 1000], ['mpa', 'Megapascal', 1e6], ['bar', 'Bar', 1e5], ['mbar', 'Millibar', 100], ['atm', 'Atmosphäre', 101325], ['psi', 'Pfund pro Quadratzoll', 6894.757293168], ['mmhg', 'mmHg', 133.322387415], ['torr', 'Torr', 133.322368421]] }
  };
  const unitState = {};
  let lastUnitResult = NaN;
  const unitLabel = (cat, id) => { const u = (UNIT_CATS[cat].units || []).find(x => x[0] === id); return u ? u[1] : '?'; };
  function syncUnitState() { const cat = $('#unitCat').value; unitState[cat] = { from: $('#unitFrom').value, to: $('#unitTo').value }; }
  function convertUnits() {
    const catKey = $('#unitCat').value; const cat = UNIT_CATS[catKey]; if (!cat) return;
    const resEl = $('#unitResult'), noteEl = $('#unitNote');
    const from = $('#unitFrom').value, to = $('#unitTo').value;
    const input = parseFloat(String($('#unitValue').value).trim().replace(',', '.'));
    if (!Number.isFinite(input)) { lastUnitResult = NaN; resEl.textContent = '–'; noteEl.textContent = 'Bitte eine gültige Zahl eingeben.'; return; }
    let out;
    if (catKey === 'temperatur') {
      let c = from === 'c' ? input : from === 'f' ? (input - 32) * 5 / 9 : input - 273.15;
      out = to === 'c' ? c : to === 'f' ? c * 9 / 5 + 32 : c + 273.15;
    } else {
      const fFrom = cat.units.find(u => u[0] === from)[2], fTo = cat.units.find(u => u[0] === to)[2];
      out = input * fFrom / fTo;
    }
    lastUnitResult = out;
    const fl = unitLabel(catKey, from), tl = unitLabel(catKey, to);
    resEl.textContent = `${HS.fmt(out, 10)} ${tl}`;
    noteEl.textContent = `${HS.fmt(input, 10)} ${fl} = ${HS.fmt(out, 10)} ${tl}`;
  }
  function fillUnitSelects(catKey) {
    const cat = UNIT_CATS[catKey]; if (!cat) return;
    const st = unitState[catKey] || (unitState[catKey] = { from: cat.def[0], to: cat.def[1] });
    const opts = cat.units.map(u => `<option value="${u[0]}">${esc(u[1])}</option>`).join('');
    $('#unitFrom').innerHTML = opts; $('#unitTo').innerHTML = opts;
    $('#unitFrom').value = st.from; $('#unitTo').value = st.to;
    convertUnits();
  }
  $('#unitCat').addEventListener('change', () => { fillUnitSelects($('#unitCat').value); });
  ['#unitFrom', '#unitTo'].forEach(s => $(s).addEventListener('change', () => { syncUnitState(); convertUnits(); }));
  $('#unitValue').addEventListener('input', convertUnits);
  $('#unitSwap').addEventListener('click', () => {
    const f = $('#unitFrom').value, t = $('#unitTo').value;
    $('#unitFrom').value = t; $('#unitTo').value = f;
    if (Number.isFinite(lastUnitResult)) $('#unitValue').value = String(Number(lastUnitResult.toPrecision(10)));
    syncUnitState(); convertUnits();
  });

  /* ================================================================== *
   * RECHNER · Textanalyse
   * ================================================================== */
  const STOPWORDS = new Set(('der die das den dem des ein eine einen einem einer eines und oder aber wenn dann als auch noch nur schon sehr mehr mit von zu zum zur im in am an auf aus bei für über unter vor nach zwischen durch gegen ohne um bis seit ist sind war waren sein seinen seinem seine hat haben hatte hatten wird werden wurde wurden kann können könnte muss müssen soll sollen will wollen nicht kein keine keinen keinem keiner sich uns wir ihr sie er es ich du man wie was wer wo wann warum weil dass ob so doch hier da dort dies diese dieser dieses diesen diesem alle allen allem aller alles etwas nichts viele viel wenige wenig jeder jede jedes jedem jeden nun mal bereits jedoch sowie sowohl entweder weder sondern denn damit dabei dazu davon dafür darin daraus darauf daran darum deshalb deswegen trotzdem außerdem übrigens insgesamt etwa circa bzw usw etc the and for with that this from have has not but are was were you your they their will would can could should into than then them there here when what which who how all any each more most some such only also very just about over under after before').split(/\s+/).filter(Boolean));
  function textUnits(text) {
    const words = text.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu) || [];
    const sentences = text.split(/[.!?…]+(?:\s+|$)/).map(s => s.trim()).filter(Boolean);
    return { words, sentences: sentences.length };
  }
  function syllableCount(word) {
    const w = String(word).toLowerCase();
    const groups = w.match(/[aeiouyäöü]+/g);
    let n = groups ? groups.length : 1;
    if (n > 1 && /e$/.test(w)) n--;
    return Math.max(1, n);
  }
  function runText() {
    const text = $('#textInput').value || '';
    const { words, sentences } = textUnits(text);
    const wordCount = words.length, charCount = text.length, charNoSpace = text.replace(/\s/g, '').length;
    const paragraphs = text.trim() ? text.trim().split(/\n\s*\n/).filter(p => p.trim()).length : 0;
    const avgWordLen = wordCount ? words.reduce((s, w) => s + w.length, 0) / wordCount : 0;
    const readMin = wordCount ? Math.max(1, Math.round(wordCount / 200)) : 0;
    const tile = (l, v) => `<div class="res-tile"><div class="res-tile__label">${esc(l)}</div><div class="res-tile__value">${esc(v)}</div></div>`;
    $('#textStats').innerHTML = [
      tile('Zeichen', nf0.format(charCount)), tile('Ohne Leerzeichen', nf0.format(charNoSpace)),
      tile('Wörter', nf0.format(wordCount)), tile('Sätze', nf0.format(sentences)),
      tile('Absätze', nf0.format(paragraphs)), tile('Ø Wortlänge', avgWordLen ? avgWordLen.toFixed(1).replace('.', ',') + ' Z.' : '–'),
      tile('Lesezeit', `${readMin} Min.`)
    ].join('');
    const readEl = $('#textReadability');
    if (!wordCount || !sentences) {
      readEl.innerHTML = '<p class="hint" style="margin:0">Schreibe ein paar Sätze, um Lesbarkeit und Wortfrequenz zu sehen.</p>';
    } else {
      const asl = wordCount / sentences;
      const asw = words.reduce((s, w) => s + syllableCount(w), 0) / wordCount;
      const freRaw = 180 - asl - 58.5 * asw;
      const fre = Math.max(0, Math.min(100, freRaw));
      const level = fre >= 70 ? 'sehr leicht' : fre >= 60 ? 'leicht' : fre >= 50 ? 'mittel' : fre >= 35 ? 'schwer' : 'sehr schwer';
      readEl.innerHTML = `<div class="stat-mini-grid">${tile('Flesch-Wert (Amstad)', fre.toFixed(1).replace('.', ','))}${tile('Ø Wörter pro Satz', asl.toFixed(1).replace('.', ','))}${tile('Ø Silben pro Wort', asw.toFixed(2).replace('.', ','))}${tile('Verständlichkeit', level)}</div>`;
    }
    const freq = new Map();
    words.forEach(w => { const k = w.toLowerCase(); if (k.length < 3 || /^\d+$/.test(k) || STOPWORDS.has(k)) return; freq.set(k, (freq.get(k) || 0) + 1); });
    const top = Array.from(freq.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'de')).slice(0, 12);
    $('#textFreq').innerHTML = top.length ? top.map(([w, c]) => `<span>${esc(w)}<b>${c}</b></span>`).join('') : '<p class="hint" style="margin:0">Noch keine aussagekräftigen Wörter – Füllwörter und kurze Wörter werden ausgeblendet.</p>';
  }
  $('#textInput').addEventListener('input', HS.debounce(runText, 180));
  $('#textClear').addEventListener('click', () => { $('#textInput').value = ''; runText(); $('#textInput').focus(); });

  /* ================================================================== *
   * SYSTEM · Einstellungen
   * ================================================================== */
  function syncSettingsUI() {
    const s = HS.settings();
    $$('#setTheme [data-theme-set]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.themeSet === s.theme)));
    $$('#setAccent [data-accent-set]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.accentSet === s.accent)));
    $$('#setMotion [data-motion-set]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.motionSet === s.motion)));
    const snd = $('#setSound'); if (snd) snd.checked = !!s.sound;
  }
  $('#setTheme').addEventListener('click', e => {
    const b = e.target.closest('[data-theme-set]'); if (!b) return;
    HS.setTheme(b.dataset.themeSet); syncSettingsUI();
  });
  $('#setAccent').addEventListener('click', e => {
    const b = e.target.closest('[data-accent-set]'); if (!b) return;
    HS.saveSettings({ accent: b.dataset.accentSet }); syncSettingsUI();
  });
  $('#setMotion').addEventListener('click', e => {
    const b = e.target.closest('[data-motion-set]'); if (!b) return;
    HS.saveSettings({ motion: b.dataset.motionSet }); syncSettingsUI();
    toast(b.dataset.motionSet === 'reduced' ? 'Bewegung reduziert.' : 'Bewegung folgt dem System.', { timeout: 1600 });
  });
  $('#setSound').addEventListener('change', e => {
    HS.saveSettings({ sound: e.target.checked }); syncSettingsUI();
    if (e.target.checked) HS.chime();
  });
  document.addEventListener('hs:settings', syncSettingsUI);

  /* ================================================================== *
   * SYSTEM · Backup & Import
   * ================================================================== */
  function hsKeys() {
    const keys = [];
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('hs:')) keys.push(k); } } catch {}
    return keys;
  }
  function storageBytes() {
    let bytes = 0;
    hsKeys().forEach(k => { try { bytes += (k.length + (localStorage.getItem(k) || '').length) * 2; } catch {} });
    return bytes;
  }
  function fmtBytes(b) {
    if (!Number.isFinite(b)) return '–';
    if (b < 1024) return `${Math.round(b)} B`;
    if (b < 1048576) return `${(b / 1024).toFixed(1).replace('.', ',')} KB`;
    return `${(b / 1048576).toFixed(2).replace('.', ',')} MB`;
  }
  function refreshStorageUsage() { const el = $('#storageUsage'); if (el) el.textContent = `${fmtBytes(storageBytes())} belegt`; }

  const KNOWN_KEYS = new Set(Object.values(K));
  function mergeById(existing, incoming, keyFn) {
    const out = Array.isArray(existing) ? existing.slice() : [];
    const seen = new Set(out.map(x => x && (keyFn ? keyFn(x) : x.id)).filter(Boolean));
    (Array.isArray(incoming) ? incoming : []).forEach(x => {
      if (!x || typeof x !== 'object') return;
      const item = { ...x }; if (!item.id) item.id = uid();
      const k = keyFn ? keyFn(item) : item.id;
      if (seen.has(k)) return; seen.add(k); out.push(item);
    });
    return out;
  }
  function mergeHabits(existing, incoming) {
    const base = existing && typeof existing === 'object'
      ? { items: Array.isArray(existing.items) ? existing.items.slice() : [], log: existing.log && typeof existing.log === 'object' ? { ...existing.log } : {} }
      : { items: [], log: {} };
    const inc = incoming && typeof incoming === 'object' ? incoming : {};
    const idMap = new Map();
    (Array.isArray(inc.items) ? inc.items : []).forEach(it => {
      if (!it || typeof it.name !== 'string' || !it.name.trim()) return;
      const hit = base.items.find(b => b.id === it.id) || base.items.find(b => b.name === it.name.trim());
      if (hit) { if (it.id) idMap.set(it.id, hit.id); return; }
      const newId = it.id && !base.items.some(b => b.id === it.id) ? it.id : uid();
      if (it.id) idMap.set(it.id, newId);
      base.items.push({ id: newId, name: it.name.trim().slice(0, 60) });
    });
    const validIds = new Set(base.items.map(i => i.id));
    Object.entries(inc.log && typeof inc.log === 'object' ? inc.log : {}).forEach(([date, ids]) => {
      if (!Array.isArray(ids)) return;
      const cur = new Set(Array.isArray(base.log[date]) ? base.log[date] : []);
      ids.forEach(id => { const mapped = idMap.get(id) || id; if (validIds.has(mapped)) cur.add(mapped); });
      if (cur.size) base.log[date] = Array.from(cur);
    });
    return base;
  }
  function mergeValue(key, existing, incoming) {
    if ([K.tasks, K.deck, K.countdowns, K.clocks].includes(key)) return mergeById(existing, incoming);
    if (key === K.focusLog) return mergeById(existing, incoming, x => `${x.at}|${x.minutes}`);
    if (key === K.calcHistory) return mergeById(existing, incoming, x => `${x.expr}|${x.value}`);
    if (key === K.habits) return mergeHabits(existing, incoming);
    if (key === K.notes) return (typeof incoming === 'string' && incoming) ? incoming : (typeof existing === 'string' ? existing : '');
    if (existing && incoming && typeof existing === 'object' && typeof incoming === 'object' && !Array.isArray(existing) && !Array.isArray(incoming)) return { ...existing, ...incoming };
    return incoming !== undefined ? incoming : existing;
  }
  function exportBackup() {
    const data = {};
    hsKeys().forEach(k => {
      const raw = localStorage.getItem(k);
      try { data[k] = JSON.parse(raw); } catch { data[k] = raw; }
    });
    const payload = { app: 'h4nn3sul', version: 1, exportedAt: new Date().toISOString(), keys: Object.keys(data), data };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `h4nn3sul-backup-${HS.todayKey()}.json`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    const status = $('#backupStatus'); status.style.color = 'var(--success)';
    status.textContent = `Backup mit ${Object.keys(data).length} Einträgen heruntergeladen (${fmtBytes(blob.size)}).`;
    toast('Backup heruntergeladen.', { type: 'success', timeout: 2200 });
  }
  $('#exportData').addEventListener('click', exportBackup);
  $('#importFile').addEventListener('change', async e => {
    const file = e.target.files && e.target.files[0]; if (!file) return;
    const status = $('#backupStatus');
    const fail = msg => { status.style.color = 'var(--danger)'; status.textContent = 'Import fehlgeschlagen: ' + msg; toast('Import fehlgeschlagen.', { type: 'error' }); e.target.value = ''; };
    try {
      if (file.size > 2 * 1024 * 1024) return fail('Die Datei ist zu groß (maximal 2 MB).');
      let parsed;
      try { parsed = JSON.parse(await file.text()); } catch { return fail('Die Datei ist kein gültiges JSON.'); }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fail('Unerwartetes Dateiformat.');
      const data = (parsed.data && typeof parsed.data === 'object' && !Array.isArray(parsed.data)) ? parsed.data : parsed;
      const keys = Object.keys(data).filter(k => KNOWN_KEYS.has(k));
      if (!keys.length) return fail('Keine bekannten hs:*-Daten in der Datei gefunden.');
      const mode = $('#importMode').value;
      if (mode === 'replace') {
        const ok = await HS.confirm({ title: 'Alle Daten ersetzen?', message: `Der Import ersetzt alle aktuell auf diesem Gerät gespeicherten Daten (${hsKeys().length} Einträge) durch ${keys.length} Einträge aus der Datei.`, confirmLabel: 'Ersetzen', danger: true });
        if (!ok) { e.target.value = ''; return; }
        hsKeys().forEach(k => localStorage.removeItem(k));
        keys.forEach(k => localStorage.setItem(k, JSON.stringify(data[k])));
      } else {
        keys.forEach(k => {
          const existing = store.get(k, undefined);
          const merged = existing === undefined ? data[k] : mergeValue(k, existing, data[k]);
          localStorage.setItem(k, JSON.stringify(merged));
        });
      }
      const valid = keys.length;
      status.style.color = 'var(--success)';
      status.textContent = `Import erfolgreich: ${valid} Einträge ${mode === 'replace' ? 'ersetzt' : 'zusammengeführt'}. Seite wird neu geladen …`;
      toast('Import erfolgreich – Seite wird neu geladen.', { type: 'success', timeout: 1800 });
      setTimeout(() => location.reload(), 950);
    } catch (err) { fail((err && err.message) || 'Unbekannter Fehler.'); }
  });
  $('#resetAll').addEventListener('click', async () => {
    const ok = await HS.confirm({ title: 'Wirklich alles zurücksetzen?', message: 'Alle lokal gespeicherten Daten (Aufgaben, Notizen, Lernkarten, Gewohnheiten, Einstellungen …) werden gelöscht. Das lässt sich nicht rückgängig machen.', confirmLabel: 'Alles löschen', danger: true });
    if (!ok) return;
    try {
      const del = [];
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && (k.startsWith('hs:') || k.startsWith('h4nn3sul.'))) del.push(k); }
      del.forEach(k => localStorage.removeItem(k));
    } catch {}
    if ('caches' in window) { try { const names = await caches.keys(); await Promise.all(names.map(n => caches.delete(n))); } catch {} }
    toast('Alle Daten gelöscht – Seite wird neu geladen.', { timeout: 1800 });
    setTimeout(() => location.reload(), 850);
  });

  /* ================================================================== *
   * SYSTEM · Sprache (Web Speech API)
   * ================================================================== */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recognition = null, listening = false;

  function setVoiceListeningUI(on) {
    $('#voiceOrb').classList.toggle('is-listening', on);
    const btn = $('#voiceListen');
    btn.innerHTML = icon(on ? 'mute' : 'mic') + `<span id="voiceListenText">${on ? 'Stoppen' : 'Zuhören'}</span>`;
    btn.setAttribute('aria-pressed', String(on));
  }
  function syncVoiceSupport() {
    const badge = $('#voiceSupport');
    if (!badge) return;
    if (SR) { badge.textContent = 'verfügbar'; badge.classList.add('badge--accent'); }
    else { badge.textContent = 'nicht verfügbar'; badge.classList.remove('badge--accent'); }
    const listenBtn = $('#voiceListen');
    if (!SR) { listenBtn.disabled = true; listenBtn.title = 'Spracherkennung wird von diesem Browser nicht unterstützt (z. B. Firefox).'; }
    const speakBtn = $('#voiceSpeak'); if (!('speechSynthesis' in window)) speakBtn.disabled = true;
  }
  function handleVoiceCommand(text) {
    const status = $('#voiceStatus');
    const done = msg => { status.textContent = msg; toast(msg, { type: 'success', timeout: 2600 }); return true; };
    const low = text.toLowerCase();
    let m;
    if ((m = text.match(/^(?:neue\s+)?aufgabe\s+(.+)$/i))) {
      const taskText = m[1].trim().slice(0, 160);
      const list = loadTasks(); list.push({ id: uid(), text: taskText, done: false, priority: 'normal', due: '', createdAt: Date.now() });
      saveTasks(list); renderTasks(); activateTab('aufgaben');
      return done('Aufgabe angelegt: ' + taskText.slice(0, 48));
    }
    if (/^notiz\s+/i.test(text)) {
      const add = text.replace(/^notiz\s+/i, '').trim();
      if (!add) { status.textContent = 'Was soll ich der Notiz hinzufügen?'; return false; }
      const next = (notesValue().replace(/\s+$/, '') + (notesValue().trim() ? '\n' : '') + add);
      notesArea.value = next; store.set(K.notes, next); updateNotesStats();
      if (notesPreviewOn) notesPreview.innerHTML = mdToHtml(next);
      $('#notesStatus').textContent = 'Gespeichert'; activateTab('notizen');
      return done('Notiz ergänzt.');
    }
    if ((m = text.match(/^wetter\s+(?:in|für)\s+(.+)$/i))) {
      const q = m[1].trim(); status.textContent = `Suche Wetter für ${q} …`; activateTab('alltag');
      HS.weather.searchCity(q).then(results => {
        if (results && results.length) { applyPlace(results[0]); status.textContent = `Wetter für ${results[0].shortName || results[0].name} wird geladen.`; }
        else status.textContent = 'Kein Ort gefunden.';
      }).catch(err => { status.textContent = (err && err.message) || 'Ortssuche fehlgeschlagen.'; });
      return true;
    }
    if (/timer|fokus/.test(low)) {
      if (/zurücksetzen|reset|neu starten/.test(low)) { HS.timer.reset(); return done('Timer zurückgesetzt.'); }
      if (/pause|pausier|stopp/.test(low)) { HS.timer.pause(); return done('Timer pausiert.'); }
      if (/start|starte|los/.test(low)) { HS.timer.start(); activateTab('fokus'); return done('Timer läuft.'); }
      if (/^(timer|fokus)$/.test(low.trim())) { activateTab('fokus'); status.textContent = 'Fokus-Bereich geöffnet.'; return true; }
    }
    if ((m = text.match(/^(?:öffne|gehe\s+zu)\s+(.+)$/i))) {
      const target = m[1].toLowerCase();
      const pages = [[/mathe/, 'math.html'], [/märkte|maerkte|markt/, 'markets.html'], [/nachrichten|news/, 'news.html'], [/chemie/, 'chemistry.html'], [/start|home|haus/, 'index.html'], [/tools|werkzeuge|ops/, 'ops.html']];
      const hit = pages.find(([re]) => re.test(target));
      if (hit) { status.textContent = 'Seite wird geöffnet …'; location.href = hit[1]; return true; }
    }
    if (/umdrehen|karte\s+drehen|^flip$/.test(low.trim())) { activateTab('lernen'); flipCard(); return done('Karte umgedreht.'); }
    if (/karte\s+(?:ist\s+)?gewusst|^gewusst$/.test(low.trim())) { activateTab('lernen'); markKnown(); return done('Karte als gewusst markiert.'); }
    if (/karte\s+nochmal|^nochmal$/.test(low.trim())) { activateTab('lernen'); markAgain(); return done('Karte kommt später wieder.'); }
    if (/karte\s+mischen|^mischen$/.test(low.trim())) { activateTab('lernen'); shuffleQueue(); return done('Karten gemischt.'); }
    if ((m = low.match(/design\s+(dunkel|hell)|(dunkelmodus|hellmodus)/))) {
      const dark = /dunkel/.test(m[0]); HS.setTheme(dark ? 'dark' : 'light'); syncSettingsUI();
      return done(dark ? 'Dunkles Design aktiviert.' : 'Helles Design aktiviert.');
    }
    if (/design\s+wechseln|theme\s+wechseln/.test(low)) { HS.toggleTheme(); syncSettingsUI(); return done('Design gewechselt.'); }
    status.textContent = `Befehl nicht erkannt: „${text.slice(0, 60)}“`;
    return false;
  }
  $('#voiceListen').addEventListener('click', () => {
    if (!SR) { toast('Spracherkennung wird von diesem Browser nicht unterstützt.', { type: 'error' }); return; }
    if (listening && recognition) { try { recognition.stop(); } catch {} return; }
    try {
      recognition = new SR();
      recognition.lang = 'de-DE'; recognition.interimResults = true; recognition.continuous = false; recognition.maxAlternatives = 1;
      let handled = false;
      recognition.onstart = () => { listening = true; setVoiceListeningUI(true); $('#voiceStatus').textContent = 'Ich höre zu …'; $('#voiceHeard').textContent = '…'; };
      recognition.onresult = ev => {
        let interim = '', final = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const r = ev.results[i]; const t = r[0].transcript;
          if (r.isFinal) final += t; else interim += t;
        }
        const shown = (final || interim).trim();
        if (shown) $('#voiceHeard').textContent = `„${shown}“`;
        if (final.trim() && !handled) { handled = true; handleVoiceCommand(final.trim()); }
      };
      recognition.onerror = ev => {
        const map = { 'no-speech': 'Nichts gehört – bitte noch einmal sprechen.', 'not-allowed': 'Mikrofonzugriff wurde abgelehnt. Erlaube den Zugriff in den Browser-Einstellungen.', 'service-not-allowed': 'Spracherkennungsdienst nicht erlaubt.', 'audio-capture': 'Kein Mikrofon gefunden.', 'network': 'Netzwerkfehler bei der Spracherkennung.', 'aborted': 'Erkennung abgebrochen.' };
        const msg = map[ev.error] || ('Fehler: ' + ev.error);
        $('#voiceStatus').textContent = msg;
        if (ev.error !== 'aborted' && ev.error !== 'no-speech') toast(msg, { type: 'error', timeout: 4200 });
      };
      recognition.onend = () => {
        listening = false; recognition = null; setVoiceListeningUI(false);
        if ($('#voiceStatus').textContent === 'Ich höre zu …') $('#voiceStatus').textContent = 'Bereit.';
      };
      recognition.start();
    } catch { listening = false; recognition = null; setVoiceListeningUI(false); toast('Spracherkennung konnte nicht gestartet werden.', { type: 'error' }); }
  });
  $('#voiceSpeak').addEventListener('click', () => {
    if (!('speechSynthesis' in window)) { toast('Sprachausgabe wird von diesem Browser nicht unterstützt.', { type: 'error' }); return; }
    if (speechSynthesis.speaking) { speechSynthesis.cancel(); $('#voiceStatus').textContent = 'Vorlesen gestoppt.'; return; }
    const now = new Date(), h = now.getHours();
    const greet = h < 5 ? 'Gute Nacht' : h < 11 ? 'Guten Morgen' : h < 18 ? 'Guten Tag' : 'Guten Abend';
    const open = loadTasks().filter(t => !t.done);
    const overdue = open.filter(t => { const d = HS.dueInfo(t.due); return d && d.overdue; }).length;
    const min = HS.timer.todayMinutes();
    const text = `${greet}, Hannes. Es ist ${new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' }).format(now)} Uhr am ${HS.DE_LONG.format(now)}. Du hast ${open.length} offene ${open.length === 1 ? 'Aufgabe' : 'Aufgaben'}${overdue ? `, davon ${overdue} überfällig` : ''}. Heute sind ${min} Minuten Fokus zusammengekommen.`;
    const u = new SpeechSynthesisUtterance(text); u.lang = 'de-DE'; u.rate = 1.02;
    u.onstart = () => { $('#voiceStatus').textContent = 'Wird vorgelesen …'; };
    u.onend = () => { $('#voiceStatus').textContent = 'Vorlesen beendet.'; };
    u.onerror = () => { $('#voiceStatus').textContent = 'Vorlesen nicht möglich.'; };
    try { speechSynthesis.cancel(); speechSynthesis.speak(u); $('#voiceHeard').textContent = text; }
    catch { toast('Sprachausgabe fehlgeschlagen.', { type: 'error' }); }
  });

  /* ================================================================== *
   * SYSTEM · Diagnose
   * ================================================================== */
  let diagCache = '';
  function detectBrowser(ua) {
    let m;
    if ((m = ua.match(/Edg\/([\d.]+)/))) return `Edge ${m[1].split('.')[0]}`;
    if ((m = ua.match(/OPR\/([\d.]+)/))) return `Opera ${m[1].split('.')[0]}`;
    if ((m = ua.match(/Firefox\/([\d.]+)/))) return `Firefox ${m[1].split('.')[0]}`;
    if ((m = ua.match(/Chrome\/([\d.]+)/))) return `Chrome ${m[1].split('.')[0]}`;
    if ((m = ua.match(/Version\/([\d.]+).*Safari/))) return `Safari ${m[1].split('.')[0]}`;
    return 'Unbekannt';
  }
  async function batteryInfo() {
    if (typeof navigator.getBattery !== 'function') return 'nicht verfügbar';
    try { const b = await navigator.getBattery(); return `${Math.round(b.level * 100)} %${b.charging ? ' · lädt' : ''}`; } catch { return 'nicht verfügbar'; }
  }
  async function swInfo() {
    if (!('serviceWorker' in navigator)) return 'nicht unterstützt';
    if (location.protocol === 'file:') return 'nicht verfügbar (file://)';
    try {
      const reg = await Promise.race([navigator.serviceWorker.getRegistration(), new Promise(r => setTimeout(() => r(null), 1500))]);
      if (!reg) return 'nicht registriert';
      return reg.active ? 'aktiv' : reg.installing ? 'wird installiert' : 'registriert';
    } catch { return 'nicht verfügbar'; }
  }
  async function quotaText() {
    try {
      if (navigator.storage && navigator.storage.estimate) {
        const est = await Promise.race([navigator.storage.estimate(), new Promise(r => setTimeout(() => r(null), 1500))]);
        if (est && est.quota) return `${fmtBytes(est.usage || 0)} / ${fmtBytes(est.quota)}`;
      }
    } catch {}
    return 'nicht verfügbar';
  }
  async function runDiag() {
    const grid = $('#diagGrid'), note = $('#diagNote');
    if (!grid) return;
    note.textContent = 'Werte werden ermittelt …';
    const ua = navigator.userAgent || '';
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    const tz = (Intl.DateTimeFormat().resolvedOptions && Intl.DateTimeFormat().resolvedOptions().timeZone) || 'unbekannt';
    const offsetMin = -new Date().getTimezoneOffset();
    const offStr = `UTC${offsetMin >= 0 ? '+' : '−'}${String(Math.floor(Math.abs(offsetMin) / 60)).padStart(2, '0')}:${String(Math.abs(offsetMin) % 60).padStart(2, '0')}`;
    const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'unbekannt';
    const [battery, sw, quota] = await Promise.all([batteryInfo(), swInfo(), quotaText()]);
    refreshStorageUsage();
    const rows = [
      ['Verbindung', `${navigator.onLine ? 'online' : 'offline'}${conn ? ` · ${conn.effectiveType || '?'}${conn.downlink ? ` · ${conn.downlink} Mbit/s` : ''}${conn.rtt ? ` · ${conn.rtt} ms RTT` : ''}` : ''}`],
      ['Akku', battery],
      ['Browser', `${detectBrowser(ua)}${navigator.userAgentData && navigator.userAgentData.mobile ? ' · mobil' : ''}`],
      ['Betriebssystem', os],
      ['CPU / Gerät', `${navigator.hardwareConcurrency || '?'} logische Kerne${navigator.deviceMemory ? ` · ${navigator.deviceMemory} GB RAM` : ''}${navigator.maxTouchPoints ? ` · Touch (${navigator.maxTouchPoints})` : ''}`],
      ['Fenster', `${window.innerWidth} × ${window.innerHeight} px · DPR ${(window.devicePixelRatio || 1).toFixed(2).replace('.', ',')}`],
      ['Zeitzone', `${tz} · ${offStr}`],
      ['Sprache', `${navigator.language || '–'}${navigator.languages && navigator.languages.length ? ` · ${navigator.languages.slice(0, 3).join(', ')}` : ''}`],
      ['Lokaler Speicher', `${fmtBytes(storageBytes())} in ${hsKeys().length} Schlüsseln`],
      ['Online-Speicher', quota],
      ['Service Worker', sw],
      ['Design', `${HS.resolvedTheme() === 'dark' ? 'Dunkel' : 'Hell'} · Akzent ${HS.settings().accent} · Bewegung ${reduced() ? 'reduziert' : 'normal'}`]
    ];
    grid.innerHTML = rows.map(([k, v]) => `<div class="sys-item"${k === 'Browser' ? ` title="${esc(ua)}"` : ''}><dt>${esc(k)}</dt><dd>${esc(String(v))}</dd></div>`).join('');
    diagCache = rows.map(([k, v]) => `${k}: ${v}`).join('\n');
    note.textContent = `Aktualisiert ${new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date())} · Werte werden nur lokal angezeigt.`;
  }
  $('#diagRefresh').addEventListener('click', () => runDiag());
  $('#copyDiag').addEventListener('click', async () => {
    if (!diagCache) await runDiag();
    const ok = await HS.copyText(diagCache);
    toast(ok ? 'Diagnose in die Zwischenablage kopiert.' : 'Kopieren nicht möglich.', { type: ok ? 'success' : 'error', timeout: 2400 });
  });

  /* ================================================================== *
   * Befehlspalette
   * ================================================================== */
  HS.registerCommands([
    { group: 'Diese Seite', label: 'Neue Aufgabe anlegen', icon: 'checkCircle', keywords: 'aufgabe todo task', run: () => { activateTab('aufgaben'); $('#taskText').focus(); $('#taskText').scrollIntoView({ block: 'center' }); } },
    { group: 'Diese Seite', label: 'Fokus-Timer öffnen', icon: 'timer', keywords: 'fokus timer pomodoro', run: () => activateTab('fokus') },
    { group: 'Diese Seite', label: 'Notizen öffnen', icon: 'note', keywords: 'notiz notes text', run: () => { activateTab('notizen'); notesArea.focus(); } },
    { group: 'Diese Seite', label: 'Lernkarten üben', icon: 'cap', keywords: 'lernen karten flashcard', run: () => { activateTab('lernen'); flashcard.focus(); } },
    { group: 'Diese Seite', label: 'Wetter & Alltag öffnen', icon: 'cloudSun', keywords: 'wetter uhren countdown gewohnheiten alltag', run: () => { activateTab('alltag'); loadWeather(); } },
    { group: 'Diese Seite', label: 'Einheiten umrechnen', icon: 'ruler', keywords: 'einheiten rechner umrechnen', run: () => activateTab('rechner') },
    { group: 'Diese Seite', label: 'Backup herunterladen', icon: 'download', keywords: 'backup export daten json', run: () => { activateTab('system'); exportBackup(); } },
    { group: 'Diese Seite', label: 'Diagnose aktualisieren', icon: 'activity', keywords: 'diagnose system status info', run: () => { activateTab('system'); runDiag(); } }
  ]);

  /* ================================================================== *
   * Tabs, Hash-Links, Querschnitt & Start
   * ================================================================== */
  tabsApi = HS.initTabs({
    tablist: $('.ops-nav'), tabs, panels,
    onChange: name => {
      activeTab = name;
      if (name === 'aufgaben') renderTasks();
      else if (name === 'fokus') { renderFocusStats(); syncNotifyUI(); }
      else if (name === 'notizen') updateNotesStats();
      else if (name === 'lernen') renderStudy();
      else if (name === 'alltag') { if (!wxBody.dataset.loaded) loadWeather(); tickClocks(); tickCountdowns(); }
      else if (name === 'rechner') { renderOpCalcHistory(); convertUnits(); runText(); }
      else if (name === 'system') { refreshStorageUsage(); runDiag(); syncSettingsUI(); syncVoiceSupport(); }
    }
  });
  const HASH_TABS = { wetter: 'alltag', uhren: 'alltag', countdown: 'alltag', gewohnheiten: 'alltag', fokus: 'fokus', notizen: 'notizen', lernen: 'lernen', rechner: 'rechner', system: 'system', aufgaben: 'aufgaben' };
  function handleOpsHash() {
    const h = (location.hash || '').slice(1); if (!h) return;
    const tabName = tabs.some(t => t.dataset.tab === h) ? h : HASH_TABS[h];
    if (!tabName) return;
    activateTab(tabName);
    if (h !== tabName) {
      const target = document.getElementById(h);
      if (target) requestAnimationFrame(() => target.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' }));
    }
  }
  handleOpsHash();
  window.addEventListener('hashchange', handleOpsHash);

  document.addEventListener('hs:storage', e => {
    const key = e.detail && e.detail.key;
    if (key === K.tasks) renderTasks();
    else if (key === K.notes) { if (document.activeElement !== notesArea) { notesArea.value = notesValue(); updateNotesStats(); if (notesPreviewOn) notesPreview.innerHTML = mdToHtml(notesArea.value); } }
    else if (key === K.deck) reloadDeckFromStore();
    else if (key === K.habits) { habits = loadHabits(); renderHabits(); }
    else if (key === K.countdowns) { countdowns = loadCountdowns(); renderCountdowns(); }
    else if (key === K.clocks) { clocks = loadClocks(); renderClocks(); }
    else if (key === K.calcHistory) renderOpCalcHistory();
    else if (key === K.focusLog) renderFocusStats();
    else if (key === K.settings) syncSettingsUI();
  });
  setInterval(() => { if (!document.hidden) { tickClocks(); tickCountdowns(); } }, 1000);

  // boot
  syncSettingsUI(); syncNotifyUI(); syncVoiceSupport(); refreshStorageUsage();
  renderTasks(); renderFocusStats(); renderClocks(); renderCountdowns(); renderHabits();
  renderOpCalcHistory(); fillUnitSelects($('#unitCat').value); runText();

})();
