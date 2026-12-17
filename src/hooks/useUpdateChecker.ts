import { useCallback, useEffect, useState } from 'react';
import {
  APP_BUILD,
  APP_VERSION,
  DEFAULT_UPDATE_FEED_URL,
  GITHUB_DOWNLOADS_URL,
  GITHUB_LATEST_RELEASE_API,
  LOCAL_VERSION_URL,
} from '../version';

export interface RemoteVersionInfo {
  version: string;
  build: number;
  releasedAt?: string;
  notesEn?: string;
  notesUr?: string;
  downloadUrl?: string;
  directBinaryUrl?: string;
  assetName?: string;
  fileSizeBytes?: number;
}

export type UpdateStatus = 'idle' | 'checking' | 'up_to_date' | 'available' | 'error' | 'offline';

export interface UpdateDownloadProgress {
  active: boolean;
  phase: 'idle' | 'downloading' | 'installing' | 'done' | 'error';
  downloadedBytes: number;
  totalBytes: number;
  percent: number;
  errorMsg?: string;
}

interface ElectronUpdaterBridge {
  isElectron?: boolean;
  downloadAndInstallUpdate: (url: string) => Promise<{ ok: boolean }>;
  onUpdateProgress: (
    cb: (payload: {
      phase?: 'downloading' | 'installing' | 'error';
      downloadedBytes?: number;
      totalBytes?: number;
      percent?: number;
      errorMsg?: string;
    }) => void,
  ) => () => void;
}

function getElectronBridge(): ElectronUpdaterBridge | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { whoRuElectron?: ElectronUpdaterBridge };
  return w.whoRuElectron || null;
}

export function isPackagedDesktopOrMobileApp(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator?.userAgent || '';
  const isElectron = /Electron/i.test(ua) || Boolean(getElectronBridge()?.isElectron);
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  const isCapacitor = Boolean(cap?.isNativePlatform?.());
  return isElectron || isCapacitor;
}

function isAndroidPlatform(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.()) || /Android/i.test(window.navigator?.userAgent || '');
}

export function formatBytesToMb(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  const mb = bytes / (1024 * 1024);
  return `${mb >= 10 ? mb.toFixed(1) : mb.toFixed(2)} MB`;
}

