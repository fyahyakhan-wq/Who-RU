import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Anchor,
  Award,
  Bot,
  Check,
  Cloud,
  Copy,
  Download,
  Globe,
  Lock,
  LogIn,
  LogOut,
  Map as MapIcon,
  Mic,
  MicOff,
  Monitor,
  Palette,
  Play,
  Power,
  RefreshCw,
  Send,
  Settings,
  ShieldAlert,
  User as UserIcon,
  Users,
  Volume2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {
  ChatMessage,
  DiscoveredLanHost,
  GameSettings,
  LobbyPlayer,
  MapId,
  MatchConfig,
  PublicRoomSummary,
  RoleId,
  ScreenPhase,
} from '../types/game';
import { ROLES } from '../types/game';
import { useT } from '../i18n/translations';
import { soundEngine } from '../engine/audio';
import { formatBytesToMb, useUpdateChecker } from '../hooks/useUpdateChecker';
import {
  HAT_OPTIONS,
  SKIN_COLOR_OPTIONS,
  VISOR_OPTIONS,
  getLevelInfo,
  type PlayerProfile,
} from '../engine/progression';
import { MAP_LIST, getMapDefinition } from '../engine/shipLayout';
import { CharacterPreview3D } from './CharacterPreview3D';
import { MapPreviewMiniSvg, MapPreviewShowcase } from './MapPreviewCard';
import menuVoyageBackdrop from '../assets/images/menu_ocean_voyage_1797508787595.jpg';

interface SplashAndMenuProps {
  phase: ScreenPhase;
  settings: GameSettings;
  profile: PlayerProfile;
  authUser: User | null;
  authReady: boolean;
  authBusy: boolean;
  authError: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  selectedMapId: MapId;
  onSelectMap: (mapId: MapId) => void;
  onUpdateProfile: (patch: Partial<PlayerProfile>) => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onNavigate: (phase: ScreenPhase) => void;
  onStartSingleplayer: (config: MatchConfig) => void;
  // Multiplayer props
  lanIps: string[];
  publicRooms: PublicRoomSummary[];
  discoveredHosts: DiscoveredLanHost[];
  scanningLan: boolean;
  isNativeMobileHost: boolean;
  globalRooms: PublicRoomSummary[];
  isOnlineNet: boolean;
  globalCloudReady: boolean;
  globalConnecting: boolean;
  activeTransport: 'lan' | 'online';
  serverBaseUrl: string;
  onChangeServerUrl: (url: string) => void;
  onRefreshRooms: () => void;
  onScanHotspot: () => void;
  onOpenHotspotSettings: () => void;
  onOpenWifiSettings: () => void;
  lobbyCode: string | null;
  lobbyPlayers: LobbyPlayer[];
  isLobbyHost: boolean;
  lobbyNoBots: boolean;
  onToggleNoBots: (noBots: boolean) => void;
  lobbyImposterIds: string[];
  onToggleImposterPick: (playerId: string) => void;
  lobbyError: string | null;
  lobbyChat: ChatMessage[];
  onCreateRoom: (mode: 'lan' | 'online') => void;
  onJoinRoom: (code: string, targetMode?: 'lan' | 'online', hostUrl?: string) => void;
  onLeaveRoom: () => void;
  onSendLobbyChat: (text: string) => void;
  onLaunchMultiplayer: () => void;
  // Voice Chat props
  micEnabled: boolean;
  speakingIds: string[];
  voiceError: string | null;
  onToggleMic: () => void;
}

