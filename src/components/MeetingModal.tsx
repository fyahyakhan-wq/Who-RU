import React, { useState } from 'react';
import { Bell, MapPin, Mic, MicOff, Radio, Send, ShieldAlert, Skull } from 'lucide-react';
import type { ChatMessage, Language, MapPing, MeetingState, PlayerState } from '../types/game';
import { ROLES } from '../types/game';
import { useT } from '../i18n/translations';
import { soundEngine } from '../engine/audio';
import { QUICK_CHAT_PRESETS } from '../engine/metaSystems';
import { EjectionOverlay } from './MetaPanels';

interface MeetingModalProps {
  meeting: MeetingState;
  players: PlayerState[];
  localPlayerId: string;
  chatMessages: ChatMessage[];
  language: Language;
  onCastVote: (targetId: string | 'skip') => void;
  onSendChat: (text: string, imposterOnly?: boolean) => void;
  onDropMapPing?: (xPct: number, yPct: number) => void;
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
  onDropMapPing,
  isMultiplayer,
  micEnabled,
  speakingIds,
  onToggleMic,
}) => {
  const t = useT(language);
  const [msgText, setMsgText] = useState('');
  const [secretRadio, setSecretRadio] = useState(false);
  const [showPingMap, setShowPingMap] = useState(false);
  const local = players.find((p) => p.id === localPlayerId);
  const hasVoted = Boolean(meeting.votes[localPlayerId]);
  const canVote = Boolean(local?.alive) && meeting.phase === 'voting' && !hasVoted;
  const visibleMessages = chatMessages.filter(
    (m) => !m.imposterOnly || local?.team === 'imposter',
  );
  const pings: MapPing[] = meeting.mapPings || [];

  if (meeting.phase === 'results' && meeting.ejectedName && meeting.timeRemaining < 4.2) {
    return (
      <EjectionOverlay
        name={meeting.ejectedName}
        color={meeting.ejectedColor}
        wasImposter={meeting.ejectedWasImposter}
        wasJester={meeting.ejectedWasJester}
        language={language}
      />
    );
  }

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
              <h2 className="font-display text-base sm:text-xl font-bold text-white flex items-center gap-2">
                {meeting.reason === 'body' ? t.bodyFound : t.meetingCalled}
                {meeting.anonymousVotes && (
                  <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[9px] font-sans uppercase text-slate-300">
                    Anon Votes
                  </span>
                )}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400">
                {meeting.reason === 'body'
                  ? `${meeting.callerName} discovered ${meeting.victimName}`
                  : `${meeting.callerName} rang the Grand Saloon Bell`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setShowPingMap((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1 ${
                showPingMap
                  ? 'bg-[#d4a353] text-[#070b12] border-[#d4a353]'
                  : 'bg-[#141e30] border-white/15 text-slate-200 hover:border-[#d4a353]'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              Ping Map
            </button>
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
          <div className="px-6 py-5 bg-[#141c2c] border-b border-white/10 text-center space-y-1">
            <p className="font-display text-2xl font-bold text-[#f4efe6]">
              {language === 'ur' ? meeting.resultMessageUr : meeting.resultMessageEn}
            </p>
          </div>
        )}

        {/* Main 2-Column Body: Player Voting Roster + Saloon Chat */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 overflow-y-auto md:overflow-hidden">
          {/* Player Roster OR Interactive Map Ping */}
          <div className="md:col-span-7 p-3.5 sm:p-5 md:overflow-y-auto space-y-2.5 sm:space-y-3 border-b md:border-b-0 md:border-r border-white/10">
            {showPingMap && (
              <div className="space-y-1.5">
                <p className="text-[11px] text-amber-300 font-semibold">
                  {language === 'ur'
                    ? 'Map par kahin bhi click kar ke pin lagayein:'
                    : 'Click anywhere on the ship map to drop a meeting pin:'}
                </p>
                <div
                  onClick={(e) => {
                    if (!onDropMapPing) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    const xPct = Math.round(((e.clientX - rect.left) / rect.width) * 100);
                    const yPct = Math.round(((e.clientY - rect.top) / rect.height) * 100);
                    onDropMapPing(xPct, yPct);
                  }}
                  className="relative h-40 rounded-xl bg-[#07111e] border border-[#d4a353]/45 cursor-crosshair overflow-hidden"
                >
                  <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 text-[10px] text-slate-500/80 pointer-events-none">
                    <span className="p-2 border-r border-b border-white/5">Comms</span>
                    <span className="p-2 border-r border-b border-white/5 text-center">Bridge / Bow</span>
                    <span className="p-2 border-b border-white/5 text-right">Medbay</span>
                    <span className="p-2 border-r border-b border-white/5">Cargo</span>
                    <span className="p-2 border-r border-b border-white/5 text-center text-[#d4a353]">Saloon</span>
                    <span className="p-2 border-b border-white/5 text-right">Galley</span>
                    <span className="p-2 border-r border-white/5">Port Deck</span>
                    <span className="p-2 border-r border-white/5 text-center">Engine</span>
                    <span className="p-2 text-right">Starboard</span>
                  </div>
                  {pings.map((pg) => (
                    <div
                      key={pg.id}
                      style={{ left: `${pg.x}%`, top: `${pg.y}%` }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none"
                    >
                      <MapPin className="w-5 h-5 drop-shadow" style={{ color: pg.color }} />
                      <span className="px-1 rounded bg-black/80 text-[9px] font-bold text-white whitespace-nowrap">
                        {pg.senderName}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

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
                            {p.clanTag ? `[${p.clanTag}] ` : ''}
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
                          {meeting.votes[p.id] && !meeting.anonymousVotes && ` · ${t.voted}`}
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
            {local?.role === 'jester' && local.alive && (
              <p className="text-xs text-fuchsia-300 font-semibold">
                {language === 'ur'
                  ? 'Jester Mission: Logon ko dhoka de kar khud ko vote out karwayein!'
                  : 'Jester Mission: Trick everyone into voting YOU out to win solo!'}
              </p>
            )}
          </div>

          {/* Debate Chat + Quick Chat Presets + Imposter Radio */}
          <div className="md:col-span-5 flex flex-col bg-[#080c14] min-h-[240px] md:min-h-0 md:h-auto">
            <div className="px-4 py-2 border-b border-white/10 text-xs font-semibold text-slate-300 flex items-center justify-between gap-2">
              <span>{t.discussChat}</span>
              {local?.team === 'imposter' && (
                <button
                  type="button"
                  onClick={() => setSecretRadio((v) => !v)}
                  className={`px-2 py-0.5 rounded border text-[10px] font-bold flex items-center gap-1 ${
                    secretRadio
                      ? 'bg-rose-900/80 border-rose-400 text-rose-100'
                      : 'bg-[#0e1626] border-white/15 text-slate-300'
                  }`}
                >
                  <Radio className="w-3 h-3" />
                  {secretRadio ? 'Imposter Radio ON' : 'Secret Radio'}
                </button>
              )}
            </div>
            <div className="flex-1 p-3.5 overflow-y-auto space-y-2 text-xs">
              {visibleMessages.map((m) => (
                <div
                  key={m.id}
                  className={`leading-relaxed ${m.imposterOnly ? 'px-2 py-1 rounded bg-rose-950/50 border border-rose-500/30' : ''}`}
                >
                  {m.imposterOnly && (
                    <span className="text-[9px] font-bold text-rose-300 mr-1">[RADIO]</span>
                  )}
                  <span className="font-semibold" style={{ color: m.senderColor }}>
                    {m.senderName}:{' '}
                  </span>
                  <span className="text-slate-200">{m.text}</span>
                </div>
              ))}
            </div>
            {local?.alive && meeting.phase !== 'results' && (
              <div className="border-t border-white/10">
                {/* 1-Tap Quick Chat Presets */}
                <div className="px-2.5 pt-2 flex gap-1 overflow-x-auto pb-1">
                  {QUICK_CHAT_PRESETS.slice(0, 5).map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => onSendChat(language === 'ur' ? q.ur : q.en, secretRadio)}
                      className="px-2 py-1 rounded bg-[#141e30] border border-white/10 text-[10px] text-slate-200 whitespace-nowrap hover:border-[#d4a353]"
                    >
                      {language === 'ur' ? q.ur : q.en}
                    </button>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!msgText.trim()) return;
                    onSendChat(msgText, secretRadio);
                    setMsgText('');
                  }}
                  className="p-2.5 flex gap-2"
                >
                  <input
                    type="text"
                    value={msgText}
                    onChange={(e) => setMsgText(e.target.value)}
                    placeholder={
                      secretRadio
                        ? 'Secret message to Imposters...'
                        : language === 'ur'
                          ? 'Apna bayan likhein...'
                          : 'Share your alibi or suspicion...'
                    }
                    className={`flex-1 px-3 py-2 bg-[#0e1626] border rounded-lg text-xs text-white focus:outline-none ${
                      secretRadio ? 'border-rose-500/60' : 'border-white/15 focus:border-[#d4a353]'
                    }`}
                  />
                  <button
                    type="submit"
                    className={`px-3.5 py-2 font-bold rounded-lg text-xs flex items-center gap-1 ${
                      secretRadio ? 'bg-rose-600 text-white' : 'bg-[#d4a353] text-[#070b12]'
                    }`}
                  >
                    <Send className="w-3.5 h-3.5" />
                    {t.send}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
