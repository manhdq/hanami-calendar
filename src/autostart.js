// Linux autostart via an XDG .desktop file in ~/.config/autostart.
const fs = require('fs');
const os = require('os');
const path = require('path');

const FILE = path.join(os.homedir(), '.config', 'autostart', 'sakura-calendar.desktop');

function launchCommand(app) {
  const quote = (s) => `"${s.replace(/(["\\`$])/g, '\\$1')}"`;
  // In dev, execPath is the electron binary and the app folder must be passed.
  // --no-sandbox: Ubuntu 24.04 AppArmor blocks Chromium's user-namespace sandbox
  // for unpackaged Electron binaries.
  const parts = [quote(process.execPath)];
  if (!app.isPackaged) parts.push(quote(app.getAppPath()));
  parts.push('--no-sandbox');
  return parts.join(' ');
}

function desktopEntry(app, iconPath) {
  return [
    '[Desktop Entry]',
    'Type=Application',
    'Name=Sakura Calendar',
    'Comment=Lịch sakura trên màn hình nền',
    `Exec=${launchCommand(app)}`,
    `Icon=${iconPath}`,
    'Terminal=false',
    'X-GNOME-Autostart-enabled=true',
    'X-GNOME-Autostart-Delay=5',
    '',
  ].join('\n');
}

function isEnabled() {
  return fs.existsSync(FILE);
}

function enable(app, iconPath) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, desktopEntry(app, iconPath));
}

function disable() {
  fs.rmSync(FILE, { force: true });
}

module.exports = { isEnabled, enable, disable, desktopEntry, FILE };
