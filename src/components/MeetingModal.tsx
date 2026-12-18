import React, { useState } from 'react';
import { Bell, Mic, MicOff, Send, ShieldAlert, Skull } from 'lucide-react';
import type { ChatMessage, Language, MeetingState, PlayerState } from '../types/game';
import { ROLES } from '../types/game';
import { useT } from '../i18n/translations';
import { soundEngine } from '../engine/audio';

interface MeetingModalProps {
  meeting: MeetingState;
  players: PlayerState[];
  localPlayerId: string;
  chatMessages: ChatMessage[];
  language: Language;
  onCastVote: (targetId: string | 'skip') => void;
  onSendChat: (text: string) => void;
  isMultiplayer: boolean;
  micEnabled: boolean;
  speakingIds: string[];
  onToggleMic: () => void;
}

export const MeetingModal: React.FC<MeetingModalProps> = ({
  meeting,
  players,
  localPlayerId,
  chatMessages,
  language,
  onCastVote,
  onSendChat,
  isMultiplayer,
  micEnabled,
  speakingIds,
  onToggleMic,
}) => {
  const t = useT(language);
  const [msgText, setMsgText] = useState('');
  const local = players.find((p) => p.id === localPlayerId);
  const hasVoted = Boolean(meeting.votes[localPlayerId]);
  const canVote = Boolean(local?.alive) && meeting.phase === 'voting' && !hasVoted;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 px-2.5 sm:px-4 py-2 sm:py-6">
      <div className="w-full max-w-5xl bg-[#0c1320] border border-[#d4a353]/40 rounded-xl overflow-hidden flex flex-col max-h-[94dvh]">
        {/* Header */}
        <div className="px-4 py-2.5 sm:px-6 sm:py-4 bg-[#070b12] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 sm:gap-4 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3">
            {meeting.reason === 'body' ? (
              <Skull className="w-5 h-5 sm:w-6 sm:h-6 text-rose-500 shrink-0" />
            ) : (
              <Bell className="w-5 h-5 sm:w-6 sm:h-6 text-[#d4a353] shrink-0" />
            )}
            <div>
              <h2 className="font-display text-base sm:text-xl font-bold text-white">
                {meeting.reason === 'body' ? t.bodyFound : t.meetingCalled}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400">
                {meeting.reason === 'body'
                  ? `${meeting.callerName} discovered ${meeting.victimName}`
                  : `${meeting.callerName} rang the Grand Saloon Bell`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {isMultiplayer && (
              <button
                type="button"
                onClick={onToggleMic}
                className={`px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 whitespace-nowrap ${
                  micEnabled
                    ? 'bg-emerald-950/70 border-emerald-400/60 text-emerald-200'
                    : 'bg-[#141e30] border-white/15 text-slate-300 hover:border-[#d4a353]'
                }`}
              >
                {micEnabled ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
                {micEnabled ? t.micOn : t.micOff}
              </button>
            )}
            <span className="text-xs text-slate-300 uppercase tracking-wider">
              {meeting.phase === 'results' ? 'Verdict' : t.voteNow}
            </span>
            <span className="px-3 py-1 bg-[#141e30] border border-[#d4a353]/40 rounded-lg font-mono-tabular text-lg font-bold text-[#d4a353]">
              {Math.max(0, Math.ceil(meeting.timeRemaining))}s
            </span>
          </div>
        </div>

        {/* Verdict Banner if results phase */}
        {meeting.phase === 'results' && (
          <div className="px-6 py-6 bg-[#141c2c] border-b border-white/10 text-center space-y-2">
            <p className="font-display text-2xl font-bold text-[#f4efe6]">
              {language === 'ur' ? meeting.resultMessageUr : meeting.resultMessageEn}
            </p>
          </div>
        )}

        {/* Main 2-Column Body: Player Voting Roster + Saloon Chat */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 overflow-y-auto md:overflow-hidden">
          {/* Player Roster */}
          <div className="md:col-span-7 p-3.5 sm:p-5 md:overflow-y-auto space-y-2.5 sm:space-y-3 border-b md:border-b-0 md:border-r border-white/10">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {players.map((p) => {
                const voteCount = Object.entries(meeting.votes).reduce((acc, [voterId, target]) => {
                  if (target !== p.id) return acc;
                  const voter = players.find((vp) => vp.id === voterId);
                  return acc + (voter?.role === 'captain' ? 2 : 1);
                }, 0);
                const myChoice = meeting.votes[localPlayerId] === p.id;

                return (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between p-3 rounded-lg border ${
                      !p.alive
                        ? 'bg-[#070b12]/50 border-white/5 opacity-50'
                        : myChoice
                          ? 'bg-[#d4a353]/15 border-[#d4a353]'
                          : 'bg-[#080d16] border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-4 h-4 rounded-sm shrink-0 border border-white/20"
                        style={{ backgroundColor: p.color }}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate flex items-center gap-1.5">
                          <span className="truncate">
                            {p.name}
                            {p.id === localPlayerId && ' (You)'}
                          </span>
                          {speakingIds.includes(p.id) && (
                            <Mic className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          )}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {p.alive ? t.alive : t.dead}
                          {p.id === localPlayerId && ` · ${ROLES[p.role].nameEn}`}
                          {meeting.votes[p.id] && ` · ${t.voted}`}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {meeting.phase === 'results' && voteCount > 0 && (
                        <span className="font-mono-tabular text-xs font-bold text-[#d4a353] px-2 py-0.5 bg-[#070b12] rounded">
                          {voteCount}
                        </span>
                      )}
                      {p.alive && canVote && (
                        <button
                          onClick={() => {
                            soundEngine.playUiClick();
                            onCastVote(p.id);
                          }}
                          className="px-3 py-1.5 bg-[#d4a353] text-[#070b12] text-xs font-bold rounded hover:bg-[#e5b86b]"
                        >
                          Vote
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {canVote && (
              <button
                onClick={() => {
                  soundEngine.playUiClick();
                  onCastVote('skip');
                }}
                className="w-full py-2.5 bg-[#121a2a] border border-white/15 text-slate-200 text-xs font-semibold rounded-lg hover:border-[#d4a353]"
              >
                {t.skipVote}
              </button>
            )}

            {local?.role === 'captain' && local.alive && (
              <p className="text-xs text-amber-300/90 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5" />
                Captain Authority: Your vote counts as 2 votes.
              </p>
            )}
          </div>

          {/* Debate Chat */}
          <div className="md:col-span-5 flex flex-col bg-[#080c14] min-h-[210px] md:min-h-0 md:h-auto">
            <div className="px-4 py-2 border-b border-white/10 text-xs font-semibold text-slate-300">
              {t.discussChat}
            </div>
            <div className="flex-1 p-4 overflow-y-auto space-y-2.5 text-xs">
              {chatMessages.map((m) => (
                <div key={m.id} className="leading-relaxed">
                  <span className="font-semibold" style={{ color: m.senderColor }}>
                    {m.senderName}:{' '}
                  </span>
                  <span className="text-slate-200">{m.text}</span>
                </div>
              ))}
            </div>
            {local?.alive && meeting.phase !== 'results' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!msgText.trim()) return;
                  onSendChat(msgText);
                  setMsgText('');
                }}
                className="p-3 border-t border-white/10 flex gap-2"
              >
                <input
                  type="text"
                  value={msgText}
                  onChange={(e) => setMsgText(e.target.value)}
                  placeholder={language === 'ur' ? 'Apna bayan likhein...' : 'Share your alibi or suspicion...'}
                  className="flex-1 px-3 py-2 bg-[#0e1626] border border-white/15 rounded-lg text-xs text-white focus:outline-none focus:border-[#d4a353]"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 bg-[#d4a353] text-[#070b12] font-bold rounded-lg text-xs flex items-center gap-1"
                >
                  <Send className="w-3.5 h-3.5" />
                  {t.send}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
