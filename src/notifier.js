// Desktop reminders: checks upcoming occurrences every 30 s and shows a
// system notification once per (event, day).
const { Notification } = require('electron');
const E = require('./shared/events');

const MORNING_HOUR = 7; // all-day events and the daily summary are announced from 07:00
const STALE_AFTER_MS = 30 * 60000; // never announce an event that ended >30 min ago

function describeRemind(min) {
  if (min === 0) return 'Bắt đầu ngay bây giờ';
  if (min < 60) return `Còn ${min} phút nữa`;
  if (min < 1440) return `Còn ${Math.round(min / 60)} giờ nữa`;
  return `Còn ${Math.round(min / 1440)} ngày nữa`;
}

class Notifier {
  constructor(store, { iconPath, onClick }) {
    this.store = store;
    this.iconPath = iconPath;
    this.onClick = onClick;
    this.timer = null;
  }

  start() {
    this.tick();
    this.timer = setInterval(() => this.tick(), 30000);
  }

  stop() {
    clearInterval(this.timer);
  }

  _once(key, fn) {
    const notified = this.store.settings.notified;
    if (notified[key]) return;
    fn();
    this.store.setSettings({ notified: { ...notified, [key]: Date.now() } });
  }

  _show(title, body, dateKey) {
    const n = new Notification({ title, body, icon: this.iconPath, urgency: 'normal' });
    n.on('click', () => this.onClick(dateKey));
    n.show();
  }

  tick(now = new Date()) {
    const events = this.store.listEvents();
    const today = E.startOfDay(now);
    const todayKey = E.toKey(today);

    // Timed reminders (remind can be up to 1 day before, so look 2 days ahead).
    for (const occ of E.occurrencesInRange(events, E.addDays(today, -1), E.addDays(today, 2))) {
      const ev = occ.event;
      if (ev.remind < 0) continue;
      if (occ.at) {
        const fireAt = occ.at.getTime() - ev.remind * 60000;
        if (now >= fireAt && now - occ.at < STALE_AFTER_MS) {
          this._once(`${ev.id}|${occ.date}|r`, () =>
            this._show(`🌸 ${ev.title}`, `${ev.time} · ${describeRemind(ev.remind)}${ev.note ? `\n${ev.note}` : ''}`, occ.date));
        }
      } else if (occ.date === todayKey && now.getHours() >= MORNING_HOUR) {
        this._once(`${ev.id}|${occ.date}|d`, () =>
          this._show(`🌸 Hôm nay: ${ev.title}`, ev.note || 'Sự kiện cả ngày', occ.date));
      }
    }

    // Once-a-day summary of today + next 14 days.
    if (now.getHours() >= MORNING_HOUR) {
      const upcoming = E.occurrencesInRange(events, today, E.addDays(today, 14));
      const todayCount = upcoming.filter((o) => o.date === todayKey).length;
      if (upcoming.length) {
        this._once(`summary|${todayKey}`, () =>
          this._show('🌸 Sakura Calendar',
            `Hôm nay có ${todayCount} sự kiện · 2 tuần tới có ${upcoming.length} sự kiện`, todayKey));
      }
    }

    this._prune(now);
  }

  _prune(now) {
    const cutoff = now.getTime() - 40 * 86400000;
    const notified = this.store.settings.notified;
    const keys = Object.keys(notified).filter((k) => notified[k] < cutoff);
    if (!keys.length) return;
    const kept = { ...notified };
    keys.forEach((k) => delete kept[k]);
    this.store.setSettings({ notified: kept });
  }
}

module.exports = { Notifier };
