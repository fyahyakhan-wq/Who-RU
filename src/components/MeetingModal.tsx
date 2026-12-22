import React, { useState } from 'react';
import { Bell, Check, MapPin, Mic, MicOff, Radio, Send, ShieldAlert, Skull, X } from 'lucide-react';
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
  onSkipDiscuss?: () => void;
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
  onSkipDiscuss,
  onSendChat,
  onDropMapPing,
  isMultiplayer,
  micEnabled,
  speakingIds,
  onToggleMic,
}) => {
  const t = useT(language);
  const isUr = language === 'ur';
  const [msgText, setMsgText] = useState('');
  const [secretRadio, setSecretRadio] = useState(false);
  const [showPingMap, setShowPingMap] = useState(false);
  const [pendingTarget, setPendingTarget] = useState<string | 'skip' | null>(null);

  const local = players.find((p) => p.id === localPlayerId);
  const alivePlayers = players.filter((p) => p.alive);
  const votedCount = alivePlayers.filter((p) => Boolean(meeting.votes[p.id])).length;
  const myLockedVote = meeting.votes[localPlayerId];
  const hasVoted = Boolean(myLockedVote);
  const canVote = Boolean(local?.alive) && meeting.phase === 'voting' && !hasVoted;
  const visibleMessages = chatMessages.filter(
    (m) => !m.imposterOnly || local?.team === 'imposter',
  );
  const pings: MapPing[] = meeting.mapPings || [];

  // Show full vote breakdown first (timeRemaining > 3.5s), then dramatic ejection screen
  if (meeting.phase === 'results' && meeting.ejectedName && meeting.timeRemaining <= 3.5) {
    return (
      <EjectionOverlay
        name={meeting.ejectedName}
        color={meeting.ejectedColor}
        wasImposter={meeting.ejectedWasImposter}
        wasJester={meeting.ejectedWasJester}
        confirmEjects={meeting.confirmEjects}
        ejectionAnim={meeting.ejectionAnim}
        language={language}
      />
    );
  }

  const getVotersFor = (targetId: string | 'skip') =>
    Object.entries(meeting.votes)
      .filter(([, choice]) => choice === targetId)
      .map(([voterId]) => players.find((p) => p.id === voterId))
      .filter((p): p is PlayerState => Boolean(p));

  const getVoteWeightTotal = (targetId: string | 'skip') =>
    getVotersFor(targetId).reduce((acc, v) => acc + (v.role === 'captain' ? 2 : 1), 0);

  const skipVoters = getVotersFor('skip');
  const skipTotal = getVoteWeightTotal('skip');

  const phaseLabel =
    meeting.phase === 'discuss'
      ? isUr
        ? 'Behas'
        : 'Discuss'
      : meeting.phase === 'results'
        ? isUr
          ? 'Faisla'
          : 'Results'
        : t.voteNow;

  const confirmVote = (targetId: string | 'skip') => {
    soundEngine.playUiClick();
    setPendingTarget(null);
    onCastVote(targetId);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 px-2.5 sm:px-4 py-2 sm:py-5">
      <div className="w-full max-w-5xl bg-[#0c1320] border border-[#d4a353]/45 rounded-xl overflow-hidden flex flex-col max-h-[94dvh] shadow-2xl">
        {/* Header */}
        <div className="px-4 py-2.5 sm:px-6 sm:py-3.5 bg-[#070b12] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 sm:gap-4 shrink-0">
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
                    Anon
                  </span>
                )}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400">
                {meeting.reason === 'body'
                  ? isUr
                    ? `${meeting.callerName} ne ${meeting.victimName} ki laash dekhi`
                    : `${meeting.callerName} found ${meeting.victimName}'s body`
                  : isUr
                    ? `${meeting.callerName} ne Emergency Bell bajayi`
                    : `${meeting.callerName} rang the Emergency Bell`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
            {meeting.phase === 'voting' && (
              <span className="px-2.5 py-1 rounded-lg bg-[#121c2e] border border-white/10 text-[11px] font-mono-tabular font-bold text-emerald-300">
                {votedCount}/{alivePlayers.length} {isUr ? 'Votes' : 'Voted'}
              </span>
            )}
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
              {isUr ? 'Map' : 'Ping Map'}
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
            <span
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider ${
                meeting.phase === 'discuss'
                  ? 'bg-sky-950/80 text-sky-300 border border-sky-500/40'
                  : meeting.phase === 'results'
                    ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-500/40'
                    : 'bg-amber-950/80 text-amber-300 border border-amber-500/40'
              }`}
            >
              {phaseLabel}
            </span>
            <span className="px-3 py-1 bg-[#141e30] border border-[#d4a353]/40 rounded-lg font-mono-tabular text-base sm:text-lg font-bold text-[#d4a353]">
              {Math.max(0, Math.ceil(meeting.timeRemaining))}s
            </span>
          </div>
        </div>

        {/* Discuss Phase Banner */}
        {meeting.phase === 'discuss' && (
          <div className="px-4 py-2.5 bg-sky-950/45 border-b border-sky-500/25 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <p className="text-xs sm:text-sm text-sky-100 font-semibold">
              {isUr
                ? 'Pehle chat mein saboot aur bayanaat parhein — voting kuch seconds mein khulegi.'
                : 'Read the clues and discuss first — voting opens shortly.'}
            </p>
            {onSkipDiscuss && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  onSkipDiscuss();
                }}
                className="px-3 py-1 rounded-lg bg-[#d4a353] text-[#070b12] text-xs font-bold hover:bg-[#e5b86b]"
              >
                {isUr ? 'Abhi Vote Karein →' : 'Vote Now →'}
              </button>
            )}
          </div>
        )}

        {/* Verdict Banner if results phase */}
        {meeting.phase === 'results' && (
          <div className="px-5 py-4 bg-[#141c2c] border-b border-white/10 text-center space-y-1 shrink-0">
            <p className="font-display text-lg sm:text-2xl font-bold text-[#f4efe6]">
              {isUr ? meeting.resultMessageUr : meeting.resultMessageEn}
            </p>
            <p className="text-[11px] text-slate-400">
              {isUr ? 'Neeche har player ke votes dekhein:' : 'Vote breakdown shown below:'}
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
                  {isUr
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
                  className="relative h-36 rounded-xl bg-[#07111e] border border-[#d4a353]/45 cursor-crosshair overflow-hidden"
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

            {local && !local.alive && meeting.phase !== 'results' && (
              <div className="px-3 py-2 rounded-lg bg-slate-900/80 border border-white/10 text-xs text-slate-300">
                {isUr
                  ? 'Aap Ghost hain — aap sirf voting dekh sakte hain.'
                  : 'You are a Ghost — watching the vote unfold.'}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {players.map((p) => {
                const votersForP = getVotersFor(p.id);
                const voteCount = getVoteWeightTotal(p.id);
                const playerHasVoted = Boolean(meeting.votes[p.id]);
                const myChoice = myLockedVote === p.id;
                const isSelected = pendingTarget === p.id;
                const isCaller = p.id === meeting.callerId;

                return (
                  <div
                    key={p.id}
                    onClick={() => {
                      if (canVote && p.alive) {
                        soundEngine.playUiClick();
                        setPendingTarget(isSelected ? null : p.id);
                      }
                    }}
                    className={`flex flex-col gap-1.5 p-2.5 sm:p-3 rounded-lg border transition-colors ${
                      !p.alive
                        ? 'bg-[#070b12]/50 border-white/5 opacity-45'
                        : isSelected
                          ? 'bg-[#d4a353]/20 border-[#d4a353] ring-1 ring-[#d4a353]/60 cursor-pointer'
                          : myChoice
                            ? 'bg-emerald-950/30 border-emerald-400/60'
                            : canVote
                              ? 'bg-[#080d16] border-white/12 hover:border-[#d4a353]/70 cursor-pointer'
                              : 'bg-[#080d16] border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-4 h-4 rounded-sm shrink-0 border border-white/25"
                          style={{ backgroundColor: p.color }}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate flex items-center gap-1.5">
                            <span className="truncate">
                              {p.clanTag ? `[${p.clanTag}] ` : ''}
                              {p.name}
                              {p.id === localPlayerId && ' (You)'}
                            </span>
                            {isCaller && (
                              <Bell className="w-3 h-3 text-[#d4a353] shrink-0" />
                            )}
                            {speakingIds.includes(p.id) && (
                              <Mic className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            )}
                          </p>
                          <p className="text-[11px] text-slate-400 flex items-center gap-1.5 flex-wrap">
                            <span>{p.alive ? t.alive : t.dead}</span>
                            {p.id === localPlayerId && (
                              <span style={{ color: ROLES[p.role].color }} className="font-semibold">
                                · {ROLES[p.role].nameEn}
                                {p.role === 'captain' && ' (2x)'}
                              </span>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {p.alive && playerHasVoted && meeting.phase !== 'results' && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-950/90 border border-emerald-500/40 text-[9px] font-bold text-emerald-300 uppercase">
                            {t.voted}
                          </span>
                        )}
                        {myChoice && (
                          <span className="px-1.5 py-0.5 rounded bg-[#d4a353]/25 border border-[#d4a353]/50 text-[9px] font-bold text-[#f3d082] uppercase">
                            Pick
                          </span>
                        )}
                        {isSelected && canVote && (
                          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => confirmVote(p.id)}
                              className="p-1.5 rounded bg-emerald-500 text-[#050b09] hover:bg-emerald-400"
                              title="Confirm Vote"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingTarget(null)}
                              className="p-1.5 rounded bg-rose-600 text-white hover:bg-rose-500"
                              title="Cancel"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                        {meeting.phase === 'results' && voteCount > 0 && (
                          <span className="font-mono-tabular text-xs font-bold text-[#d4a353] px-2 py-0.5 bg-[#070b12] border border-[#d4a353]/35 rounded">
                            {voteCount}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Voter Dots shown in Results phase */}
                    {meeting.phase === 'results' && votersForP.length > 0 && (
                      <div className="flex items-center gap-1 flex-wrap pt-1 border-t border-white/5">
                        {meeting.anonymousVotes ? (
                          Array.from({ length: voteCount }).map((_, idx) => (
                            <span
                              key={idx}
                              className="w-3.5 h-3.5 rounded-full bg-slate-500 border border-white/30"
                            />
                          ))
                        ) : (
                          votersForP.map((v) => (
                            <span
                              key={v.id}
                              title={`${v.name}${v.role === 'captain' ? ' (2x)' : ''}`}
                              className="px-1.5 py-0.5 rounded bg-[#070b12] border border-white/15 text-[9px] text-slate-200 flex items-center gap-1"
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full"
                                style={{ backgroundColor: v.color }}
                              />
                              {v.name.split(' ')[0]}
                              {v.role === 'captain' && '×2'}
                            </span>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Skip Vote Bar (2-step confirm + shows skip voters during results) */}
            {(canVote || meeting.phase === 'results' || myLockedVote === 'skip') && (
              <div
                className={`p-2.5 rounded-lg border flex flex-wrap items-center justify-between gap-2 ${
                  pendingTarget === 'skip'
                    ? 'bg-sky-950/50 border-sky-400'
                    : myLockedVote === 'skip'
                      ? 'bg-emerald-950/30 border-emerald-400/60'
                      : 'bg-[#121a2a] border-white/15'
                }`}
              >
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-slate-200">
                    {t.skipVote}
                    {myLockedVote === 'skip' && ' ✓'}
                  </span>
                  {meeting.phase === 'results' && skipTotal > 0 && (
                    <div className="flex items-center gap-1 flex-wrap">
                      <span className="font-mono-tabular text-[11px] font-bold text-sky-300 px-1.5 py-0.5 rounded bg-[#070b12]">
                        {skipTotal}
                      </span>
                      {!meeting.anonymousVotes &&
                        skipVoters.map((v) => (
                          <span
                            key={v.id}
                            className="w-3.5 h-3.5 rounded-full border border-white/30"
                            style={{ backgroundColor: v.color }}
                            title={v.name}
                          />
                        ))}
                    </div>
                  )}
                </div>

                {canVote &&
                  (pendingTarget === 'skip' ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => confirmVote('skip')}
                        className="px-2.5 py-1 rounded bg-emerald-500 text-[#050b09] text-xs font-bold flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingTarget(null)}
                        className="px-2 py-1 rounded bg-rose-600 text-white text-xs font-bold"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playUiClick();
                        setPendingTarget('skip');
                      }}
                      className="px-3 py-1 rounded bg-[#070b12] border border-white/20 text-xs font-bold text-slate-200 hover:border-[#d4a353]"
                    >
                      {isUr ? 'Skip' : 'Skip'}
                    </button>
                  ))}
              </div>
            )}

            {canVote && !pendingTarget && (
              <p className="text-[11px] text-slate-400">
                {isUr
                  ? 'Kisi player par click karein, phir ✓ daba kar vote confirm karein.'
                  : 'Click a player (or Skip), then tap ✓ to lock in your vote.'}
              </p>
            )}

            {local?.role === 'captain' && local.alive && (
              <p className="text-xs text-amber-300/90 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5" />
                {isUr
                  ? 'Captain Ikhtiyar: Aapka vote 2 gunna gina jata hai.'
                  : 'Captain Authority: Your vote counts as 2 votes.'}
              </p>
            )}
            {local?.role === 'jester' && local.alive && (
              <p className="text-xs text-fuchsia-300 font-semibold">
                {isUr
                  ? 'Jester Mission: Logon ko dhoka de kar khud ko vote out karwayein!'
                  : 'Jester Mission: Trick everyone into voting YOU out to win solo!'}
              </p>
            )}
          </div>

          {/* Debate Chat + Quick Chat Presets + Imposter Radio */}
          <div className="md:col-span-5 flex flex-col bg-[#080c14] min-h-[250px] md:min-h-0 md:h-auto">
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
                  {secretRadio ? 'Radio ON' : 'Secret Radio'}
                </button>
              )}
            </div>
            <div className="flex-1 p-3.5 overflow-y-auto space-y-2 text-xs">
              {visibleMessages.length === 0 && (
                <p className="text-slate-500 text-center py-6">
                  {isUr ? 'Behas shuru ho rahi hai...' : 'Discussion starting...'}
                </p>
              )}
              {visibleMessages.map((m) => (
                <div
                  key={m.id}
                  className={`leading-relaxed px-2.5 py-1.5 rounded-lg ${
                    m.imposterOnly
                      ? 'bg-rose-950/50 border border-rose-500/35'
                      : 'bg-white/[0.03] border border-white/5'
                  }`}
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
            {local?.alive && meeting.phase !== 'results' && local.silencedForMeeting && (
              <div className="border-t border-rose-500/35 bg-rose-950/60 px-4 py-3 text-xs text-rose-200 font-semibold">
                {isUr
                  ? 'Aap ko Silencer ne is meeting ke liye KHAMOSH kar diya hai — sirf vote kar sakte hain.'
                  : 'You were Silenced by the Ship Silencer — chat is locked for this meeting, voting remains open.'}
              </div>
            )}
            {local?.alive && meeting.phase !== 'results' && !local.silencedForMeeting && (
              <div className="border-t border-white/10">
                <div className="px-2.5 pt-2 flex gap-1 overflow-x-auto pb-1">
                  {QUICK_CHAT_PRESETS.slice(0, 5).map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => onSendChat(isUr ? q.ur : q.en, secretRadio)}
                      className="px-2 py-1 rounded bg-[#141e30] border border-white/10 text-[10px] text-slate-200 whitespace-nowrap hover:border-[#d4a353]"
                    >
                      {isUr ? q.ur : q.en}
                    </button>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const clean = msgText.replace(/[<>]/g, '').trim().slice(0, 180);
                    if (!clean) return;
                    onSendChat(clean, secretRadio);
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
                        : isUr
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
