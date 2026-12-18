const test = require('node:test');
const assert = require('node:assert');
const E = require('../src/shared/events');

const ev = (o) => ({ id: o.title, time: '', remind: 15, repeat: 'none', color: '#fff', note: '', ...o });

test('one-off event occurs only on its day', () => {
  const e = ev({ title: 'a', date: '2026-12-20' });
  assert.ok(E.occursOn(e, E.fromKey('2026-12-20')));
  assert.ok(!E.occursOn(e, E.fromKey('2026-12-21')));
});

test('weekly / monthly / yearly repeats', () => {
  const w = ev({ title: 'w', date: '2026-12-01', repeat: 'weekly' });
  assert.ok(E.occursOn(w, E.fromKey('2026-12-15')));
  assert.ok(!E.occursOn(w, E.fromKey('2026-12-16')));
  assert.ok(!E.occursOn(w, E.fromKey('2026-11-24'))); // before start
  const m = ev({ title: 'm', date: '2026-01-31', repeat: 'monthly' });
  assert.ok(!E.occursOn(m, E.fromKey('2026-02-28'))); // no 31st in Feb
  assert.ok(E.occursOn(m, E.fromKey('2026-03-31')));
  const y = ev({ title: 'y', date: '2000-05-10', repeat: 'yearly' });
  assert.ok(E.occursOn(y, E.fromKey('2027-05-10')));
});

test('weekly repeat survives DST-free day math across months', () => {
  const w = ev({ title: 'w', date: '2026-03-02', repeat: 'weekly' });
  assert.ok(E.occursOn(w, E.fromKey('2026-11-02')));
});

test('upcoming range is sorted, all-day first', () => {
  const list = E.occurrencesInRange([
    ev({ title: 'late', date: '2026-12-19', time: '18:00' }),
    ev({ title: 'allday', date: '2026-12-19' }),
    ev({ title: 'early', date: '2026-12-18', time: '08:00' }),
    ev({ title: 'far', date: '2027-01-10' }),
  ], E.fromKey('2026-12-18'), E.fromKey('2027-01-01'));
  assert.deepStrictEqual(list.map((o) => o.event.title), ['early', 'allday', 'late']);
  assert.strictEqual(list[2].at.getHours(), 18);
});

test('relative labels', () => {
  const now = new Date(2026, 11, 18, 10);
  assert.strictEqual(E.relativeLabel('2026-12-18', now), 'Hôm nay');
  assert.strictEqual(E.relativeLabel('2026-12-19', now), 'Ngày mai');
  assert.strictEqual(E.relativeLabel('2026-12-25', now), 'Còn 7 ngày');
});

test('repeat stops after "until"', () => {
  const w = ev({ title: 'w', date: '2026-12-01', repeat: 'weekly', until: '2026-12-15' });
  assert.ok(E.occursOn(w, E.fromKey('2026-12-15')));
  assert.ok(!E.occursOn(w, E.fromKey('2026-12-22')));
});

test('weekly on several weekdays', () => {
  const g = ev({ title: 'gym', date: '2026-12-21', repeat: 'weekly', weekdays: [1, 3, 5] });
  const days = E.occurrencesInRange([g], E.fromKey('2026-12-18'), E.fromKey('2026-12-27')).map((o) => o.date);
  assert.deepStrictEqual(days, ['2026-12-21', '2026-12-23', '2026-12-25']);
  assert.strictEqual(E.repeatLabel(g), 'hằng tuần (T2, T4, T6)');
});
