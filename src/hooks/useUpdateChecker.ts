import { useCallback, useEffect, useState } from 'react';
import { APP_BUILD, APP_VERSION, DEFAULT_UPDATE_FEED_URL } from '../version';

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
      const targetBase = (customUrl !== undefined ? customUrl : feedUrl).trim() || DEFAULT_UPDATE_FEED_URL;
      const cacheBust = `${targetBase}${targetBase.includes('?') ? '&' : '?'}t=${Date.now()}`;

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

        const res = await fetch(cacheBust, { cache: 'no-store' });
        if (!res.ok) throw new Error('Update manifest fetch failed');
        const data = (await res.json()) as Partial<RemoteVersionInfo>;

        const remoteBuild = Number(data.build || 0);
        const remoteVer = String(data.version || APP_VERSION);
        const isNewer =
          remoteBuild > APP_BUILD || compareSemver(remoteVer, APP_VERSION) > 0;

        setLastCheckedAt(Date.now());
        if (isNewer || foundWaitingSw) {
          setRemoteInfo({
            version: remoteVer,
            build: remoteBuild || APP_BUILD + 1,
            releasedAt: data.releasedAt,
            notesEn: data.notesEn,
            notesUr: data.notesUr,
            downloadUrl: data.downloadUrl,
          });
          setStatus('available');
          return true;
        }

        setRemoteInfo({
          version: remoteVer,
          build: remoteBuild || APP_BUILD,
          releasedAt: data.releasedAt,
          notesEn: data.notesEn,
          notesUr: data.notesUr,
          downloadUrl: data.downloadUrl,
        });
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

  // Watch Service Worker waiting updates + automatically re-check the instant internet connects!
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
    if (remoteInfo?.downloadUrl && /^https?:\/\//i.test(remoteInfo.downloadUrl)) {
      window.location.href = remoteInfo.downloadUrl;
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
