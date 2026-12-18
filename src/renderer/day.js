/* global SakuraEvents, setupPetals */
const E = SakuraEvents;
const $ = (id) => document.getElementById(id);
const COLORS = ['#ff8fb1', '#f0668f', '#c38fff', '#7fb4ff', '#6fcfb0', '#ffc46b', '#ff9a76'];
const REMIND_LABEL = { '-1': '🔕', 0: '🔔 đúng giờ', 5: '🔔 5p', 15: '🔔 15p', 30: '🔔 30p', 60: '🔔 1h', 180: '🔔 3h', 1440: '🔔 1 ngày' };

const dateKey = new URLSearchParams(location.search).get('date') || E.toKey(new Date());
let events = [];
let editingId = null;
let color = COLORS[0];
let weekdays = []; // weekly repeat on these days (0 = Sunday); empty = start date's weekday
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function renderHeader() {
  $('dateTitle').textContent = E.formatDayVi(dateKey);
  $('relLabel').textContent = E.relativeLabel(dateKey);
  document.title = `Sakura Calendar — ${E.formatDayVi(dateKey)}`;
}

function renderList() {
  const list = E.eventsOnDay(events, dateKey);
  const box = $('list');
  if (!list.length) {
    box.innerHTML = `<div class="empty"><span class="kao">(◕‿◕✿)</span>Ngày này chưa có sự kiện nào</div>`;
    return;
  }
  box.innerHTML = list.map(({ event: ev }) => `
    <div class="ev ${ev.id === editingId ? 'editing' : ''}" data-id="${ev.id}">
      <span class="bar" style="background:${escapeHtml(ev.color)}"></span>
      <div class="main">
        <div class="t">${escapeHtml(ev.title)}</div>
        <div class="meta">${ev.time || 'Cả ngày'} · ${REMIND_LABEL[ev.remind] ?? ''} ${ev.repeat !== 'none' ? `↻ ${E.repeatLabel(ev)}` : ''}${ev.until ? ` đến ${ev.until.split('-').reverse().join('/')}` : ''}</div>
        ${ev.note ? `<div class="note">${escapeHtml(ev.note)}</div>` : ''}
      </div>
    </div>`).join('');
  box.querySelectorAll('.ev').forEach((el) =>
    el.addEventListener('click', () => startEdit(events.find((e) => e.id === el.dataset.id))));
}

function renderSwatches() {
  $('swatches').innerHTML = COLORS.map((c) =>
    `<button type="button" class="swatch ${c === color ? 'on' : ''}" data-c="${c}" style="background:${c}"></button>`).join('');
  $('swatches').querySelectorAll('.swatch').forEach((el) =>
    el.addEventListener('click', () => { color = el.dataset.c; renderSwatches(); }));
}

function renderRepeatExtra() {
  const rep = $('repeat').value;
  $('repeatExtra').hidden = rep === 'none';
  $('weekdays').hidden = rep !== 'weekly';
  $('weekdays').innerHTML = WEEK_ORDER.map((d) =>
    `<button type="button" data-d="${d}" class="${weekdays.includes(d) ? 'on' : ''}">${E.WEEKDAYS_SHORT[d]}</button>`).join('');
  $('weekdays').querySelectorAll('button').forEach((el) => el.addEventListener('click', () => {
    const d = Number(el.dataset.d);
    weekdays = weekdays.includes(d) ? weekdays.filter((x) => x !== d) : [...weekdays, d];
    renderRepeatExtra();
  }));
}

function syncAllDay() {
  $('time').disabled = $('allDay').checked;
  if ($('allDay').checked) $('time').value = '';
}

function resetForm() {
  editingId = null;
  $('formTitle').textContent = '✿ Thêm sự kiện mới';
  $('title').value = '';
  $('date').value = dateKey;
  $('time').value = '09:00';
  $('allDay').checked = false;
  $('remind').value = '15';
  $('repeat').value = 'none';
  $('until').value = '';
  weekdays = [];
  renderRepeatExtra();
  $('note').value = '';
  $('deleteBtn').hidden = true;
  color = COLORS[0];
  syncAllDay();
  renderSwatches();
  renderList();
  $('title').focus();
}

function startEdit(ev) {
  if (!ev) return;
  editingId = ev.id;
  $('formTitle').textContent = ev.repeat !== 'none' ? '✎ Sửa sự kiện (áp dụng cho cả chuỗi lặp)' : '✎ Sửa sự kiện';
  $('title').value = ev.title;
  $('date').value = ev.date;
  $('time').value = ev.time;
  $('allDay').checked = !ev.time;
  $('remind').value = String(ev.remind);
  $('repeat').value = ev.repeat || 'none';
  $('until').value = ev.until || '';
  weekdays = [...(ev.weekdays || [])];
  renderRepeatExtra();
  $('note').value = ev.note;
  $('deleteBtn').hidden = false;
  color = ev.color;
  syncAllDay();
  renderSwatches();
  renderList();
  $('title').focus();
}

$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  await window.sakura.saveEvent({
    id: editingId || undefined,
    title: $('title').value,
    date: $('date').value || dateKey,
    time: $('allDay').checked ? '' : $('time').value,
    remind: Number($('remind').value),
    repeat: $('repeat').value,
    until: $('until').value,
    weekdays,
    note: $('note').value.trim(),
    color,
  });
  resetForm();
});

$('deleteBtn').addEventListener('click', async () => {
  if (!editingId) return;
  const ev = events.find((x) => x.id === editingId);
  const msg = ev && ev.repeat !== 'none'
    ? `Xóa "${ev.title}"? (Sự kiện lặp lại: sẽ xóa toàn bộ chuỗi)`
    : `Xóa "${ev ? ev.title : ''}"?`;
  if (!confirm(msg)) return;
  await window.sakura.deleteEvent(editingId);
  resetForm();
});

$('resetBtn').addEventListener('click', resetForm);
$('allDay').addEventListener('change', syncAllDay);
$('repeat').addEventListener('change', renderRepeatExtra);
$('close').addEventListener('click', () => window.sakura.closeWindow());
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') window.sakura.closeWindow(); });

async function reload() {
  events = await window.sakura.listEvents();
  if (editingId && !events.some((e) => e.id === editingId)) editingId = null;
  renderList();
}

window.sakura.onEventsChanged(reload);
window.sakura.getSettings().then((s) => setupPetals($('petals'), s.petals, 8));
renderHeader();
resetForm();
reload();
