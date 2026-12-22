import React, { useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  Bug,
  Camera,
  Compass,
  Crosshair,
  Download,
  Eye,
  Flame,
  Flashlight,
  Mic,
  MicOff,
  Pause,
  Play,
  Power,
  Settings,
  Shield,
  Skull,
  Smile,
  Sparkles,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import type {
  GameOverSummary,
  KeybindsConfig,
  Language,
  MapId,
  PlayerState,
  SabotageState,
  SabotageType,
  ScreenPhase,
  ShipTask,
} from '../types/game';
import { DEFAULT_KEYBINDS, ROLES, formatKeyCode } from '../types/game';
import { useT } from '../i18n/translations';
import { getLevelInfo } from '../engine/progression';
import { getMapDefinition } from '../engine/shipLayout';
import { QUICK_EMOTES, generateVictoryCardDataUrl } from '../engine/metaSystems';
import { COLORBLIND_SYMBOLS } from '../engine/socialAndModes';
import type { NearbyPrompt } from './ShipViewport';

interface GameHudProps {
  phase: ScreenPhase;
  mapId: MapId;
  language: Language;
  players: PlayerState[];
  localPlayer: PlayerState | undefined;
  tasks: ShipTask[];
  sabotage: SabotageState;
  roomNameEn: string;
  roomNameUr: string;
  nearPrompt: NearbyPrompt | null;
  pointerLocked: boolean;
  introPhase: 1 | 2;
  onSkipIntro: () => void;
  forensicToast: string | null;
  sabotageMenuOpen: boolean;
  disguiseMenuOpen: boolean;
  shieldMenuOpen: boolean;
  onClosePickers: () => void;
  onTriggerSabotage: (type: SabotageType) => void;
  onSelectDisguise: (targetId: string) => void;
  onSelectShield: (targetId: string) => void;
  onActionKey: (key: 'E' | 'F' | 'R' | 'Q' | 'V' | 'Tab') => void;
  gameOver: GameOverSummary | null;
  onReturnToMenu: () => void;
  isMultiplayer: boolean;
  micEnabled: boolean;
  speakingIds: string[];
  onToggleMic: () => void;
  touchControls: boolean;
  mobileMoveRef: React.MutableRefObject<{ x: number; y: number; sprint: boolean }>;
  paused: boolean;
  onTogglePause: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onQuitGame: () => void;
  onOpenCameras?: () => void;
  onOpenVitals?: () => void;
  onTriggerEmote?: (emote: 'wave' | 'laugh' | 'salute' | 'dance' | 'sus') => void;
  touchScale?: number;
  touchOffsetY?: number;
  // v1.4.5 Accessibility & End-Screen Upgrades
  uiOpacity?: number;
  leftHanded?: boolean;
  colorblindMode?: boolean;
  taskBarUpdates?: 'always' | 'meetings' | 'never';
  onQuickRestart?: () => void;
  onAddAllCrewmates?: () => void;
  onCommendPlayer?: (playerName: string) => void;
  staminaPct?: number;
  flashlightOn?: boolean;
  onToggleFlashlight?: () => void;
  onOpenBugReport?: () => void;
  keybinds?: KeybindsConfig;
}

export const GameHud: React.FC<GameHudProps> = ({
  phase,
  mapId,
  language,
  players,
  localPlayer,
  tasks,
  sabotage,
  roomNameEn,
  roomNameUr,
  nearPrompt,
  pointerLocked,
  introPhase,
  onSkipIntro,
  forensicToast,
  sabotageMenuOpen,
  disguiseMenuOpen,
  shieldMenuOpen,
  onClosePickers,
  onTriggerSabotage,
  onSelectDisguise,
  onSelectShield,
  onActionKey,
  gameOver,
  onReturnToMenu,
  isMultiplayer,
  micEnabled,
  speakingIds,
  onToggleMic,
  touchControls,
  mobileMoveRef,
  paused,
  onTogglePause,
  muted,
  onToggleMute,
  onOpenSettings,
  onQuitGame,
  onOpenCameras,
  onOpenVitals,
  onTriggerEmote,
  touchScale = 1,
  touchOffsetY = 0,
  uiOpacity = 1,
  leftHanded = false,
  colorblindMode = false,
  taskBarUpdates = 'always',
  onQuickRestart,
  onAddAllCrewmates,
  onCommendPlayer,
  staminaPct = 100,
  flashlightOn = false,
  onToggleFlashlight,
  onOpenBugReport,
  keybinds,
}) => {
  const kb = keybinds || DEFAULT_KEYBINDS;
  const [emoteOpen, setEmoteOpen] = useState(false);
  const t = useT(language);
  const mapDef = getMapDefinition(mapId);
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 });
  const [touchSprint, setTouchSprint] = useState(false);

  const handleJoystickPointer = (clientX: number, clientY: number) => {
    const el = joyBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR && dist > 0) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobPos({ x: dx, y: dy });
    mobileMoveRef.current.x = dx / maxR;
    mobileMoveRef.current.y = -dy / maxR;
  };

  const resetJoystick = () => {
    setKnobPos({ x: 0, y: 0 });
    mobileMoveRef.current.x = 0;
    mobileMoveRef.current.y = 0;
  };

  if (phase === 'intro_cinematic') {
    return (
      <div className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between p-3 sm:p-8">
        <div className="flex justify-between items-start gap-2">
          <div className="px-3 py-1.5 sm:px-4 sm:py-2 bg-[#070b12]/85 border border-[#d4a353]/40 rounded-lg">
            <span className="font-display text-xs sm:text-sm tracking-widest text-[#d4a353] uppercase">
              {(language === 'ur' ? mapDef.nameUr : mapDef.nameEn)} · 10 PASSENGERS ABOARD
            </span>
          </div>
          <button
            onClick={onSkipIntro}
            className="pointer-events-auto px-3 py-1.5 sm:px-4 sm:py-2 bg-[#0e1626]/90 border border-white/20 text-xs font-semibold text-white rounded-lg hover:border-[#d4a353] shrink-0"
          >
            {t.skipCinematic}
          </button>
        </div>

        <div className="max-w-2xl mx-auto text-center bg-[#060911]/88 border border-white/10 rounded-xl px-4 py-3 sm:px-6 sm:py-4">
          <p className="font-display text-sm sm:text-lg md:text-xl text-[#f4efe6] leading-relaxed">
            {introPhase === 1 ? t.cinematicSubtitle1 : t.cinematicSubtitle2}
          </p>
        </div>
      </div>
    );
  }

  if (phase === 'role_reveal' && localPlayer) {
    const roleDef = ROLES[localPlayer.role];
    const isImp = localPlayer.team === 'imposter';
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#05080f]/92 px-4 py-3 overflow-y-auto">
        <div className="max-w-lg w-full text-center space-y-3 sm:space-y-5 p-5 sm:p-8 rounded-2xl bg-[#0b111e] border border-white/12 max-h-[92dvh] overflow-y-auto">
          <p className="text-xs font-semibold tracking-[0.25em] text-slate-400">{t.youAre}</p>
          <h2
            className="font-display text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight"
            style={{ color: roleDef.color }}
          >
            {language === 'ur' ? roleDef.nameUr : roleDef.nameEn}
          </h2>
          <p className="text-xs sm:text-sm font-semibold text-white">
            {isImp ? 'IMPOSTER FACTION' : 'CREWMATE FACTION'} ·{' '}
            {language === 'ur' ? roleDef.titleUr : roleDef.titleEn}
          </p>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {language === 'ur' ? roleDef.descUr : roleDef.descEn}
          </p>
          <div className="pt-2.5 sm:pt-3 border-t border-white/10 text-xs text-slate-400">
            {isImp ? t.imposterGoal : t.crewGoal}
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'gameover' && gameOver) {
    const crewWon = gameOver.winner === 'crewmate';
    const jesterWon = gameOver.winner === 'jester';
    const xpReward = gameOver.xpReward;
    const lvInfo = xpReward ? getLevelInfo(xpReward.newXp) : null;
    return (
      <div className="fixed inset-0 z-40 flex items-start sm:items-center justify-center bg-[#05080f]/92 px-3 sm:px-4 overflow-y-auto py-4 sm:py-6">
        <div className="max-w-2xl w-full bg-[#0c1320] border border-[#d4a353]/40 rounded-xl p-4 sm:p-6 md:p-8 space-y-4 sm:space-y-5 text-center my-auto">
          <h2
            className={`font-display text-3xl md:text-4xl font-extrabold ${
              jesterWon ? 'text-fuchsia-400' : crewWon ? 'text-emerald-400' : 'text-rose-500'
            }`}
          >
            {jesterWon
              ? language === 'ur'
                ? 'JESTER JEET GAYA!'
                : 'JESTER VICTORY!'
              : crewWon
                ? t.victoryCrew
                : t.victoryImposter}
          </h2>
          <p className="text-sm text-slate-300">
            {language === 'ur' ? gameOver.reasonUr : gameOver.reasonEn}
          </p>

          {xpReward && lvInfo && (
            <div className="p-4 bg-[#070b12] border border-[#d4a353]/35 rounded-xl text-left space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#d4a353] uppercase tracking-wider">
                  {t.xpEarnedTitle}: +{xpReward.totalEarned} XP
                  {xpReward.coinsEarned ? (
                    <span className="ml-2 text-amber-300">· +{xpReward.coinsEarned} Coins</span>
                  ) : null}
                  {typeof xpReward.trophiesEarned === 'number' ? (
                    <span className="ml-2 text-sky-300">
                      · {xpReward.trophiesEarned >= 0 ? '+' : ''}
                      {xpReward.trophiesEarned} Trophies
                    </span>
                  ) : null}
                </span>
                <span className="text-xs font-mono-tabular font-bold text-white">
                  Lv.{lvInfo.level} · {language === 'ur' ? lvInfo.rankUr : lvInfo.rankEn}
                  {xpReward.newLevel > xpReward.oldLevel && (
                    <span className="ml-2 text-emerald-400">{t.levelUpText}</span>
                  )}
                </span>
              </div>
              <div className="w-full h-2 bg-[#141d2e] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#d4a353] transition-all duration-500"
                  style={{ width: `${lvInfo.progressPct}%` }}
                />
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-300">
                {xpReward.breakdown.map((b, idx) => (
                  <span key={idx}>
                    {language === 'ur' ? b.labelUr : b.labelEn}:{' '}
                    <strong className="text-emerald-300">+{b.amount}</strong>
                  </span>
                ))}
              </div>
              {xpReward.newlyUnlockedNames.length > 0 && (
                <p className="text-xs text-emerald-300 font-semibold pt-1">
                  {t.unlockedItems}: {xpReward.newlyUnlockedNames.join(', ')}
                </p>
              )}
            </div>
          )}

          {/* Match Highlights Timeline (#47) */}
          {gameOver.highlights && gameOver.highlights.length > 0 && (
            <div className="p-3 bg-[#070b12] border border-white/10 rounded-xl text-left space-y-1.5 max-h-32 overflow-y-auto">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#d4a353]">
                {language === 'ur' ? 'Match Highlights' : 'Match Highlights'}
              </p>
              {gameOver.highlights.map((h) => (
                <p key={h.id} className="text-[11px] text-slate-300 flex items-center gap-2">
                  <span className="font-mono-tabular text-slate-500">{Math.round(h.timeSec)}s</span>
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: h.color }} />
                  <span>{language === 'ur' ? h.textUr : h.textEn}</span>
                </p>
              ))}
            </div>
          )}

          {/* v1.4.5 Match Heat Map & Seed Summary */}
          {(gameOver.heatMap?.length || gameOver.seedCode) && (
            <div className="p-3 bg-[#070b12] border border-sky-500/25 rounded-xl text-left space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-sky-300">
                <span>{language === 'ur' ? 'Heat Map Summary' : 'Heat Map & Match Seed'}</span>
                {gameOver.seedCode && (
                  <span className="font-mono-tabular text-[#d4a353]">SEED: {gameOver.seedCode}</span>
                )}
              </div>
              {gameOver.heatMap && gameOver.heatMap.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {gameOver.heatMap.slice(0, 8).map((pt, i) => (
                    <span
                      key={i}
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                        pt.kind === 'kill'
                          ? 'bg-rose-950/70 text-rose-200 border border-rose-500/35'
                          : pt.kind === 'report'
                            ? 'bg-amber-950/70 text-amber-200 border border-amber-500/35'
                            : 'bg-sky-950/70 text-sky-200 border border-sky-500/35'
                      }`}
                    >
                      {pt.kind === 'kill' ? '⚔' : pt.kind === 'report' ? '!' : '⚡'} {pt.roomNameEn} ({Math.round(pt.timeSec)}s)
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-1">
            {gameOver.players.map((p, idx) => (
              <div
                key={p.id}
                className="p-2.5 bg-[#070b12] border border-white/10 rounded-lg text-xs text-center space-y-1"
              >
                <span
                  className="inline-flex items-center justify-center w-5 h-5 rounded-sm text-[10px] font-bold text-black/80"
                  style={{ backgroundColor: p.color }}
                >
                  {colorblindMode
                    ? COLORBLIND_SYMBOLS[p.color.toLowerCase()] ||
                      Object.values(COLORBLIND_SYMBOLS)[idx % Object.values(COLORBLIND_SYMBOLS).length]
                    : ''}
                </span>
                <p className="font-semibold text-white truncate flex items-center justify-center gap-1">
                  <span className="truncate">{p.name}</span>
                  {p.isBot && (
                    <span className="px-1 py-0.5 rounded bg-slate-800 border border-white/15 text-[8px] font-bold text-slate-400 shrink-0">
                      BOT
                    </span>
                  )}
                </p>
                <p
                  className="text-[11px] font-medium truncate"
                  style={{ color: ROLES[p.role].color }}
                >
                  {language === 'ur' ? ROLES[p.role].nameUr : ROLES[p.role].nameEn}
                </p>
                {onCommendPlayer && !p.isLocal && !p.isBot && (
                  <button
                    type="button"
                    onClick={() => onCommendPlayer(p.name)}
                    className="mt-1 px-2 py-0.5 rounded bg-emerald-950/70 border border-emerald-500/35 text-[9px] font-bold text-emerald-200 hover:border-emerald-400"
                  >
                    + Commend
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {onQuickRestart && (
              <button
                type="button"
                onClick={onQuickRestart}
                className="px-6 py-3 bg-emerald-500 text-[#050b09] font-bold rounded-lg hover:bg-emerald-400 text-sm"
              >
                {language === 'ur' ? 'Foran Dobara Khelein' : 'Quick Restart'}
              </button>
            )}
            <button
              onClick={onReturnToMenu}
              className="px-7 py-3 bg-[#d4a353] text-[#070b12] font-bold rounded-lg hover:bg-[#e5b86b] text-sm"
            >
              {t.playAgain}
            </button>
            {onAddAllCrewmates && (
              <button
                type="button"
                onClick={onAddAllCrewmates}
                className="px-4 py-3 bg-sky-950/80 border border-sky-400/45 text-sky-200 font-bold rounded-lg hover:border-sky-300 text-sm"
              >
                {language === 'ur' ? '+ Sab Ko Friend Banayein' : '+ Add All Friends'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                const url = generateVictoryCardDataUrl(
                  gameOver,
                  localPlayer?.name || 'Captain',
                  lvInfo ? (language === 'ur' ? lvInfo.rankUr : lvInfo.rankEn) : 'Sailor',
                );
                if (!url) return;
                const a = document.createElement('a');
                a.href = url;
                a.download = 'who-ru-victory-card.png';
                a.click();
              }}
              className="px-5 py-3 bg-[#141e30] border border-[#d4a353]/50 text-[#f4efe6] font-bold rounded-lg hover:border-[#d4a353] text-sm flex items-center gap-2"
            >
              <Download className="w-4 h-4 text-[#d4a353]" />
              {language === 'ur' ? 'Share Card Save Karein' : 'Save Victory Card'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (phase !== 'playing' || !localPlayer) return null;

  const roleDef = ROLES[localPlayer.role];
  const myAssigned =
    localPlayer.assignedTaskIds && localPlayer.assignedTaskIds.length > 0
      ? new Set(localPlayer.assignedTaskIds)
      : null;
  const visibleTasks =
    localPlayer.team === 'crewmate' && myAssigned
      ? tasks.filter((tk) => myAssigned.has(tk.id))
      : tasks;
  const completedCount = visibleTasks.filter((tk) => tk.completed).length;
  const requiredShipTasks = tasks.filter((tk) => !tk.isCursedArtifact);
  const shipDoneCount = requiredShipTasks.filter((tk) => tk.completed).length;
  const shipTaskPct = requiredShipTasks.length
    ? Math.round((shipDoneCount / requiredShipTasks.length) * 100)
    : 0;
  const taskPct = visibleTasks.length ? Math.round((completedCount / visibleTasks.length) * 100) : 0;
  const showDualBars =
    localPlayer.team === 'crewmate' && visibleTasks.length !== requiredShipTasks.length;
  const commsJammed = sabotage.active === 'comms' && localPlayer.team === 'crewmate';

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* Top-Left: Room Location, Pause Button & Player Role */}
      <div className="absolute top-2 left-2 sm:top-4 sm:left-4 flex flex-col gap-1.5 sm:gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePause}
            aria-label="Pause"
            className="pointer-events-auto p-2 bg-[#070b12]/90 border border-[#d4a353]/45 rounded-lg text-[#d4a353] hover:bg-[#141e30]"
          >
            <Pause className="w-4 h-4" />
          </button>
          <div className="px-2.5 py-1.5 sm:px-4 sm:py-2 bg-[#070b12]/88 border border-white/12 rounded-lg flex items-center gap-2 sm:gap-3">
            <Compass className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#d4a353] shrink-0" />
            <div className="text-[11px] sm:text-xs min-w-0">
              <p className="font-semibold text-white truncate max-w-[125px] sm:max-w-none">
                {language === 'ur' ? roomNameUr : roomNameEn}
              </p>
              <p className="text-slate-400 truncate max-w-[125px] sm:max-w-none">
                <span style={{ color: roleDef.color }} className="font-semibold">
                  {language === 'ur' ? roleDef.nameUr : roleDef.nameEn}
                </span>
                {!localPlayer.alive && ' · Ghost'}
                {localPlayer.disguisedAsId && ' · Disguised'}
                {localPlayer.cloakedUntil && Date.now() < localPlayer.cloakedUntil && ' · Cloaked'}
                {localPlayer.silencedForMeeting && ' · Silenced'}
              </p>
            </div>
          </div>
        </div>

        {/* Task Progress Bar */}
        {taskBarUpdates !== 'never' && (
          <div className="hud-glass px-2.5 py-1.5 sm:px-4 sm:py-2.5 bg-[#070b12]/88 border border-white/12 rounded-lg w-40 sm:w-60 space-y-1 sm:space-y-1.5">
            <div className="flex justify-between text-[11px] sm:text-xs">
              <span className="font-semibold text-slate-200">
                {showDualBars ? (language === 'ur' ? 'Jahaz Tasks' : 'Ship Tasks') : t.tasksHeader}
              </span>
              <span className="font-mono-tabular text-[#d4a353]">
                {commsJammed
                  ? 'JAMMED'
                  : taskBarUpdates === 'meetings'
                    ? language === 'ur'
                      ? 'Meeting pe'
                      : 'Hidden'
                    : `${shipDoneCount}/${requiredShipTasks.length}`}
              </span>
            </div>
            <div className="w-full h-1.5 sm:h-2 bg-[#141d2e] rounded-full overflow-hidden">
              <div
                className="bar-shimmer h-full bg-emerald-500 transition-all duration-300"
                style={{ width: commsJammed || taskBarUpdates === 'meetings' ? '0%' : `${shipTaskPct}%` }}
              />
            </div>
            {showDualBars && !commsJammed && (
              <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5">
                <span>{language === 'ur' ? 'Mere Tasks' : 'My Tasks'}</span>
                <span className="font-mono-tabular text-sky-300 font-semibold">
                  {completedCount}/{visibleTasks.length} ({taskPct}%)
                </span>
              </div>
            )}
          </div>
        )}

        {/* Sprint Stamina Telemetry */}
        {localPlayer.alive && (
          <div className="hud-glass px-2.5 py-1 sm:px-3.5 sm:py-1.5 bg-[#070b12]/84 border border-white/10 rounded-lg w-40 sm:w-60 space-y-1">
            <div className="flex justify-between text-[10px] sm:text-[11px]">
              <span className="font-semibold text-slate-300">
                {language === 'ur' ? `Stamina (${formatKeyCode(kb.sprint)})` : `Sprint (${formatKeyCode(kb.sprint)})`}
              </span>
              <span
                className={`font-mono-tabular font-semibold ${
                  staminaPct < 25 ? 'text-rose-400' : 'text-sky-300'
                }`}
              >
                {Math.max(0, Math.min(100, Math.round(staminaPct)))}%
              </span>
            </div>
            <div className="w-full h-1 bg-[#141d2e] rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-100 ${
                  staminaPct < 25 ? 'bg-rose-500' : 'bg-sky-400'
                }`}
                style={{ width: `${Math.max(0, Math.min(100, staminaPct))}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Top-Right: Compact Vessel Schematic Minimap */}
      <div className="hud-glass absolute top-2 right-2 sm:top-4 sm:right-4 bg-[#070b12]/88 border border-white/12 rounded-lg p-1.5 sm:p-2.5">
        <svg viewBox={mapDef.minimapViewBox} className="block w-[84px] h-[108px] sm:w-[132px] sm:h-[168px]">
          <path
            d={mapDef.minimapOutlinePath}
            fill="#0d1626"
            stroke="#334155"
            strokeWidth="2.0"
          />
          {mapDef.minimapRooms.map((mr, i) => (
            <rect
              key={i}
              x={mr.x}
              y={mr.y}
              width={mr.w}
              height={mr.h}
              fill="#1e293b"
              stroke="#475569"
              strokeWidth="0.9"
            />
          ))}

          {/* Pending Assigned Tasks */}
          {!commsJammed &&
            visibleTasks
              .filter((tk) => !tk.completed)
              .map((tk) => (
                <circle key={tk.id} cx={tk.x} cy={tk.z} r="2.8" fill={tk.isCursedArtifact ? '#f59e0b' : '#38bdf8'} />
              ))}

          {/* Sabotage Fix Pins */}
          {sabotage.active !== 'none' &&
            sabotage.fixPoints
              .filter((fp) => !fp.fixed)
              .map((fp) => (
                <circle key={fp.id} cx={fp.x} cy={fp.z} r="3.6" fill="#ef4444" />
              ))}

          {/* Local Player Marker */}
          <circle cx={localPlayer.x} cy={localPlayer.z} r="3.8" fill="#d4a353" stroke="#ffffff" strokeWidth="1.2" />
        </svg>
      </div>

      {/* Sabotage Crisis Banner */}
      {sabotage.active !== 'none' && (
        <div className="absolute top-2 sm:top-4 left-1/2 -translate-x-1/2 px-3 py-1.5 sm:px-5 sm:py-2 bg-rose-950/95 border border-rose-500 rounded-lg flex items-center gap-2 sm:gap-3 max-w-[calc(100vw-11rem)]">
          <AlertTriangle className="w-4 h-4 sm:w-5 sm:h-5 text-rose-400 shrink-0" />
          <span className="text-[10px] sm:text-xs font-bold text-rose-100 uppercase tracking-wider truncate">
            SABOTAGE: {sabotage.active.toUpperCase()}
            {(sabotage.active === 'engine' || sabotage.active === 'hull') &&
              ` · ${Math.ceil(sabotage.timer)}s`}
          </span>
        </div>
      )}

      {/* Medic Forensic Toast */}
      {forensicToast && (
        <div className="absolute top-14 sm:top-20 left-1/2 -translate-x-1/2 px-3.5 py-2 sm:px-5 sm:py-2.5 bg-emerald-950/95 border border-emerald-400/60 rounded-lg text-[11px] sm:text-xs font-semibold text-emerald-100 max-w-[90vw] text-center">
          {forensicToast}
        </div>
      )}

      {/* Center Reticle & Context Prompt */}
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <Crosshair className="w-5 h-5 text-white/60" />
        {nearPrompt && (
          <div className="mt-4 sm:mt-6 px-3 py-1.5 sm:px-4 sm:py-2 bg-[#070b12]/90 border border-[#d4a353]/60 rounded-lg text-[11px] sm:text-xs font-semibold text-[#f4efe6] max-w-[85vw] text-center">
            {language === 'ur' ? nearPrompt.labelUr : nearPrompt.labelEn}
          </div>
        )}
        {!pointerLocked && !touchControls && (
          <div className="mt-3 px-3.5 py-1.5 bg-[#070b12]/80 border border-white/10 rounded text-[11px] text-slate-300">
            {t.clickToLock}
          </div>
        )}
      </div>

      {/* Active Voice Speakers Indicator (Multiplayer) */}
      {isMultiplayer && speakingIds.length > 0 && (
        <div className="absolute top-24 sm:top-36 left-2 sm:left-4 flex flex-col gap-1">
          {players
            .filter((p) => speakingIds.includes(p.id))
            .map((p) => (
              <div
                key={p.id}
                className="px-3 py-1 bg-[#070b12]/90 border border-emerald-400/60 rounded-md flex items-center gap-2 text-xs text-emerald-200"
              >
                <Mic className="w-3 h-3 text-emerald-400" />
                <span className="font-semibold">{p.name}</span>
              </div>
            ))}
        </div>
      )}

      {/* Mobile Virtual Thumbstick (Left) + Sprint Button (Right) */}
      {touchControls && (
        <>
          <div
            ref={joyBaseRef}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              handleJoystickPointer(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (e.buttons === 0 && e.pointerType === 'mouse') return;
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                handleJoystickPointer(e.clientX, e.clientY);
              }
            }}
            onPointerUp={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
              resetJoystick();
            }}
            onPointerCancel={resetJoystick}
            style={{ transform: `scale(${touchScale}) translateY(${-touchOffsetY}px)`, opacity: uiOpacity }}
            className={`absolute bottom-14 sm:bottom-24 ${leftHanded ? 'right-3 sm:right-6 origin-bottom-right' : 'left-3 sm:left-6 origin-bottom-left'} pointer-events-auto touch-none w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#070b12]/70 border-2 border-[#d4a353]/45 flex items-center justify-center`}
          >
            <div
              className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-[#d4a353]/85 border border-white/40 pointer-events-none"
              style={{
                transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
              }}
            />
          </div>

          <button
            type="button"
            onClick={() => {
              const next = !touchSprint;
              setTouchSprint(next);
              mobileMoveRef.current.sprint = next;
            }}
            style={{ opacity: uiOpacity }}
            className={`absolute bottom-16 sm:bottom-28 ${leftHanded ? 'left-3 sm:left-6' : 'right-3 sm:right-6'} pointer-events-auto px-3 py-2 sm:px-4 sm:py-3 rounded-xl border text-[11px] sm:text-xs font-bold uppercase tracking-wider ${
              touchSprint
                ? 'bg-[#d4a353] border-white/40 text-[#070b12]'
                : 'bg-[#070b12]/80 border-white/20 text-slate-200'
            }`}
          >
            {t.sprintBtn}
          </button>
        </>
      )}

      {/* Bottom-Center Action Dock */}
      <div
        style={{ opacity: uiOpacity }}
        className="absolute bottom-2 sm:bottom-5 left-1/2 -translate-x-1/2 pointer-events-auto flex flex-wrap justify-center items-center gap-1 sm:gap-2 px-2 py-1.5 sm:px-3 sm:py-2 bg-[#070b12]/92 border border-white/15 rounded-xl max-w-[calc(100vw-1rem)]"
      >
        <button
          onClick={() => onActionKey('E')}
          disabled={!nearPrompt || (nearPrompt.kind !== 'task' && nearPrompt.kind !== 'bell' && nearPrompt.kind !== 'fix')}
          className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg bg-[#141e30] border border-white/15 text-[11px] sm:text-xs font-semibold text-white hover:border-[#d4a353] disabled:opacity-35 flex items-center gap-1 sm:gap-1.5 whitespace-nowrap"
        >
          <Wrench className="w-3.5 h-3.5 text-sky-400" />
          Use [{formatKeyCode(kb.interact)}]
        </button>

        <button
          onClick={() => onActionKey('R')}
          disabled={!nearPrompt || nearPrompt.kind !== 'body'}
          className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg bg-[#141e30] border border-white/15 text-[11px] sm:text-xs font-semibold text-white hover:border-rose-400 disabled:opacity-35 flex items-center gap-1 sm:gap-1.5 whitespace-nowrap"
        >
          <Bell className="w-3.5 h-3.5 text-rose-400" />
          Report [{formatKeyCode(kb.report)}]
        </button>

        <button
          onClick={() => onActionKey('Q')}
          disabled={!localPlayer.alive || localPlayer.abilityCooldown > 0}
          className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg bg-[#141e30] border border-[#d4a353]/40 text-[11px] sm:text-xs font-semibold text-[#f4efe6] hover:bg-[#d4a353]/20 disabled:opacity-40 flex items-center gap-1 sm:gap-1.5 whitespace-nowrap"
        >
          {localPlayer.role === 'medic' || localPlayer.role === 'warden' ? (
            <Shield className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <Sparkles className="w-3.5 h-3.5 text-[#d4a353]" />
          )}
          {language === 'ur' ? roleDef.abilityNameUr : roleDef.abilityNameEn} [{formatKeyCode(kb.ability)}]
          {localPlayer.abilityCooldown > 0 && ` (${Math.max(0, Math.ceil(localPlayer.abilityCooldown))}s)`}
        </button>

        {localPlayer.team === 'imposter' && localPlayer.alive && (
          <>
            <button
              onClick={() => onActionKey('F')}
              disabled={localPlayer.killCooldown > 0}
              className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg bg-rose-950/80 border border-rose-500/50 text-[11px] sm:text-xs font-bold text-rose-100 hover:bg-rose-900 disabled:opacity-40 flex items-center gap-1 sm:gap-1.5 whitespace-nowrap"
            >
              <Skull className="w-3.5 h-3.5 text-rose-400" />
              Strike [{formatKeyCode(kb.strike)}]
              {localPlayer.killCooldown > 0 && ` (${Math.max(0, Math.ceil(localPlayer.killCooldown))}s)`}
            </button>

            <button
              onClick={() => onActionKey('V')}
              className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg bg-[#141e30] border border-white/15 text-[11px] sm:text-xs font-semibold text-slate-200 hover:border-amber-400 flex items-center gap-1 sm:gap-1.5 whitespace-nowrap"
            >
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              Vent [{formatKeyCode(kb.vent)}]
            </button>

            <button
              onClick={() => onActionKey('Tab')}
              disabled={sabotage.cooldown > 0 || sabotage.active !== 'none'}
              className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg bg-[#141e30] border border-orange-500/40 text-[11px] sm:text-xs font-semibold text-orange-200 hover:bg-orange-950/60 disabled:opacity-40 flex items-center gap-1 sm:gap-1.5 whitespace-nowrap"
            >
              <Flame className="w-3.5 h-3.5 text-orange-400" />
              {t.sabotageBtn.replace(/\[[^\]]+\]/, `[${formatKeyCode(kb.sabotage)}]`)}
              {sabotage.cooldown > 0 && ` (${Math.max(0, Math.ceil(sabotage.cooldown))}s)`}
            </button>
          </>
        )}

        {onToggleFlashlight && localPlayer.alive && (
          <button
            type="button"
            onClick={onToggleFlashlight}
            className={`px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-lg border text-[11px] sm:text-xs font-semibold flex items-center gap-1 whitespace-nowrap ${
              flashlightOn
                ? 'bg-amber-950/85 border-amber-400/70 text-amber-200'
                : 'bg-[#141e30] border-white/15 text-slate-300 hover:border-amber-400'
            }`}
          >
            <Flashlight className={`w-3.5 h-3.5 ${flashlightOn ? 'text-amber-300' : 'text-slate-400'}`} />
            Torch [{formatKeyCode(kb.flashlight)}]
          </button>
        )}

        {onOpenCameras && (
          <button
            type="button"
            onClick={onOpenCameras}
            className="px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-lg border bg-[#141e30] border-emerald-500/40 text-emerald-200 text-[11px] sm:text-xs font-semibold flex items-center gap-1 whitespace-nowrap hover:border-emerald-400"
          >
            <Camera className="w-3.5 h-3.5" />
            Cams
          </button>
        )}

        {onOpenVitals && (
          <button
            type="button"
            onClick={onOpenVitals}
            className="px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-lg border bg-[#141e30] border-cyan-500/40 text-cyan-200 text-[11px] sm:text-xs font-semibold flex items-center gap-1 whitespace-nowrap hover:border-cyan-400"
          >
            <Activity className="w-3.5 h-3.5" />
            Vitals
          </button>
        )}

        {onTriggerEmote && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setEmoteOpen((v) => !v)}
              className="px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-lg border bg-[#141e30] border-[#d4a353]/40 text-amber-200 text-[11px] sm:text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
            >
              <Smile className="w-3.5 h-3.5" />
              Emote
            </button>
            {emoteOpen && (
              <div className="absolute bottom-full mb-2 right-0 flex gap-1 p-1.5 rounded-xl bg-[#070b12]/95 border border-[#d4a353]/50 shadow-xl">
                {QUICK_EMOTES.map((em) => (
                  <button
                    key={em.id}
                    type="button"
                    onClick={() => {
                      onTriggerEmote(em.id);
                      setEmoteOpen(false);
                    }}
                    className="px-2 py-1 rounded-lg bg-[#141e30] hover:bg-[#d4a353]/25 text-xs font-bold text-white whitespace-nowrap"
                  >
                    {em.emoji}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {isMultiplayer && (
          <button
            type="button"
            onClick={onToggleMic}
            className={`px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg border text-[11px] sm:text-xs font-semibold flex items-center gap-1 sm:gap-1.5 whitespace-nowrap ${
              micEnabled
                ? 'bg-emerald-950/80 border-emerald-400/60 text-emerald-200'
                : 'bg-[#141e30] border-white/15 text-slate-300 hover:border-[#d4a353]'
            }`}
          >
            {micEnabled ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
            {micEnabled ? t.micOn : t.micOff}
          </button>
        )}
      </div>

      {/* Imposter Sabotage Picker Modal */}
      {sabotageMenuOpen && (
        <div className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center bg-black/70 px-4 py-3">
          <div className="w-full max-w-sm bg-[#0c1320] border border-orange-500/40 rounded-xl p-4 sm:p-5 space-y-3 max-h-[90dvh] overflow-y-auto">
            <div className="flex justify-between items-center">
              <h3 className="font-display text-lg font-bold text-white">Ship Sabotage Systems</h3>
              <button onClick={onClosePickers} className="text-xs text-slate-400 hover:text-white">
                Close
              </button>
            </div>
            {(
              [
                { id: 'lights', label: 'Cut Ship Lights (Blackout)' },
                { id: 'engine', label: 'Overload Stern Engine (45s Crisis)' },
                { id: 'comms', label: 'Jam Radio & Task Map' },
                { id: 'hull', label: 'Trigger Hull Breach Alarm (45s Crisis)' },
                { id: 'kraken', label: 'Summon Kraken Attack! (Tentacles Crisis)' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                onClick={() => onTriggerSabotage(item.id)}
                className="w-full py-2.5 px-4 bg-[#070b12] border border-white/10 rounded-lg text-left text-xs font-semibold text-orange-200 hover:border-orange-400"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Deceiver Disguise Picker Modal */}
      {disguiseMenuOpen && (
        <div className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center bg-black/70 px-4 py-3">
          <div className="w-full max-w-sm bg-[#0c1320] border border-pink-500/40 rounded-xl p-4 sm:p-5 space-y-3 max-h-[90dvh] overflow-y-auto">
            <div className="flex justify-between items-center">
              <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <Eye className="w-4 h-4 text-pink-400" />
                Mimic Crewmate Appearance
              </h3>
              <button onClick={onClosePickers} className="text-xs text-slate-400 hover:text-white">
                Close
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {players
                .filter((p) => p.alive && p.id !== localPlayer.id)
                .map((p) => (
                  <button
                    key={p.id}
                    onClick={() => onSelectDisguise(p.id)}
                    className="flex items-center gap-2 p-2.5 bg-[#070b12] border border-white/10 rounded-lg text-xs text-white hover:border-pink-400"
                  >
                    <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: p.color }} />
                    <span className="truncate">{p.name}</span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Medic Shield Picker Modal */}
      {shieldMenuOpen && (
        <div className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center bg-black/70 px-4 py-3">
          <div className="w-full max-w-sm bg-[#0c1320] border border-emerald-500/40 rounded-xl p-4 sm:p-5 space-y-3 max-h-[90dvh] overflow-y-auto">
            <div className="flex justify-between items-center">
              <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <Shield className="w-4 h-4 text-emerald-400" />
                Grant Aegis Shield (20s)
              </h3>
              <button onClick={onClosePickers} className="text-xs text-slate-400 hover:text-white">
                Close
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {players
                .filter((p) => p.alive && p.id !== localPlayer.id)
                .map((p) => (
                  <button
                    key={p.id}
                    onClick={() => onSelectShield(p.id)}
                    className="flex items-center gap-2 p-2.5 bg-[#070b12] border border-white/10 rounded-lg text-xs text-white hover:border-emerald-400"
                  >
                    <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: p.color }} />
                    <span className="truncate">{p.name}</span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}
      {/* ESC Pause Menu Overlay */}
      {paused && (
        <div className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-[#04070d]/82 backdrop-blur-sm px-4">
          <div className="w-full max-w-sm bg-[#0c1320] border border-[#d4a353]/50 rounded-2xl p-6 space-y-4 text-center">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-[#f4efe6] tracking-wide">
                {language === 'ur' ? 'Game Paused' : 'PAUSED'}
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                {language === 'ur' ? 'ESC dabayein resume karne ke liye' : 'Press ESC anytime to resume'}
              </p>
            </div>
            <div className="space-y-2.5">
              <button
                onClick={onTogglePause}
                className="w-full py-2.5 px-4 bg-[#d4a353] text-[#070b12] font-bold rounded-lg hover:bg-[#e5b86b] text-sm flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4 fill-current" />
                {language === 'ur' ? 'Wapas Khelein (Resume)' : 'Resume Match'}
              </button>
              <button
                onClick={onToggleMute}
                className="w-full py-2.5 px-4 bg-[#141e30] border border-white/15 text-slate-200 font-semibold rounded-lg hover:border-[#d4a353] text-sm flex items-center justify-center gap-2"
              >
                {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
                {muted
                  ? language === 'ur'
                    ? 'Awaz On Karein'
                    : 'Unmute Audio'
                  : language === 'ur'
                    ? 'Awaz Band Karein'
                    : 'Mute Audio'}
              </button>
              <button
                onClick={onOpenSettings}
                className="w-full py-2.5 px-4 bg-[#141e30] border border-white/15 text-slate-200 font-semibold rounded-lg hover:border-[#d4a353] text-sm flex items-center justify-center gap-2"
              >
                <Settings className="w-4 h-4 text-[#d4a353]" />
                {language === 'ur' ? 'Options / Settings' : 'Options & Controls'}
              </button>
              {onOpenBugReport && (
                <button
                  type="button"
                  onClick={onOpenBugReport}
                  className="w-full py-2.5 px-4 bg-[#141e30] border border-[#d4a353]/35 text-amber-200 font-semibold rounded-lg hover:border-[#d4a353] text-sm flex items-center justify-center gap-2"
                >
                  <Bug className="w-4 h-4 text-[#d4a353]" />
                  {t.reportBug}
                </button>
              )}
              <button
                onClick={onReturnToMenu}
                className="w-full py-2.5 px-4 bg-[#141e30] border border-white/15 text-amber-200 font-semibold rounded-lg hover:border-amber-400 text-sm"
              >
                {language === 'ur' ? 'Main Menu par Jayein' : 'Return to Main Menu'}
              </button>
              <button
                onClick={onQuitGame}
                className="w-full py-2.5 px-4 bg-rose-950/75 border border-rose-500/45 text-rose-200 font-semibold rounded-lg hover:bg-rose-900 text-sm flex items-center justify-center gap-2"
              >
                <Power className="w-4 h-4" />
                {language === 'ur' ? 'Game Band Karein (Quit)' : 'Quit Game'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
