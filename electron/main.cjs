const { app, BrowserWindow, session, shell } = require('electron');
const path = require('path');
const http = require('http');

let mainWindow = null;

function waitForServer(url, retries = 40) {
  return new Promise((resolve, reject) => {
    const check = (left) => {
      http
        .get(url, () => resolve())
        .on('error', () => {
          if (left <= 0) reject(new Error('Game server startup timeout'));
          else setTimeout(() => check(left - 1), 250);
        });
    };
    check(retries);
  });
}

async function startLocalGameServer() {
  process.env.NODE_ENV = 'production';
  const serverEntry = path.join(__dirname, '..', 'server.mjs');
  const fileUrl = 'file://' + serverEntry.replace(/\\/g, '/');
  await import(fileUrl);
  await waitForServer('http://127.0.0.1:3000/api/health');
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 760,
    title: 'Who RU — FarFX Games',
    autoHideMenuBar: true,
    icon: path.join(__dirname, '..', 'public', 'pwa-512x512.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url) && !url.startsWith('http://127.0.0.1:3000')) {
      void shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    const allowed = ['media', 'pointerLock', 'fullscreen', 'clipboard-sanitized-write'];
    callback(allowed.includes(permission));
  });

  mainWindow.loadURL('http://127.0.0.1:3000');
}

app.whenReady().then(async () => {
  await startLocalGameServer();
  createWindow();
});

app.on('window-all-closed', () => {
  app.quit();
});
