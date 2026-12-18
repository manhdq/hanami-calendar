// Tiny JSON-file store kept in the app's userData folder
// (~/.config/sakura-calendar/ on Linux).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DEFAULT_SETTINGS = {
  position: 'top-right', // top-left | top-right | bottom-left | bottom-right | custom
  customBounds: null, // {x, y} when position === 'custom'
  collapsed: false, // compact mode: clock + next event only
  pinned: true, // calendar stays above other windows
  calendarScale: 1, // size of the calendar widget (0.7 – 1.5)
  botScale: 1, // size of the chat bot
  botOpen: false, // chat panel expanded
  botVisible: true, // show the bot bubble at all
  whipMode: false, // "Vụt roi": the cursor over the bot is a whip
  botAnchor: null, // {x, y} bottom-left corner after the user dragged the bot
  petals: true, // falling sakura petals animation
  visible: true,
  notified: {}, // reminder keys already shown -> timestamp
};

class Store {
  constructor(dir) {
    this.dir = dir;
    fs.mkdirSync(dir, { recursive: true });
    this.eventsFile = path.join(dir, 'events.json');
    this.settingsFile = path.join(dir, 'settings.json');
    this.events = this._read(this.eventsFile, []);
    this.settings = { ...DEFAULT_SETTINGS, ...this._read(this.settingsFile, {}) };
  }

  _read(file, fallback) {
    try {
      return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (err) {
      if (err.code !== 'ENOENT') {
        // Keep a copy of a corrupt file instead of silently overwriting it.
        try { fs.copyFileSync(file, `${file}.broken-${Date.now()}`); } catch {}
        console.error(`Cannot read ${file}:`, err.message);
      }
      return fallback;
    }
  }

  _write(file, data) {
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
    fs.renameSync(tmp, file); // atomic replace
  }

  listEvents() {
    return this.events;
  }

  saveEvent(input) {
    const ev = {
      id: input.id || crypto.randomUUID(),
      title: String(input.title || '').trim() || '(Không tên)',
      date: input.date,
      time: input.time || '',
      note: input.note || '',
      color: input.color || '#ff8fb1',
      repeat: input.repeat || 'none',
      until: input.repeat && input.repeat !== 'none' && input.until ? input.until : '',
      weekdays: input.repeat === 'weekly' && Array.isArray(input.weekdays)
        ? [...new Set(input.weekdays.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort()
        : [],
      remind: Number.isFinite(Number(input.remind)) ? Number(input.remind) : 15,
    };
    const i = this.events.findIndex((e) => e.id === ev.id);
    if (i >= 0) this.events[i] = ev;
    else this.events.push(ev);
    this._write(this.eventsFile, this.events);
    return ev;
  }

  deleteEvent(id) {
    this.events = this.events.filter((e) => e.id !== id);
    this._write(this.eventsFile, this.events);
  }

  setSettings(patch) {
    Object.assign(this.settings, patch);
    this._write(this.settingsFile, this.settings);
  }
}

module.exports = { Store };