function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map((n) => Number.parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((n) => Number.parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const da = pa[i] || 0;
    const db = pb[i] || 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

async function fetchJsonManifest(url: string): Promise<RemoteVersionInfo | null> {
  const sep = url.includes('?') ? '&' : '?';
  const res = await fetch(`${url}${sep}t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) return null;
  const data = (await res.json()) as Partial<RemoteVersionInfo>;
  return {
    version: String(data.version || APP_VERSION).replace(/^v/i, ''),
    build: Number(data.build || 0),
    releasedAt: data.releasedAt,
    notesEn: data.notesEn,
    notesUr: data.notesUr,
    downloadUrl: data.downloadUrl || GITHUB_DOWNLOADS_URL,
    directBinaryUrl: data.directBinaryUrl,
    assetName: data.assetName,
    fileSizeBytes: data.fileSizeBytes,
  };
}

interface GitHubReleaseAsset {
  name?: string;
  size?: number;
  browser_download_url?: string;
}

interface GitHubReleaseResponse {
  tag_name?: string;
  html_url?: string;
  body?: string;
  published_at?: string;
  assets?: GitHubReleaseAsset[];
}

async function fetchLatestGitHubRelease(): Promise<RemoteVersionInfo | null> {
  const res = await fetch(GITHUB_LATEST_RELEASE_API, {
    cache: 'no-store',
    headers: { Accept: 'application/vnd.github+json' },
  });
  if (!res.ok) return null;
  const rel = (await res.json()) as GitHubReleaseResponse;
  const version = String(rel.tag_name || '').replace(/^v/i, '').trim();
  if (!version) return null;

  const assets = Array.isArray(rel.assets) ? rel.assets : [];
  const wantApk = isAndroidPlatform();
  const preferredAsset =
    assets.find((a) =>
      wantApk ? /\.apk$/i.test(a.name || '') : /\.exe$/i.test(a.name || ''),
    ) ||
    assets.find((a) => /\.(exe|apk)$/i.test(a.name || ''));

  return {
    version,
    build: 0,
    releasedAt: rel.published_at,
    notesEn: rel.body || undefined,
    downloadUrl: rel.html_url || GITHUB_DOWNLOADS_URL,
    directBinaryUrl: preferredAsset?.browser_download_url,
    assetName: preferredAsset?.name,
    fileSizeBytes: preferredAsset?.size,
  };
}

const INITIAL_PROGRESS: UpdateDownloadProgress = {
  active: false,
  phase: 'idle',
  downloadedBytes: 0,
  totalBytes: 0,
  percent: 0,
};

export function useUpdateChecker() {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [status, setStatus] = useState<UpdateStatus>('idle');
  const [remoteInfo, setRemoteInfo] = useState<RemoteVersionInfo | null>(null);
  const [swWaiting, setSwWaiting] = useState(false);
  const [lastCheckedAt, setLastCheckedAt] = useState<number | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<UpdateDownloadProgress>(INITIAL_PROGRESS);

  // Listen to native Electron download progress events
  useEffect(() => {
    const bridge = getElectronBridge();
    if (!bridge) return;
    return bridge.onUpdateProgress((p) => {
      setDownloadProgress({
        active: p.phase === 'downloading' || p.phase === 'installing',
        phase: p.phase || 'downloading',
        downloadedBytes: p.downloadedBytes || 0,
        totalBytes: p.totalBytes || 0,
        percent: p.percent || 0,
        errorMsg: p.errorMsg,
      });
    });
  }, []);

  const checkForUpdates = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      if (swWaiting) {
        setStatus('available');
        return true;
      }
      setStatus('offline');
      return false;
    }

    setStatus('checking');
    let foundWaitingSw = swWaiting;

    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          if (reg.waiting) foundWaitingSw = true;
          await reg.update().catch(() => {});
          if (reg.waiting) foundWaitingSw = true;
          setSwWaiting(foundWaitingSw);
        }
      }

      const [feedResult, releaseResult, localResult] = await Promise.allSettled([
        fetchJsonManifest(DEFAULT_UPDATE_FEED_URL),
        fetchLatestGitHubRelease(),
        fetchJsonManifest(LOCAL_VERSION_URL),
      ]);

      const feedManifest = feedResult.status === 'fulfilled' ? feedResult.value : null;
      const relManifest = releaseResult.status === 'fulfilled' ? releaseResult.value : null;
      const localManifest = localResult.status === 'fulfilled' ? localResult.value : null;

      const candidates = [feedManifest, relManifest, localManifest].filter(
        (m): m is RemoteVersionInfo => Boolean(m),
      );

      if (candidates.length === 0) {
        throw new Error('Could not reach update server');
      }

      let best = candidates[0];
      for (const item of candidates.slice(1)) {
        const cmp = compareSemver(item.version, best.version);
        if (cmp > 0 || (cmp === 0 && item.build > best.build)) {
          best = item;
        }
      }

      // Attach binary size & direct asset download URL from GitHub Release if available
      if (relManifest && compareSemver(relManifest.version, best.version) >= 0) {
        best = {
          ...best,
          directBinaryUrl: relManifest.directBinaryUrl || best.directBinaryUrl,
          assetName: relManifest.assetName || best.assetName,
          fileSizeBytes: relManifest.fileSizeBytes || best.fileSizeBytes,
          downloadUrl: relManifest.downloadUrl || best.downloadUrl,
        };
      }

      const isNewer =
        compareSemver(best.version, APP_VERSION) > 0 || best.build > APP_BUILD;

      setLastCheckedAt(Date.now());
      setRemoteInfo({
        ...best,
        build: best.build || (isNewer ? APP_BUILD + 1 : APP_BUILD),
        downloadUrl: best.downloadUrl || GITHUB_DOWNLOADS_URL,
      });

      if (isNewer || foundWaitingSw) {
        setStatus('available');
        return true;
      }

      setStatus('up_to_date');
      return false;
    } catch {
      setLastCheckedAt(Date.now());
      if (foundWaitingSw) {
        setStatus('available');
        return true;
      }
      setStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error');
      return false;
    }
  }, [swWaiting]);

  // Watch Service Worker waiting updates + automatically re-check on reconnect
  useEffect(() => {
    let active = true;

    const attachSwListeners = async () => {
      if (!('serviceWorker' in navigator)) return;
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        if (!active || !reg) return;
        if (reg.waiting) {
          setSwWaiting(true);
          setStatus('available');
        }
        reg.addEventListener('updatefound', () => {
          const worker = reg.installing;
          if (!worker) return;
          worker.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) {
              setSwWaiting(true);
              setStatus('available');
            }
          });
        });
      } catch {
        // ignore
      }
    };

    void attachSwListeners();

    const onOnline = () => {
      setIsOnline(true);
      if (active) void checkForUpdates();
    };
    const onOffline = () => {
      setIsOnline(false);
      if (!swWaiting) setStatus('offline');
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && navigator.onLine && active) {
        void checkForUpdates();
      }
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisibility);

    const initialTimer = window.setTimeout(() => {
      if (active) void checkForUpdates();
    }, 900);

    const pollTimer = window.setInterval(() => {
      if (active && navigator.onLine) void checkForUpdates();
    }, 60000);

    return () => {
      active = false;
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearTimeout(initialTimer);
      window.clearInterval(pollTimer);
    };
  }, [checkForUpdates, swWaiting]);

  const applyUpdate = useCallback(async () => {
    if (downloadProgress.active) return;

    const electronBridge = getElectronBridge();
    const binaryUrl = remoteInfo?.directBinaryUrl;

    // 1. Electron Windows EXE: native in-app download with real MB & % progress + silent install
    if (electronBridge && binaryUrl) {
      setDownloadProgress({
        active: true,
        phase: 'downloading',
        downloadedBytes: 0,
        totalBytes: remoteInfo?.fileSizeBytes || 0,
        percent: 0,
      });
      try {
        await electronBridge.downloadAndInstallUpdate(binaryUrl);
        return;
      } catch (err) {
        setDownloadProgress({
          active: false,
          phase: 'error',
          downloadedBytes: 0,
          totalBytes: remoteInfo?.fileSizeBytes || 0,
          percent: 0,
          errorMsg: err instanceof Error ? err.message : 'Download failed',
        });
        return;
      }
    }

    // 2. Direct binary URL in APK / Browser: stream-download in-app with live MB & % progress bar
    if (binaryUrl && /^https?:\/\//i.test(binaryUrl)) {
      const knownTotal = remoteInfo?.fileSizeBytes || 0;
      setDownloadProgress({
        active: true,
        phase: 'downloading',
        downloadedBytes: 0,
        totalBytes: knownTotal,
        percent: 0,
      });
      try {
        const res = await fetch(binaryUrl);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const headerLen = Number(res.headers.get('content-length') || 0);
        const totalBytes = headerLen || knownTotal;

        if (res.body) {
          const reader = res.body.getReader();
          const chunks: BlobPart[] = [];
          let downloadedBytes = 0;

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) {
              chunks.push(value);
              downloadedBytes += value.byteLength;
              const percent =
                totalBytes > 0 ? Math.min(99, Math.round((downloadedBytes / totalBytes) * 100)) : 50;
              setDownloadProgress({
                active: true,
                phase: 'downloading',
                downloadedBytes,
                totalBytes: totalBytes || downloadedBytes,
                percent,
              });
            }
          }

          const blob = new Blob(chunks);
          const blobUrl = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = blobUrl;
          a.download = remoteInfo?.assetName || `Who-RU-v${remoteInfo?.version || 'update'}`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          window.setTimeout(() => URL.revokeObjectURL(blobUrl), 4000);

          setDownloadProgress({
            active: false,
            phase: 'done',
            downloadedBytes,
            totalBytes: totalBytes || downloadedBytes,
            percent: 100,
          });
          return;
        }
      } catch {
        // Fallback cleanly to opening the release download URL
      }
      setDownloadProgress(INITIAL_PROGRESS);
    }

    // 3. Fallback link if Release binary hasn't been attached yet on GitHub
    const isRemoteNewer =
      remoteInfo &&
      (compareSemver(remoteInfo.version, APP_VERSION) > 0 || remoteInfo.build > APP_BUILD);

    if ((isPackagedDesktopOrMobileApp() || isRemoteNewer) && remoteInfo?.downloadUrl && /^https?:\/\//i.test(remoteInfo.downloadUrl)) {
      const a = document.createElement('a');
      a.href = remoteInfo.downloadUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }

    // 4. PWA Service Worker reload
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        await reg?.update().catch(() => {});
        if (reg?.waiting) {
          let reloaded = false;
          const finishReload = () => {
            if (reloaded) return;
            reloaded = true;
            window.location.reload();
          };
          navigator.serviceWorker.addEventListener('controllerchange', finishReload, { once: true });
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
          window.setTimeout(finishReload, 1200);
          return;
        }
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // ignore cleanup errors
    }
    window.location.reload();
  }, [downloadProgress.active, remoteInfo]);

  return {
    currentVersion: APP_VERSION,
    currentBuild: APP_BUILD,
    isOnline,
    isPackagedApp: isPackagedDesktopOrMobileApp(),
    status,
    remoteInfo,
    swWaiting,
    lastCheckedAt,
    downloadProgress,
    checkForUpdates,
    applyUpdate,
  };
}
