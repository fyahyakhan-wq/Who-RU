import { useCallback, useEffect, useState } from 'react';
import {
  APP_BUILD,
  APP_VERSION,
  DEFAULT_UPDATE_FEED_URL,
  GITHUB_DOWNLOADS_URL,
  LOCAL_VERSION_URL,
} from '../version';

const UPDATE_URL_KEY = 'whoru_farfx_update_feed_v1';

export interface RemoteVersionInfo {
  version: string;
  build: number;
  releasedAt?: string;
  notesEn?: string;
  notesUr?: string;
  downloadUrl?: string;
}

export type UpdateStatus = 'idle' | 'checking' | 'up_to_date' | 'available' | 'error' | 'offline';

export function isPackagedDesktopOrMobileApp(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator?.userAgent || '';
  const isElectron = /Electron/i.test(ua);
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  const isCapacitor = Boolean(cap?.isNativePlatform?.());
  return isElectron || isCapacitor;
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

async function fetchManifest(url: string): Promise<RemoteVersionInfo | null> {
  const sep = url.includes('?') ? '&' : '?';
  const res = await fetch(`${url}${sep}t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) return null;
  const data = (await res.json()) as Partial<RemoteVersionInfo>;
  return {
    version: String(data.version || APP_VERSION),
    build: Number(data.build || 0),
    releasedAt: data.releasedAt,
    notesEn: data.notesEn,
    notesUr: data.notesUr,
    downloadUrl: data.downloadUrl || GITHUB_DOWNLOADS_URL,
  };
}

export function useUpdateChecker() {
  const [feedUrl, setFeedUrlState] = useState<string>(() => {
    try {
      return localStorage.getItem(UPDATE_URL_KEY) || '';
    } catch {
      return '';
    }
  });

  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [status, setStatus] = useState<UpdateStatus>('idle');
  const [remoteInfo, setRemoteInfo] = useState<RemoteVersionInfo | null>(null);
  const [swWaiting, setSwWaiting] = useState(false);
  const [lastCheckedAt, setLastCheckedAt] = useState<number | null>(null);

  const setFeedUrl = useCallback((url: string) => {
    const cleaned = url.trim();
    setFeedUrlState(cleaned);
    try {
      if (cleaned) localStorage.setItem(UPDATE_URL_KEY, cleaned);
      else localStorage.removeItem(UPDATE_URL_KEY);
    } catch {
      // ignore storage errors
    }
  }, []);

  const checkForUpdates = useCallback(
    async (customUrl?: string) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        if (swWaiting) {
          setStatus('available');
          return true;
        }
        setStatus('offline');
        return false;
      }

      setStatus('checking');
      const custom = (customUrl !== undefined ? customUrl : feedUrl).trim();
      const candidates = custom
        ? [custom]
        : [DEFAULT_UPDATE_FEED_URL, LOCAL_VERSION_URL];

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

        let best: RemoteVersionInfo | null = null;
        for (const candidate of candidates) {
          try {
            const manifest = await fetchManifest(candidate);
            if (!manifest) continue;
            if (
              !best ||
              manifest.build > best.build ||
              compareSemver(manifest.version, best.version) > 0
            ) {
              best = manifest;
            }
          } catch {
            // try next feed candidate
          }
        }

        if (!best) {
          throw new Error('Could not reach update manifest');
        }

        const isNewer =
          best.build > APP_BUILD || compareSemver(best.version, APP_VERSION) > 0;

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
    },
    [feedUrl, swWaiting],
  );

  // Watch Service Worker waiting updates + automatically re-check when internet connects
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
    }, 1200);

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
    const isRemoteNewer =
      remoteInfo &&
      (remoteInfo.build > APP_BUILD || compareSemver(remoteInfo.version, APP_VERSION) > 0);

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
  }, [remoteInfo]);

  return {
    currentVersion: APP_VERSION,
    currentBuild: APP_BUILD,
    isOnline,
    isPackagedApp: isPackagedDesktopOrMobileApp(),
    feedUrl,
    setFeedUrl,
    status,
    remoteInfo,
    swWaiting,
    lastCheckedAt,
    checkForUpdates,
    applyUpdate,
  };
}
