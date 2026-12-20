import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDocFromServer, initializeFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = initializeFirestore(
  app,
  { experimentalAutoDetectLongPolling: true },
  firebaseConfig.firestoreDatabaseId,
);
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

interface DesktopElectronAuthBridge {
  isElectron?: boolean;
  openExternal?: (url: string) => Promise<{ ok: boolean }>;
}

function getDesktopElectronAuthBridge(): DesktopElectronAuthBridge | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { whoRuElectron?: DesktopElectronAuthBridge };
  return w.whoRuElectron || null;
}

let activeDesktopAuthCancel: (() => void) | null = null;

export function cancelDesktopBrowserGoogleSignIn(): void {
  if (activeDesktopAuthCancel) {
    const cancel = activeDesktopAuthCancel;
    activeDesktopAuthCancel = null;
    cancel();
  }
}

export async function consumeGoogleRedirectCredential(): Promise<{
  idToken: string;
  accessToken: string;
} | null> {
  try {
    const res = await getRedirectResult(auth);
    if (!res) return null;
    const cred = GoogleAuthProvider.credentialFromResult(res);
    if (!cred || (!cred.idToken && !cred.accessToken)) return null;
    return { idToken: cred.idToken || '', accessToken: cred.accessToken || '' };
  } catch {
    return null;
  }
}

export async function signInWithGoogleForBridge(): Promise<{
  idToken: string;
  accessToken: string;
} | null> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    const res = await signInWithPopup(auth, provider);
    const cred = GoogleAuthProvider.credentialFromResult(res);
    if (!cred || (!cred.idToken && !cred.accessToken)) {
      throw new Error('Google did not return a valid login credential. Please try again.');
    }
    return { idToken: cred.idToken || '', accessToken: cred.accessToken || '' };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, provider);
      return null;
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error('Google sign-in window was closed. Click Continue with Google to try again.');
    }
    if (code === 'auth/unauthorized-domain') {
      throw new Error(
        'localhost is not authorized in Firebase Auth Console. Please add localhost in Firebase Authorized Domains.',
      );
    }
    const detail = code ? ` (${code})` : '';
    const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
    throw new Error(`${msg}${detail}`);
  }
}

export const FULL_EXE_REQUIRED_ERROR =
  'Google Sign-In ke liye ek dafa in-game auto update chahiye. Neeche "Update Now" dabayein — game khud update aur restart ho jayega (browser se download nahi karna padega).';

export function isRunningOutdatedElectronShell(): boolean {
  if (typeof window === 'undefined') return false;
  const bridge = getDesktopElectronAuthBridge();
  const isElectron =
    Boolean(bridge?.isElectron) || /Electron/i.test(window.navigator?.userAgent || '');
  return isElectron && typeof bridge?.openExternal !== 'function';
}

const HOSTED_AUTH_BRIDGE_ORIGINS = [
  'https://who-ru.ai.studio',
  'https://who-ru-316095435371.asia-east1.run.app',
];

async function resolveAuthorizedAuthBridgeUrl(
  state: string,
  localAuthUrl: string,
): Promise<string> {
  let cbPort = '3000';
  try {
    cbPort = new URL(localAuthUrl).port || '3000';
  } catch {
    // keep default 3000
  }

  const probeOrigin = async (origin: string): Promise<string | null> => {
    const ctrl = new AbortController();
    const t = window.setTimeout(() => ctrl.abort(), 1200);
    try {
      const res = await fetch(`${origin}/api/health?t=${Date.now()}`, {
        cache: 'no-store',
        signal: ctrl.signal,
      });
      if (!res.ok) return null;
      const health = (await res.json()) as { authBridge?: boolean; serverBuild?: number };
      if (health?.authBridge === true && Number(health.serverBuild || 0) >= 522) {
        return `${origin}/?authBridge=1&state=${encodeURIComponent(state)}&cbPort=${encodeURIComponent(cbPort)}`;
      }
      return null;
    } catch {
      return null;
    } finally {
      window.clearTimeout(t);
    }
  };

  const candidates = await Promise.all(HOSTED_AUTH_BRIDGE_ORIGINS.map(probeOrigin));
  return candidates.find((u): u is string => Boolean(u)) || localAuthUrl;
}

