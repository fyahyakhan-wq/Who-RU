const { app, BrowserWindow, ipcMain, session, shell } = require('electron');
const path = require('path');
const http = require('http');
const https = require('https');
const fs = require('fs');
const crypto = require('crypto');
const { spawn } = require('child_process');

// Prevent Chromium net::ERR_HTTP2_PROTOCOL_ERROR on Windows / GitHub CDN
app.commandLine.appendSwitch('disable-http2');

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

function resolveBundledSubpath(...parts) {
  const direct = path.join(__dirname, '..', ...parts);
  const unpacked = direct.replace(/app\.asar([\\/])/i, 'app.asar.unpacked$1');
  if (unpacked !== direct && fs.existsSync(unpacked)) return unpacked;
  return direct;
}

function getOtaBaseDir() {
  return path.join(app.getPath('userData'), 'ota-patch');
}

function getOtaDistDir() {
  return path.join(getOtaBaseDir(), 'dist');
}

function readJsonSafe(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function getActiveRootDir() {
  const bundledDist = resolveBundledSubpath('dist');
  const otaDist = getOtaDistDir();
  if (fs.existsSync(path.join(otaDist, 'index.html'))) {
    const bundledVer =
      readJsonSafe(path.join(bundledDist, 'version.json')) ||
      readJsonSafe(resolveBundledSubpath('public', 'version.json'));
    const otaVer = readJsonSafe(path.join(otaDist, 'version.json'));
    if (otaVer && Number(otaVer.build || 0) >= Number(bundledVer?.build || 0)) {
      return otaDist;
    }
  }
  return bundledDist;
}

function findLocalFile(relPath) {
  const active = getActiveRootDir();
  const bundled = resolveBundledSubpath('dist');
  const normalized = relPath.replace(/^\/+/, '');
  const activeCandidate = path.resolve(active, normalized);
  if (activeCandidate.startsWith(path.resolve(active)) && fs.existsSync(activeCandidate)) {
    return activeCandidate;
  }
  const bundledCandidate = path.resolve(bundled, normalized);
  if (bundledCandidate.startsWith(path.resolve(bundled)) && fs.existsSync(bundledCandidate)) {
    return bundledCandidate;
  }
  return null;
}

function sha256File(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function nodeGetResponse(targetUrl, redirectsLeft = 8) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(targetUrl);
    } catch (err) {
      reject(err);
      return;
    }
    const client = parsed.protocol === 'http:' ? http : https;
    const req = client.get(
      parsed,
      {
        headers: {
          'User-Agent': 'WhoRU-Updater/5.2.4',
          Accept: '*/*',
          'Cache-Control': 'no-cache, no-store, max-age=0',
          Pragma: 'no-cache',
          Connection: 'close',
        },
      },
      (response) => {
        const status = response.statusCode || 0;
        const location = response.headers.location;
        if (location && [301, 302, 303, 307, 308].includes(status)) {
          response.resume();
          if (redirectsLeft <= 0) {
            reject(new Error('Too many redirects'));
            return;
          }
          const nextUrl = new URL(location, parsed).toString();
          resolve(nodeGetResponse(nextUrl, redirectsLeft - 1));
          return;
        }
        if (status >= 400 || status === 0) {
          response.resume();
          reject(new Error(`HTTP ${status}`));
          return;
        }
        resolve(response);
      },
    );
    req.setTimeout(25000, () => {
      req.destroy(new Error('Network request timeout'));
    });
    req.on('error', (err) => reject(err));
  });
}

async function netFetchBuffer(targetUrl, onChunk, retries = 2) {
  let lastErr = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await nodeGetResponse(targetUrl);
      return await new Promise((resolve, reject) => {
        const chunks = [];
        response.on('data', (chunk) => {
          chunks.push(chunk);
          if (onChunk) onChunk(chunk.length);
        });
        response.on('end', () => resolve(Buffer.concat(chunks)));
        response.on('error', (err) => reject(err));
      });
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      }
    }
  }
  throw lastErr || new Error('Network fetch failed');
}