export const SplashAndMenu: React.FC<SplashAndMenuProps> = ({
  phase,
  settings,
  profile,
  authUser,
  authReady,
  authBusy,
  authError,
  onSignIn,
  onSignOut,
  selectedMapId,
  onSelectMap,
  onUpdateProfile,
  onUpdateSettings,
  onNavigate,
  onStartSingleplayer,
  lanIps,
  publicRooms,
  discoveredHosts,
  scanningLan,
  isNativeMobileHost,
  globalRooms,
  isOnlineNet,
  globalCloudReady,
  globalConnecting,
  activeTransport,
  serverBaseUrl,
  onChangeServerUrl,
  onRefreshRooms,
  onScanHotspot,
  onOpenHotspotSettings,
  onOpenWifiSettings,
  lobbyCode,
  lobbyPlayers,
  isLobbyHost,
  lobbyNoBots,
  onToggleNoBots,
  lobbyImposterIds,
  onToggleImposterPick,
  lobbyError,
  lobbyChat,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onSendLobbyChat,
  onLaunchMultiplayer,
  micEnabled,
  speakingIds,
  voiceError,
  onToggleMic,
}) => {
  const t = useT(settings.language);
  const updater = useUpdateChecker();
  const lvInfo = getLevelInfo(profile.xp);
  const selectedMapDef = getMapDefinition(selectedMapId);
  const [optTab, setOptTab] = useState<'language' | 'display' | 'sound' | 'updates'>('language');
  const [mpTab, setMpTab] = useState<'online' | 'lan'>('online');
  const [spPlayers, setSpPlayers] = useState(10);
  const [spImposters, setSpImposters] = useState(2);
  const [spDiff, setSpDiff] = useState<'casual' | 'smart' | 'ruthless'>('smart');
  const [spRolePref, setSpRolePref] = useState<'random' | 'crewmate' | 'imposter'>('random');
  const [spSpecificRole, setSpSpecificRole] = useState<'random' | RoleId>('random');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [serverDraft, setServerDraft] = useState(serverBaseUrl);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [bgFailed, setBgFailed] = useState(false);

  useEffect(() => {
    setServerDraft(serverBaseUrl);
  }, [serverBaseUrl]);

  const copyToClipboard = (val: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedText(val);
    window.setTimeout(() => setCopiedText(null), 1800);
  };

  // Auto-advance FarFX Games splash screen
  useEffect(() => {
    if (phase !== 'splash') return;
    const timer = window.setTimeout(() => {
      onNavigate('menu');
    }, 2800);
    return () => window.clearTimeout(timer);
  }, [phase, onNavigate]);

  const clickSfx = () => soundEngine.playUiClick();

  if (phase === 'splash') {
    return (
      <div
        onClick={() => {
          soundEngine.playSplashChime();
          soundEngine.startOceanAmbience();
          onNavigate('menu');
        }}
        className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-[#05080f] cursor-pointer select-none"
      >
        <div className="flex flex-col items-center text-center px-6">
          <div className="w-20 h-20 rounded-full border border-[#d4a353]/50 bg-[#0d1422] flex items-center justify-center mb-6 shadow-[0_0_50px_rgba(212,163,83,0.18)]">
            <Anchor className="w-10 h-10 text-[#d4a353]" />
          </div>
          <h1 className="font-display text-4xl md:text-6xl font-bold text-[#f4efe6] animate-farfx">
            FARFX GAMES
          </h1>
          <p className="mt-4 text-xs tracking-[0.28em] text-[#d4a353]/80 uppercase">
            {t.studioPresent}
          </p>
          <p className="mt-10 text-xs text-slate-500">Click anywhere to continue</p>
        </div>
      </div>
    );
  }

  if (phase === 'quit') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060911] px-6">
        <div className="max-w-md w-full bg-[#0e1524] border border-white/10 rounded-xl p-8 text-center">
          <Anchor className="w-10 h-10 text-[#d4a353] mx-auto mb-4" />
          <h2 className="font-display text-2xl font-bold text-white mb-2">{t.quitMessageTitle}</h2>
          <p className="text-sm text-slate-300 mb-6 leading-relaxed">{t.quitMessageDesc}</p>
          <button
            onClick={() => {
              clickSfx();
              onNavigate('splash');
            }}
            className="px-6 py-3 bg-[#d4a353] text-[#070b12] font-semibold rounded-lg hover:bg-[#e3b567] transition-colors whitespace-nowrap"
          >
            {t.relaunch}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-20 flex items-start sm:items-center justify-center px-3 sm:px-8 py-3 sm:py-6 overflow-y-auto pointer-events-none h-[100dvh]">
      {/* Main Menu cinematic ocean voyage photograph + measured contrast scrim */}
      {!bgFailed && (
        <img
          src={menuVoyageBackdrop}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setBgFailed(true)}
          className="fixed inset-0 w-full h-full object-cover object-center pointer-events-none select-none"
        />
      )}
      <div
        className={`fixed inset-0 pointer-events-none ${
          bgFailed
            ? 'bg-gradient-to-b from-[#081526] via-[#070f1d] to-[#050911]'
            : 'bg-gradient-to-b from-[#060a12]/72 via-[#060a12]/62 to-[#060a12]/88'
        }`}
      />

      {/* Top-Left Profile & Account Shortcut on Main Menu */}
      {phase === 'menu' && (
        <button
          type="button"
          onClick={() => {
            clickSfx();
            onNavigate('profile');
          }}
          className="fixed top-2.5 left-2.5 sm:top-4 sm:left-4 z-30 pointer-events-auto flex items-center gap-2 sm:gap-2.5 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-lg text-left hover:bg-white/10 transition-colors"
        >
          {authUser?.photoURL ? (
            <img
              src={authUser.photoURL}
              alt=""
              referrerPolicy="no-referrer"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border border-[#d4a353]/70 object-cover"
            />
          ) : (
            <div
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border border-[#d4a353]/70 flex items-center justify-center"
              style={{ backgroundColor: profile.skinColor }}
            >
              <UserIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white drop-shadow" />
            </div>
          )}
          <div className="leading-tight drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] sm:text-xs font-bold text-[#f4efe6] truncate max-w-[96px] sm:max-w-[120px]">
                {settings.playerName || 'Captain'}
              </span>
              {authUser && <Cloud className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-400 shrink-0" />}
            </div>
            <span className="text-[10px] sm:text-[11px] text-[#d4a353] font-medium block">
              {t.profileBtn} · Lv.{lvInfo.level}
            </span>
          </div>
        </button>
      )}

      <div className={`relative z-10 w-full pointer-events-auto my-auto ${phase === 'menu' ? 'max-w-md mx-auto pt-11 sm:pt-4' : 'max-w-xl mx-auto'}`}>
        {phase === 'menu' && (
          <div className="space-y-3 sm:space-y-5 flex flex-col items-center text-center p-2 sm:p-6">
            <div className="w-full drop-shadow-[0_4px_16px_rgba(0,0,0,0.92)]">
              <p className="text-[10px] sm:text-xs font-semibold tracking-[0.22em] text-[#d4a353] mb-1">
                FARFX GAMES · S.S. SOVEREIGN · v{updater.currentVersion}
              </p>
              <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-extrabold text-[#f4efe6] tracking-tight leading-none">
                {t.gameTitle}
              </h1>
              <p className="mt-1.5 sm:mt-2.5 text-xs sm:text-base text-slate-200 max-w-sm mx-auto leading-relaxed">
                {t.tagline}
              </p>
            </div>

            {updater.status === 'available' && (
              <div className="w-full text-left bg-emerald-950/90 border border-emerald-400/50 rounded-xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="flex items-center gap-2 text-xs font-bold text-emerald-200">
                      <Download className="w-4 h-4 text-emerald-400 shrink-0" />
                      {t.updateAvailable}
                      {updater.remoteInfo?.version ? ` (v${updater.remoteInfo.version})` : ''}
                    </span>
                    {updater.remoteInfo?.fileSizeBytes !== undefined ? (
                      <span className="block text-[11px] text-emerald-300/80 font-mono-tabular pl-6">
                        {t.updateSizeLabel}: {formatBytesToMb(updater.remoteInfo.fileSizeBytes)}
                        {updater.remoteInfo.isDeltaPatch && updater.remoteInfo.changedFilesCount !== undefined
                          ? ` · ${updater.remoteInfo.changedFilesCount} ${t.changedFilesSuffix}`
                          : ''}
                      </span>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    disabled={updater.downloadProgress.active}
                    onClick={() => {
                      clickSfx();
                      void updater.applyUpdate();
                    }}
                    className="px-3 py-1.5 bg-emerald-400 text-[#070b12] text-xs font-bold rounded-md hover:bg-emerald-300 disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    {updater.downloadProgress.active ? `${updater.downloadProgress.percent}%` : t.updateNow}
                  </button>
                </div>

                {updater.downloadProgress.phase !== 'idle' && (
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-[11px] font-mono-tabular text-emerald-200">
                      <span>
                        {updater.downloadProgress.phase === 'installing'
                          ? t.installingUpdate
                          : updater.downloadProgress.phase === 'done'
                            ? t.updateComplete
                            : updater.downloadProgress.phase === 'error'
                              ? updater.downloadProgress.errorMsg === '__STILL_PUBLISHING__'
                                ? t.updateStillPublishing
                                : updater.downloadProgress.errorMsg || t.updateError
                              : t.downloadingUpdate}
                      </span>
                      <span>
                        {updater.downloadProgress.totalBytes > 0
                          ? `${formatBytesToMb(updater.downloadProgress.downloadedBytes) || '0 MB'} / ${formatBytesToMb(updater.downloadProgress.totalBytes)} · `
                          : ''}
                        {updater.downloadProgress.percent}%
                      </span>
                    </div>
                    <div className="w-full h-2 bg-[#070b12] rounded-full overflow-hidden border border-emerald-400/25">
                      <div
                        className="h-full bg-emerald-400 transition-all duration-150"
                        style={{ width: `${updater.downloadProgress.percent}%` }}
                      />
                    </div>
                  </div>
                )}

                {(settings.language === 'ur'
                  ? updater.remoteInfo?.notesUr
                  : updater.remoteInfo?.notesEn) && (
                  <p className="text-[11px] text-emerald-100/85 leading-relaxed">
                    {settings.language === 'ur'
                      ? updater.remoteInfo?.notesUr
                      : updater.remoteInfo?.notesEn}
                  </p>
                )}
              </div>
            )}

            {/* Minimal Unboxed XP Line */}
            <div className="w-full max-w-xs space-y-1 text-left drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#f4efe6]">
                  Lv.{lvInfo.level} · {settings.language === 'ur' ? lvInfo.rankUr : lvInfo.rankEn}
                </span>
                <span className="text-[#d4a353] font-mono-tabular">{profile.xp} XP</span>
              </div>
              <div className="w-full h-1.5 bg-white/15 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#d4a353] transition-all duration-300"
                  style={{ width: `${lvInfo.progressPct}%` }}
                />
              </div>
            </div>

            {/* Clean Transparent Navigation Without Background Boxes */}
            <nav className="flex flex-col gap-0.5 sm:gap-1.5 w-full max-w-xs">
              <button
                onClick={() => {
                  clickSfx();
                  soundEngine.startOceanAmbience();
                  onNavigate('singleplayer_setup');
                }}
                className="flex items-center justify-between px-3 py-2 sm:py-3 border-b border-white/15 text-[#d4a353] font-bold text-sm sm:text-base hover:border-[#d4a353] hover:translate-x-1 transition-all whitespace-nowrap drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]"
              >
                <span className="flex items-center gap-3">
                  <Bot className="w-4 h-4 sm:w-5 sm:h-5" />
                  {t.singleplayer}
                </span>
                <Play className="w-4 h-4" />
              </button>

              <button
                onClick={() => {
                  clickSfx();
                  soundEngine.startOceanAmbience();
                  onRefreshRooms();
                  onNavigate('multiplayer_hub');
                }}
                className="flex items-center justify-between px-3 py-2 sm:py-3 border-b border-white/15 text-[#f4efe6] font-semibold text-sm sm:text-base hover:text-[#d4a353] hover:border-[#d4a353] hover:translate-x-1 transition-all whitespace-nowrap drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]"
              >
                <span className="flex items-center gap-3">
                  <Users className="w-4 h-4 sm:w-5 sm:h-5 text-[#d4a353]" />
                  {t.multiplayer}
                </span>
                <Globe className="w-4 h-4 text-slate-300" />
              </button>

              <button
                onClick={() => {
                  clickSfx();
                  onNavigate('wardrobe');
                }}
                className="flex items-center justify-between px-3 py-2 sm:py-3 border-b border-white/15 text-[#f4efe6] font-semibold text-sm sm:text-base hover:text-[#d4a353] hover:border-[#d4a353] hover:translate-x-1 transition-all whitespace-nowrap drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]"
              >
                <span className="flex items-center gap-3">
                  <Palette className="w-4 h-4 sm:w-5 sm:h-5 text-[#d4a353]" />
                  {t.wardrobe}
                </span>
                <Award className="w-4 h-4 text-[#d4a353]" />
              </button>

              <button
                onClick={() => {
                  clickSfx();
                  onNavigate('options');
                }}
                className="flex items-center justify-between px-3 py-2 sm:py-3 border-b border-white/15 text-[#f4efe6] font-semibold text-sm sm:text-base hover:text-[#d4a353] hover:border-[#d4a353] hover:translate-x-1 transition-all whitespace-nowrap drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]"
              >
                <span className="flex items-center gap-3">
                  <Settings className="w-4 h-4 sm:w-5 sm:h-5 text-[#d4a353]" />
                  {t.options}
                </span>
              </button>

              <button
                onClick={() => {
                  clickSfx();
                  soundEngine.stopOceanAmbience();
                  onNavigate('quit');
                }}
                className="flex items-center justify-between px-3 py-2 sm:py-3 text-rose-300 font-semibold text-sm sm:text-base hover:text-rose-200 hover:translate-x-1 transition-all whitespace-nowrap drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]"
              >
                <span className="flex items-center gap-3">
                  <Power className="w-4 h-4 sm:w-5 sm:h-5" />
                  {t.quitGame}
                </span>
              </button>
            </nav>

            {/* Crewmate & Imposter Roles Preview */}
            <div className="pt-2 w-full flex flex-col items-center drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
              <div className="flex flex-wrap justify-center gap-x-2.5 gap-y-1 text-xs text-slate-300">
                <span className="text-sky-300 font-semibold">Crew:</span>
                <span>{ROLES.captain.nameEn}</span>
                <span>·</span>
                <span>{ROLES.medic.nameEn}</span>
                <span>·</span>
                <span>{ROLES.engineer.nameEn}</span>
                <span>·</span>
                <span>{ROLES.navigator.nameEn}</span>
              </div>
              <div className="flex flex-wrap justify-center gap-x-2.5 gap-y-1 text-xs text-slate-300 mt-1">
                <span className="text-rose-400 font-semibold">Imposters:</span>
                <span>{ROLES.assassin.nameEn}</span>
                <span>·</span>
                <span>{ROLES.saboteur.nameEn}</span>
                <span>·</span>
                <span>{ROLES.deceiver.nameEn}</span>
              </div>
            </div>
          </div>
        )}

        {phase === 'profile' && (
          <div className="bg-[#0c1320]/95 border border-white/12 rounded-xl p-4 sm:p-6 md:p-7 space-y-4 sm:space-y-5 max-h-[92dvh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
              <h2 className="font-display text-2xl font-bold text-[#f4efe6]">{t.profileTitle}</h2>
              <button
                onClick={() => {
                  clickSfx();
                  onNavigate('menu');
                }}
                className="text-sm text-slate-400 hover:text-white px-3 py-1.5 rounded-md border border-white/10"
              >
                {t.back}
              </button>
            </div>

            {/* Account Sign-In / Cloud Progress Card */}
            <div className="p-4 rounded-xl bg-[#070b12] border border-[#d4a353]/35 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {authUser?.photoURL ? (
                    <img
                      src={authUser.photoURL}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-full border border-[#d4a353]/60 object-cover shrink-0"
                    />
                  ) : (
                    <div
                      className="w-11 h-11 rounded-full border border-[#d4a353]/60 flex items-center justify-center shrink-0"
                      style={{ backgroundColor: profile.skinColor }}
                    >
                      <UserIcon className="w-5 h-5 text-white" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">
                      {settings.playerName || 'Captain'}
                    </p>
                    <p className="text-xs flex items-center gap-1.5 mt-0.5">
                      {authUser ? (
                        <span className="text-emerald-300 flex items-center gap-1 font-medium">
                          <Cloud className="w-3.5 h-3.5" />
                          {t.cloudSynced}
                        </span>
                      ) : (
                        <span className="text-amber-300 font-medium">{t.guestModeBadge}</span>
                      )}
                    </p>
                    {authUser?.email && (
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">{authUser.email}</p>
                    )}
                  </div>
                </div>

                {authUser ? (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => {
                      clickSfx();
                      onSignOut();
                    }}
                    className="px-3 py-2 rounded-lg bg-[#161f33] border border-white/15 text-xs font-semibold text-rose-300 hover:border-rose-400/50 flex items-center gap-1.5 shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    {t.accountSignOut}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={authBusy || !authReady}
                    onClick={() => {
                      clickSfx();
                      onSignIn();
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[#d4a353] text-[#070b12] text-xs font-bold hover:bg-[#e5b86b] disabled:opacity-60 flex items-center gap-1.5 shrink-0"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    {authBusy ? t.signingInLabel : t.accountSignIn}
                  </button>
                )}
              </div>

              {!authUser && (
                <p className="text-xs text-slate-400 leading-relaxed">{t.guestLocalNote}</p>
              )}
              {authError && (
                <p className="text-xs text-rose-300 bg-rose-950/60 border border-rose-500/35 rounded-lg p-2.5">
                  {authError}
                </p>
              )}
            </div>

            {/* Editable Sailor Callsign */}
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">{t.yourName}</label>
              <input
                type="text"
                maxLength={16}
                value={settings.playerName}
                onChange={(e) => onUpdateSettings({ playerName: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-[#070b12] border border-white/15 rounded-lg text-sm text-white focus:outline-none focus:border-[#d4a353]"
              />
            </div>

            {/* Career Rank & Lifetime Stats */}
            <div className="p-4 rounded-xl bg-[#070b12] border border-white/10 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#f4efe6]">
                  Lv.{lvInfo.level} · {settings.language === 'ur' ? lvInfo.rankUr : lvInfo.rankEn}
                </span>
                <span className="font-mono-tabular text-[#d4a353]">{profile.xp} XP</span>
              </div>
              <div className="w-full h-2 bg-[#141d2e] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#d4a353]"
                  style={{ width: `${lvInfo.progressPct}%` }}
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-2 text-center">
                <div className="p-2.5 rounded-lg bg-[#0d1524] border border-white/8">
                  <p className="text-[11px] text-slate-400">Matches</p>
                  <p className="text-lg font-bold font-mono-tabular text-white">{profile.matchesPlayed}</p>
                </div>
                <div className="p-2.5 rounded-lg bg-[#0d1524] border border-white/8">
                  <p className="text-[11px] text-slate-400">Wins</p>
                  <p className="text-lg font-bold font-mono-tabular text-emerald-400">{profile.wins}</p>
                </div>
                <div className="p-2.5 rounded-lg bg-[#0d1524] border border-white/8">
                  <p className="text-[11px] text-slate-400">{t.winRateLabel}</p>
                  <p className="text-lg font-bold font-mono-tabular text-[#d4a353]">
                    {profile.matchesPlayed > 0
                      ? `${Math.round((profile.wins / profile.matchesPlayed) * 100)}%`
                      : '0%'}
                  </p>
                </div>
                <div className="p-2.5 rounded-lg bg-[#0d1524] border border-white/8">
                  <p className="text-[11px] text-slate-400">Tasks Done</p>
                  <p className="text-lg font-bold font-mono-tabular text-sky-400">{profile.tasksDone}</p>
                </div>
                <div className="p-2.5 rounded-lg bg-[#0d1524] border border-white/8">
                  <p className="text-[11px] text-slate-400">Eliminations</p>
                  <p className="text-lg font-bold font-mono-tabular text-rose-400">{profile.kills}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {phase === 'wardrobe' && (
          <div className="bg-[#0c1320]/95 border border-white/12 rounded-xl p-4 sm:p-6 md:p-7 space-y-4 sm:space-y-5 max-h-[92dvh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
              <h2 className="font-display text-2xl font-bold text-[#f4efe6]">{t.wardrobeTitle}</h2>
              <button
                onClick={() => {
                  clickSfx();
                  onNavigate('menu');
                }}
                className="text-sm text-slate-400 hover:text-white px-3 py-1.5 rounded-md border border-white/10"
              >
                {t.back}
              </button>
            </div>

            {/* Live Interactive 3D Character Preview (Hat, Coat, Visor) */}
            <CharacterPreview3D
              playerName={settings.playerName}
              skinColor={profile.skinColor}
              hatId={profile.hatId}
              visorId={profile.visorId}
              hintText={t.wardrobe3dHint}
            />

            {/* XP & Rank Summary */}
            <div className="p-3.5 bg-[#070b12] border border-[#d4a353]/35 rounded-xl space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-white truncate">
                  Lv.{lvInfo.level} · {settings.language === 'ur' ? lvInfo.rankUr : lvInfo.rankEn}
                </span>
                <span className="font-mono-tabular text-[#d4a353]">{profile.xp} XP</span>
              </div>
              <div className="w-full h-2 bg-[#141d2e] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#d4a353]"
                  style={{ width: `${lvInfo.progressPct}%` }}
                />
              </div>
              <div className="flex flex-wrap gap-3 text-[11px] text-slate-400">
                <span>Matches: {profile.matchesPlayed}</span>
                <span>Wins: {profile.wins}</span>
                <span>Tasks: {profile.tasksDone}</span>
                <span>Kills: {profile.kills}</span>
              </div>
            </div>

            {/* Coat Color */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-300">{t.suitColor}</label>
              <div className="grid grid-cols-6 gap-2">
                {SKIN_COLOR_OPTIONS.map((c) => {
                  const locked = lvInfo.level < c.unlockLevel;
                  const active = profile.skinColor === c.hex;
                  return (
                    <button
                      key={c.hex}
                      type="button"
                      disabled={locked}
                      title={
                        locked
                          ? `${t.lockedAtLv} ${c.unlockLevel}`
                          : settings.language === 'ur'
                            ? c.nameUr
                            : c.nameEn
                      }
                      onClick={() => {
                        clickSfx();
                        onUpdateProfile({ skinColor: c.hex });
                      }}
                      className={`h-10 rounded-lg border-2 flex items-center justify-center relative transition-transform ${
                        active ? 'border-white scale-105' : 'border-white/15'
                      } ${locked ? 'opacity-45 cursor-not-allowed' : 'hover:scale-105'}`}
                      style={{ backgroundColor: c.hex }}
                    >
                      {locked && (
                        <span className="px-1 py-0.5 rounded bg-black/75 text-[10px] font-bold text-white flex items-center gap-0.5">
                          <Lock className="w-2.5 h-2.5" />
                          {c.unlockLevel}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Hats */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-300">{t.headgear}</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {HAT_OPTIONS.map((h) => {
                  const locked = lvInfo.level < h.unlockLevel;
                  const active = profile.hatId === h.id;
                  return (
                    <button
                      key={h.id}
                      type="button"
                      disabled={locked}
                      onClick={() => {
                        clickSfx();
                        onUpdateProfile({ hatId: h.id });
                      }}
                      className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center justify-between gap-1 ${
                        active
                          ? 'bg-[#d4a353]/20 border-[#d4a353] text-white'
                          : 'bg-[#070b12] border-white/10 text-slate-300'
                      } ${locked ? 'opacity-45 cursor-not-allowed' : 'hover:border-white/30'}`}
                    >
                      <span className="truncate">{settings.language === 'ur' ? h.nameUr : h.nameEn}</span>
                      {locked && (
                        <span className="text-[10px] text-[#d4a353] shrink-0">Lv.{h.unlockLevel}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Visors */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-300">{t.eyewear}</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {VISOR_OPTIONS.map((v) => {
                  const locked = lvInfo.level < v.unlockLevel;
                  const active = profile.visorId === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      disabled={locked}
                      onClick={() => {
                        clickSfx();
                        onUpdateProfile({ visorId: v.id });
                      }}
                      className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center justify-between gap-1 ${
                        active
                          ? 'bg-[#d4a353]/20 border-[#d4a353] text-white'
                          : 'bg-[#070b12] border-white/10 text-slate-300'
                      } ${locked ? 'opacity-45 cursor-not-allowed' : 'hover:border-white/30'}`}
                    >
                      <span className="truncate">{settings.language === 'ur' ? v.nameUr : v.nameEn}</span>
                      {locked && (
                        <span className="text-[10px] text-[#d4a353] shrink-0">Lv.{v.unlockLevel}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {phase === 'singleplayer_setup' && (
          <div className="bg-[#0c1320]/95 border border-white/12 rounded-xl p-4 sm:p-6 md:p-7 space-y-4 sm:space-y-5 max-h-[92dvh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
              <h2 className="font-display text-2xl font-bold text-[#f4efe6]">{t.singleplayer}</h2>
              <button
                onClick={() => {
                  clickSfx();
                  onNavigate('menu');
                }}
                className="text-sm text-slate-400 hover:text-white px-3 py-1.5 rounded-md border border-white/10"
              >
                {t.back}
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">{t.yourName}</label>
                <input
                  type="text"
                  maxLength={16}
                  value={settings.playerName}
                  onChange={(e) => onUpdateSettings({ playerName: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-[#070b12] border border-white/15 rounded-lg text-sm text-white focus:outline-none focus:border-[#d4a353]"
                />
              </div>

              {/* Map Selection + Visual Ship Blueprint Preview */}
              <div className="space-y-2.5">
                <label className="block text-xs font-medium text-slate-300 flex items-center gap-1.5">
                  <MapIcon className="w-3.5 h-3.5 text-[#d4a353]" />
                  {t.selectMap}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {MAP_LIST.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        clickSfx();
                        onSelectMap(m.id);
                      }}
                      className={`p-2 rounded-lg border text-left transition-colors space-y-1.5 ${
                        selectedMapId === m.id
                          ? 'bg-[#d4a353]/20 border-[#d4a353] text-white'
                          : 'bg-[#070b12] border-white/10 text-slate-300 hover:border-white/30'
                      }`}
                    >
                      <MapPreviewMiniSvg map={m} />
                      <div>
                        <p className="text-xs font-bold truncate" style={{ color: m.badgeColor }}>
                          {settings.language === 'ur' ? m.nameUr : m.nameEn}
                        </p>
                        <p className="text-[10px] text-slate-400 line-clamp-1 mt-0.5">
                          {settings.language === 'ur' ? m.subtitleUr : m.subtitleEn}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
                <MapPreviewShowcase
                  map={selectedMapDef}
                  language={settings.language}
                  titleLabel={t.mapBlueprintLabel}
                />
              </div>

              {/* Role Preference: Random / Crewmate / Imposter */}
              <div className="space-y-2.5">
                <label className="block text-xs font-medium text-slate-300">{t.rolePreference}</label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'random', label: t.roleRandom, activeCls: 'bg-[#d4a353]/20 border-[#d4a353] text-white' },
                      { id: 'crewmate', label: t.roleCrewmate, activeCls: 'bg-sky-600/30 border-sky-400 text-white' },
                      { id: 'imposter', label: t.roleImposter, activeCls: 'bg-rose-600/30 border-rose-400 text-white' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        clickSfx();
                        setSpRolePref(opt.id);
                        setSpSpecificRole('random');
                      }}
                      className={`py-2 px-2 text-xs font-semibold rounded-lg border transition-colors ${
                        spRolePref === opt.id
                          ? opt.activeCls
                          : 'bg-[#070b12] border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {/* Specific Role Selection Underneath Crewmate or Imposter */}
                {spRolePref !== 'random' && (
                  <div className="p-3 rounded-lg bg-[#070b12] border border-white/10 space-y-2">
                    <label className="block text-[11px] font-semibold text-slate-300">
                      {t.specificRoleLabel}
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          clickSfx();
                          setSpSpecificRole('random');
                        }}
                        className={`px-2.5 py-2 rounded-md border text-[11px] font-semibold transition-colors ${
                          spSpecificRole === 'random'
                            ? 'bg-[#d4a353]/20 border-[#d4a353] text-white'
                            : 'bg-[#0c1320] border-white/10 text-slate-300 hover:border-white/30'
                        }`}
                      >
                        {spRolePref === 'crewmate' ? t.anyCrewRole : t.anyImpRole}
                      </button>
                      {(spRolePref === 'crewmate'
                        ? (['captain', 'medic', 'engineer', 'navigator'] as const)
                        : (['assassin', 'saboteur', 'deceiver'] as const)
                      ).map((rId) => {
                        const rDef = ROLES[rId];
                        const active = spSpecificRole === rId;
                        return (
                          <button
                            key={rId}
                            type="button"
                            onClick={() => {
                              clickSfx();
                              setSpSpecificRole(rId);
                            }}
                            className={`px-2.5 py-2 rounded-md border text-[11px] font-semibold transition-colors truncate ${
                              active
                                ? 'bg-[#d4a353]/25 border-[#d4a353] text-white'
                                : 'bg-[#0c1320] border-white/10 text-slate-300 hover:border-white/30'
                            }`}
                          >
                            {settings.language === 'ur' ? rDef.nameUr : rDef.nameEn}
                          </button>
                        );
                      })}
                    </div>
                    {spSpecificRole !== 'random' && (
                      <p className="text-[11px] text-slate-400 leading-relaxed pt-0.5">
                        {settings.language === 'ur'
                          ? ROLES[spSpecificRole].descUr
                          : ROLES[spSpecificRole].descEn}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    {t.totalPlayers}: <span className="text-[#d4a353] font-mono-tabular">{spPlayers}</span>
                  </label>
                  <input
                    type="range"
                    min={6}
                    max={10}
                    value={spPlayers}
                    onChange={(e) => setSpPlayers(Number(e.target.value))}
                    className="w-full accent-[#d4a353]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    {t.imposters}: <span className="text-rose-400 font-mono-tabular">{spImposters}</span>
                  </label>
                  <div className="flex gap-2">
                    {[1, 2, 3].map((n) => (
                      <button
                        key={n}
                        onClick={() => {
                          clickSfx();
                          setSpImposters(n);
                        }}
                        className={`flex-1 py-2 text-sm font-semibold rounded-lg border transition-colors ${
                          spImposters === n
                            ? 'bg-rose-600/30 border-rose-400 text-white'
                            : 'bg-[#070b12] border-white/10 text-slate-400 hover:text-white'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">{t.botIntelligence}</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['casual', 'smart', 'ruthless'] as const).map((diff) => (
                    <button
                      key={diff}
                      onClick={() => {
                        clickSfx();
                        setSpDiff(diff);
                      }}
                      className={`py-2.5 text-sm font-medium rounded-lg border transition-colors ${
                        spDiff === diff
                          ? 'bg-[#d4a353]/20 border-[#d4a353] text-[#f4efe6]'
                          : 'bg-[#070b12] border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      {t[diff]}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              onClick={() => {
                clickSfx();
                onStartSingleplayer({
                  mode: 'singleplayer',
                  mapId: selectedMapId,
                  totalPlayers: spPlayers,
                  imposterCount: spImposters,
                  botDifficulty: spDiff,
                  rolePreference: spRolePref,
                  specificRolePreference: spRolePref === 'random' ? 'random' : spSpecificRole,
                });
              }}
              className="w-full py-3.5 bg-[#d4a353] text-[#070b12] font-bold rounded-lg hover:bg-[#e5b86b] transition-colors flex items-center justify-center gap-2"
            >
              <Play className="w-5 h-5" />
              {t.startVoyage}
            </button>
          </div>
        )}

        {phase === 'multiplayer_hub' && (
          <div className="bg-[#0c1320]/95 border border-white/12 rounded-xl p-4 sm:p-6 md:p-8 space-y-4 max-h-[92dvh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
              <h2 className="font-display text-2xl font-bold text-[#f4efe6]">{t.multiplayer}</h2>
              <button
                onClick={() => {
                  clickSfx();
                  onNavigate('menu');
                }}
                className="text-sm text-slate-400 hover:text-white px-3 py-1.5 rounded-md border border-white/10"
              >
                {t.back}
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">{t.yourName}</label>
              <input
                type="text"
                maxLength={16}
                value={settings.playerName}
                onChange={(e) => onUpdateSettings({ playerName: e.target.value })}
                className="w-full px-3.5 py-2 bg-[#070b12] border border-white/15 rounded-lg text-sm text-white focus:outline-none focus:border-[#d4a353]"
              />
            </div>

            {/* Mode Tabs: Global Online vs Offline LAN / Hotspot */}
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#070b12] rounded-lg border border-white/10">
              <button
                type="button"
                onClick={() => {
                  clickSfx();
                  setMpTab('online');
                }}
                className={`py-2 px-3 rounded-md text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                  mpTab === 'online'
                    ? 'bg-sky-500 text-[#070b12]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                {t.mpTabOnline}
              </button>
              <button
                type="button"
                onClick={() => {
                  clickSfx();
                  setMpTab('lan');
                }}
                className={`py-2 px-3 rounded-md text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                  mpTab === 'lan'
                    ? 'bg-[#d4a353] text-[#070b12]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Wifi className="w-3.5 h-3.5" />
                {t.mpTabLan}
              </button>
            </div>

            {lobbyError && (
              <div className="p-3 bg-rose-950/80 border border-rose-500/50 text-rose-200 text-xs rounded-lg leading-relaxed">
                {lobbyError}
              </div>
            )}

            {mpTab === 'online' && (
              <div className="space-y-4">
                {/* Real-time Internet / Cloud Connectivity Banner */}
                <div
                  className={`p-3.5 rounded-lg border text-xs space-y-2 ${
                    isOnlineNet && globalCloudReady
                      ? 'bg-emerald-950/35 border-emerald-500/35'
                      : isOnlineNet
                        ? 'bg-[#070b12] border-sky-500/30'
                        : 'bg-rose-950/45 border-rose-500/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`flex items-center gap-1.5 font-bold ${
                        !isOnlineNet
                          ? 'text-rose-300'
                          : globalCloudReady
                            ? 'text-emerald-300'
                            : 'text-sky-300'
                      }`}
                    >
                      {!isOnlineNet ? (
                        <WifiOff className="w-4 h-4 shrink-0" />
                      ) : (
                        <Globe className="w-4 h-4 shrink-0" />
                      )}
                      {!isOnlineNet
                        ? t.internetOfflineBadge
                        : globalCloudReady
                          ? t.internetOnlineBadge
                          : t.globalOnlineTitle}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        clickSfx();
                        onRefreshRooms();
                      }}
                      className="text-xs text-[#d4a353] flex items-center gap-1 hover:underline shrink-0"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      {t.refresh}
                    </button>
                  </div>
                  <p className="text-slate-300/90 leading-relaxed">{t.globalOnlineDesc}</p>
                </div>

                <button
                  type="button"
                  disabled={globalConnecting}
                  onClick={() => {
                    clickSfx();
                    onCreateRoom('online');
                  }}
                  className={`w-full py-3.5 px-4 font-bold rounded-lg transition-colors flex items-center justify-center gap-2 text-sm ${
                    !isOnlineNet
                      ? 'bg-slate-800 border border-rose-500/40 text-rose-200 hover:bg-rose-950/40'
                      : 'bg-sky-500 text-[#070b12] hover:bg-sky-400'
                  } disabled:opacity-60`}
                >
                  {!isOnlineNet ? <WifiOff className="w-4 h-4" /> : <Globe className="w-4 h-4" />}
                  {globalConnecting ? t.connectingCloud : t.hostOnlineBtn}
                </button>

                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={4}
                    placeholder={t.roomCodePlaceholder}
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    className="flex-1 px-3.5 py-2.5 bg-[#070b12] border border-white/15 rounded-lg text-sm font-mono-tabular uppercase tracking-widest text-white focus:outline-none focus:border-sky-400"
                  />
                  <button
                    type="button"
                    disabled={globalConnecting}
                    onClick={() => {
                      clickSfx();
                      if (joinCodeInput.trim().length >= 3) {
                        onJoinRoom(joinCodeInput.trim(), 'online');
                      }
                    }}
                    className="px-5 py-2.5 bg-[#152238] border border-sky-400/35 text-sky-200 text-sm font-semibold rounded-lg hover:border-sky-400 whitespace-nowrap disabled:opacity-50"
                  >
                    {t.joinGlobalBtn}
                  </button>
                </div>

                {/* Live Worldwide Rooms */}
                <div className="space-y-2 pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-300">{t.globalRoomsTitle}</span>
                    <span className="text-[11px] font-mono-tabular text-sky-300">
                      {globalRooms.length} Live
                    </span>
                  </div>

                  {!isOnlineNet ? (
                    <p className="text-xs text-rose-300/90 py-2">{t.offlineOnlineError}</p>
                  ) : globalRooms.length === 0 ? (
                    <p className="text-xs text-slate-500 py-3">{t.noGlobalRooms}</p>
                  ) : (
                    <div className="space-y-2 max-h-44 overflow-y-auto">
                      {globalRooms.map((r) => {
                        const mapMeta = MAP_LIST.find((m) => m.id === r.mapId);
                        const mapLabel = mapMeta
                          ? settings.language === 'ur'
                            ? mapMeta.nameUr
                            : mapMeta.nameEn
                          : 'S.S. Sovereign';
                        return (
                          <div
                            key={r.code}
                            className="flex items-center justify-between px-3.5 py-2.5 bg-[#070b12] border border-sky-500/25 rounded-lg"
                          >
                            <div className="text-xs min-w-0 pr-2">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-mono-tabular font-bold text-[#d4a353]">{r.code}</span>
                                <span className="text-slate-500">·</span>
                                <span className="text-white font-bold truncate">{r.hostName}</span>
                                <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 text-[10px] font-bold">
                                  ONLINE
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-400 truncate mt-0.5">{mapLabel}</p>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <span className="text-xs font-mono-tabular text-slate-300">
                                {r.playerCount}/{r.maxPlayers}
                              </span>
                              <button
                                disabled={r.status === 'playing' || globalConnecting}
                                onClick={() => {
                                  clickSfx();
                                  onJoinRoom(r.code, 'online');
                                }}
                                className="px-3 py-1 bg-sky-500 text-[#070b12] text-xs font-bold rounded hover:bg-sky-400 disabled:opacity-40"
                              >
                                Join
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {mpTab === 'lan' && (
              <div className="space-y-4">
                <div className="p-3.5 bg-[#070b12] border border-white/10 rounded-lg text-xs space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-[#d4a353] font-semibold">
                      <Wifi className="w-4 h-4 shrink-0" />
                      <span>{t.hotspotGuideTitle}</span>
                    </div>
                    <button
                      type="button"
                      disabled={scanningLan}
                      onClick={() => {
                        clickSfx();
                        onScanHotspot();
                      }}
                      className="px-2.5 py-1 rounded bg-[#142033] border border-[#d4a353]/40 text-[#d4a353] text-[11px] font-bold flex items-center gap-1.5 hover:bg-[#d4a353]/15 disabled:opacity-60"
                    >
                      <RefreshCw className={`w-3 h-3 ${scanningLan ? 'animate-spin' : ''}`} />
                      {scanningLan ? t.scanningHotspot : t.scanHotspotBtn}
                    </button>
                  </div>
                  <p className="text-slate-300 leading-relaxed">{t.hotspotStepsNote}</p>

                  {isNativeMobileHost && (
                    <div className="grid grid-cols-2 gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          clickSfx();
                          onOpenHotspotSettings();
                        }}
                        className="py-2 px-3 rounded-lg bg-[#d4a353]/15 border border-[#d4a353]/50 text-[#f4efe6] font-bold flex items-center justify-center gap-1.5 hover:bg-[#d4a353]/25"
                      >
                        <Wifi className="w-3.5 h-3.5 text-[#d4a353]" />
                        {t.openHotspotBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          clickSfx();
                          onOpenWifiSettings();
                        }}
                        className="py-2 px-3 rounded-lg bg-[#142033] border border-sky-400/40 text-sky-200 font-bold flex items-center justify-center gap-1.5 hover:border-sky-400"
                      >
                        <Wifi className="w-3.5 h-3.5 text-sky-400" />
                        {t.openWifiBtn}
                      </button>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    {!isNativeMobileHost && typeof window !== 'undefined' && (
                      <div className="flex items-center justify-between gap-2 bg-[#0c1320] border border-white/10 rounded px-2.5 py-1.5">
                        <span className="font-mono-tabular text-sky-300 truncate">{window.location.origin}</span>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(window.location.origin)}
                          className="text-slate-300 hover:text-white shrink-0 flex items-center gap-1"
                        >
                          {copiedText === window.location.origin ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    )}

                    {lanIps.map((ip) => {
                      const lanUrl = `http://${ip}:3000`;
                      return (
                        <div
                          key={ip}
                          className="flex items-center justify-between gap-2 bg-[#0c1320] border border-emerald-500/25 rounded px-2.5 py-1.5"
                        >
                          <span className="font-mono-tabular text-emerald-300 truncate">LAN / Hotspot: {lanUrl}</span>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(lanUrl)}
                            className="text-slate-300 hover:text-white shrink-0 flex items-center gap-1"
                          >
                            {copiedText === lanUrl ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      );
                    })}

                    {discoveredHosts.length > 0 && (
                      <div className="space-y-1 pt-1">
                        {discoveredHosts.map((h) => (
                          <div
                            key={h.url}
                            className="flex items-center justify-between gap-2 bg-emerald-950/35 border border-emerald-400/35 rounded px-2.5 py-1.5"
                          >
                            <span className="font-mono-tabular text-emerald-200 truncate">
                              {t.discoveredHostTag}: {h.ip}:{h.port} ({h.rooms.length})
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                clickSfx();
                                onChangeServerUrl(h.url);
                              }}
                              className="px-2 py-0.5 rounded bg-emerald-400 text-[#070b12] font-bold text-[11px] shrink-0"
                            >
                              {t.connectServer}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="pt-1 border-t border-white/10 space-y-1.5">
                    <label className="block text-[11px] text-slate-400">{t.hotspotServerLabel}</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={serverDraft}
                        onChange={(e) => setServerDraft(e.target.value)}
                        placeholder="Auto (blank) or 192.168.43.1:3000"
                        className="flex-1 min-w-0 px-2.5 py-1.5 bg-[#0c1320] border border-white/15 rounded text-xs font-mono-tabular text-white focus:outline-none focus:border-[#d4a353]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          clickSfx();
                          onChangeServerUrl(serverDraft.trim());
                        }}
                        className="px-3 py-1.5 bg-[#1a2538] border border-white/15 rounded text-xs font-semibold text-white hover:border-[#d4a353] whitespace-nowrap shrink-0"
                      >
                        {t.connectServer}
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    clickSfx();
                    onCreateRoom('lan');
                  }}
                  className="w-full py-3 px-4 bg-[#d4a353] text-[#070b12] font-bold rounded-lg hover:bg-[#e5b86b] transition-colors flex items-center justify-center gap-2 text-sm whitespace-nowrap"
                >
                  <Wifi className="w-4 h-4" />
                  {t.hostLanBtn}
                </button>

                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={4}
                    placeholder={t.roomCodePlaceholder}
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    className="flex-1 min-w-0 px-3.5 py-2.5 bg-[#070b12] border border-white/15 rounded-lg text-sm font-mono-tabular uppercase tracking-widest text-white focus:outline-none focus:border-[#d4a353]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      clickSfx();
                      if (joinCodeInput.trim().length >= 3) onJoinRoom(joinCodeInput.trim(), 'lan');
                    }}
                    className="px-4 sm:px-5 py-2.5 bg-[#1a2538] border border-white/15 text-white text-sm font-semibold rounded-lg hover:border-[#d4a353] whitespace-nowrap shrink-0"
                  >
                    {t.joinLanBtn}
                  </button>
                </div>

                <div className="space-y-2 pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-300">{t.lanRoomsTitle}</span>
                    <button
                      type="button"
                      onClick={() => {
                        clickSfx();
                        onRefreshRooms();
                      }}
                      className="text-xs text-[#d4a353] flex items-center gap-1 hover:underline"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${scanningLan ? 'animate-spin' : ''}`} />
                      {t.refresh}
                    </button>
                  </div>

                  {publicRooms.length === 0 ? (
                    <p className="text-xs text-slate-500 py-3">{t.noRooms}</p>
                  ) : (
                    <div className="space-y-2 max-h-40 overflow-y-auto">
                      {publicRooms.map((r) => (
                        <div
                          key={`${r.code}_${r.hostUrl || 'local'}`}
                          className="flex items-center justify-between gap-2 px-3 py-2.5 bg-[#070b12] border border-white/10 rounded-lg"
                        >
                          <div className="text-xs min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-mono-tabular font-bold text-[#d4a353]">{r.code}</span>
                              <span className="text-slate-500">·</span>
                              <span className="text-white font-medium truncate">{r.hostName}</span>
                              {r.hostIp && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-mono-tabular">
                                  {r.hostIp}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2.5 shrink-0">
                            <span className="text-xs font-mono-tabular text-slate-300">
                              {r.playerCount}/{r.maxPlayers}
                            </span>
                            <button
                              disabled={r.status === 'playing'}
                              onClick={() => {
                                clickSfx();
                                onJoinRoom(r.code, 'lan', r.hostUrl);
                              }}
                              className="px-3 py-1 bg-[#d4a353] text-[#070b12] text-xs font-bold rounded hover:bg-[#e5b86b] disabled:opacity-40"
                            >
                              Join
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {phase === 'lobby' && (
          <div className="bg-[#0c1320]/95 border border-white/12 rounded-xl p-4 sm:p-6 md:p-8 space-y-4 sm:space-y-5 max-h-[92dvh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3 sm:pb-4 gap-2">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#f4efe6]">{t.lobbyTitle}</h2>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wider ${
                      activeTransport === 'online'
                        ? 'bg-sky-500/20 border border-sky-400/40 text-sky-300'
                        : 'bg-[#d4a353]/20 border border-[#d4a353]/40 text-[#d4a353]'
                    }`}
                  >
                    {activeTransport === 'online' ? t.onlineRoomBadge : t.lanRoomBadge}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Room Code:{' '}
                  <span className="font-mono-tabular font-bold text-[#d4a353] text-sm">{lobbyCode}</span>
                </p>
              </div>
              <button
                onClick={() => {
                  clickSfx();
                  onLeaveRoom();
                }}
                className="text-xs text-rose-300 hover:text-rose-200 px-3 py-1.5 rounded-md border border-rose-500/30 shrink-0"
              >
                {t.leaveRoom}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 bg-[#070b12] border border-white/10 rounded-lg px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-slate-200">{t.voiceChat}</span>
                {voiceError && <span className="text-rose-400">· {voiceError}</span>}
              </div>
              <button
                type="button"
                onClick={() => {
                  clickSfx();
                  onToggleMic();
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 border transition-colors whitespace-nowrap ${
                  micEnabled
                    ? 'bg-emerald-950/70 border-emerald-400/60 text-emerald-200'
                    : 'bg-[#121a2a] border-white/15 text-slate-300 hover:border-[#d4a353]'
                }`}
              >
                {micEnabled ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
                {micEnabled ? t.micOn : t.micOff}
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>{t.playersJoined}</span>
                <span className="font-mono-tabular">{lobbyPlayers.length} / 10</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {lobbyPlayers.map((lp) => {
                  const isSpeaking = speakingIds.includes(lp.id);
                  return (
                    <div
                      key={lp.id}
                      className={`flex items-center gap-2.5 px-3 py-2 bg-[#070b12] rounded-lg text-sm border ${
                        isSpeaking ? 'border-emerald-400' : 'border-white/10'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-sm shrink-0"
                        style={{ backgroundColor: lp.color }}
                      />
                      <span className="truncate text-white font-medium">{lp.name}</span>
                      {lp.micEnabled && (
                        <Mic
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isSpeaking ? 'text-emerald-400' : 'text-slate-400'
                          }`}
                        />
                      )}
                      {lp.isHost && <span className="ml-auto text-[11px] text-[#d4a353]">Host</span>}
                    </div>
                  );
                })}
              </div>
              {/* Play Without Bots Option (3+ Players Minimum) */}
              <div className="p-3 rounded-lg bg-[#070b12] border border-white/10 space-y-1.5">
                <label className={`flex items-center gap-2.5 text-xs font-semibold ${isLobbyHost ? 'cursor-pointer text-white' : 'text-slate-300'}`}>
                  <input
                    type="checkbox"
                    checked={lobbyNoBots}
                    disabled={!isLobbyHost}
                    onChange={(e) => {
                      clickSfx();
                      onToggleNoBots(e.target.checked);
                    }}
                    className="w-4 h-4 accent-[#d4a353] rounded cursor-pointer"
                  />
                  <span>{t.noBotsLabel}</span>
                </label>
                <p className={`text-[11px] pl-6 ${lobbyNoBots ? 'text-amber-300' : 'text-slate-400'}`}>
                  {lobbyNoBots ? t.noBotsHintOn : t.noBotsHintOff}
                </p>
              </div>

              {/* Host-Only Imposter Selector (Random or Pick Specific Player) */}
              {isLobbyHost && (
                <div className="p-3 rounded-lg bg-[#070b12] border border-rose-500/25 space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-bold text-rose-200 flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                      {t.imposterPickTitle}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        clickSfx();
                        onToggleImposterPick('__random__');
                      }}
                      className={`px-2.5 py-1 rounded text-[11px] font-bold border transition-colors whitespace-nowrap ${
                        lobbyImposterIds.length === 0
                          ? 'bg-[#d4a353]/25 border-[#d4a353] text-[#f4efe6]'
                          : 'bg-[#0c1320] border-white/15 text-slate-300 hover:border-[#d4a353]/60'
                      }`}
                    >
                      {t.imposterPickRandom}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {lobbyPlayers.map((lp) => {
                      const picked = lobbyImposterIds.includes(lp.id);
                      return (
                        <button
                          key={lp.id}
                          type="button"
                          onClick={() => {
                            clickSfx();
                            onToggleImposterPick(lp.id);
                          }}
                          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold transition-colors text-left ${
                            picked
                              ? 'bg-rose-950/80 border-rose-400 text-white'
                              : 'bg-[#0c1320] border-white/10 text-slate-300 hover:border-rose-400/50'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: lp.color }}
                          />
                          <span className="truncate flex-1">{lp.name}</span>
                          {picked && (
                            <span className="text-[9px] font-bold px-1 py-0.5 rounded bg-rose-500/30 text-rose-200 shrink-0">
                              {t.imposterBadge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug">{t.imposterPickHint}</p>
                </div>
              )}
            </div>

            {/* Lobby Chat */}
            <div className="bg-[#070b12] border border-white/10 rounded-lg p-3 space-y-2">
              <div className="h-28 overflow-y-auto space-y-1.5 text-xs">
                {lobbyChat.map((m) => (
                  <div key={m.id}>
                    <span className="font-semibold" style={{ color: m.senderColor }}>
                      {m.senderName}:{' '}
                    </span>
                    <span className="text-slate-200">{m.text}</span>
                  </div>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!chatInput.trim()) return;
                  onSendLobbyChat(chatInput);
                  setChatInput('');
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Say hello to the crew..."
                  className="flex-1 px-3 py-1.5 bg-[#0c1320] border border-white/10 rounded text-xs text-white focus:outline-none focus:border-[#d4a353]"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-[#d4a353] text-[#070b12] rounded text-xs font-bold flex items-center gap-1"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>

            {isLobbyHost ? (
              <div className="space-y-2.5">
                <label className="block text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <MapIcon className="w-3.5 h-3.5 text-[#d4a353]" />
                  {t.selectMap}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {MAP_LIST.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        clickSfx();
                        onSelectMap(m.id);
                      }}
                      className={`p-2 rounded-lg border text-left space-y-1.5 ${
                        selectedMapId === m.id
                          ? 'bg-[#d4a353]/20 border-[#d4a353] text-white'
                          : 'bg-[#070b12] border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      <MapPreviewMiniSvg map={m} />
                      <p className="text-xs font-bold truncate">
                        {settings.language === 'ur' ? m.nameUr : m.nameEn}
                      </p>
                    </button>
                  ))}
                </div>
                <MapPreviewShowcase
                  map={selectedMapDef}
                  language={settings.language}
                  titleLabel={t.mapBlueprintLabel}
                />
              </div>
            ) : (
              <MapPreviewShowcase
                map={selectedMapDef}
                language={settings.language}
                titleLabel={t.mapBlueprintLabel}
              />
            )}

            {lobbyError && (
              <div className="p-3 bg-rose-950/80 border border-rose-500/50 text-rose-200 text-xs rounded-lg leading-relaxed">
                {lobbyError}
              </div>
            )}

            {isLobbyHost ? (
              <div className="space-y-2">
                {lobbyNoBots && lobbyPlayers.length < 3 && (
                  <p className="text-xs text-amber-300 font-medium text-center">
                    {t.need3PlayersWarn} ({lobbyPlayers.length}/3)
                  </p>
                )}
                <button
                  disabled={lobbyNoBots && lobbyPlayers.length < 3}
                  onClick={() => {
                    clickSfx();
                    onLaunchMultiplayer();
                  }}
                  className="w-full py-3.5 bg-[#d4a353] text-[#070b12] font-bold rounded-lg hover:bg-[#e5b86b] disabled:opacity-45 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
                >
                  <Play className="w-5 h-5" />
                  {t.launchMatch}
                </button>
              </div>
            ) : (
              <div className="text-center py-3 text-sm text-[#d4a353] font-medium">
                {t.waitingHost}
              </div>
            )}
          </div>
        )}

        {phase === 'options' && (
          <div className="bg-[#0c1320]/95 border border-white/12 rounded-xl p-4 sm:p-6 md:p-8 space-y-4 sm:space-y-6 max-h-[92dvh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3 sm:pb-4">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#f4efe6]">{t.optionsTitle}</h2>
              <button
                onClick={() => {
                  clickSfx();
                  onNavigate('menu');
                }}
                className="text-sm text-slate-400 hover:text-white px-3 py-1.5 rounded-md border border-white/10"
              >
                {t.back}
              </button>
            </div>

            {/* Segmented Option Tabs: Language | Display | Sound | Updates */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-[#070b12] rounded-lg border border-white/10">
              <button
                onClick={() => {
                  clickSfx();
                  setOptTab('language');
                }}
                className={`py-2 px-2 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                  optTab === 'language'
                    ? 'bg-[#d4a353] text-[#070b12]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                {t.tabLanguage}
              </button>
              <button
                onClick={() => {
                  clickSfx();
                  setOptTab('display');
                }}
                className={`py-2 px-2 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                  optTab === 'display'
                    ? 'bg-[#d4a353] text-[#070b12]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                {t.tabDisplay}
              </button>
              <button
                onClick={() => {
                  clickSfx();
                  setOptTab('sound');
                }}
                className={`py-2 px-2 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                  optTab === 'sound'
                    ? 'bg-[#d4a353] text-[#070b12]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" />
                {t.tabSound}
              </button>
              <button
                onClick={() => {
                  clickSfx();
                  setOptTab('updates');
                }}
                className={`py-2 px-2 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                  optTab === 'updates'
                    ? 'bg-[#d4a353] text-[#070b12]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Download className="w-3.5 h-3.5" />
                {t.tabUpdates}
              </button>
            </div>

            {optTab === 'language' && (
              <div className="space-y-4">
                <p className="text-xs font-medium text-slate-300">{t.languageLabel}</p>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => {
                      clickSfx();
                      onUpdateSettings({ language: 'en' });
                    }}
                    className={`py-4 px-4 rounded-lg border text-sm font-semibold transition-colors ${
                      settings.language === 'en'
                        ? 'bg-[#d4a353]/20 border-[#d4a353] text-white'
                        : 'bg-[#070b12] border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    {t.english}
                  </button>
                  <button
                    onClick={() => {
                      clickSfx();
                      onUpdateSettings({ language: 'ur' });
                    }}
                    className={`py-4 px-4 rounded-lg border text-sm font-semibold transition-colors ${
                      settings.language === 'ur'
                        ? 'bg-[#d4a353]/20 border-[#d4a353] text-white'
                        : 'bg-[#070b12] border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    {t.romanUrdu}
                  </button>
                </div>
              </div>
            )}

            {optTab === 'display' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-2">
                    {t.graphicsQuality}
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['low', 'medium', 'high'] as const).map((q) => (
                      <button
                        key={q}
                        onClick={() => {
                          clickSfx();
                          onUpdateSettings({ graphicsQuality: q });
                        }}
                        className={`py-2 text-xs font-semibold rounded-lg border ${
                          settings.graphicsQuality === q
                            ? 'bg-[#d4a353]/20 border-[#d4a353] text-white'
                            : 'bg-[#070b12] border-white/10 text-slate-400'
                        }`}
                      >
                        {t[q]}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="flex justify-between text-xs font-medium text-slate-300 mb-1">
                    <span>{t.fov}</span>
                    <span className="font-mono-tabular text-[#d4a353]">{settings.fov}°</span>
                  </label>
                  <input
                    type="range"
                    min={60}
                    max={105}
                    value={settings.fov}
                    onChange={(e) => onUpdateSettings({ fov: Number(e.target.value) })}
                    className="w-full accent-[#d4a353]"
                  />
                </div>

                <div>
                  <label className="flex justify-between text-xs font-medium text-slate-300 mb-1">
                    <span>{t.mouseSens}</span>
                    <span className="font-mono-tabular text-[#d4a353]">
                      {settings.mouseSensitivity.toFixed(1)}x
                    </span>
                  </label>
                  <input
                    type="range"
                    min={0.4}
                    max={2.4}
                    step={0.1}
                    value={settings.mouseSensitivity}
                    onChange={(e) => onUpdateSettings({ mouseSensitivity: Number(e.target.value) })}
                    className="w-full accent-[#d4a353]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    onClick={() => {
                      clickSfx();
                      onUpdateSettings({ shadows: !settings.shadows });
                    }}
                    className={`py-2.5 px-3 rounded-lg border text-xs font-semibold ${
                      settings.shadows
                        ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-200'
                        : 'bg-[#070b12] border-white/10 text-slate-400'
                    }`}
                  >
                    {t.shadows}: {settings.shadows ? 'ON' : 'OFF'}
                  </button>
                  <button
                    onClick={() => {
                      clickSfx();
                      onUpdateSettings({ headBob: !settings.headBob });
                    }}
                    className={`py-2.5 px-3 rounded-lg border text-xs font-semibold ${
                      settings.headBob
                        ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-200'
                        : 'bg-[#070b12] border-white/10 text-slate-400'
                    }`}
                  >
                    {t.headBob}: {settings.headBob ? 'ON' : 'OFF'}
                  </button>
                </div>

                <button
                  onClick={() => {
                    clickSfx();
                    onUpdateSettings({ touchControls: !settings.touchControls });
                  }}
                  className={`w-full py-2.5 px-3 rounded-lg border text-xs font-semibold ${
                    settings.touchControls
                      ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-200'
                      : 'bg-[#070b12] border-white/10 text-slate-400'
                  }`}
                >
                  {t.touchControls}: {settings.touchControls ? 'ON' : 'OFF'}
                </button>

                <button
                  onClick={() => {
                    clickSfx();
                    if (!document.fullscreenElement) {
                      document.documentElement.requestFullscreen?.().catch(() => {});
                    } else {
                      document.exitFullscreen?.().catch(() => {});
                    }
                  }}
                  className="w-full py-2.5 bg-[#070b12] border border-white/15 rounded-lg text-xs font-semibold text-slate-200 hover:border-[#d4a353]"
                >
                  {t.fullscreen}
                </button>
              </div>
            )}

            {optTab === 'sound' && (
              <div className="space-y-4">
                <div>
                  <label className="flex justify-between text-xs font-medium text-slate-300 mb-1">
                    <span>{t.masterVol}</span>
                    <span className="font-mono-tabular text-[#d4a353]">
                      {Math.round(settings.masterVolume * 100)}%
                    </span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.masterVolume}
                    onChange={(e) => onUpdateSettings({ masterVolume: Number(e.target.value) })}
                    className="w-full accent-[#d4a353]"
                  />
                </div>
                <div>
                  <label className="flex justify-between text-xs font-medium text-slate-300 mb-1">
                    <span>{t.sfxVol}</span>
                    <span className="font-mono-tabular text-[#d4a353]">
                      {Math.round(settings.sfxVolume * 100)}%
                    </span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.sfxVolume}
                    onChange={(e) => onUpdateSettings({ sfxVolume: Number(e.target.value) })}
                    className="w-full accent-[#d4a353]"
                  />
                </div>
                <div>
                  <label className="flex justify-between text-xs font-medium text-slate-300 mb-1">
                    <span>{t.musicVol}</span>
                    <span className="font-mono-tabular text-[#d4a353]">
                      {Math.round(settings.musicVolume * 100)}%
                    </span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.musicVolume}
                    onChange={(e) => onUpdateSettings({ musicVolume: Number(e.target.value) })}
                    className="w-full accent-[#d4a353]"
                  />
                </div>
                <button
                  onClick={() => {
                    clickSfx();
                    onUpdateSettings({ muted: !settings.muted });
                  }}
                  className={`w-full py-2.5 rounded-lg border text-xs font-semibold ${
                    settings.muted
                      ? 'bg-rose-950/60 border-rose-500/50 text-rose-200'
                      : 'bg-[#070b12] border-white/10 text-slate-200'
                  }`}
                >
                  {t.muteAll}: {settings.muted ? 'YES' : 'NO'}
                </button>
              </div>
            )}

            {optTab === 'updates' && (
              <div className="space-y-4">
                <div className="p-3.5 bg-[#070b12] border border-white/10 rounded-lg flex items-center justify-between gap-3">
                  <div className="text-xs space-y-0.5">
                    <p className="text-slate-400">{t.currentVersionLabel}</p>
                    <p className="font-mono-tabular font-bold text-white">
                      Who RU v{updater.currentVersion} (Build {updater.currentBuild})
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      clickSfx();
                      void updater.checkForUpdates();
                    }}
                    disabled={updater.status === 'checking'}
                    className="px-3.5 py-2 bg-[#d4a353] text-[#070b12] text-xs font-bold rounded-lg hover:bg-[#e5b86b] disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${updater.status === 'checking' ? 'animate-spin' : ''}`} />
                    {updater.status === 'checking' ? t.checkingUpdates : t.checkForUpdates}
                  </button>
                </div>

                {updater.status === 'up_to_date' && (
                  <div className="p-3 bg-emerald-950/40 border border-emerald-500/35 rounded-lg text-xs text-emerald-200">
                    {t.upToDate} (v{updater.currentVersion})
                  </div>
                )}

                {updater.status === 'available' && (
                  <div className="p-3.5 bg-emerald-950/70 border border-emerald-400/60 rounded-lg space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <span className="block text-xs font-bold text-emerald-200">
                          {t.updateAvailable}
                          {updater.remoteInfo?.version ? `: v${updater.remoteInfo.version}` : ''}
                        </span>
                        {updater.remoteInfo?.fileSizeBytes !== undefined ? (
                          <span className="block text-[11px] text-emerald-300/85 font-mono-tabular">
                            {t.updateSizeLabel}: {formatBytesToMb(updater.remoteInfo.fileSizeBytes)}
                            {updater.remoteInfo.isDeltaPatch && updater.remoteInfo.changedFilesCount !== undefined
                              ? ` · ${updater.remoteInfo.changedFilesCount} ${t.changedFilesSuffix}`
                              : ''}
                          </span>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        disabled={updater.downloadProgress.active}
                        onClick={() => {
                          clickSfx();
                          void updater.applyUpdate();
                        }}
                        className="px-3.5 py-1.5 bg-emerald-400 text-[#070b12] text-xs font-bold rounded-md hover:bg-emerald-300 disabled:opacity-60 whitespace-nowrap"
                      >
                        {updater.downloadProgress.active
                          ? `${updater.downloadProgress.percent}%`
                          : t.updateNow}
                      </button>
                    </div>

                    {updater.downloadProgress.phase !== 'idle' && (
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center justify-between text-[11px] font-mono-tabular text-emerald-200">
                          <span>
                            {updater.downloadProgress.phase === 'installing'
                              ? t.installingUpdate
                              : updater.downloadProgress.phase === 'done'
                                ? t.updateComplete
                                : updater.downloadProgress.phase === 'error'
                                  ? updater.downloadProgress.errorMsg === '__STILL_PUBLISHING__'
                                    ? t.updateStillPublishing
                                    : updater.downloadProgress.errorMsg || t.updateError
                                  : t.downloadingUpdate}
                          </span>
                          <span>
                            {updater.downloadProgress.totalBytes > 0
                              ? `${formatBytesToMb(updater.downloadProgress.downloadedBytes) || '0 MB'} / ${formatBytesToMb(updater.remoteInfo?.fileSizeBytes || updater.downloadProgress.totalBytes)} · `
                              : ''}
                            {updater.downloadProgress.percent}%
                          </span>
                        </div>
                        <div className="w-full h-2.5 bg-[#070b12] rounded-full overflow-hidden border border-emerald-400/25">
                          <div
                            className="h-full bg-emerald-400 transition-all duration-150"
                            style={{ width: `${updater.downloadProgress.percent}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {(settings.language === 'ur'
                      ? updater.remoteInfo?.notesUr
                      : updater.remoteInfo?.notesEn) && (
                      <p className="text-xs text-emerald-100/90 leading-relaxed">
                        {settings.language === 'ur'
                          ? updater.remoteInfo?.notesUr
                          : updater.remoteInfo?.notesEn}
                      </p>
                    )}
                  </div>
                )}

                {updater.status === 'error' && (
                  <div className="p-3 bg-rose-950/50 border border-rose-500/40 rounded-lg text-xs text-rose-200">
                    {t.updateError}
                  </div>
                )}

                {updater.status === 'offline' && (
                  <div className="p-3 bg-slate-900/90 border border-white/10 rounded-lg text-xs text-slate-300">
                    {t.updateOffline}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
