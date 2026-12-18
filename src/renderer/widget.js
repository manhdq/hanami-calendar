/* global SakuraEvents, setupPetals */
const E = SakuraEvents;
const $ = (id) => document.getElementById(id);
const UPCOMING_DAYS = 14;

let events = [];
let viewYear;
let viewMonth; // 0-11
let lastDayKey = '';

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function renderClock() {
  const now = new Date();
  $('clock').textContent = `${E.pad(now.getHours())}:${E.pad(now.getMinutes())}`;
  const key = E.toKey(now);
  $('todayLine').textContent = E.formatDayVi(key);
  renderNext(); // an event that just started drops off the compact line
  if (key !== lastDayKey) {
    // Day changed (or first run): today highlight and upcoming list move along.
    lastDayKey = key;
    renderAll();
  }
}

function renderMonth() {
  $('monthTitle').textContent = `Tháng ${viewMonth + 1} · ${viewYear}`;
  const first = new Date(viewYear, viewMonth, 1);
  const offset = (first.getDay() + 6) % 7; // Monday first
  const start = E.addDays(first, -offset);
  const end = E.addDays(start, 41);
  const todayKey = E.toKey(new Date());

  const byDay = {};
  for (const occ of E.occurrencesInRange(events, start, end)) {
    (byDay[occ.date] ||= []).push(occ.event);
  }

  const grid = $('grid');
  grid.innerHTML = '';
  for (let i = 0; i < 42; i++) {
    const d = E.addDays(start, i);
    const key = E.toKey(d);
    const cell = document.createElement('button');
    cell.className = 'day';
    if (d.getMonth() !== viewMonth) cell.classList.add('other');
    if (d.getDay() === 0) cell.classList.add('sun');
    if (d.getDay() === 6) cell.classList.add('sat');
    if (key === todayKey) cell.classList.add('today');
    const dayEvents = byDay[key] || [];
    cell.title = dayEvents.length
      ? dayEvents.map((e) => `${e.time ? e.time + ' ' : ''}${e.title}`).join('\n')
      : E.formatDayVi(key);
    const dots = dayEvents.slice(0, 4)
      .map((e) => `<span class="dot" style="background:${escapeHtml(e.color)}"></span>`).join('');
    cell.innerHTML = `<span class="num">${d.getDate()}</span><span class="dots">${dots}</span>`;
    cell.addEventListener('click', () => window.sakura.openDay(key));
    grid.appendChild(cell);
  }
}

function renderUpcoming() {
  const today = E.startOfDay(new Date());
  const list = E.occurrencesInRange(events, today, E.addDays(today, UPCOMING_DAYS));
  $('upCount').textContent = list.length;
  const box = $('upList');
  if (!list.length) {
    box.innerHTML = `<div class="empty"><span class="kao">(｡•ᴗ•｡)✿</span>2 tuần tới chưa có sự kiện nào~</div>`;
    return;
  }
  const groups = [];
  for (const occ of list) {
    const last = groups[groups.length - 1];
    if (last && last.date === occ.date) last.items.push(occ);
    else groups.push({ date: occ.date, items: [occ] });
  }
  box.innerHTML = groups.map((g) => {
    const rel = E.relativeLabel(g.date);
    const items = g.items.map((o) => `
      <div class="up-item" data-date="${g.date}">
        <span class="bar" style="background:${escapeHtml(o.event.color)}"></span>
        <span class="time">${o.event.time || 'Cả ngày'}</span>
        <span class="title">${escapeHtml(o.event.title)}</span>
        ${o.event.repeat && o.event.repeat !== 'none' ? `<span class="rep">↻ ${E.repeatLabel(o.event)}</span>` : ''}
      </div>`).join('');
    return `<div class="up-group">
      <div class="up-date"><span class="rel ${rel === 'Hôm nay' ? 'today' : ''}">${rel}</span><span>${E.formatDayVi(g.date)}</span></div>
      ${items}
    </div>`;
  }).join('');
  box.querySelectorAll('.up-item').forEach((el) =>
    el.addEventListener('click', () => window.sakura.openDay(el.dataset.date)));
}

/** Compact mode line: the very next event in the coming 2 weeks. */
function renderNext() {
  const now = new Date();
  const today = E.startOfDay(now);
  const next = E.occurrencesInRange(events, today, E.addDays(today, UPCOMING_DAYS))
    .find((o) => !o.at || o.at >= now);
  const box = $('nextLine');
  if (!next) {
    box.innerHTML = '<span>🌸 2 tuần tới chưa có sự kiện nào~</span>';
    box.onclick = () => window.sakura.openDay(E.toKey(now));
    return;
  }
  box.innerHTML = `
    <span class="bar" style="background:${escapeHtml(next.event.color)}"></span>
    <span class="rel">${E.relativeLabel(next.date)}</span>
    <span>${next.event.time || 'Cả ngày'}</span>
    <span class="title">${escapeHtml(next.event.title)}</span>`;
  box.onclick = () => window.sakura.openDay(next.date);
}

function renderAll() {
  renderMonth();
  renderUpcoming();
  renderNext();
}

async function reload() {
  events = await window.sakura.listEvents();
  renderAll();
}

let settings = {};

async function applySettings() {
  settings = await window.sakura.getSettings();
  setupPetals($('petals'), settings.petals, settings.collapsed ? 5 : 14);
  document.body.classList.toggle('collapsed', settings.collapsed);
  document.documentElement.style.zoom = String(settings.calendarScale || 1);
  $('collapseBtn').textContent = settings.collapsed ? '▾' : '▴';
  $('collapseBtn').title = settings.collapsed ? 'Mở rộng lịch' : 'Thu gọn lịch';
  $('whipBtn').classList.toggle('off', !settings.whipMode);
  $('whipBtn').title = settings.whipMode
    ? 'Đang bật vụt roi: bấm vào bot để vụt — bấm đây để tắt'
    : 'Bật chế độ vụt roi bot 🎋';
  $('pinBtn').classList.toggle('off', !settings.pinned);
  $('pinBtn').title = settings.pinned
    ? 'Đang ghim trên cùng — bấm để bỏ ghim'
    : 'Chưa ghim (cửa sổ khác có thể che) — bấm để ghim';
}

function shiftMonth(delta) {
  const d = new Date(viewYear, viewMonth + delta, 1);
  viewYear = d.getFullYear();
  viewMonth = d.getMonth();
  renderMonth();
}

function goToday() {
  const now = new Date();
  viewYear = now.getFullYear();
  viewMonth = now.getMonth();
  renderMonth();
}

$('prev').addEventListener('click', () => shiftMonth(-1));
$('next').addEventListener('click', () => shiftMonth(1));
$('goToday').addEventListener('click', goToday);
$('collapseBtn').addEventListener('click', () => window.sakura.setCollapsed(!settings.collapsed));
$('whipBtn').addEventListener('click', () => window.sakura.setWhipMode(!settings.whipMode));
$('pinBtn').addEventListener('click', () => window.sakura.setPinned(!settings.pinned));
$('settingsBtn').addEventListener('click', () => window.sakura.openSettings());
$('addBtn').addEventListener('click', () => window.sakura.openDay(E.toKey(new Date())));
document.addEventListener('wheel', (e) => {
  if (e.target.closest('.month')) shiftMonth(e.deltaY > 0 ? 1 : -1);
});
window.sakura.onEventsChanged(reload);
window.sakura.onSettingsChanged(applySettings);

goToday();
applySettings();
reload().then(() => {
  renderClock();
  setInterval(renderClock, 5000);
});