async function resolveOtaRawSource(manifestUrl, fallbackBaseUrl) {
  const cleanBase = String(fallbackBaseUrl || '').replace(/\/+$/, '');
  const otaBranchMatch = cleanBase.match(
    /^https:\/\/raw\.githubusercontent\.com\/([^/]+\/[^/]+)\/([^/]+)$/i,
  );
  if (otaBranchMatch && manifestUrl.includes('raw.githubusercontent.com')) {
    const repoSlug = otaBranchMatch[1];
    const branch = otaBranchMatch[2];
    if (/^[a-f0-9]{40}$/i.test(branch)) {
      return { manifestUrl, rawBaseUrl: cleanBase };
    }
    try {
      const apiBuf = await netFetchBuffer(
        `https://api.github.com/repos/${repoSlug}/branches/${branch}?t=${Date.now()}`,
        undefined,
        0,
      );
      const info = JSON.parse(apiBuf.toString('utf8'));
      const sha = info?.commit?.sha;
      if (typeof sha === 'string' && /^[a-f0-9]{40}$/i.test(sha)) {
        return {
          manifestUrl: `https://raw.githubusercontent.com/${repoSlug}/${sha}/patch-manifest.json`,
          rawBaseUrl: `https://raw.githubusercontent.com/${repoSlug}/${sha}`,
        };
      }
    } catch {
      // fallback cleanly if GitHub API is rate-limited
    }
  }
  return { manifestUrl, rawBaseUrl: cleanBase };
}

function computeDeltaPlan(manifest) {
  const files = Array.isArray(manifest.files) ? manifest.files : [];
  const changedFiles = [];
  const unchangedFiles = [];

  for (const item of files) {
    if (!item || typeof item.path !== 'string' || item.path.includes('..')) continue;
    const localPath = findLocalFile(item.path);
    if (localPath) {
      try {
        if (sha256File(localPath) === item.sha256) {
          unchangedFiles.push({ ...item, localPath });
          continue;
        }
      } catch {
        // re-download if unreadable
      }
    }
    changedFiles.push(item);
  }

  const deltaBytes = changedFiles.reduce((sum, f) => sum + Number(f.size || 0), 0);
  const totalBytes = files.reduce((sum, f) => sum + Number(f.size || 0), 0);
  return { changedFiles, unchangedFiles, deltaBytes, totalBytes, totalFiles: files.length };
}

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
  const otaBase = getOtaBaseDir();
  const otaDist = getOtaDistDir();
  process.env.WHO_RU_OTA_DIR = otaDist;
  let serverEntry = path.join(__dirname, '..', 'server.mjs');
  const otaServerEntry = path.join(otaBase, 'server.mjs');
  if (fs.existsSync(otaServerEntry)) {
    const bundledVer =
      readJsonSafe(path.join(resolveBundledSubpath('dist'), 'version.json')) ||
      readJsonSafe(resolveBundledSubpath('public', 'version.json'));
    const otaVer = readJsonSafe(path.join(otaDist, 'version.json'));
    if (otaVer && Number(otaVer.build || 0) >= Number(bundledVer?.build || 0)) {
      serverEntry = otaServerEntry;
    }
  }
  const fileUrl = 'file://' + serverEntry.replace(/\\/g, '/');
  await import(fileUrl);
  await waitForServer('http://127.0.0.1:3000/api/health');
}

function sendUpdaterProgress(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('updater:progress', payload);
  }
}

