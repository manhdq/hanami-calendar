const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage, dialog } = require('electron');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Store } = require('./store');
const { Notifier } = require('./notifier');
const { LLM } = require('./llm');
const { Bot } = require('./bot');
const E = require('./shared/events');
const autostart = require('./autostart');

const ICON = path.join(__dirname, '..', 'assets', 'icon.png');
const TRAY_ICON = path.join(__dirname, '..', 'assets', 'tray.png');
const EXPANDED = { width: 400, height: 740 };
const COLLAPSED = { width: 400, height: 132 };
const BOT_BUBBLE = { width: 120, height: 150 };
const AVATAR_TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif' };
const MAX_AVATAR_BYTES = 8 * 1024 * 1024;
const BOT_CHAT = { width: 360, height: 520 };
const BOT_WHIP = { width: 250, height: 230 }; // mascot + room for the whip and speech bubble
const MARGIN = 28;
const BOT_MARGIN = 16;
const SCALES = [0.7, 0.85, 1, 1.15, 1.3, 1.5];
const scaled = (size, k) => ({ width: Math.round(size.width * k), height: Math.round(size.height * k) });

app.setName('sakura-calendar');
// Transparent windows on Linux need this to get an alpha channel reliably.
app.commandLine.appendSwitch('enable-transparent-visuals');
app.commandLine.appendSwitch('lang', 'vi'); // dd/mm/yyyy in date pickers

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => showWidget());
  app.whenReady().then(() => setTimeout(init, 300)); // delay: Linux transparency quirk
}

let store, widget, botWin, tray, notifier, bot;
const undoStack = new Map(); // undo id -> changes made by one bot answer
const dayWindows = new Map(); // dateKey -> BrowserWindow

function init() {
  store = new Store(app.getPath('userData'));

  // First launch: turn autostart on (it can be switched off from the tray menu).
  // (Not inside Docker: the container has no login session to autostart in.)
  if (!store.settings.autostartInitialized && !process.env.SAKURA_NO_AUTOSTART) {
    autostart.enable(app, ICON);
    store.setSettings({ autostartInitialized: true });
  }

  // The calendar always starts in the top-right corner; it can still be
  // dragged elsewhere while the app runs.
  store.setSettings({ position: 'top-right', customBounds: null, botAnchor: null, whipMode: false, visible: true });
  delete store.settings.layer; // removed option (old installs)

  bot = new Bot(store, new LLM(app.getPath('userData')));
  registerIpc();
  createWidget();
  if (store.settings.botVisible) createBot();
  createTray();
  notifier = new Notifier(store, { iconPath: ICON, onClick: (key) => openDay(key) });
  notifier.start();
}

// ---------------------------------------------------------------- widget ----

/** Window bounds for the current position preset and collapsed state. */
function widgetBounds() {
  const s = store.settings;
  const size = scaled(s.collapsed ? COLLAPSED : EXPANDED, s.calendarScale);
  const area = screen.getDisplayMatching({ ...(s.customBounds || { x: 0, y: 0 }), ...size }).workArea;
  let x;
  let y;
  if (s.position === 'custom' && s.customBounds) {
    ({ x, y } = s.customBounds);
  } else {
    const leftSide = s.position === 'top-left' || s.position === 'bottom-left';
    const bottomSide = s.position === 'bottom-left' || s.position === 'bottom-right';
    x = leftSide ? area.x + MARGIN : area.x + area.width - size.width - MARGIN;
    y = bottomSide ? area.y + area.height - size.height - MARGIN : area.y + MARGIN;
  }
  // Keep the whole widget on screen (expanding may push it past the bottom).
  x = Math.min(Math.max(x, area.x), area.x + area.width - size.width);
  y = Math.min(Math.max(y, area.y), area.y + area.height - size.height);
  return { x, y, ...size };
}

