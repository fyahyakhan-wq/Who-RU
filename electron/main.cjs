const { app, BrowserWindow, ipcMain, net, session, shell } = require('electron');
const path = require('path');
const http = require('http');
const fs = require('fs');
const { spawn } = require('child_process');

let mainWindow = null;

const SPLASH_HTML = `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      html, body {
        margin: 0;
        width: 100%;
        height: 100%;
        background: radial-gradient(circle at center, #0e1a2e 0%, #060a12 100%);
        color: #f4efe6;
        font-family: system-ui, -apple-system, Segoe UI, sans-serif;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        overflow: hidden;
      }
      .title {
        font-size: 38px;
        font-weight: 800;
        letter-spacing: 0.14em;
        color: #d4a353;
        margin-bottom: 10px;
      }
      .sub {
        font-size: 13px;
        color: #94a3b8;
        letter-spacing: 0.18em;
        text-transform: uppercase;
      }
      .bar {
        margin-top: 24px;
        width: 220px;
        height: 4px;
        border-radius: 999px;
        background: rgba(255,255,255,0.1);
        overflow: hidden;
      }
      .fill {
        width: 45%;
        height: 100%;
        background: #d4a353;
        border-radius: 999px;
        animation: slide 1.1s infinite ease-in-out;
      }
      @keyframes slide {
        0% { transform: translateX(-110%); }
        100% { transform: translateX(260%); }
      }
    </style>
  </head>
  <body>
    <div class="title">WHO RU</div>
    <div class="sub">FarFX Games · Preparing Deck</div>
    <div class="bar"><div class="fill"></div></div>
  </body>
</html>`;

function waitForServer(url, retries = 150) {
  return new Promise((resolve, reject) => {
    const check = (left) => {
      http
        .get(url, (res) => {
          res.resume();
          resolve();
        })
        .on('error', () => {
          if (left <= 0) reject(new Error('Game server startup timeout'));
          else setTimeout(() => check(left - 1), 60);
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

function sendUpdaterProgress(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('updater:progress', payload);
  }
}

function downloadFileWithProgress(url, destPath) {
  return new Promise((resolve, reject) => {
    const request = net.request({ method: 'GET', url, redirect: 'follow' });
    let lastEmit = 0;

    request.on('response', (response) => {
      if (response.statusCode >= 400) {
        reject(new Error(`HTTP ${response.statusCode}`));
        return;
      }

      const rawLen = response.headers['content-length'];
      const totalBytes = Number(Array.isArray(rawLen) ? rawLen[0] : rawLen) || 0;
      let downloadedBytes = 0;

      const out = fs.createWriteStream(destPath);
      out.on('error', (err) => reject(err));

      response.on('data', (chunk) => {
        downloadedBytes += chunk.length;
        out.write(chunk);
        const now = Date.now();
        if (now - lastEmit >= 90) {
          lastEmit = now;
          const percent = totalBytes > 0 ? Math.min(99, Math.round((downloadedBytes / totalBytes) * 100)) : 0;
          sendUpdaterProgress({
            phase: 'downloading',
            downloadedBytes,
            totalBytes,
            percent,
          });
        }
      });

      response.on('end', () => {
        out.end(() => {
          sendUpdaterProgress({
            phase: 'installing',
            downloadedBytes,
            totalBytes: totalBytes || downloadedBytes,
            percent: 100,
          });
          resolve({ downloadedBytes, totalBytes: totalBytes || downloadedBytes });
        });
      });

      response.on('error', (err) => {
        out.destroy();
        reject(err);
      });
    });

    request.on('error', (err) => reject(err));
    request.end();
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 760,
    backgroundColor: '#070b12',
    title: 'Who RU — FarFX Games',
    autoHideMenuBar: true,
    icon: path.join(__dirname, '..', 'public', 'pwa-512x512.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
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

  void mainWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(SPLASH_HTML));
}

ipcMain.handle('updater:download-install', async (_event, downloadUrl) => {
  if (typeof downloadUrl !== 'string' || !/^https:\/\//i.test(downloadUrl)) {
    throw new Error('Invalid update download URL');
  }
  const destPath = path.join(app.getPath('temp'), `Who-RU-Update-${Date.now()}.exe`);
  try {
    await downloadFileWithProgress(downloadUrl, destPath);
    const child = spawn(destPath, ['/S'], {
      detached: true,
      stdio: 'ignore',
    });
    child.unref();
    setTimeout(() => {
      app.quit();
    }, 550);
    return { ok: true };
  } catch (err) {
    sendUpdaterProgress({
      phase: 'error',
      downloadedBytes: 0,
      totalBytes: 0,
      percent: 0,
      errorMsg: err instanceof Error ? err.message : 'Download failed',
    });
    throw err;
  }
});

app.whenReady().then(async () => {
  createWindow();
  await startLocalGameServer();
  if (mainWindow && !mainWindow.isDestroyed()) {
    void mainWindow.loadURL('http://127.0.0.1:3000');
  }
});

app.on('window-all-closed', () => {
  app.quit();
});
