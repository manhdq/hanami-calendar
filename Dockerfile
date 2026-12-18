# Hanami Calendar in a container. It is a desktop (Electron) app, so the
# container draws on the host's X11 display: see docker-compose.yml / README.
FROM node:22-bookworm-slim

# Electron runtime libraries, fonts for Vietnamese/Japanese text and emoji,
# libnotify for reminders.
RUN apt-get update && apt-get install -y --no-install-recommends \
      libgtk-3-0 libnss3 libasound2 libgbm1 libxss1 libxtst6 libx11-xcb1 \
      libxkbcommon0 libdrm2 libatk-bridge2.0-0 libcups2 libsecret-1-0 \
      libnotify4 libayatana-appindicator3-1 dbus-x11 libgl1 \
      fonts-noto-cjk fonts-noto-color-emoji fonts-dejavu-core \
      ca-certificates tzdata \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json package-lock.json ./
# Electron fetches its binary lazily on first run; do it at build time instead.
RUN npm ci && node node_modules/electron/install.js && npm cache clean --force
COPY . .

# Run as the unprivileged "node" user (uid 1000, usually matches the host user,
# which X11 socket access needs).
RUN mkdir -p /home/node/.config/sakura-calendar && chown -R node:node /home/node /app
USER node

ENV SAKURA_NO_AUTOSTART=1 \
    ELECTRON_DISABLE_SECURITY_WARNINGS=1
CMD ["npx", "electron", ".", "--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"]
