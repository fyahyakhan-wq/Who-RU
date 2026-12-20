import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Loader2, LogIn, ShieldCheck } from 'lucide-react';
import {
  consumeGoogleRedirectCredential,
  signInWithGoogleForBridge,
} from '../firebase';

const BRIDGE_STATE_KEY = 'whoru_desktop_auth_state';

function getInitialBridgeState(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get('state') || '';
    if (/^[a-f0-9]{32,64}$/.test(fromUrl)) {
      window.sessionStorage.setItem(BRIDGE_STATE_KEY, fromUrl);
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

export function GoogleAuthBridgeView() {
  const [bridgeState] = useState<string>(getInitialBridgeState);
  const [status, setStatus] = useState<'ready' | 'busy' | 'done' | 'error'>('ready');
  const [message, setMessage] = useState<string>('');

  const sendCredentialToDesktopApp = useCallback(
    async (state: string, idToken: string, accessToken: string) => {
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
    [],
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
          setStatus('error');
          setMessage(err instanceof Error ? err.message : 'Google sign-in failed.');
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
    try {
      try {
        window.sessionStorage.setItem(BRIDGE_STATE_KEY, bridgeState);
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
      setStatus('error');
      setMessage(err instanceof Error ? err.message : 'Google sign-in cancelled or failed.');
    }
  }, [bridgeState, sendCredentialToDesktopApp]);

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
              <div className="rounded-xl bg-rose-950/60 border border-rose-400/40 px-4 py-3 text-xs text-rose-200 text-left">
                {message}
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
              Secure localhost bridge · Zero popup errors
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
