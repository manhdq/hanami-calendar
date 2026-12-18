const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('sakura', {
  listEvents: () => ipcRenderer.invoke('events:list'),
  saveEvent: (ev) => ipcRenderer.invoke('events:save', ev),
  deleteEvent: (id) => ipcRenderer.invoke('events:delete', id),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  openDay: (dateKey) => ipcRenderer.send('day:open', dateKey),
  setCollapsed: (collapsed) => ipcRenderer.send('widget:collapse', collapsed),
  setPinned: (pinned) => ipcRenderer.send('widget:pin', pinned),
  askBot: (text) => ipcRenderer.invoke('bot:ask', text),
  undoBot: (undoId) => ipcRenderer.invoke('bot:undo', undoId),
  setBotOpen: (open) => ipcRenderer.send('bot:open', open),
  dragBot: (phase, dx, dy) => ipcRenderer.send('bot:drag', phase, dx, dy),
  openBotMenu: () => ipcRenderer.send('bot:menu'),
  whipDone: () => ipcRenderer.send('bot:whip-done'),
  onWhip: (cb) => ipcRenderer.on('bot:whip', () => cb()),
  openSettings: () => ipcRenderer.send('menu:settings'),
  closeWindow: () => ipcRenderer.send('window:close'),
  onEventsChanged: (cb) => ipcRenderer.on('events:changed', () => cb()),
  onSettingsChanged: (cb) => ipcRenderer.on('settings:changed', () => cb()),
});
