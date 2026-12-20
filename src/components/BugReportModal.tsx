import React, { useMemo, useState } from 'react';
import { Bug, CheckCircle2, ExternalLink, Loader2, Mail, Send, X } from 'lucide-react';
import { useT } from '../i18n/translations';
import type { Language, ScreenPhase } from '../types/game';
import { APP_BUILD, APP_VERSION } from '../version';

const DEVELOPER_GMAIL = 'fyahyakhan@gmail.com';
const FORMSUBMIT_AJAX_URL = `https://formsubmit.co/ajax/${DEVELOPER_GMAIL}`;

const BUG_CATEGORIES = [
  'Gameplay',
  'Multiplayer / LAN',
  'Sign-In / Account',
  'Graphics / Audio',
  'Crash / Freeze',
  'Other',
] as const;

interface BugReportModalProps {
  open: boolean;
  onClose: () => void;
  language: Language;
  playerName: string;
  userEmail?: string | null;
  phase: ScreenPhase;
  mapId?: string;
}

function detectPlatformLabel(): string {
  if (typeof window === 'undefined') return 'Unknown';
  const w = window as unknown as {
    whoRuElectron?: { isElectron?: boolean };
    Capacitor?: { isNativePlatform?: () => boolean };
  };
  if (w.whoRuElectron?.isElectron || /Electron/i.test(navigator.userAgent || '')) {
    return 'Windows Desktop EXE';
  }
  if (w.Capacitor?.isNativePlatform?.() || /Android/i.test(navigator.userAgent || '')) {
    return 'Android / Mobile';
  }
  return 'Web Browser';
}

