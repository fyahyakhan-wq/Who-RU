import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, Loader2, LogIn, ShieldCheck } from 'lucide-react';
import {
  consumeGoogleRedirectCredential,
  FIREBASE_PROJECT_ID,
  signInWithGoogleForBridge,
} from '../firebase';

const BRIDGE_STATE_KEY = 'whoru_desktop_auth_state';
const BRIDGE_CB_PORT_KEY = 'whoru_desktop_auth_cbport';

function parseValidCbPort(raw: string | null): number | null {
  if (!raw || !/^\d{4,5}$/.test(raw)) return null;
  const n = Number.parseInt(raw, 10);
  return n >= 1024 && n <= 65535 ? n : null;
}

function getInitialBridgeState(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get('state') || '';
    if (/^[a-f0-9]{32,64}$/.test(fromUrl)) {
      window.sessionStorage.setItem(BRIDGE_STATE_KEY, fromUrl);
      const cbPort = parseValidCbPort(params.get('cbPort'));
      if (cbPort) {
        window.sessionStorage.setItem(BRIDGE_CB_PORT_KEY, String(cbPort));
      }
      return fromUrl;
    }
    const saved = window.sessionStorage.getItem(BRIDGE_STATE_KEY) || '';
    if (/^[a-f0-9]{32,64}$/.test(saved)) {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return '';
}

function getStoredCbPort(): number | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = parseValidCbPort(params.get('cbPort'));
    if (fromUrl) return fromUrl;
    return parseValidCbPort(window.sessionStorage.getItem(BRIDGE_CB_PORT_KEY));
  } catch {
    return null;
  }
}

