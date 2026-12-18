// Shared date/event logic. Loaded by the main process (require) and by the
// renderer pages (<script>, exposes window.SakuraEvents).
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SakuraEvents = api;
})(typeof self !== 'undefined' ? self : this, function () {
  const pad = (n) => String(n).padStart(2, '0');

  /** Date -> 'YYYY-MM-DD' (local time). */
  function toKey(d) {
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  /** 'YYYY-MM-DD' -> Date at local midnight. */
  function fromKey(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function addDays(d, n) {
    const r = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    r.setDate(r.getDate() + n);
    return r;
  }

  function startOfDay(d) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }

  /** Whole days from a to b (both truncated to midnight). */
  function daysBetween(a, b) {
    return Math.round((startOfDay(b) - startOfDay(a)) / 86400000);
  }

  /** Does `event` occur on the given day (Date at midnight)? Handles repeats. */
  function occursOn(event, day) {
    const start = fromKey(event.date);
    if (day < start) return false;
    if (event.until && day > fromKey(event.until)) return false; // optional end of a series
    switch (event.repeat || 'none') {
      case 'daily':
        return true;
      case 'weekly':
        // weekdays: [0..6] (0 = Sunday) lets one event repeat on several days a week.
        if (Array.isArray(event.weekdays) && event.weekdays.length) return event.weekdays.includes(day.getDay());
        return daysBetween(start, day) % 7 === 0;
      case 'monthly':
        return day.getDate() === start.getDate();
      case 'yearly':
        return day.getDate() === start.getDate() && day.getMonth() === start.getMonth();
      default:
        return daysBetween(start, day) === 0;
    }
  }

  /** Exact Date of an occurrence, or null for all-day events. */
  function occurrenceTime(event, dayKey) {
    if (!event.time) return null;
    const [h, m] = event.time.split(':').map(Number);
    const d = fromKey(dayKey);
    d.setHours(h, m, 0, 0);
    return d;
  }

  /**
   * All occurrences between two days (inclusive), sorted by date then time.
   * Returns [{ event, date: 'YYYY-MM-DD', at: Date|null }].
   */
  function occurrencesInRange(events, fromDay, toDay) {
    const out = [];
    for (let day = startOfDay(fromDay); day <= toDay; day = addDays(day, 1)) {
      const key = toKey(day);
      for (const ev of events) {
        if (occursOn(ev, day)) out.push({ event: ev, date: key, at: occurrenceTime(ev, key) });
      }
    }
    out.sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      const ta = a.event.time || '';
      const tb = b.event.time || '';
      return ta === tb ? 0 : ta < tb ? -1 : 1; // all-day ('') first
    });
    return out;
  }

  function eventsOnDay(events, key) {
    const day = fromKey(key);
    return occurrencesInRange(events, day, day);
  }

  const WEEKDAYS_VI = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
  const WEEKDAYS_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

  /** "hằng tuần (T2, T4, T6)" style label for a repeat rule. */
  function repeatLabel(event) {
    const base = { daily: 'hằng ngày', weekly: 'hằng tuần', monthly: 'hằng tháng', yearly: 'hằng năm' }[event.repeat];
    if (!base) return '';
    const days = event.repeat === 'weekly' && Array.isArray(event.weekdays) && event.weekdays.length
      ? ` (${[...event.weekdays].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => WEEKDAYS_SHORT[d]).join(', ')})`
      : '';
    return base + days;
  }

  function formatDayVi(key) {
    const d = fromKey(key);
    return `${WEEKDAYS_VI[d.getDay()]}, ${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
  }

  /** "Hôm nay" / "Ngày mai" / "Còn 5 ngày" relative to today. */
  function relativeLabel(key, now = new Date()) {
    const n = daysBetween(now, fromKey(key));
    if (n === 0) return 'Hôm nay';
    if (n === 1) return 'Ngày mai';
    if (n === 2) return 'Ngày kia';
    if (n < 0) return `${-n} ngày trước`;
    return `Còn ${n} ngày`;
  }

  return {
    pad, toKey, fromKey, addDays, startOfDay, daysBetween,
    occursOn, occurrenceTime, occurrencesInRange, eventsOnDay,
    formatDayVi, relativeLabel, repeatLabel, WEEKDAYS_VI, WEEKDAYS_SHORT,
  };
});