function createWidget() {
  widget = new BrowserWindow({
    ...widgetBounds(),
    frame: false,
    transparent: true,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: store.settings.pinned,
    alwaysOnTop: store.settings.pinned,
    show: false,
    icon: ICON,
    title: 'Sakura Calendar',
    backgroundColor: '#00000000',
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  widget.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  widget.once('ready-to-show', () => {
    if (store.settings.visible) widget.showInactive();
  });
  // Electron rewrites _NET_WM_STATE every time the window is mapped, so the
  // window states are (re)applied after each show.
  widget.on('show', () => {
    for (const ms of [150, 1000]) setTimeout(() => applyPin(widget), ms);
  });

  // Remember where the user dragged it (by the header). Programmatic moves
  // land exactly on widgetBounds(), so they are told apart from drags.
  let moveTimer;
  widget.on('move', () => {
    clearTimeout(moveTimer);
    moveTimer = setTimeout(() => {
      if (!widget) return;
      const [x, y] = widget.getPosition();
      const b = widgetBounds();
      if (x === b.x && y === b.y) return;
      store.setSettings({ position: 'custom', customBounds: { x, y } });
      refreshTray();
    }, 400);
  });
  widget.on('closed', () => { widget = null; });
}

/** Keeps a window above other windows, on every workspace. */
function pinOnTop(win) {
  win.setVisibleOnAllWorkspaces(true);
  win.setSkipTaskbar(true);
  // Electron skips the request when it thinks the flag is already set, but
  // the WM may have dropped it while mapping: toggle to force a fresh one.
  win.setAlwaysOnTop(false);
  win.setAlwaysOnTop(true, 'floating');
}

/**
 * The calendar is pinned (always on top) or unpinned: then it is an ordinary
 * window that other windows can cover, listed in the taskbar / Alt+Tab so it
 * can always be found again (the tray's "Hiện lịch" also raises it).
 */
function applyPin(win) {
  if (!win) return;
  if (store.settings.pinned) return pinOnTop(win);
  win.setAlwaysOnTop(false);
  win.setVisibleOnAllWorkspaces(true);
  win.setSkipTaskbar(false);
}

function setPinned(pinned) {
  store.setSettings({ pinned });
  applyPin(widget);
  broadcast('settings:changed');
  refreshTray();
}

function resize(win, bounds) {
  if (!win) return;
  win.setResizable(true); // fixed-size windows ignore setBounds on some WMs
  win.setBounds(bounds);
  win.setResizable(false);
}

function setCollapsed(collapsed) {
  store.setSettings({ collapsed });
  broadcast('settings:changed');
  resize(widget, widgetBounds());
  refreshTray();
}

function setScale(kind, value) {
  store.setSettings({ [kind]: value });
  broadcast('settings:changed'); // renderers apply it as CSS zoom
  if (kind === 'calendarScale') resize(widget, widgetBounds());
  else resize(botWin, botBounds());
  refreshTray();
}

// ------------------------------------------------------------------- bot ----

/**
 * Bot: a small mascot, or the chat panel. It starts in the bottom-left corner;
 * once dragged, its bottom-left corner stays at settings.botAnchor and the
 * chat panel opens upwards / to the right from there (kept on screen).
 */
function botBounds() {
  const s = store.settings;
  const size = scaled(s.botOpen ? BOT_CHAT : s.whipMode ? BOT_WHIP : BOT_BUBBLE, s.botScale);
  const a = s.botAnchor;
  const area = (a ? screen.getDisplayNearestPoint(a) : screen.getPrimaryDisplay()).workArea;
  let x = a ? a.x : area.x + BOT_MARGIN;
  let y = a ? a.y - size.height : area.y + area.height - size.height - BOT_MARGIN;
  x = Math.min(Math.max(x, area.x), area.x + area.width - size.width);
  y = Math.min(Math.max(y, area.y), area.y + area.height - size.height);
  return { x, y, ...size };
}

/**
 * Drag the bot by the mascot or the chat header. The renderer reports how far
 * the mouse has moved since the press (screen pixels): the cursor position
 * main can read is stale on X11 while the renderer holds the pointer.
 */
let botDrag = null;
function dragBot(phase, dx = 0, dy = 0) {
  if (!botWin) return;
  if (phase === 'start') {
    const [x, y] = botWin.getPosition();
    botDrag = { x, y };
    return;
  }
  if (!botDrag) return;
  if (Number.isFinite(dx) && Number.isFinite(dy)) {
    botWin.setPosition(Math.round(botDrag.x + dx), Math.round(botDrag.y + dy));
  }
  if (phase === 'end') {
    botDrag = null;
    const [bx, by] = botWin.getPosition();
    const [, h] = botWin.getSize();
    store.setSettings({ botAnchor: { x: bx, y: by + h } });
    // Dropped past a screen edge: snap back on screen and remember that spot.
    const b = botBounds();
    resize(botWin, b);
    store.setSettings({ botAnchor: { x: b.x, y: b.y + b.height } });
  }
}

/**
 * Whip mode ("Vụt roi"): the cursor over the bot becomes a whip and each click
 * is one swing. The bot window grows (up / right, the mascot stays put) to
 * leave room for the whip and the speech bubble. It is never on at startup
 * and the chat panel closes while it is on.
 */
function setWhipMode(on) {
  store.setSettings(on ? { whipMode: true, botOpen: false } : { whipMode: false });
  if (on && !botWin) setBotVisible(true);
  if (botWin) {
    resize(botWin, botBounds());
    if (on) botWin.moveTop();
  }
  broadcast('settings:changed');
  refreshTray();
}

function botMenu() {
  const s = store.settings;
  return Menu.buildFromTemplate([
    { label: s.botOpen ? 'Thu nhỏ chat' : 'Mở chat', click: () => setBotOpen(!s.botOpen) },
    { label: 'Chế độ vụt roi 🎋', type: 'checkbox', checked: s.whipMode, click: (i) => setWhipMode(i.checked) },
    { type: 'separator' },
    { label: 'Chọn ảnh cho bot…', click: chooseAvatar },
    { label: 'Dùng ảnh bot mặc định', enabled: Boolean(avatarFile()), click: () => resetAvatar() },
    { label: 'Đưa bot về góc trái dưới', enabled: Boolean(s.botAnchor), click: resetBotPosition },
    { label: 'Kích cỡ bot', submenu: sizeMenu('botScale') },
    { type: 'separator' },
    { label: 'Ẩn bot', click: () => setBotVisible(false) },
  ]);
}

function resetBotPosition() {
  store.setSettings({ botAnchor: null });
  resize(botWin, botBounds());
}

function createBot() {
  botWin = new BrowserWindow({
    ...botBounds(),
    frame: false,
    transparent: true,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    show: false,
    icon: ICON,
    title: 'Sakura Calendar — Hana',
    backgroundColor: '#00000000',
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  botWin.loadFile(path.join(__dirname, 'renderer', 'bot.html'));
  botWin.once('ready-to-show', () => botWin.showInactive());
  botWin.on('show', () => {
    for (const ms of [150, 1000]) setTimeout(() => botWin && pinOnTop(botWin), ms);
  });
  botWin.on('closed', () => { botWin = null; });
}

function setBotOpen(open) {
  const wasWhip = store.settings.whipMode;
  store.setSettings(open ? { botOpen: true, whipMode: false } : { botOpen: false });
  if (wasWhip && open) { broadcast('settings:changed'); refreshTray(); } // the calendar's 🎋 button
  if (!botWin) return;
  resize(botWin, botBounds());
  botWin.webContents.send('settings:changed');
  if (open) { botWin.moveTop(); botWin.focus(); }
}

function setBotVisible(visible) {
  store.setSettings(visible ? { botVisible: true } : { botVisible: false, whipMode: false });
  broadcast('settings:changed'); // the calendar's 🎋 button
  if (visible && !botWin) createBot();
  if (!visible && botWin) botWin.destroy();
  refreshTray();
}

// Custom mascot picture: ~/.config/sakura-calendar/bot-avatar.<png|jpg|webp|gif>
function avatarFile() {
  const dir = app.getPath('userData');
  for (const ext of Object.keys(AVATAR_TYPES)) {
    const f = path.join(dir, `bot-avatar${ext}`);
    if (fs.existsSync(f)) return f;
  }
  return null;
}

/** Data URL of the custom picture (renderers cannot read userData files). */
function avatarDataUrl() {
  const f = avatarFile();
  if (!f) return null;
  try {
    if (fs.statSync(f).size > MAX_AVATAR_BYTES) return null;
    return `data:${AVATAR_TYPES[path.extname(f).toLowerCase()]};base64,${fs.readFileSync(f).toString('base64')}`;
  } catch {
    return null;
  }
}

async function chooseAvatar() {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: 'Chọn ảnh cho bot (PNG nền trong suốt là đẹp nhất)',
    properties: ['openFile'],
    filters: [{ name: 'Ảnh', extensions: Object.keys(AVATAR_TYPES).map((e) => e.slice(1)) }],
  });
  if (canceled || !filePaths[0]) return;
  const src = filePaths[0];
  const ext = path.extname(src).toLowerCase();
  if (!AVATAR_TYPES[ext]) return;
  if (fs.statSync(src).size > MAX_AVATAR_BYTES) {
    dialog.showMessageBox({ type: 'warning', message: 'Ảnh lớn hơn 8 MB, hãy chọn ảnh nhỏ hơn.' });
    return;
  }
  resetAvatar(false);
  fs.copyFileSync(src, path.join(app.getPath('userData'), `bot-avatar${ext}`));
  broadcast('settings:changed');
}

function resetAvatar(notify = true) {
  let f;
  while ((f = avatarFile())) fs.rmSync(f, { force: true });
  if (notify) broadcast('settings:changed');
}

async function askBot(text) {
  const result = await bot.handle(String(text).slice(0, 2000));
  let undoId = null;
  if (result.changes.length) {
    undoId = crypto.randomUUID();
    undoStack.set(undoId, result.changes);
    if (undoStack.size > 30) undoStack.delete(undoStack.keys().next().value);
    broadcast('events:changed');
    notifier.tick();
  }
  return { reply: result.reply, undoId, error: Boolean(result.error) };
}

function undoBot(undoId) {
  const changes = undoStack.get(undoId);
  if (!changes) return false;
  bot.undo(changes);
  undoStack.delete(undoId);
  broadcast('events:changed');
  return true;
}

// --------------------------------------------------------------- settings ----

function sizeMenu(kind) {
  return SCALES.map((k) => ({
    label: `${Math.round(k * 100)}%`,
    type: 'radio',
    checked: Math.abs(store.settings[kind] - k) < 0.01,
    click: () => setScale(kind, k),
  }));
}

function settingsMenu() {
  const s = store.settings;
  return Menu.buildFromTemplate([
    { label: 'Kích cỡ lịch', submenu: sizeMenu('calendarScale') },
    { label: 'Kích cỡ bot', submenu: sizeMenu('botScale') },
    { type: 'separator' },
    { label: 'Hiện bot', type: 'checkbox', checked: s.botVisible, click: (i) => setBotVisible(i.checked) },
    { label: 'Chọn ảnh cho bot…', click: chooseAvatar },
    { label: 'Dùng ảnh bot mặc định', enabled: Boolean(avatarFile()), click: () => resetAvatar() },
    { label: 'Chế độ vụt roi 🎋', type: 'checkbox', checked: s.whipMode, click: (i) => setWhipMode(i.checked) },
    { label: 'Đưa bot về góc trái dưới', enabled: Boolean(s.botAnchor), click: resetBotPosition },
    {
      label: 'Hoa anh đào rơi',
      type: 'checkbox',
      checked: s.petals,
      click: (i) => { store.setSettings({ petals: i.checked }); broadcast('settings:changed'); refreshTray(); },
    },
    { label: 'Về góc phải trên', click: () => setPosition('top-right') },
  ]);
}

function showWidget() {
  if (!widget) createWidget();
  store.setSettings({ visible: true });
  if (widget.isVisible()) widget.moveTop(); // unpinned: bring it back in front
  else widget.showInactive();
  refreshTray();
}

function toggleWidget() {
  if (widget && widget.isVisible()) {
    widget.hide();
    store.setSettings({ visible: false });
    refreshTray();
  } else {
    showWidget();
  }
}

function setPosition(position) {
  store.setSettings({ position });
  if (widget) widget.setBounds(widgetBounds());
  refreshTray();
}

// ------------------------------------------------------------ day window ----

function openDay(dateKey) {
  const existing = dayWindows.get(dateKey);
  if (existing) {
    existing.show();
    existing.focus();
    return;
  }
  const win = new BrowserWindow({
    width: 460,
    height: 700,
    frame: false,
    transparent: true,
    resizable: false,
    icon: ICON,
    title: 'Sakura Calendar — sự kiện',
    backgroundColor: '#00000000',
    show: false,
    alwaysOnTop: true, // must stay above the pinned calendar
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  win.loadFile(path.join(__dirname, 'renderer', 'day.html'), { query: { date: dateKey } });
  win.once('ready-to-show', () => { win.show(); win.focus(); });
  win.on('closed', () => dayWindows.delete(dateKey));
  dayWindows.set(dateKey, win);
}

// ------------------------------------------------------------------ tray ----

function createTray() {
  tray = new Tray(nativeImage.createFromPath(TRAY_ICON));
  tray.setToolTip('Sakura Calendar');
  tray.on('click', toggleWidget);
  refreshTray();
}

function refreshTray() {
  if (!tray) return;
  const s = store.settings;
  const pos = (id, label) => ({
    label, type: 'radio', checked: s.position === id, click: () => setPosition(id),
  });
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: widget && widget.isVisible() ? 'Ẩn lịch' : 'Hiện lịch', click: toggleWidget },
    { label: 'Ghim lịch trên cùng', type: 'checkbox', checked: s.pinned, click: (item) => setPinned(item.checked) },
    { label: s.botVisible ? 'Ẩn bot' : 'Hiện bot', click: () => setBotVisible(!s.botVisible) },
    { label: 'Chọn ảnh cho bot…', click: chooseAvatar },
    { label: 'Đưa bot về góc trái dưới', enabled: Boolean(s.botAnchor), click: resetBotPosition },
    { label: 'Chế độ vụt roi 🎋', type: 'checkbox', checked: s.whipMode, click: (i) => setWhipMode(i.checked) },
    { label: s.collapsed ? 'Mở rộng lịch' : 'Thu gọn lịch', click: () => setCollapsed(!s.collapsed) },
    { label: 'Thêm sự kiện hôm nay…', click: () => openDay(E.toKey(new Date())) },
    { type: 'separator' },
    { label: 'Kích cỡ lịch', submenu: sizeMenu('calendarScale') },
    { label: 'Kích cỡ bot', submenu: sizeMenu('botScale') },
    {
      label: 'Vị trí',
      submenu: [
        pos('top-left', 'Góc trên trái'),
        pos('top-right', 'Góc trên phải'),
        pos('bottom-left', 'Góc dưới trái'),
        pos('bottom-right', 'Góc dưới phải'),
      ],
    },
    {
      label: 'Hoa anh đào rơi',
      type: 'checkbox',
      checked: s.petals,
      click: (item) => { store.setSettings({ petals: item.checked }); broadcast('settings:changed'); },
    },
    {
      label: 'Tự chạy khi khởi động máy',
      type: 'checkbox',
      checked: autostart.isEnabled(),
      click: (item) => { item.checked ? autostart.enable(app, ICON) : autostart.disable(); },
    },
    { type: 'separator' },
    { label: 'Thoát', click: () => app.quit() },
  ]));
}