async function downloadFileWithProgress(targetUrl, destPath, retries = 2) {
  let lastErr = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await nodeGetResponse(targetUrl);
      return await new Promise((resolve, reject) => {
        const rawLen = response.headers['content-length'];
        const totalBytes = Number(Array.isArray(rawLen) ? rawLen[0] : rawLen) || 0;
        let downloadedBytes = 0;
        let lastEmit = 0;

        const out = fs.createWriteStream(destPath);
        let settled = false;
        const fail = (err) => {
          if (settled) return;
          settled = true;
          out.destroy();
          try {
            if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
          } catch {
            // ignore partial file cleanup
          }
          reject(err);
        };

        out.on('error', fail);
        response.on('error', fail);

        response.on('data', (chunk) => {
          downloadedBytes += chunk.length;
          if (!out.write(chunk)) {
            response.pause();
            out.once('drain', () => response.resume());
          }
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
            if (settled) return;
            settled = true;
            sendUpdaterProgress({
              phase: 'installing',
              downloadedBytes,
              totalBytes: totalBytes || downloadedBytes,
              percent: 100,
            });
            resolve({ downloadedBytes, totalBytes: totalBytes || downloadedBytes });
          });
        });
      });
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
      }
    }
  }
  throw lastErr || new Error('Installer download failed');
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

  const getCleanChromeUserAgent = (rawUa) =>
    String(rawUa || '')
      .replace(/Electron\/[^\s]+\s?/gi, '')
      .replace(/WhoRU[^\s]*\s?/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim();

  const isAuthPopupUrl = (rawUrl) => {
    if (!rawUrl || rawUrl === 'about:blank' || rawUrl.startsWith('about:')) return true;
    try {
      const host = new URL(rawUrl).hostname.toLowerCase();
      return (
        host === 'accounts.google.com' ||
        host === 'apis.google.com' ||
        host === 'myaccount.google.com' ||
        host === 'consent.google.com' ||
        host === 'accounts.youtube.com' ||
        host === 'scenic-crawler-v5zxv.firebaseapp.com' ||
        host.endsWith('.firebaseapp.com') ||
        host.endsWith('.web.app') ||
        host.endsWith('.googleusercontent.com') ||
        host.endsWith('.google.com') ||
        host.endsWith('.gstatic.com') ||
        host === '127.0.0.1' ||
        host === 'localhost'
      );
    } catch {
      return false;
    }
  };

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAuthPopupUrl(url)) {
      const bounds = mainWindow && !mainWindow.isDestroyed() ? mainWindow.getBounds() : null;
      const popupW = 500;
      const popupH = 660;
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: popupW,
          height: popupH,
          x: bounds ? Math.round(bounds.x + (bounds.width - popupW) / 2) : undefined,
          y: bounds ? Math.round(bounds.y + (bounds.height - popupH) / 2) : undefined,
          parent: mainWindow || undefined,
          modal: false,
          autoHideMenuBar: true,
          title: 'Sign in with Google — Who RU',
          backgroundColor: '#ffffff',
          resizable: true,
          webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
          },
        },
      };
    }
    if (/^https?:\/\//i.test(url) && !url.startsWith('http://127.0.0.1:3000')) {
      void shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  // Strip Electron token from OAuth popup User-Agent so Google never blocks the sign-in window
  mainWindow.webContents.on('did-create-window', (childWindow) => {
    try {
      const cleanUa = getCleanChromeUserAgent(childWindow.webContents.getUserAgent());
      if (cleanUa) childWindow.webContents.setUserAgent(cleanUa);
      childWindow.webContents.setWindowOpenHandler(({ url }) => {
        if (isAuthPopupUrl(url)) {
          return { action: 'allow' };
        }
        if (/^https?:\/\//i.test(url)) {
          void shell.openExternal(url);
        }
        return { action: 'deny' };
      });
    } catch {
      // non-fatal UA setup
    }
  });

  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    const allowed = ['media', 'pointerLock', 'fullscreen', 'clipboard-sanitized-write'];
    callback(allowed.includes(permission));
  });

  void mainWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(SPLASH_HTML));
}

// Inspect changed files & exact delta download size without downloading unchanged files
ipcMain.handle('updater:inspect-delta', async (_event, manifestUrl) => {
  if (typeof manifestUrl !== 'string' || !/^https:\/\//i.test(manifestUrl)) {
    throw new Error('Invalid manifest URL');
  }
  const resolved = await resolveOtaRawSource(
    manifestUrl,
    manifestUrl.replace(/\/patch-manifest\.json.*$/i, ''),
  );
  const sep = resolved.manifestUrl.includes('?') ? '&' : '?';
  const buf = await netFetchBuffer(`${resolved.manifestUrl}${sep}t=${Date.now()}`);
  const manifest = JSON.parse(buf.toString('utf8'));
  const plan = computeDeltaPlan(manifest);
  return {
    ok: true,
    version: String(manifest.version || ''),
    build: Number(manifest.build || 0),
    changedCount: plan.changedFiles.length,
    totalFiles: plan.totalFiles,
    deltaBytes: plan.deltaBytes,
    totalBytes: plan.totalBytes,
  };
});