export const BugReportModal: React.FC<BugReportModalProps> = ({
  open,
  onClose,
  language,
  playerName,
  userEmail,
  phase,
  mapId,
}) => {
  const t = useT(language);
  const [category, setCategory] = useState<string>('Gameplay');
  const [summary, setSummary] = useState('');
  const [details, setDetails] = useState('');
  const [contact, setContact] = useState(() => userEmail || playerName || '');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [feedback, setFeedback] = useState('');

  const platform = useMemo(() => detectPlatformLabel(), []);
  const diagnostics = useMemo(
    () =>
      `Version: v${APP_VERSION} (Build ${APP_BUILD}) | Platform: ${platform} | Screen: ${phase}${mapId ? ` | Map: ${mapId}` : ''} | Lang: ${language}`,
    [language, mapId, phase, platform],
  );

  const gmailComposeUrl = useMemo(() => {
    const subject = `[WHO RU v${APP_VERSION}] [${category}] ${summary.trim() || 'Bug Report'}`;
    const bodyLines = [
      `Category: ${category}`,
      `Reporter: ${contact.trim() || playerName || 'Anonymous Sailor'}`,
      `Summary: ${summary.trim() || '(Not provided)'}`,
      '',
      'Details:',
      details.trim() || '(Describe the issue here)',
      '',
      '--- Diagnostics ---',
      diagnostics,
    ];
    return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(DEVELOPER_GMAIL)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyLines.join('\n'))}`;
  }, [category, contact, details, diagnostics, playerName, summary]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary.trim() || !details.trim()) return;
    setStatus('sending');
    setFeedback('');

    const payload = {
      category,
      summary: summary.trim().slice(0, 140),
      details: details.trim().slice(0, 2500),
      reporterEmail: contact.trim().slice(0, 120),
      playerName: (playerName || 'Captain').slice(0, 32),
      platform,
      version: `v${APP_VERSION} (${APP_BUILD})`,
      language,
      phase,
      diagnostics,
    };

    try {
      const apiRes = await fetch('/api/report-bug', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (apiRes.ok) {
        const data = (await apiRes.json()) as {
          ok?: boolean;
          activationRequired?: boolean;
          message?: string;
        };
        if (data.ok) {
          setStatus('sent');
          setFeedback(
            data.activationRequired
              ? `Report queued for ${DEVELOPER_GMAIL}. Check your Gmail once to click FormSubmit "Activate" so all future reports arrive automatically.`
              : t.bugSentSuccess,
          );
          return;
        }
      } else if (apiRes.status !== 404 && apiRes.status !== 405) {
        const errData = (await apiRes.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || 'Could not send report through server.');
      }

      // Static/serverless fallback directly to FormSubmit
      const directRes = await fetch(FORMSUBMIT_AJAX_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          _subject: `[WHO RU v${APP_VERSION}] [${category}] ${payload.summary}`,
          _template: 'table',
          _captcha: 'false',
          ...(contact.includes('@') ? { _replyto: contact.trim() } : {}),
          category,
          summary: payload.summary,
          details: payload.details,
          reporter: payload.reporterEmail || payload.playerName,
          diagnostics,
        }),
      });
      const directData = (await directRes.json().catch(() => ({}))) as {
        success?: string | boolean;
        message?: string;
      };
      if (!directRes.ok || directData.success === false || directData.success === 'false') {
        throw new Error(directData.message || 'Direct email relay is offline right now.');
      }
      setStatus('sent');
      const needsAct = /activate|activation/i.test(String(directData.message || ''));
      setFeedback(
        needsAct
          ? `First-time verification sent to ${DEVELOPER_GMAIL}. Click Activate in Gmail once for instant future reports.`
          : t.bugSentSuccess,
      );
    } catch (err) {
      setStatus('error');
      setFeedback(
        err instanceof Error
          ? `${err.message} You can also tap "Open in Gmail Web" below to send immediately.`
          : 'Could not send automatically. Tap "Open in Gmail Web" below.',
      );
    }
  };

  return (
    <div className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 pointer-events-auto">
      <div className="w-full max-w-lg rounded-2xl bg-[#0c1320] border border-[#d4a353]/50 shadow-2xl p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#d4a353]/15 border border-[#d4a353]/40 flex items-center justify-center shrink-0">
              <Bug className="w-5 h-5 text-[#d4a353]" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white leading-tight">
                {t.reportBugTitle}
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">{t.reportBugDesc}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg bg-[#141e30] border border-white/15 text-slate-300 hover:text-white hover:border-[#d4a353]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {status === 'sent' ? (
          <div className="rounded-xl bg-emerald-950/50 border border-emerald-400/40 p-5 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
            <p className="text-sm font-bold text-emerald-200">{feedback}</p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <a
                href={gmailComposeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-lg bg-[#141e30] border border-white/15 text-xs font-semibold text-slate-200 hover:border-[#d4a353] inline-flex items-center gap-1.5"
              >
                <Mail className="w-3.5 h-3.5 text-[#d4a353]" />
                {t.openGmailFallback}
                <ExternalLink className="w-3 h-3" />
              </a>
              <button
                type="button"
                onClick={() => {
                  setStatus('idle');
                  setSummary('');
                  setDetails('');
                  onClose();
                }}
                className="px-5 py-2 rounded-lg bg-[#d4a353] text-[#070b12] text-xs font-bold hover:bg-[#e5b86b]"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {t.bugCategory}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {BUG_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                      category === cat
                        ? 'bg-[#d4a353] border-[#d4a353] text-[#070b12]'
                        : 'bg-[#070b12] border-white/10 text-slate-300 hover:border-white/30'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                {t.bugSummary}
              </label>
              <input
                type="text"
                required
                maxLength={140}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="e.g. Door stuck in Engine Room / Multiplayer room disconnect"
                className="w-full px-3.5 py-2 bg-[#070b12] border border-white/15 rounded-lg text-xs text-white focus:outline-none focus:border-[#d4a353]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                {t.bugDetails}
              </label>
              <textarea
                required
                rows={4}
                maxLength={2500}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Describe what you clicked or were doing when the bug occurred..."
                className="w-full px-3.5 py-2 bg-[#070b12] border border-white/15 rounded-lg text-xs text-white focus:outline-none focus:border-[#d4a353] resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                {t.bugYourEmail}
              </label>
              <input
                type="text"
                maxLength={120}
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="yourname@gmail.com or Captain Name"
                className="w-full px-3.5 py-2 bg-[#070b12] border border-white/15 rounded-lg text-xs text-white focus:outline-none focus:border-[#d4a353]"
              />
            </div>

            <div className="rounded-lg bg-[#070b12] border border-white/10 px-3 py-2 text-[10px] font-mono-tabular text-slate-400 break-words">
              To: <span className="text-[#d4a353]">{DEVELOPER_GMAIL}</span> · {diagnostics}
            </div>

            {status === 'error' && feedback && (
              <div className="rounded-lg bg-rose-950/60 border border-rose-500/40 px-3 py-2 text-xs text-rose-200">
                {feedback}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={status === 'sending' || !summary.trim() || !details.trim()}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#d4a353] hover:bg-[#e5b86b] disabled:opacity-60 text-[#070b12] font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                {status === 'sending' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {t.sendingBugReport}
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    {t.sendBugReport}
                  </>
                )}
              </button>

              <a
                href={gmailComposeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2.5 px-3.5 rounded-xl bg-[#141e30] border border-white/15 hover:border-[#d4a353] text-slate-200 font-semibold text-xs inline-flex items-center gap-1.5"
              >
                <Mail className="w-3.5 h-3.5 text-[#d4a353]" />
                {t.openGmailFallback}
              </a>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
