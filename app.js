/* Luna · app shell: views, logging, history, settings. */

(() => {
  const $ = (sel) => document.querySelector(sel);
  const DAY = 86400000;

  const state = {
    view: 'today',
    range: 'cycle',
  };

  /* ————— helpers ————— */

  const pad = (n) => String(n).padStart(2, '0');
  const toDateInput = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const toTimeInput = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const parseLocal = (dateStr, timeStr) => new Date(`${dateStr}T${timeStr || '12:00'}`);

  const fmtLong = (d) => d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  const fmtShort = (d) => d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

  function greetingWord() {
    const h = new Date().getHours();
    if (h < 5) return 'Sweet dreams';
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  }

  function flash(elm, msg) {
    elm.textContent = msg;
    clearTimeout(elm._t);
    elm._t = setTimeout(() => { elm.textContent = ''; }, 2800);
  }

  /* ————— view switching ————— */

  const views = { today: $('#view-today'), history: $('#view-history'), settings: $('#view-settings') };

  function show(view) {
    state.view = view;
    for (const [name, section] of Object.entries(views)) {
      const active = name === view;
      section.classList.toggle('is-active', active);
      section.hidden = !active;
    }
    document.querySelectorAll('.tab').forEach((tab) => {
      const active = tab.dataset.view === view;
      tab.classList.toggle('is-active', active);
      if (active) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });
    if (view === 'today') renderToday();
    if (view === 'history') renderHistory();
    if (view === 'settings') renderSettings();
    window.scrollTo({ top: 0 });
  }

  document.querySelectorAll('.tab').forEach((tab) =>
    tab.addEventListener('click', () => show(tab.dataset.view)));

  /* ————— today view ————— */

  function renderToday() {
    const now = new Date();
    const settings = Store.getSettings();

    $('#today-title').textContent = `${greetingWord()}, Bree`;

    let dateLine = fmtLong(now);
    if (settings.cycleStart) {
      const day = Math.floor((now - parseLocal(settings.cycleStart, '00:00')) / DAY) + 1;
      if (day > 0 && day < 60) dateLine += ` · cycle day ${day}`;
    }
    $('#today-date').textContent = dateLine;

    // moon card
    const moon = Lunar.phase(now);
    $('#moon-stage').innerHTML = Lunar.svg(moon.fraction, 96);
    $('#moon-phase-name').textContent = moon.name;
    $('#moon-detail').textContent = `${Math.round(moon.illumination * 100)}% illuminated · lunar day ${Math.floor(moon.age) + 1}`;

    const nextFull = Lunar.nextPhaseDate(now, 0.5);
    const nextNew = Lunar.nextPhaseDate(now, 0);
    const daysTo = (d) => Math.max(1, Math.round((d - now) / DAY));
    $('#moon-next').textContent = nextFull < nextNew
      ? `Full moon in ${daysTo(nextFull)} day${daysTo(nextFull) === 1 ? '' : 's'} 🌕`
      : `New moon in ${daysTo(nextNew)} day${daysTo(nextNew) === 1 ? '' : 's'} 🌑`;

    renderStatus();
  }

  function renderStatus() {
    const entries = Store.getEntries();
    const { threshold } = Store.getSettings();
    const msg = $('#status-msg');
    const sub = $('#status-sub');

    if (!entries.length) {
      msg.textContent = 'Welcome to Luna 🌙';
      sub.textContent = 'Log your first LH test below to begin.';
      return;
    }

    const now = Date.now();
    const recent = entries.filter((e) => now - parseLocal(e.date, e.time).getTime() < 2 * DAY);
    const latest = entries[entries.length - 1];
    const prev = entries[entries.length - 2];
    const surged = recent.some((e) => e.lh >= threshold);

    if (surged) {
      msg.textContent = 'LH surge detected 🌕';
      sub.textContent = 'Ovulation is likely within the next 12–36 hours.';
    } else if (recent.length && prev && latest.lh > prev.lh && latest.lh >= threshold * 0.6) {
      msg.textContent = 'LH is rising 🌔';
      sub.textContent = 'Your surge may be approaching — keep testing.';
    } else if (recent.length) {
      msg.textContent = 'Levels are quiet 🌒';
      sub.textContent = `Latest reading: ${latest.lh} mIU/mL. Testing daily keeps the picture clear.`;
    } else {
      msg.textContent = 'It’s been a little while 🌘';
      sub.textContent = `Last entry ${fmtShort(parseLocal(latest.date, latest.time))} — log a test when you’re ready.`;
    }
  }

  // log form
  const logForm = $('#log-form');
  const lhNumber = $('#log-lh');
  const lhRange = $('#log-lh-range');

  function resetLogForm() {
    const now = new Date();
    $('#log-date').value = toDateInput(now);
    $('#log-time').value = toTimeInput(now);
    $('#log-note').value = '';
    $('#log-time-field').hidden = true;
    $('#time-toggle').setAttribute('aria-expanded', 'false');
  }

  $('#time-toggle').addEventListener('click', () => {
    const field = $('#log-time-field');
    const btn = $('#time-toggle');
    const open = field.hidden;
    field.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    if (open) $('#log-time').focus();
  });

  function syncRangeFill() {
    const pct = ((lhRange.value - lhRange.min) / (lhRange.max - lhRange.min)) * 100;
    lhRange.style.setProperty('--fill', `${pct}%`);
  }

  lhRange.addEventListener('input', () => { lhNumber.value = lhRange.value; syncRangeFill(); });
  lhNumber.addEventListener('input', () => {
    const v = Math.min(Number(lhRange.max), Math.max(0, Number(lhNumber.value) || 0));
    lhRange.value = v;
    syncRangeFill();
  });

  logForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const lh = Number(lhNumber.value);
    if (!Number.isFinite(lh) || lh < 0) return;
    Store.addEntry({
      date: $('#log-date').value,
      time: $('#log-time').value,
      lh: Math.round(lh * 10) / 10,
      note: $('#log-note').value.trim(),
    });
    flash($('#form-saved'), 'Saved under tonight’s sky ✨');
    resetLogForm();
    lhNumber.value = 10; lhRange.value = 10; syncRangeFill();
    renderStatus();
  });

  /* ————— history view ————— */

  document.querySelectorAll('.chip').forEach((chip) =>
    chip.addEventListener('click', () => {
      state.range = chip.dataset.range;
      document.querySelectorAll('.chip').forEach((c) => c.classList.toggle('is-active', c === chip));
      renderHistory();
    }));

  function currentDomain(entries) {
    const now = new Date();
    const end = new Date(now); end.setHours(23, 59, 59);
    const { cycleStart } = Store.getSettings();
    let start;
    if (state.range === 'cycle' && cycleStart) {
      start = parseLocal(cycleStart, '00:00');
      if (now - start > 60 * DAY || start > now) start = new Date(end - 30 * DAY); // stale setting — fall back
    } else if (state.range === 'cycle' || state.range === '30') {
      start = new Date(end - 30 * DAY);
    } else if (state.range === '90') {
      start = new Date(end - 90 * DAY);
    } else {
      const first = entries.length ? parseLocal(entries[0].date, '00:00') : new Date(end - 30 * DAY);
      start = new Date(Math.min(first.getTime(), end - 7 * DAY));
    }
    start.setHours(0, 0, 0, 0);
    return { start, end };
  }

  function renderHistory() {
    const all = Store.getEntries();
    const { threshold } = Store.getSettings();
    const domain = currentDomain(all);
    const inRange = all.filter((e) => {
      const t = parseLocal(e.date, e.time);
      return t >= domain.start && t <= domain.end;
    });

    LHChart.render($('#chart'), $('#chart-tooltip'), inRange, domain, threshold);
    $('#chart-note').style.display = inRange.length ? '' : 'none';
    $('#table-toggle').style.display = inRange.length ? '' : 'none';

    // table view
    const tbody = $('#table-body');
    tbody.innerHTML = '';
    for (const e of [...inRange].reverse()) {
      const d = parseLocal(e.date, e.time);
      const moon = Lunar.phase(d);
      const tr = document.createElement('tr');
      for (const cell of [fmtShort(d), e.time, String(e.lh), `${moon.emoji} ${moon.name}`]) {
        const td = document.createElement('td');
        td.textContent = cell;
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }

    // entry list
    const list = $('#entry-list');
    list.innerHTML = '';
    $('#history-empty').hidden = inRange.length > 0;
    for (const e of [...inRange].reverse()) {
      const d = parseLocal(e.date, e.time);
      const moon = Lunar.phase(d);
      const li = document.createElement('li');
      li.className = 'entry-item';

      const moonEl = document.createElement('span');
      moonEl.className = 'entry-moon';
      moonEl.innerHTML = Lunar.svg(moon.fraction, 30);
      moonEl.title = moon.name;

      const main = document.createElement('div');
      main.className = 'entry-main';
      const value = document.createElement('div');
      value.className = 'entry-value';
      value.innerHTML = `${e.lh}<small>mIU/mL</small>${e.lh >= threshold ? '<span class="entry-surge">SURGE</span>' : ''}`;
      const date = document.createElement('div');
      date.className = 'entry-date';
      date.textContent = `${fmtShort(d)} · ${e.time}`;
      main.appendChild(value);
      main.appendChild(date);
      if (e.note) {
        const note = document.createElement('div');
        note.className = 'entry-note';
        note.textContent = e.note;
        main.appendChild(note);
      }

      const del = document.createElement('button');
      del.className = 'entry-delete';
      del.setAttribute('aria-label', `Delete entry from ${fmtShort(d)}`);
      del.textContent = '×';
      del.addEventListener('click', () => {
        if (confirm('Delete this entry?')) {
          Store.deleteEntry(e.id);
          renderHistory();
        }
      });

      li.appendChild(moonEl);
      li.appendChild(main);
      li.appendChild(del);
      list.appendChild(li);
    }
  }

  $('#table-toggle').addEventListener('click', () => {
    const btn = $('#table-toggle');
    const table = $('#data-table');
    const open = table.hidden;
    table.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    btn.textContent = open ? 'Hide table' : 'View as table';
  });

  let resizeT;
  window.addEventListener('resize', () => {
    if (state.view !== 'history') return;
    clearTimeout(resizeT);
    resizeT = setTimeout(renderHistory, 150);
  });

  /* ————— settings view ————— */

  function renderSettings() {
    const s = Store.getSettings();
    $('#set-cycle-start').value = s.cycleStart || '';
    $('#set-threshold').value = s.threshold;
  }

  $('#set-cycle-start').addEventListener('change', (e) => {
    Store.saveSettings({ cycleStart: e.target.value || null });
    flash($('#settings-saved'), 'Saved ✨');
  });

  $('#set-threshold').addEventListener('change', (e) => {
    const v = Math.min(100, Math.max(5, Number(e.target.value) || 25));
    e.target.value = v;
    Store.saveSettings({ threshold: v });
    flash($('#settings-saved'), 'Saved ✨');
  });

  $('#btn-export').addEventListener('click', () => {
    const blob = new Blob([Store.exportAll()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `luna-backup-${toDateInput(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  });

  $('#btn-import').addEventListener('click', () => $('#import-file').click());

  $('#import-file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const added = Store.importAll(await file.text());
      flash($('#settings-saved'), `Imported ${added} entr${added === 1 ? 'y' : 'ies'} 🌙`);
    } catch {
      flash($('#settings-saved'), 'That file doesn’t look like a Luna backup.');
    }
    e.target.value = '';
  });

  $('#btn-clear').addEventListener('click', () => {
    if (confirm('Erase all entries and settings from this device? This cannot be undone.')) {
      Store.clearAll();
      renderSettings();
      flash($('#settings-saved'), 'All data erased.');
    }
  });

  /* ————— boot ————— */

  resetLogForm();
  syncRangeFill();
  const initialView = location.hash.slice(1);
  show(views[initialView] ? initialView : 'today');

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => { /* offline install is best-effort */ });
    });
  }
})();
