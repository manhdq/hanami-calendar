#!/usr/bin/env bash
# Adds "Sakura Calendar" to the application menu so it can be started/
# reopened from GNOME's app grid. (Autostart at login is switched on by the
# app itself on first launch; toggle it from the tray menu.)
set -euo pipefail
DIR="$(cd "$(dirname "$0")/.." && pwd)"
[ -x "$DIR/node_modules/.bin/electron" ] || (cd "$DIR" && npm install)
ELECTRON="$(cd "$DIR" && node -p 'require("electron")')"
APPS="$HOME/.local/share/applications"
mkdir -p "$APPS"
cat > "$APPS/sakura-calendar.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=Sakura Calendar
Comment=Lịch sakura trên màn hình nền
Exec="$ELECTRON" "$DIR" --no-sandbox
Icon=$DIR/assets/icon.png
Terminal=false
Categories=Office;Calendar;
StartupWMClass=sakura-calendar
DESKTOP
update-desktop-database "$APPS" 2>/dev/null || true
echo "Đã thêm Sakura Calendar vào menu ứng dụng: $APPS/sakura-calendar.desktop"
