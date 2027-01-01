/* h4nn3sul · home.js — dashboard */
(() => {
  'use strict';
  const HS = window.HS;
  const { K, store, esc, icon } = HS;
  const $ = s => document.querySelector(s);
  const ringC = 2 * Math.PI * 52;

  /* ---------------- Greeting, date, clock ---------------- */
  const heroTitle = $('#hero-title');
  const heroDate = $('#hero-date-text');
  const heroClock = $('#hero-clock');
  const heroPlace = $('#hero-place');
  const clockFmt = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const clockShort = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' });
  let lastGreeting = '';
  function greetingFor(h) {
    if (h >= 5 && h < 11) return 'Guten Morgen';
    if (h >= 11 && h < 17) return 'Guten Tag';
    if (h >= 17 && h < 22) return 'Guten Abend';
    return 'Gute Nacht';
  }
  function updateTime() {
    const now = new Date();
    const g = greetingFor(now.getHours());
    if (g !== lastGreeting) {
      lastGreeting = g;
      heroTitle.innerHTML = `${g},<br><em>Hannes.</em>`;
    }
    heroDate.textContent = `${HS.DE_LONG.format(now)} · ${(HS.weather.getPlace().name || 'Landau').split(',')[0]}`;
    heroClock.textContent = clockFmt.format(now);
    heroClock.dateTime = now.toISOString();
    updateClocks(now);
  }

  /* ---------------- Weather (shared) ---------------- */
  const heroWx = $('#hero-wx');
  function renderWeather() {
    const cached = HS.weather.getCached();
    if (!cached || !cached.data) return;
    const cur = cached.data.current;
    const info = HS.weather.wxInfo(cur.weather_code, cur.is_day);
    heroWx.textContent = `${Math.round(cur.temperature_2m)}° · ${info.text}`;
    const place = cached.place ? cached.place.name.split(',')[0] : '';
    heroPlace.textContent = place ? ` · ${place}` : '';
  }
  function loadWeather() {
    HS.weather.get().then(res => { renderWeather(); if (res.stale && res.error) heroWx.textContent += ' (zuletzt aktualisiert)'; })
      .catch(() => {
        const cached = HS.weather.getCached();
        if (cached && cached.data) renderWeather();
        else heroWx.textContent = 'Wetter gerade nicht erreichbar';
      });
  }
  document.addEventListener('hs:weather', renderWeather);
  document.addEventListener('hs:settings', () => { /* no-op */ });

  /* ---------------- Focus timer (shared engine) ---------------- */
  const timerTime = $('#homeTimerTime'), timerMode = $('#homeTimerMode'), timerBar = $('#homeTimerBar');
  const timerToggle = $('#homeTimerToggle'), timerStatus = $('#homeTimerStatus'), focusToday = $('#homeFocusToday');
  const presets = Array.from(document.querySelectorAll('[data-preset]'));
  function paintTimer(snap) {
    timerTime.textContent = snap.timeText;
    timerMode.textContent = snap.mode === 'break' ? 'Pause' : 'Fokus';
    timerBar.style.strokeDashoffset = String(ringC * (1 - snap.progress));
    timerBar.style.stroke = snap.mode === 'break' ? 'var(--success)' : '';
    presets.forEach(b => {
      const mode = b.dataset.mode || 'focus';
      b.setAttribute('aria-pressed', String(Number(b.dataset.preset) === snap.minutes && mode === snap.mode));
    });
    const iconName = snap.running ? 'pause' : 'play';
    const label = snap.running ? 'Pause' : (snap.remaining === 0 ? 'Nochmal' : (snap.remaining < snap.total ? 'Weiter' : 'Start'));
    timerToggle.innerHTML = `${icon(iconName)}<span>${label}</span>`;
    if (snap.running) timerStatus.textContent = snap.mode === 'break' ? 'Pause läuft – atme durch.' : 'Fokus läuft – bleib dran.';
    else if (snap.remaining === 0) timerStatus.textContent = snap.mode === 'break' ? 'Pause vorbei – bereit für den nächsten Block.' : 'Geschafft! Gönn dir eine Pause.';
    else if (snap.remaining < snap.total) timerStatus.textContent = 'Pausiert – mach weiter, wenn du bereit bist.';
    else timerStatus.textContent = 'Bereit, wenn du es bist.';
    focusToday.textContent = `Heute: ${HS.timer.todayMinutes()} min Fokus.`;
  }
  HS.timer.subscribe(paintTimer);
  timerToggle.addEventListener('click', () => {
    const snap = HS.timer.snapshot();
    if (!snap.running && snap.remaining === 0) { HS.timer.reset(); HS.timer.start(); }
    else HS.timer.toggle();
  });
  $('#homeTimerReset').addEventListener('click', () => HS.timer.reset());
  presets.forEach(b => b.addEventListener('click', () => {
    const prev = HS.timer.snapshot();
    HS.timer.setPreset(Number(b.dataset.preset), b.dataset.mode || 'focus');
    if (prev.running) HS.timer.start();
  }));
  document.addEventListener('hs:timer-complete', () => {});
  // completion toast (engine emits via subscriber with completed flag)
  let lastCompletedAt = 0;
  HS.timer.subscribe(snap => {
    if (snap.completed) {
      const now = Date.now(); if (now - lastCompletedAt < 1500) return; lastCompletedAt = now;
      HS.toast(snap.finishedMode === 'break' ? 'Pause vorbei – weiter geht’s.' : 'Fokus-Session geschafft. Zeit für eine Pause.', { type: 'success', timeout: 5000 });
    }
  });

  /* ---------------- Ambient sound ---------------- */
  const savedSound = store.get(K.sound, { noise: 'pink', volume: 45 }) || {};
  let noiseType = ['pink', 'brown', 'rain'].includes(savedSound.noise) ? savedSound.noise : 'pink';
  let volume = Math.min(100, Math.max(0, Number(savedSound.volume) || 45));
  let playing = false, audioNodes = null, ph = 0, animId = 0;
  const soundBtn = $('#soundToggle'), soundBadge = $('#soundBadge'), waveCanvas = $('#waveCanvas');
  const volumeInput = $('#soundVolume');
  volumeInput.value = String(volume);
  document.querySelectorAll('[data-noise]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.noise === noiseType)));

  function makeNoiseBuffer(ctx, type) {
    const len = ctx.sampleRate * 4;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buffer.getChannelData(0);
    if (type === 'pink') {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
      }
    } else if (type === 'brown') {
      let last = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
    } else { // rain: bright noise with soft gusts and occasional drops
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        lp += (w - lp) * 0.35;
        const gust = 0.55 + 0.45 * Math.sin(i / ctx.sampleRate * 0.6);
        d[i] = (w - lp) * 0.22 * gust;
      }
      for (let k = 0; k < 260; k++) {
        const pos = Math.floor(Math.random() * (len - 400));
        const amp = 0.1 + Math.random() * 0.2, freq = 1200 + Math.random() * 2600;
        for (let j = 0; j < 300; j++) d[pos + j] += Math.sin(j / ctx.sampleRate * freq * 6.28) * Math.exp(-j / 45) * amp;
      }
    }
    // soften loop seams with a short fade at both ends
    const fade = Math.floor(ctx.sampleRate * 0.02);
    for (let i = 0; i < fade; i++) { d[i] *= i / fade; d[len - 1 - i] *= i / fade; }
    return buffer;
  }
  function stopSource() {
    if (audioNodes) {
      try { audioNodes.gain.gain.setTargetAtTime(0, audioNodes.ctx.currentTime, 0.1); } catch {}
      const n = audioNodes; audioNodes = null;
      setTimeout(() => { try { n.source.stop(); } catch {} try { n.lfo.stop(); } catch {} }, 400);
    }
  }
  function buildAudio() {
    const ctx = HS.getAudio(); if (!ctx) throw new Error('Audio nicht verfügbar');
    if (audioNodes) stopSource();
    const source = ctx.createBufferSource(); source.buffer = makeNoiseBuffer(ctx, noiseType); source.loop = true;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass';
    filter.frequency.value = noiseType === 'pink' ? 1800 : noiseType === 'brown' ? 900 : 9000;
    const gain = ctx.createGain(); gain.gain.value = 0;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = noiseType === 'rain' ? 0.012 : 0.008;
    lfo.connect(lfoGain); lfoGain.connect(gain.gain);
    source.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
    source.start(); lfo.start();
    audioNodes = { ctx, source, filter, gain, lfo };
    return audioNodes;
  }
  function targetGain() { return Math.pow(volume / 100, 1.6) * 0.16; }
  function setPlaying(on) {
    if (on) {
      try { const n = buildAudio(); n.gain.gain.setTargetAtTime(targetGain(), n.ctx.currentTime, 0.5); playing = true; }
      catch { HS.toast('Audio wird von diesem Browser nicht unterstützt.', { type: 'error' }); return; }
    } else {
      if (audioNodes) { try { audioNodes.gain.gain.setTargetAtTime(0, audioNodes.ctx.currentTime, 0.15); } catch {} }
      playing = false; stopSource();
    }
    soundBtn.setAttribute('aria-pressed', String(playing));
    soundBtn.setAttribute('aria-label', playing ? 'Hintergrundgeräusch pausieren' : 'Hintergrundgeräusch abspielen');
    soundBtn.innerHTML = icon(playing ? 'pause' : 'play');
    soundBadge.textContent = playing ? `an · ${noiseType === 'pink' ? 'Rosa' : noiseType === 'brown' ? 'Braun' : 'Regen'}` : 'aus';
    soundBadge.className = 'badge' + (playing ? ' badge--accent' : '');
    if (playing && !HS.prefersReduced()) startWave(); else { cancelAnimationFrame(animId); animId = 0; drawWave(0); }
  }
  soundBtn.addEventListener('click', () => setPlaying(!playing));
  document.querySelectorAll('[data-noise]').forEach(b => b.addEventListener('click', () => {
    noiseType = b.dataset.noise;
    document.querySelectorAll('[data-noise]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    store.set(K.sound, { noise: noiseType, volume });
    if (playing) { try { const n = buildAudio(); n.gain.gain.setTargetAtTime(targetGain(), n.ctx.currentTime, 0.4); } catch {} }
    soundBadge.textContent = playing ? `an · ${noiseType === 'pink' ? 'Rosa' : noiseType === 'brown' ? 'Braun' : 'Regen'}` : 'aus';
    if (!playing) drawWave(0);
  }));
  volumeInput.addEventListener('input', () => {
    volume = Number(volumeInput.value) || 0;
    store.set(K.sound, { noise: noiseType, volume });
    if (playing && audioNodes) { try { audioNodes.gain.gain.setTargetAtTime(targetGain(), audioNodes.ctx.currentTime, 0.08); } catch {} }
  });
  // Waveform canvas
  const wctx = waveCanvas.getContext('2d');
  let accent = '#bf431d';
  function readAccent() { accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || accent; }
  function drawWave(t) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = waveCanvas.clientWidth || 600, h = 144;
    if (waveCanvas.width !== Math.round(w * dpr) || waveCanvas.height !== Math.round(h * dpr)) { waveCanvas.width = Math.round(w * dpr); waveCanvas.height = Math.round(h * dpr); }
    wctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    wctx.clearRect(0, 0, w, h);
    const amp = playing ? 1 : 0.28;
    const layers = [
      { alpha: 0.95, lw: 1.8, k: 1, speed: 1.0, y: 0.5, f: 0.018 },
      { alpha: 0.45, lw: 1.3, k: 2, speed: 1.6, y: 0.54, f: 0.026 },
      { alpha: 0.22, lw: 1.1, k: 3, speed: 0.7, y: 0.46, f: 0.011 }
    ];
    layers.forEach((L, li) => {
      wctx.beginPath();
      for (let x = 0; x <= w; x += 3) {
        const env = Math.sin((x / w) * Math.PI) ** 1.4;
        const y = h * L.y + Math.sin(x * L.f * (noiseType === 'rain' ? 2.2 : noiseType === 'brown' ? 0.6 : 1) * L.k + (t * L.speed) + li * 1.7) * 22 * env * amp
          + Math.sin(x * L.f * 2.7 + t * 0.6 * L.speed + li) * 8 * env * amp;
        if (x === 0) wctx.moveTo(x, y); else wctx.lineTo(x, y);
      }
      wctx.strokeStyle = accent; wctx.globalAlpha = L.alpha; wctx.lineWidth = L.lw; wctx.lineJoin = 'round'; wctx.lineCap = 'round';
      wctx.stroke();
    });
    wctx.globalAlpha = 1;
  }
  function waveLoop(ts) { ph = ts / 1000; drawWave(ph); if (playing && !HS.prefersReduced()) animId = requestAnimationFrame(waveLoop); }
  function startWave() { if (!animId) animId = requestAnimationFrame(waveLoop); }
  window.addEventListener('resize', HS.debounce(() => drawWave(ph), 150));
  document.addEventListener('hs:settings', () => { readAccent(); drawWave(ph); });
  readAccent(); drawWave(0);

  /* ---------------- Tasks (shared store) ---------------- */
  const taskListEl = $('#homeTaskList'), taskInput = $('#homeTaskInput');
  function readTasks() { const t = store.get(K.tasks, []); return Array.isArray(t) ? t.filter(x => x && typeof x.text === 'string') : []; }
  function saveTasks(t) { if (!store.set(K.tasks, t)) HS.toast('Aufgaben konnten nicht gespeichert werden (Speicher voll?).', { type: 'error', timeout: 5000 }); }
  function renderTasks() {
    const tasks = readTasks();
    const order = { high: 0, normal: 1, low: 2 };
    const open = tasks.filter(t => !t.done).sort((a, b) => (order[a.priority] ?? 1) - (order[b.priority] ?? 1) || String(a.due || '9999').localeCompare(String(b.due || '9999')) || (b.createdAt || 0) - (a.createdAt || 0));
    taskListEl.innerHTML = '';
    if (!tasks.length) {
      taskListEl.innerHTML = `<li class="state state--compact" style="border:0;padding:.6rem 0;align-items:flex-start">${icon('checkCircle')}<span>Noch nichts geplant. Schreib oben deine erste Aufgabe.</span></li>`;
      return;
    }
    if (!open.length) {
      taskListEl.innerHTML = `<li class="state state--compact" style="border:0;padding:.6rem 0;align-items:flex-start">${icon('checkCircle')}<span>Alles erledigt. Sieh dir gern deine abgeschlossenen Aufgaben in den Tools an.</span></li>`;
      return;
    }
    open.slice(0, 4).forEach(t => {
      const li = document.createElement('li'); li.className = 'mini-task';
      const cb = document.createElement('input'); cb.type = 'checkbox'; cb.id = 'ht-' + t.id;
      cb.addEventListener('change', () => {
        const all = readTasks(); const item = all.find(x => x.id === t.id); if (!item) return;
        item.done = cb.checked; item.completedAt = Date.now(); saveTasks(all); renderTasks();
        if (cb.checked) HS.toast('Erledigt: ' + item.text, { type: 'success', timeout: 3200, action: { label: 'Rückgängig', onClick: () => { const a = readTasks(); const it = a.find(x => x.id === t.id); if (it) { it.done = false; delete it.completedAt; saveTasks(a); renderTasks(); } } } });
      });
      const label = document.createElement('label'); label.className = 'mini-task__label'; label.htmlFor = cb.id; label.textContent = t.text;
      const due = HS.dueInfo(t.due);
      li.append(cb, label);
      if (due) { const s = document.createElement('span'); s.className = 'due ' + due.cls; s.textContent = due.text; li.append(s); }
      taskListEl.append(li);
    });
    if (open.length > 4) {
      const li = document.createElement('li'); li.className = 'mini-task';
      const a = document.createElement('a'); a.href = 'ops.html#aufgaben'; a.className = 'link'; a.textContent = `+ ${open.length - 4} weitere offene Aufgaben`;
      li.append(a); taskListEl.append(li);
    }
  }
  $('#homeTaskForm').addEventListener('submit', e => {
    e.preventDefault(); const text = taskInput.value.trim(); if (!text) { taskInput.focus(); return; }
    const tasks = readTasks();
    tasks.push({ id: store.uid(), text: text.slice(0, 160), done: false, priority: 'normal', due: '', createdAt: Date.now() });
    saveTasks(tasks); taskInput.value = ''; renderTasks();
  });
  document.addEventListener('hs:storage', e => { if (e.detail.key === K.tasks) renderTasks(); if (e.detail.key === K.notes) syncNoteFromStore(); if (e.detail.key === K.clocks) renderClocks(); });

  /* ---------------- Note ---------------- */
  const noteArea = $('#homeNote'), noteStatus = $('#homeNoteStatus'), noteCount = $('#homeNoteCount');
  function readNote() { const n = store.get(K.notes, ''); return typeof n === 'string' ? n : ''; }
  function paintNoteMeta(text) { noteCount.textContent = `${new Intl.NumberFormat('de-DE').format(text.length)} Zeichen`; }
  function syncNoteFromStore() { if (document.activeElement !== noteArea) { noteArea.value = readNote(); paintNoteMeta(noteArea.value); } }
  noteArea.value = readNote(); paintNoteMeta(noteArea.value);
  const saveNote = HS.debounce(() => {
    const ok = store.set(K.notes, noteArea.value);
    if (ok) { noteStatus.textContent = `Gespeichert · ${clockShort.format(new Date())}`; noteStatus.style.color = ''; }
    else { noteStatus.textContent = 'Speichern fehlgeschlagen (Browser-Speicher voll)'; noteStatus.style.color = 'var(--danger)'; }
  }, 350);
  noteArea.addEventListener('input', () => {
    paintNoteMeta(noteArea.value); noteStatus.textContent = 'Speichert …'; saveNote();
  });

  /* ---------------- World clocks ---------------- */
  const CITY_NAMES = {
    'Europe/Berlin': 'Berlin', 'Europe/London': 'London', 'Europe/Paris': 'Paris', 'Europe/Zurich': 'Zürich', 'Europe/Vienna': 'Wien',
    'Europe/Madrid': 'Madrid', 'Europe/Rome': 'Rom', 'Europe/Moscow': 'Moskau', 'Europe/Amsterdam': 'Amsterdam', 'Europe/Lisbon': 'Lissabon',
    'Europe/Istanbul': 'Istanbul', 'America/New_York': 'New York', 'America/Chicago': 'Chicago', 'America/Denver': 'Denver',
    'America/Los_Angeles': 'Los Angeles', 'America/Sao_Paulo': 'São Paulo', 'America/Mexico_City': 'Mexiko-Stadt', 'America/Toronto': 'Toronto',
    'Asia/Tokyo': 'Tokio', 'Asia/Shanghai': 'Shanghai', 'Asia/Singapore': 'Singapur', 'Asia/Dubai': 'Dubai', 'Asia/Kolkata': 'Delhi',
    'Asia/Seoul': 'Seoul', 'Asia/Hong_Kong': 'Hongkong', 'Australia/Sydney': 'Sydney', 'Australia/Melbourne': 'Melbourne',
    'Pacific/Auckland': 'Auckland', 'Africa/Cairo': 'Kairo', 'Africa/Johannesburg': 'Johannesburg', 'Africa/Lagos': 'Lagos', 'UTC': 'UTC'
  };
  const cityName = tz => CITY_NAMES[tz] || String(tz).split('/').pop().replace(/_/g, ' ');
  function readClocks() {
    const c = store.get(K.clocks, null);
    return Array.isArray(c) && c.length ? c.filter(t => typeof t === 'string') : ['Europe/Berlin', 'Europe/London', 'America/New_York', 'Asia/Tokyo'];
  }
  function renderClocks(now = new Date()) {
    const el = $('#homeClocks'); if (!el) return;
    const zones = readClocks().slice(0, 4);
    if (!el.children.length || el.dataset.zones !== zones.join('|')) {
      el.dataset.zones = zones.join('|');
      el.innerHTML = zones.map((tz, i) => `<div class="mini-clock"><div class="mini-clock__city">${esc(cityName(tz))}</div><div class="mini-clock__time" data-clock="${i}">--:--</div><div class="mini-clock__date faint xs" data-clock-date="${i}"></div></div>`).join('');
    }
    zones.forEach((tz, i) => {
      try {
        const t = el.querySelector(`[data-clock="${i}"]`), d = el.querySelector(`[data-clock-date="${i}"]`);
        if (t) t.textContent = new Intl.DateTimeFormat('de-DE', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(now);
        if (d) d.textContent = new Intl.DateTimeFormat('de-DE', { timeZone: tz, weekday: 'short', hour: '2-digit', minute: '2-digit' }).format(now);
      } catch {}
    });
  }
  const updateClocks = renderClocks;
  renderClocks();

  /* ---------------- Quick actions & palette commands ---------------- */
  document.querySelector('[data-quick="task"]').addEventListener('click', () => { taskInput.focus(); taskInput.scrollIntoView({ block: 'center', behavior: HS.prefersReduced() ? 'auto' : 'smooth' }); });
  document.querySelector('[data-quick="focus"]').addEventListener('click', () => {
    const snap = HS.timer.snapshot();
    if (!snap.running) { if (snap.remaining === 0) HS.timer.reset(); HS.timer.start(); }
    HS.toast('Fokus-Timer läuft.', { type: 'success', timeout: 2200 });
  });
  HS.registerCommands([
    { group: 'Diese Seite', label: 'Neue Aufgabe auf der Startseite', icon: 'plus', keywords: 'aufgabe task hinzufügen home', hint: 'Fokus ins Eingabefeld', run: () => { taskInput.focus(); taskInput.scrollIntoView({ block: 'center' }); } },
    { group: 'Diese Seite', label: 'Notiz auf der Startseite schreiben', icon: 'note', keywords: 'notiz note schreiben home', hint: 'Fokus in den Notizblock', run: () => { noteArea.focus(); noteArea.scrollIntoView({ block: 'center' }); } },
    { group: 'Diese Seite', label: 'Wetter aktualisieren', icon: 'refresh', keywords: 'wetter weather aktualisieren', hint: 'Open-Meteo neu laden', run: () => { HS.toast('Wetter wird aktualisiert …', { timeout: 1800 }); HS.weather.get({ force: true }).then(renderWeather).catch(() => HS.toast('Wetter konnte nicht geladen werden.', { type: 'error' })); } },
    { group: 'Diese Seite', label: 'Zur Werkzeugliste springen', icon: 'grid', keywords: 'werkzeuge module tools', run: () => document.getElementById('modules-title').scrollIntoView({ block: 'start' }) }
  ]);

  /* ---------------- Init ---------------- */
  updateTime();
  setInterval(updateTime, 1000);
  renderTasks();
  loadWeather();
  setInterval(() => { HS.weather.get().then(renderWeather).catch(() => {}); }, 15 * 60 * 1000);
})();