// Download ONLY changed files into userData/ota-patch/dist and hot-reload in-place
ipcMain.handle('updater:apply-delta', async (_event, manifestUrl, rawBaseUrl) => {
  if (
    typeof manifestUrl !== 'string' ||
    !/^https:\/\//i.test(manifestUrl) ||
    typeof rawBaseUrl !== 'string' ||
    !/^https:\/\//i.test(rawBaseUrl)
  ) {
    throw new Error('Invalid OTA patch URL');
  }

  const otaBase = getOtaBaseDir();
  const otaDist = getOtaDistDir();
  const staging = path.join(otaBase, 'staging');
  const resolved = await resolveOtaRawSource(manifestUrl, rawBaseUrl);
  const cleanBase = resolved.rawBaseUrl;

  try {
    const sep = resolved.manifestUrl.includes('?') ? '&' : '?';
    const manifestBuf = await netFetchBuffer(`${resolved.manifestUrl}${sep}t=${Date.now()}`);
    const manifest = JSON.parse(manifestBuf.toString('utf8'));
    const plan = computeDeltaPlan(manifest);

    fs.rmSync(staging, { recursive: true, force: true });
    fs.mkdirSync(staging, { recursive: true });

    // Copy unchanged files locally (0 network bytes)
    for (const item of plan.unchangedFiles) {
      const dest = path.join(staging, item.path);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(item.localPath, dest);
    }

    // Download ONLY changed files concurrently (up to 6 parallel workers)
    let downloadedBytes = 0;
    const totalBytes = Math.max(1, plan.deltaBytes);
    let lastEmit = 0;
    let queueIdx = 0;
    const queue = plan.changedFiles;
    const workerCount = Math.min(6, Math.max(1, queue.length));

    const runWorker = async () => {
      while (queueIdx < queue.length) {
        const item = queue[queueIdx++];
        const cleanPath = String(item.path || '').replace(/^\/+/, '');
        const fileUrl = `${cleanBase}/${cleanPath}?v=${encodeURIComponent(manifest.version || Date.now())}`;
        const fileBuf = await netFetchBuffer(fileUrl, (chunkLen) => {
          downloadedBytes += chunkLen;
          const now = Date.now();
          if (now - lastEmit >= 70) {
            lastEmit = now;
            const percent = Math.min(99, Math.round((downloadedBytes / totalBytes) * 100));
            sendUpdaterProgress({
              phase: 'downloading',
              downloadedBytes,
              totalBytes: plan.deltaBytes,
              percent,
            });
          }
        });

        if (item.sha256) {
          const digest = crypto.createHash('sha256').update(fileBuf).digest('hex');
          if (digest !== item.sha256) {
            throw new Error(`Checksum mismatch for ${item.path}`);
          }
        }

        const dest = path.join(staging, cleanPath);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, fileBuf);
      }
    };

    await Promise.all(Array.from({ length: workerCount }, () => runWorker()));

    // Ensure staging/version.json always matches manifest so server.ts activates this OTA patch
    const stagingVerPath = path.join(staging, 'version.json');
    const existingVer = readJsonSafe(stagingVerPath);
    if (!existingVer || Number(existingVer.build || 0) < Number(manifest.build || 0)) {
      fs.writeFileSync(
        stagingVerPath,
        JSON.stringify(
          {
            ...(existingVer || {}),
            version: String(manifest.version || ''),
            build: Number(manifest.build || 0),
          },
          null,
          2,
        ),
      );
    }

    fs.writeFileSync(path.join(staging, 'patch-manifest.json'), JSON.stringify(manifest, null, 2));

    sendUpdaterProgress({
      phase: 'installing',
      downloadedBytes: plan.deltaBytes,
      totalBytes: plan.deltaBytes,
      percent: 100,
    });

    // Windows-safe directory swap (handles antivirus/Chromium EPERM/EBUSY file locks)
    fs.mkdirSync(path.dirname(otaDist), { recursive: true });
    let swapped = false;
    for (let attempt = 0; attempt < 3 && !swapped; attempt++) {
      try {
        fs.rmSync(otaDist, { recursive: true, force: true });
        fs.renameSync(staging, otaDist);
        swapped = true;
      } catch {
        await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
      }
    }
    if (!swapped) {
      fs.mkdirSync(otaDist, { recursive: true });
      fs.cpSync(staging, otaDist, { recursive: true, force: true });
      fs.rmSync(staging, { recursive: true, force: true });
    }
    process.env.WHO_RU_OTA_DIR = otaDist;

    if (mainWindow && !mainWindow.isDestroyed()) {
      await mainWindow.webContents.session.clearCache().catch(() => {});
      await mainWindow.webContents.session
        .clearStorageData({ storages: ['serviceworkers', 'cachestorage'] })
        .catch(() => {});
      sendUpdaterProgress({
        phase: 'done',
        downloadedBytes: plan.deltaBytes,
        totalBytes: plan.deltaBytes,
        percent: 100,
      });
      setTimeout(() => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.reloadIgnoringCache();
        }
      }, 450);
    }

    return {
      ok: true,
      changedCount: plan.changedFiles.length,
      deltaBytes: plan.deltaBytes,
    };
  } catch (err) {
    fs.rmSync(staging, { recursive: true, force: true });
    sendUpdaterProgress({
      phase: 'error',
      downloadedBytes: 0,
      totalBytes: 0,
      percent: 0,
      errorMsg: err instanceof Error ? err.message : 'Patch update failed',
    });
    throw err;
  }
});