// ------------------------------------------------------------------- ipc ----

function broadcast(channel) {
  for (const w of BrowserWindow.getAllWindows()) w.webContents.send(channel);
}

function registerIpc() {
  ipcMain.handle('events:list', () => store.listEvents());
  ipcMain.handle('events:save', (_e, ev) => {
    const saved = store.saveEvent(ev);
    broadcast('events:changed');
    notifier.tick();
    return saved;
  });
  ipcMain.handle('events:delete', (_e, id) => {
    store.deleteEvent(id);
    broadcast('events:changed');
  });
  ipcMain.handle('settings:get', () => {
    const { petals, position, collapsed, pinned, calendarScale, botScale, botOpen, whipMode } = store.settings;
    return {
      petals, position, collapsed, pinned, calendarScale, botScale, botOpen, whipMode, botAvatar: avatarDataUrl(),
    };
  });
  ipcMain.handle('bot:ask', (_e, text) => askBot(text));
  ipcMain.handle('bot:undo', (_e, undoId) => undoBot(undoId));
  ipcMain.on('bot:open', (_e, open) => setBotOpen(Boolean(open)));
  ipcMain.on('bot:menu', (e) => botMenu().popup({ window: BrowserWindow.fromWebContents(e.sender) }));
  ipcMain.on('whip:set', (_e, on) => setWhipMode(Boolean(on)));
  ipcMain.on('bot:drag', (_e, phase, dx, dy) => dragBot(String(phase), Number(dx), Number(dy)));
  ipcMain.on('menu:settings', (e) => settingsMenu().popup({ window: BrowserWindow.fromWebContents(e.sender) }));
  ipcMain.on('widget:collapse', (_e, collapsed) => setCollapsed(Boolean(collapsed)));
  ipcMain.on('widget:pin', (_e, pinned) => setPinned(Boolean(pinned)));
  ipcMain.on('day:open', (_e, dateKey) => openDay(dateKey));
  ipcMain.on('window:close', (e) => BrowserWindow.fromWebContents(e.sender)?.close());
}

// Keep running in the tray when every window is closed.
app.on('window-all-closed', () => {});