async function signInViaDesktopBrowserBridge(
  bridge: DesktopElectronAuthBridge,
): Promise<User | null> {
  cancelDesktopBrowserGoogleSignIn();

  const startRes = await fetch('/api/auth/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  if (startRes.status === 404 || startRes.status === 405) {
    throw new Error(FULL_EXE_REQUIRED_ERROR);
  }
  if (!startRes.ok) {
    throw new Error('Could not start browser login session. Please restart the game and retry.');
  }
  const { state, authUrl } = (await startRes.json()) as {
    state?: string;
    authUrl?: string;
  };
  if (!state || !authUrl || !bridge.openExternal) {
    throw new Error(FULL_EXE_REQUIRED_ERROR);
  }

  const targetAuthUrl = await resolveAuthorizedAuthBridgeUrl(state, authUrl);
  await bridge.openExternal(targetAuthUrl);

  return await new Promise<User | null>((resolve, reject) => {
    let stopped = false;
    const deadline = Date.now() + 5 * 60 * 1000;
    let timer = 0;

    const cleanup = () => {
      stopped = true;
      if (timer) window.clearTimeout(timer);
      if (activeDesktopAuthCancel === cancelFn) {
        activeDesktopAuthCancel = null;
      }
    };

    const cancelFn = () => {
      cleanup();
      resolve(null);
    };
    activeDesktopAuthCancel = cancelFn;

    const poll = async () => {
      if (stopped) return;
      if (Date.now() > deadline) {
        cleanup();
        reject(new Error('Browser sign-in timed out. Click Sign In (Google) to try again.'));
        return;
      }
      try {
        const res = await fetch(`/api/auth/poll?state=${encodeURIComponent(state)}`, {
          cache: 'no-store',
        });
        if (!res.ok) {
          timer = window.setTimeout(() => void poll(), 1200);
          return;
        }
        const data = (await res.json()) as {
          status?: 'pending' | 'ok' | 'error' | 'expired';
          idToken?: string;
          accessToken?: string;
          error?: string;
        };
        if (stopped) return;

        if (data.status === 'ok' && (data.idToken || data.accessToken)) {
          cleanup();
          const googleCred = GoogleAuthProvider.credential(
            data.idToken || null,
            data.accessToken || null,
          );
          const signedIn = await signInWithCredential(auth, googleCred);
          resolve(signedIn.user);
          return;
        }
        if (data.status === 'error') {
          cleanup();
          reject(new Error(data.error || 'Google sign-in was cancelled.'));
          return;
        }
        if (data.status === 'expired') {
          cleanup();
          reject(new Error('Sign-in session expired. Click Sign In (Google) to try again.'));
          return;
        }
      } catch {
        // transient local poll error, keep waiting
      }
      timer = window.setTimeout(() => void poll(), 900);
    };

    timer = window.setTimeout(() => void poll(), 900);
  });
}

export async function completeGoogleRedirectSignIn(): Promise<User | null> {
  try {
    const res = await getRedirectResult(auth);
    return res?.user || null;
  } catch {
    return null;
  }
}

export async function signInWithGoogleAccount(): Promise<User | null> {
  // Inside Electron Windows EXE: always use the real system browser (Chrome/Edge) loopback bridge
  // so there are ZERO popup blocks and ZERO OAuth invalid_request errors.
  const desktopBridge = getDesktopElectronAuthBridge();
  const isElectronEnv =
    Boolean(desktopBridge?.isElectron) ||
    (typeof window !== 'undefined' && /Electron/i.test(window.navigator?.userAgent || ''));
  if (isElectronEnv) {
    if (!desktopBridge || typeof desktopBridge.openExternal !== 'function') {
      throw new Error(FULL_EXE_REQUIRED_ERROR);
    }
    return await signInViaDesktopBrowserBridge(desktopBridge);
  }

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    const cred = await signInWithPopup(auth, provider);
    return cred.user;
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      try {
        await signInWithRedirect(auth, provider);
        return null;
      } catch {
        throw new Error(
          'Google popup was blocked by this window. Please install the latest EXE update or use Email & Password below.',
        );
      }
    }
    if (code === 'auth/web-storage-unsupported') {
      throw new Error(
        'Device storage is blocked for Google sign-in. Allow storage or use Email & Password below.',
      );
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error('Google sign-in popup was closed. Click Sign In (Google) to open it again.');
    }
    if (code === 'auth/unauthorized-domain') {
      throw new Error(
        'This domain is not yet authorized in Firebase Console. Use Email & Password below or add this domain in Firebase Auth.',
      );
    }
    throw err;
  }
}

export async function signInWithEmailAccount(email: string, password: string): Promise<User> {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function createEmailAccount(
  email: string,
  password: string,
  displayName?: string,
): Promise<User> {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (displayName && displayName.trim()) {
    try {
      await updateProfile(cred.user, { displayName: displayName.trim().slice(0, 32) });
    } catch {
      // non-fatal display name update
    }
  }
  return cred.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}
