/* Luna · localStorage persistence. All data stays on-device. */

const Store = (() => {
  const ENTRIES_KEY = 'luna.entries.v1';
  const SETTINGS_KEY = 'luna.settings.v1';

  const DEFAULT_SETTINGS = { threshold: 25, cycleStart: null };

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function write(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  /** Entries sorted oldest → newest. Each: {id, date:'YYYY-MM-DD', time:'HH:MM', lh, note} */
  function getEntries() {
    const list = read(ENTRIES_KEY, []);
    return list.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  }

  function addEntry(entry) {
    const list = read(ENTRIES_KEY, []);
    list.push({ id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()), ...entry });
    write(ENTRIES_KEY, list);
  }

  function deleteEntry(id) {
    write(ENTRIES_KEY, read(ENTRIES_KEY, []).filter(e => e.id !== id));
  }

  function getSettings() {
    return { ...DEFAULT_SETTINGS, ...read(SETTINGS_KEY, {}) };
  }

  function saveSettings(patch) {
    write(SETTINGS_KEY, { ...getSettings(), ...patch });
  }

  function exportAll() {
    return JSON.stringify({
      app: 'luna',
      version: 1,
      exported: new Date().toISOString(),
      settings: getSettings(),
      entries: getEntries(),
    }, null, 2);
  }

  /** Returns number of entries imported, or throws on malformed input. */
  function importAll(json) {
    const data = JSON.parse(json);
    if (data.app !== 'luna' || !Array.isArray(data.entries)) {
      throw new Error('Not a Luna backup file');
    }
    const existing = read(ENTRIES_KEY, []);
    const seen = new Set(existing.map(e => e.id));
    let added = 0;
    for (const e of data.entries) {
      if (!e || typeof e.date !== 'string' || typeof e.lh !== 'number') continue;
      if (e.id && seen.has(e.id)) continue;
      existing.push({
        id: e.id || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random())),
        date: e.date,
        time: typeof e.time === 'string' ? e.time : '12:00',
        lh: e.lh,
        note: typeof e.note === 'string' ? e.note : '',
      });
      added++;
    }
    write(ENTRIES_KEY, existing);
    if (data.settings && typeof data.settings === 'object') {
      saveSettings({
        threshold: Number(data.settings.threshold) || DEFAULT_SETTINGS.threshold,
        cycleStart: typeof data.settings.cycleStart === 'string' ? data.settings.cycleStart : null,
      });
    }
    return added;
  }

  function clearAll() {
    localStorage.removeItem(ENTRIES_KEY);
    localStorage.removeItem(SETTINGS_KEY);
  }

  return { getEntries, addEntry, deleteEntry, getSettings, saveSettings, exportAll, importAll, clearAll };
})();
