import { useCallback, useEffect, useState } from 'react';
import {
  APP_BUILD,
  APP_VERSION,
  DEFAULT_UPDATE_FEED_URL,
  GITHUB_DOWNLOADS_URL,
  GITHUB_LATEST_RELEASE_API,
  LOCAL_VERSION_URL,
  OTA_PATCH_BASE_URL,
  OTA_PATCH_MANIFEST_URL,
} from '../version';

const RELEASE_PATCH_MANIFEST_URL =
  'https://github.com/fyahyakhan-wq/Who-RU/releases/latest/download/patch-manifest.json';
const OTA_BRANCH_API_URL =
  'https://api.github.com/repos/fyahyakhan-wq/Who-RU/branches/ota-patch';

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
  changedFilesCount?: number;
  totalFilesCount?: number;
  isDeltaPatch?: boolean;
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

interface PatchManifestFile {
  path: string;
  sha256: string;
  size: number;
}

interface PatchManifest {
  version: string;
  build: number;
  totalBytes: number;
  files: PatchManifestFile[];
}

interface WebDeltaPlan {
  remoteManifest: PatchManifest;
  patchBaseUrl: string;
  changedFiles: PatchManifestFile[];
  deltaBytes: number;
  totalBytes: number;
  totalFiles: number;
}

interface ElectronDeltaInspection {
  ok: boolean;
  version: string;
  build: number;
  changedCount: number;
  totalFiles: number;
  deltaBytes: number;
  totalBytes: number;
}

interface ElectronUpdaterBridge {
  isElectron?: boolean;
  inspectDeltaUpdate?: (manifestUrl: string) => Promise<ElectronDeltaInspection>;
  applyDeltaUpdate?: (
    manifestUrl: string,
    rawBaseUrl: string,
  ) => Promise<{ ok: boolean; changedCount: number; deltaBytes: number }>;
  downloadAndInstallUpdate: (url: string) => Promise<{ ok: boolean }>;
  openExternal?: (url: string) => Promise<{ ok: boolean }>;
  onUpdateProgress: (
    cb: (payload: {
      phase?: 'downloading' | 'installing' | 'done' | 'error';
      downloadedBytes?: number;
      totalBytes?: number;
      percent?: number;
      errorMsg?: string;
    }) => void,
  ) => () => void;
}

const OTA_CACHE_NAME = 'whoru-ota-patch-v1';
const OTA_MANIFEST_STORAGE_KEY = 'whoru_ota_manifest_v1';

function getElectronBridge(): ElectronUpdaterBridge | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { whoRuElectron?: ElectronUpdaterBridge };
  return w.whoRuElectron || null;
}