// Fallback full-installer updater
ipcMain.handle('updater:download-install', async (_event, downloadUrl) => {
  if (typeof downloadUrl !== 'string' || !/^https:\/\//i.test(downloadUrl)) {
    throw new Error('Invalid update download URL');
  }
  const destPath = path.join(app.getPath('temp'), `Who-RU-Update-${Date.now()}.exe`);
  try {
    await downloadFileWithProgress(downloadUrl, destPath);
    const stat = fs.existsSync(destPath) ? fs.statSync(destPath) : null;
    if (!stat || stat.size < 100 * 1024) {
      throw new Error('Downloaded installer was incomplete. Please try again.');
    }

    // Use shell.openPath first so Windows UAC/SmartScreen & NSIS oneClick installer always launch cleanly
    const openErr = await shell.openPath(destPath);
    if (openErr) {
      const child = spawn(destPath, [], {
        detached: true,
        stdio: 'ignore',
      });
      await new Promise((resolve, reject) => {
        let done = false;
        child.once('error', (err) => {
          if (!done) {
            done = true;
            reject(err);
          }
        });
        child.once('spawn', () => {
          if (!done) {
            done = true;
            resolve();
          }
        });
        setTimeout(() => {
          if (!done) {
            done = true;
            resolve();
          }
        }, 1200);
      });
      child.unref();
    }

    sendUpdaterProgress({
      phase: 'done',
      downloadedBytes: stat.size,
      totalBytes: stat.size,
      percent: 100,
    });
    setTimeout(() => {
      app.quit();
    }, 900);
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

ipcMain.handle('auth:open-external', async (_event, rawUrl) => {
  if (typeof rawUrl !== 'string') {
    throw new Error('Invalid URL');
  }
  const allowed =
    /^http:\/\/(localhost|127\.0\.0\.1):3000\//i.test(rawUrl) || /^https:\/\//i.test(rawUrl);
  if (!allowed) {
    throw new Error('Blocked external URL');
  }
  await shell.openExternal(rawUrl);
  return { ok: true };
});

ipcMain.handle('app:quit', () => {
  app.quit();
  return { ok: true };
});

app.whenReady().then(async () => {
  createWindow();
  await startLocalGameServer();
  // Purge stale Workbox service workers & cachestorage (keeps localStorage/IndexedDB intact!)
  await session.defaultSession
    .clearStorageData({ storages: ['serviceworkers', 'cachestorage'] })
    .catch(() => {});
  await session.defaultSession.clearCache().catch(() => {});
  if (mainWindow && !mainWindow.isDestroyed()) {
    void mainWindow.loadURL('http://127.0.0.1:3000');
  }
});

app.on('window-all-closed', () => {
  app.quit();
});