export function GoogleAuthBridgeView() {
  const [bridgeState] = useState<string>(getInitialBridgeState);
  const [cbPort] = useState<number | null>(getStoredCbPort);
  const [status, setStatus] = useState<'ready' | 'busy' | 'done' | 'error'>('ready');
  const [message, setMessage] = useState<string>('');
  const [isUnauthorizedDomain, setIsUnauthorizedDomain] = useState(false);

  const sendCredentialToDesktopApp = useCallback(
    async (state: string, idToken: string, accessToken: string) => {
      const host = typeof window !== 'undefined' ? window.location.hostname.toLowerCase() : '';
      const isLocalLoopback = host === 'localhost' || host === '127.0.0.1';

      if (!isLocalLoopback) {
        const port = cbPort || 3000;
        const hashParams = new URLSearchParams();
        if (idToken) hashParams.set('idToken', idToken);
        if (accessToken) hashParams.set('accessToken', accessToken);
        try {
          window.sessionStorage.removeItem(BRIDGE_STATE_KEY);
          window.sessionStorage.removeItem(BRIDGE_CB_PORT_KEY);
        } catch {
          // ignore
        }
        window.location.replace(
          `http://localhost:${port}/?authBridgeComplete=1&state=${encodeURIComponent(state)}#${hashParams.toString()}`,
        );
        return;
      }

      const res = await fetch('/api/auth/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ state, idToken, accessToken }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'Could not send login back to Who RU app.');
      }
      try {
        window.sessionStorage.removeItem(BRIDGE_STATE_KEY);
        window.sessionStorage.removeItem(BRIDGE_CB_PORT_KEY);
      } catch {
        // ignore
      }
      setStatus('done');
      setMessage('Signed in successfully! You can close this tab and return to Who RU.');
      window.setTimeout(() => {
        try {
          window.close();
        } catch {
          // browsers may keep user-opened tabs open
        }
      }, 1500);
    },
    [cbPort],
  );

  useEffect(() => {
    if (typeof window !== 'undefined') {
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

    if (!bridgeState) {
      setStatus('error');
      setMessage('Missing or expired sign-in session. Click Sign In inside Who RU again.');
      return;
    }

    // Complete cross-origin hand-off returned via URL hash from authorized Cloud Run host
    try {
      const search = new URLSearchParams(window.location.search);
      if (search.get('authBridgeComplete') === '1' && window.location.hash) {
        const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
        const idToken = hashParams.get('idToken') || '';
        const accessToken = hashParams.get('accessToken') || '';
        window.history.replaceState(null, '', `/?authBridgeComplete=1&state=${encodeURIComponent(bridgeState)}`);
        if (idToken || accessToken) {
          setStatus('busy');
          void sendCredentialToDesktopApp(bridgeState, idToken, accessToken).catch((err) => {
            setStatus('error');
            setMessage(err instanceof Error ? err.message : 'Google sign-in failed.');
          });
          return;
        }
      }
    } catch {
      // ignore malformed hash
    }

    let cancelled = false;
    void (async () => {
      try {
        const cred = await consumeGoogleRedirectCredential();
        if (!cancelled && cred && (cred.idToken || cred.accessToken)) {
          setStatus('busy');
          await sendCredentialToDesktopApp(bridgeState, cred.idToken, cred.accessToken);
        }
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
          setIsUnauthorizedDomain(/unauthorized|Authorized Domains/i.test(msg));
          setStatus('error');
          setMessage(msg);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [bridgeState, sendCredentialToDesktopApp]);

  const handleContinueWithGoogle = useCallback(async () => {
    if (!bridgeState) {
      setStatus('error');
      setMessage('Missing or expired sign-in session. Click Sign In inside Who RU again.');
      return;
    }
    setStatus('busy');
    setMessage('');
    setIsUnauthorizedDomain(false);
    try {
      try {
        window.sessionStorage.setItem(BRIDGE_STATE_KEY, bridgeState);
        if (cbPort) {
          window.sessionStorage.setItem(BRIDGE_CB_PORT_KEY, String(cbPort));
        }
      } catch {
        // ignore
      }
      const cred = await signInWithGoogleForBridge();
      if (!cred) {
        // Redirect flow started in this tab
        return;
      }
      await sendCredentialToDesktopApp(bridgeState, cred.idToken, cred.accessToken);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in cancelled or failed.';
      setIsUnauthorizedDomain(/unauthorized|Authorized Domains/i.test(msg));
      setStatus('error');
      setMessage(msg);
    }
  }, [bridgeState, cbPort, sendCredentialToDesktopApp]);

  const firebaseAuthSettingsUrl = `https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/settings`;

  return (
    <div className="min-h-screen w-full bg-[#070b12] text-[#f4efe6] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#0c1320] border border-[#d4a353]/40 shadow-2xl p-7 text-center space-y-5">
        <div className="space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#d4a353]">
            FarFX Games · Desktop Link
          </div>
          <h1 className="text-2xl font-extrabold tracking-wide text-white font-serif">
            WHO RU
          </h1>
          <p className="text-xs text-slate-300 leading-relaxed">
            Sign in with your Google account safely in your browser. Once finished, your Windows
            game app updates automatically.
          </p>
        </div>

        {status === 'done' ? (
          <div className="rounded-xl bg-emerald-950/50 border border-emerald-400/40 p-5 space-y-2">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
            <div className="text-sm font-bold text-emerald-200">You&apos;re Signed In!</div>
            <p className="text-xs text-emerald-100/90 leading-relaxed">{message}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {status === 'error' && message && (
              <div className="rounded-xl bg-rose-950/60 border border-rose-400/40 px-4 py-3 text-xs text-rose-200 text-left space-y-2.5">
                <p>{message}</p>
                {isUnauthorizedDomain && (
                  <div className="pt-1 border-t border-rose-400/25 space-y-2 text-[11px] text-amber-200">
                    <p>
                      Firebase Console mein ek dafa <strong>localhost</strong> add karein (Authentication → Settings → Authorized domains → Add domain → <strong>localhost</strong>), ya game mein Email/Password use karein:
                    </p>
                    <a
                      href={firebaseAuthSettingsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#d4a353] text-[#070b12] font-bold hover:bg-[#e5b86b] transition"
                    >
                      Open Firebase Authorized Domains
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              disabled={status === 'busy' || !bridgeState}
              onClick={() => void handleContinueWithGoogle()}
              className="w-full py-3.5 px-4 rounded-xl bg-[#d4a353] hover:bg-[#e5b86b] disabled:opacity-60 text-[#070b12] font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              {status === 'busy' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Connecting to Google...
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  Continue with Google
                </>
              )}
            </button>

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400 pt-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#d4a353]" />
              Secure browser bridge · Zero popup errors
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