function isCapacitorNative(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

export function isPackagedDesktopOrMobileApp(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator?.userAgent || '';
  const isElectron = /Electron/i.test(ua) || Boolean(getElectronBridge()?.isElectron);
  return isElectron || isCapacitorNative();
}

function isAndroidPlatform(): boolean {
  if (typeof window === 'undefined') return false;
  return isCapacitorNative() || /Android/i.test(window.navigator?.userAgent || '');
}

export function formatBytesToMb(bytes?: number): string {
  if (bytes === undefined || bytes === null || bytes < 0) return '';
  if (bytes === 0) return '0 KB';
  if (bytes < 100 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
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

function getMimeType(filePath: string): string {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.html')) return 'text/html; charset=utf-8';
  if (lower.endsWith('.js') || lower.endsWith('.mjs')) return 'application/javascript; charset=utf-8';
  if (lower.endsWith('.css')) return 'text/css; charset=utf-8';
  if (lower.endsWith('.json')) return 'application/json; charset=utf-8';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.ico')) return 'image/x-icon';
  if (lower.endsWith('.woff2')) return 'font/woff2';
  if (lower.endsWith('.woff')) return 'font/woff';
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  if (lower.endsWith('.wav')) return 'audio/wav';
  if (lower.endsWith('.ogg')) return 'audio/ogg';
  return 'application/octet-stream';
}

async function sha256HexBrowser(buf: ArrayBuffer): Promise<string | null> {
  if (typeof window === 'undefined' || !window.crypto?.subtle) return null;
  const digest = await window.crypto.subtle.digest('SHA-256', buf);
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

async function fetchJsonNoStore<T>(url: string): Promise<T | null> {
  try {
    const sep = url.includes('?') ? '&' : '?';
    const res = await fetch(`${url}${sep}t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function fetchJsonManifest(url: string): Promise<RemoteVersionInfo | null> {
  const data = await fetchJsonNoStore<Partial<RemoteVersionInfo>>(url);
  if (!data) return null;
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

async function resolveLiveOtaSource(): Promise<{
  manifestUrl: string;
  baseUrl: string;
}> {
  try {
    const res = await fetch(`${OTA_BRANCH_API_URL}?t=${Date.now()}`, {
      cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (res.ok) {
      const data = (await res.json()) as { commit?: { sha?: string } };
      const sha = data?.commit?.sha;
      if (typeof sha === 'string' && /^[a-f0-9]{40}$/i.test(sha)) {
        const base = `https://raw.githubusercontent.com/fyahyakhan-wq/Who-RU/${sha}`;
        return {
          manifestUrl: `${base}/patch-manifest.json`,
          baseUrl: base,
        };
      }
    }
  } catch {
    // Fallback cleanly to branch URL if GitHub API is rate-limited or unreachable
  }
  return {
    manifestUrl: OTA_PATCH_MANIFEST_URL,
    baseUrl: OTA_PATCH_BASE_URL,
  };
}

function getStoredOtaManifest(): PatchManifest | null {
  try {
    const raw = window.localStorage.getItem(OTA_MANIFEST_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PatchManifest;
    if (!parsed || !Array.isArray(parsed.files)) return null;
    if (Number(parsed.build || 0) < APP_BUILD) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function inspectWebDeltaPlan(targetVersion?: string, targetBuild?: number): Promise<WebDeltaPlan | null> {
  const liveSource = await resolveLiveOtaSource();
  let remoteManifest = await fetchJsonNoStore<PatchManifest>(liveSource.manifestUrl);
  let patchBaseUrl = liveSource.baseUrl;

  const isManifestAtTarget = (m: PatchManifest | null) =>
    Boolean(
      m &&
        Array.isArray(m.files) &&
        m.files.length > 0 &&
        (!targetVersion ||
          compareSemver(m.version, targetVersion) >= 0 ||
          (targetBuild && Number(m.build || 0) >= targetBuild)),
    );

  if (!isManifestAtTarget(remoteManifest) && liveSource.manifestUrl !== OTA_PATCH_MANIFEST_URL) {
    const branchManifest = await fetchJsonNoStore<PatchManifest>(OTA_PATCH_MANIFEST_URL);
    if (isManifestAtTarget(branchManifest)) {
      remoteManifest = branchManifest;
      patchBaseUrl = OTA_PATCH_BASE_URL;
    }
  }

  // Fallback to GitHub Release patch-manifest.json asset (different CDN, bypasses raw.githubusercontent.com issues)
  if (!isManifestAtTarget(remoteManifest)) {
    const releaseManifest = await fetchJsonNoStore<PatchManifest>(RELEASE_PATCH_MANIFEST_URL);
    if (isManifestAtTarget(releaseManifest)) {
      remoteManifest = releaseManifest;
      patchBaseUrl = liveSource.baseUrl;
    }
  }

  // Fallback to same-origin /patch-manifest.json if ota-patch branch hasn't finished pushing yet
  if (!isManifestAtTarget(remoteManifest) && typeof window !== 'undefined') {
    const originManifest = await fetchJsonNoStore<PatchManifest>('/patch-manifest.json');
    if (
      originManifest &&
      Array.isArray(originManifest.files) &&
      originManifest.files.length > 0 &&
      (compareSemver(originManifest.version, APP_VERSION) > 0 || Number(originManifest.build || 0) > APP_BUILD)
    ) {
      remoteManifest = originManifest;
      patchBaseUrl = window.location.origin;
    }
  }

  if (!remoteManifest || !Array.isArray(remoteManifest.files) || remoteManifest.files.length === 0) {
    return null;
  }

  const localHashes = new Map<string, string>();
  const bundledManifest = await fetchJsonNoStore<PatchManifest>('/patch-manifest.json');
  if (bundledManifest && Array.isArray(bundledManifest.files)) {
    for (const f of bundledManifest.files) {
      if (f && typeof f.path === 'string' && typeof f.sha256 === 'string') {
        localHashes.set(f.path.replace(/^\/+/, ''), f.sha256);
      }
    }
  }

  const storedManifest = getStoredOtaManifest();
  if (storedManifest) {
    for (const f of storedManifest.files) {
      if (f && typeof f.path === 'string' && typeof f.sha256 === 'string') {
        localHashes.set(f.path.replace(/^\/+/, ''), f.sha256);
      }
    }
  }

  // Verify CacheStorage hits for any remaining files so previously cached PBR/audio assets aren't re-downloaded
  if (typeof window !== 'undefined' && 'caches' in window && window.crypto?.subtle) {
    const unresolved = remoteManifest.files.filter((item) => {
      if (!item || typeof item.path !== 'string' || item.path.includes('..')) return false;
      const clean = item.path.replace(/^\/+/, '');
      return localHashes.get(clean) !== item.sha256;
    });
    if (unresolved.length > 0 && unresolved.length <= 80) {
      await Promise.all(
        unresolved.map(async (item) => {
          const clean = item.path.replace(/^\/+/, '');
          try {
            const hit = await caches.match(
              new URL(`/${clean}`, window.location.origin).toString(),
              { ignoreSearch: true },
            );
            if (hit && hit.ok) {
              const hex = await sha256HexBrowser(await hit.clone().arrayBuffer());
              if (hex) localHashes.set(clean, hex);
            }
          } catch {
            // ignore individual cache probe failures
          }
        }),
      );
    }
  }

  const changedFiles = remoteManifest.files.filter((item) => {
    if (!item || typeof item.path !== 'string' || item.path.includes('..')) return false;
    const clean = item.path.replace(/^\/+/, '');
    const existingHash = localHashes.get(clean);
    return !existingHash || existingHash !== item.sha256;
  });

  const deltaBytes = changedFiles.reduce((sum, f) => sum + Number(f.size || 0), 0);
  const totalBytes = Number(remoteManifest.totalBytes || 0);

  return {
    remoteManifest,
    patchBaseUrl,
    changedFiles,
    deltaBytes,
    totalBytes,
    totalFiles: remoteManifest.files.length,
  };
}

async function ensureOtaServiceWorkerActive(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return false;
  }
  try {
    let reg = await navigator.serviceWorker.getRegistration();
    if (!reg) {
      reg = await navigator.serviceWorker
        .register('/sw.js')
        .catch(() => navigator.serviceWorker.register('/ota-hook.js'));
    }
    if (!reg) return false;

    if (reg.waiting) {
      reg.waiting.postMessage({ type: 'SKIP_WAITING' });
    }

    if (reg.active && !reg.installing && !reg.waiting) {
      return true;
    }

    const pending = reg.installing || reg.waiting;
    if (pending) {
      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(resolve, 2600);
        const onState = () => {
          if (pending.state === 'installed') {
            pending.postMessage({ type: 'SKIP_WAITING' });
          } else if (pending.state === 'activated' || pending.state === 'redundant') {
            window.clearTimeout(timer);
            resolve();
          }
        };
        pending.addEventListener('statechange', onState);
        if (pending.state === 'installed') {
          pending.postMessage({ type: 'SKIP_WAITING' });
        }
      });
    }

    const refreshed = await navigator.serviceWorker.getRegistration();
    return Boolean(refreshed?.active || navigator.serviceWorker.controller);
  } catch {
    return false;
  }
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
  const [requiresFullExeUpdate, setRequiresFullExeUpdate] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const bridge = getElectronBridge();
    const isElectron =
      Boolean(bridge?.isElectron) || /Electron/i.test(window.navigator?.userAgent || '');
    return isElectron && typeof bridge?.openExternal !== 'function';
  });

  // Purge stale OTA cache if a newly installed binary (APK/EXE/Web) already equals or exceeds cached OTA build
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(OTA_MANIFEST_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { build?: number };
        if (Number(parsed?.build || 0) <= APP_BUILD) {
          window.localStorage.removeItem(OTA_MANIFEST_STORAGE_KEY);
          if ('caches' in window) {
            void caches.delete(OTA_CACHE_NAME);
          }
          if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
            navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_OTA_PATCH' });
          }
        }
      }
    } catch {
      // ignore storage cleanup errors
    }

    // Inside Electron desktop EXE, Workbox SW precache can pin old builds after OTA swaps.
    // Unregister any existing SW and delete CacheStorage while leaving localStorage/IndexedDB intact.
    if (getElectronBridge()?.isElectron) {
      if ('serviceWorker' in navigator) {
        void navigator.serviceWorker
          .getRegistrations()
          .then((regs) => Promise.all(regs.map((r) => r.unregister())))
          .catch(() => {});
      }
      if ('caches' in window) {
        void caches
          .keys()
          .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
          .catch(() => {});
      }
    }
  }, []);

  // Listen to native Electron download/delta progress events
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
      if (!getElectronBridge()?.isElectron && 'serviceWorker' in navigator) {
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

      // Detect outdated Electron native EXE binary (preload.cjs / main.cjs / server.mjs)
      // because OTA delta patches can only update dist/, not the browser Google Sign-In bridge.
      const electronBridge = getElectronBridge();
      const isElectronEnv =
        Boolean(electronBridge?.isElectron) ||
        (typeof window !== 'undefined' && /Electron/i.test(window.navigator?.userAgent || ''));
      let shellOutdated = false;
      if (isElectronEnv) {
        if (typeof electronBridge?.openExternal !== 'function') {
          shellOutdated = true;
        } else {
          const health = await fetchJsonNoStore<{ ok?: boolean; authBridge?: boolean }>('/api/health');
          if (!health || health.authBridge !== true) {
            shellOutdated = true;
          }
        }
      }
      setRequiresFullExeUpdate(shellOutdated);

      // Attach binary size & direct asset download URL from GitHub Release as fallback.
      // When shellOutdated is true, attach the latest published release URL even if a newer tag is still building
      // so the in-game Update Now button always works in one click.
      if (
        relManifest &&
        (compareSemver(relManifest.version, best.version) >= 0 ||
          (shellOutdated && !best.directBinaryUrl && Boolean(relManifest.directBinaryUrl)))
      ) {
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
      const supportsDeltaPatch =
        Boolean(electronBridge?.applyDeltaUpdate) ||
        (typeof window !== 'undefined' && 'caches' in window && 'serviceWorker' in navigator);

      // Inspect changed-files-only delta size whenever delta patching is supported
      let gotDelta = false;
      if (isNewer && supportsDeltaPatch) {
        if (electronBridge?.inspectDeltaUpdate) {
          const liveSource = await resolveLiveOtaSource();
          const manifestUrls = Array.from(
            new Set([liveSource.manifestUrl, OTA_PATCH_MANIFEST_URL, RELEASE_PATCH_MANIFEST_URL]),
          );
          for (const manifestUrl of manifestUrls) {
            try {
              const delta = await electronBridge.inspectDeltaUpdate(manifestUrl);
              const deltaMatchesTarget =
                delta.ok &&
                delta.totalFiles > 0 &&
                (compareSemver(delta.version, best.version) >= 0 || delta.build >= best.build);
              if (deltaMatchesTarget) {
                best = {
                  ...best,
                  fileSizeBytes: delta.deltaBytes,
                  changedFilesCount: delta.changedCount,
                  totalFilesCount: delta.totalFiles,
                  isDeltaPatch: true,
                };
                gotDelta = true;
                break;
              }
            } catch {
              // try next manifest mirror
            }
          }
          if (!gotDelta) {
            try {
              const webDelta = await inspectWebDeltaPlan(best.version, best.build);
              if (webDelta && webDelta.totalFiles > 0) {
                best = {
                  ...best,
                  fileSizeBytes: webDelta.deltaBytes,
                  changedFilesCount: webDelta.changedFiles.length,
                  totalFilesCount: webDelta.totalFiles,
                  isDeltaPatch: true,
                };
                gotDelta = true;
              }
            } catch {
              // keep pending delta state below
            }
          }
        } else {
          try {
            const delta = await inspectWebDeltaPlan(best.version, best.build);
            const deltaMatchesTarget =
              delta &&
              delta.totalFiles > 0 &&
              (compareSemver(delta.remoteManifest.version, best.version) >= 0 ||
                Number(delta.remoteManifest.build || 0) >= best.build);
            if (delta && deltaMatchesTarget) {
              best = {
                ...best,
                fileSizeBytes: delta.deltaBytes,
                changedFilesCount: delta.changedFiles.length,
                totalFilesCount: delta.totalFiles,
                isDeltaPatch: true,
              };
              gotDelta = true;
            }
          } catch {
            // keep pending delta state below
          }
        }

        // Never display the 185+ MB full installer size when this client updates via changed-files-only delta!
        if (!gotDelta) {
          best = {
            ...best,
            fileSizeBytes: undefined,
            isDeltaPatch: true,
          };
        }
      }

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
      if (getElectronBridge()?.isElectron || !('serviceWorker' in navigator)) return;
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

    // 1. Electron Windows EXE:
    // ALWAYS apply changed-files-only delta update whenever applyDeltaUpdate is present
    // (never silently hijack with a 185+ MB full installer!).
    if (electronBridge) {
      if (electronBridge.applyDeltaUpdate) {
        setDownloadProgress({
          active: true,
          phase: 'downloading',
          downloadedBytes: 0,
          totalBytes: remoteInfo?.fileSizeBytes || 0,
          percent: 0,
        });
        const liveSource = await resolveLiveOtaSource();
        const attempts: Array<[string, string]> = [
          [liveSource.manifestUrl, liveSource.baseUrl],
          [OTA_PATCH_MANIFEST_URL, OTA_PATCH_BASE_URL],
          [RELEASE_PATCH_MANIFEST_URL, liveSource.baseUrl],
        ];
        let lastDeltaErr: unknown = null;
        for (const [manifestUrl, baseUrl] of attempts) {
          try {
            await electronBridge.applyDeltaUpdate(manifestUrl, baseUrl);
            return;
          } catch (deltaErr) {
            lastDeltaErr = deltaErr;
          }
        }
        setDownloadProgress({
          active: false,
          phase: 'error',
          downloadedBytes: 0,
          totalBytes: remoteInfo?.fileSizeBytes || 0,
          percent: 0,
          errorMsg:
            lastDeltaErr instanceof Error
              ? `${lastDeltaErr.message} — Please tap Update Now to retry.`
              : '__STILL_PUBLISHING__',
        });
        return;
      }

      if (binaryUrl) {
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
    }

    // 2. Android APK / Web / PWA: download ONLY changed files concurrently into CacheStorage + reload via SW interceptor
    const supportsWebDelta =
      typeof window !== 'undefined' && 'caches' in window && 'serviceWorker' in navigator;
    if (supportsWebDelta) {
      try {
        const plan = await inspectWebDeltaPlan(remoteInfo?.version, remoteInfo?.build);
        const matchesRemote =
          plan &&
          plan.totalFiles > 0 &&
          (!remoteInfo ||
            compareSemver(plan.remoteManifest.version, remoteInfo.version) >= 0 ||
            Number(plan.remoteManifest.build || 0) >= remoteInfo.build);

        if (plan && matchesRemote) {
          const swReady = await ensureOtaServiceWorkerActive();
          if (swReady) {
            const totalBytes = Math.max(1, plan.deltaBytes);
            let downloadedBytes = 0;

            setDownloadProgress({
              active: true,
              phase: 'downloading',
              downloadedBytes: 0,
              totalBytes: plan.deltaBytes,
              percent: 0,
            });

            const otaCache = await caches.open(OTA_CACHE_NAME);
            const cleanBase = plan.patchBaseUrl.replace(/\/+$/, '');
            const validUrls = new Set(
              plan.remoteManifest.files.map((f) =>
                new URL(`/${f.path.replace(/^\/+/, '')}`, window.location.origin).toString(),
              ),
            );

            let queueIdx = 0;
            const queue = plan.changedFiles;
            const workerCount = Math.min(6, Math.max(1, queue.length));
            await Promise.all(
              Array.from({ length: workerCount }, async () => {
                while (queueIdx < queue.length) {
                  const file = queue[queueIdx++];
                  const cleanPath = file.path.replace(/^\/+/, '');
                  const url = `${cleanBase}/${cleanPath}?v=${encodeURIComponent(
                    plan.remoteManifest.version || String(Date.now()),
                  )}`;
                  const res = await fetch(url, { cache: 'no-store' });
                  if (!res.ok) {
                    throw new Error(`HTTP ${res.status} on ${cleanPath}`);
                  }

                  const buf = await res.arrayBuffer();
                  if (file.sha256) {
                    const hex = await sha256HexBrowser(buf);
                    if (hex && hex !== file.sha256) {
                      throw new Error(`Checksum mismatch on ${cleanPath}`);
                    }
                  }

                  const targetUrl = new URL(`/${cleanPath}`, window.location.origin).toString();
                  await otaCache.put(
                    targetUrl,
                    new Response(buf, {
                      status: 200,
                      headers: {
                        'Content-Type': getMimeType(cleanPath),
                        'Cache-Control': 'no-store',
                      },
                    }),
                  );

                  downloadedBytes += buf.byteLength;
                  const percent = Math.min(99, Math.round((downloadedBytes / totalBytes) * 100));
                  setDownloadProgress({
                    active: true,
                    phase: 'downloading',
                    downloadedBytes,
                    totalBytes: plan.deltaBytes || downloadedBytes,
                    percent,
                  });
                }
              }),
            );

            // Prune files deleted in newer version from OTA cache
            const existingKeys = await otaCache.keys();
            await Promise.all(
              existingKeys
                .filter((req) => !validUrls.has(req.url))
                .map((req) => otaCache.delete(req)),
            );

            window.localStorage.setItem(
              OTA_MANIFEST_STORAGE_KEY,
              JSON.stringify(plan.remoteManifest),
            );

            setDownloadProgress({
              active: true,
              phase: 'installing',
              downloadedBytes: plan.deltaBytes,
              totalBytes: plan.deltaBytes,
              percent: 100,
            });

            window.setTimeout(() => {
              window.location.reload();
            }, 450);
            return;
          }
        }
      } catch (err) {
        setDownloadProgress({
          active: false,
          phase: 'error',
          downloadedBytes: 0,
          totalBytes: remoteInfo?.fileSizeBytes || 0,
          percent: 0,
          errorMsg: err instanceof Error ? err.message : '__STILL_PUBLISHING__',
        });
        return;
      }

      // If delta patching is supported on this device but manifest isn't live yet, DO NOT fall back to a 60-185 MB full binary download!
      setDownloadProgress({
        active: false,
        phase: 'error',
        downloadedBytes: 0,
        totalBytes: remoteInfo?.fileSizeBytes || 0,
        percent: 0,
        errorMsg: '__STILL_PUBLISHING__',
      });
      return;
    }

    // 3. Legacy fallback full binary download only when delta patching is unavailable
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
        const fetchTarget = isCapacitorNative()
          ? binaryUrl
          : `/api/update-download?url=${encodeURIComponent(binaryUrl)}`;
        const res = await fetch(fetchTarget, { cache: 'no-store' });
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
            errorMsg: `Installer saved (${remoteInfo?.assetName || 'update'}). Open it from Downloads to finish updating!`,
          });
          return;
        }
      } catch {
        setDownloadProgress({
          active: false,
          phase: 'error',
          downloadedBytes: 0,
          totalBytes: knownTotal,
          percent: 0,
          errorMsg: '__STILL_PUBLISHING__',
        });
        return;
      }
    }

    // 4. PWA Service Worker reload if waiting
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
    } catch {
      // ignore cleanup errors
    }

    // Stay inside the game and display friendly retry state instead of ever navigating to GitHub
    const isRemoteNewer =
      remoteInfo &&
      (compareSemver(remoteInfo.version, APP_VERSION) > 0 || remoteInfo.build > APP_BUILD);
    if (isRemoteNewer) {
      setDownloadProgress({
        active: false,
        phase: 'error',
        downloadedBytes: 0,
        totalBytes: remoteInfo?.fileSizeBytes || 0,
        percent: 0,
        errorMsg: '__STILL_PUBLISHING__',
      });
      return;
    }

    window.location.reload();
  }, [downloadProgress.active, remoteInfo]);

  const installFullExeUpdate = useCallback(async () => {
    if (downloadProgress.active) return;
    const electronBridge = getElectronBridge();
    if (!electronBridge) return;
    let url = remoteInfo?.directBinaryUrl || '';
    let sizeBytes = remoteInfo?.fileSizeBytes || 0;
    if (!url) {
      const rel = await fetchLatestGitHubRelease().catch(() => null);
      if (rel?.directBinaryUrl) {
        url = rel.directBinaryUrl;
        sizeBytes = rel.fileSizeBytes || 0;
      }
    }
    if (!url) {
      setDownloadProgress({
        active: false,
        phase: 'error',
        downloadedBytes: 0,
        totalBytes: 0,
        percent: 0,
        errorMsg: 'Could not find the latest Setup EXE on GitHub Releases.',
      });
      return;
    }
    setDownloadProgress({
      active: true,
      phase: 'downloading',
      downloadedBytes: 0,
      totalBytes: sizeBytes,
      percent: 0,
    });
    try {
      await electronBridge.downloadAndInstallUpdate(url);
    } catch (err) {
      setDownloadProgress({
        active: false,
        phase: 'error',
        downloadedBytes: 0,
        totalBytes: sizeBytes,
        percent: 0,
        errorMsg: err instanceof Error ? err.message : 'Download failed',
      });
    }
  }, [downloadProgress.active, remoteInfo]);

  return {
    currentVersion: APP_VERSION,
    currentBuild: APP_BUILD,
    isOnline,
    isPackagedApp: isPackagedDesktopOrMobileApp(),
    canDeltaUpdate:
      Boolean(getElectronBridge()?.applyDeltaUpdate) ||
      (typeof window !== 'undefined' && 'caches' in window && 'serviceWorker' in navigator),
    requiresFullExeUpdate,
    status,
    remoteInfo,
    swWaiting,
    lastCheckedAt,
    downloadProgress,
    checkForUpdates,
    applyUpdate,
    installFullExeUpdate,
  };
}
