import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ChatMessage,
  CustomMatchRules,
  DeadBody,
  EmoteId,
  FinisherId,
  GameMode,
  GameOverSummary,
  GameSettings,
  HatId,
  LobbyPlayer,
  LobbyTheme,
  MapId,
  MatchConfig,
  MatchHeatPoint,
  MatchHighlight,
  MeetingState,
  OutfitId,
  PetId,
  PlayerState,
  PublicRoomSummary,
  RoleId,
  SabotageState,
  SabotageType,
  ScreenPhase,
  ShipTask,
  TimeOfDay,
  TrailId,
  VisorId,
  WeaponSkinId,
  WeatherMode,
} from './types/game';
import { DEFAULT_KEYBINDS, PLAYER_PALETTE, ROLES } from './types/game';
import { getMapDefinition, getRoomAt } from './engine/shipLayout';
import {
  assignRoles,
  chooseSmartBotVote,
  clearStaleBotEvidence,
  createInitialBotBrains,
  generateBotMeetingStatement,
  recordKillWitnesses,
  stepBots,
  type BotBrainState,
  type MeetingClue,
} from './engine/botLogic';
import {
  SKIN_COLOR_OPTIONS,
  awardMatchXp,
  isCosmeticUnlocked,
  loadPlayerProfile,
  makeItemKey,
  savePlayerProfile,
  type CosmeticKind,
  type PlayerProfile,
} from './engine/progression';
import { soundEngine } from './engine/audio';
import { clampInt, clampSafeCoins, sanitizeText } from './engine/safeStorage';
import { ShipViewport, type NearbyPrompt, type ViewportMode } from './components/ShipViewport';
import { SplashAndMenu } from './components/SplashAndMenu';
import { TaskMiniGameModal } from './components/TaskMiniGameModal';
import { MeetingModal } from './components/MeetingModal';
import { GameHud } from './components/GameHud';
import {
  LobbyMiniGameModal,
  MetaHubModal,
  SecurityCameraModal,
  VitalsMonitorModal,
  type MetaHubTab,
} from './components/MetaPanels';
import { ExpansionHubModal, type ExpansionHubTab } from './components/ExpansionHubModal';
import { BugReportModal } from './components/BugReportModal';
import {
  generateSeedCode,
  isDoubleXpWeekend,
  loadCustomBots,
  loadCustomRules,
  loadReplays,
  loadSocialState,
  saveCustomBots,
  saveCustomRules,
  saveReplay,
  saveSocialState,
  type CustomBotConfig,
  type MatchReplayRecord,
  type SocialExpansionState,
} from './engine/socialAndModes';
import {
  BATTLE_PASS_TIERS,
  JUKEBOX_TRACKS,
  advanceQuestsAfterMatch,
  canClaimDailyReward,
  claimDailyReward,
  loadMetaState,
  loadReconnectRoom,
  rollTreasureChest,
  saveMetaState,
  saveReconnectRoom,
  type ChestRewardResult,
  type MetaProgressState,
  type ReconnectRoomInfo,
} from './engine/metaSystems';
import { voiceChat } from './engine/voiceChat';
import { globalOnlineClient } from './engine/globalOnlineClient';
import { TRANSLATIONS, isValidLanguage } from './i18n/translations';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  cancelDesktopBrowserGoogleSignIn,
  completeGoogleRedirectSignIn,
  createEmailAccount,
  signInWithEmailAccount,
  signInWithGoogleAccount,
  signOutAccount,
} from './firebase';
import { loadOrCreateCloudProfile, saveCloudProfileUpdate } from './engine/cloudProfile';
import {
  discoverMobileLanHosts,
  getMobileLanIps,
  isMobileNativeHostAvailable,
  openMobileHotspotSettings,
  openMobileWifiSettings,
  startMobileLanHost,
} from './engine/lanHostBridge';
import type { DiscoveredLanHost } from './types/game';

const SETTINGS_KEY = 'whoru_farfx_settings_v1';

const isTouchDevice =
  typeof window !== 'undefined' &&
  ('ontouchstart' in window || navigator.maxTouchPoints > 0);

const DEFAULT_SETTINGS: GameSettings = {
  language: 'en',
  graphicsQuality: isTouchDevice ? 'medium' : 'high',
  fov: 75,
  shadows: !isTouchDevice,
  headBob: true,
  mouseSensitivity: 1.0,
  masterVolume: 0.75,
  sfxVolume: 0.85,
  musicVolume: 0.55,
  muted: false,
  playerName: 'Captain Azaan',
  touchControls: isTouchDevice,
  keybinds: { ...DEFAULT_KEYBINDS },
};

const BOT_NAMES = [
  'Zoya',
  'Hamza',
  'Elena',
  'Tariq',
  'Maya',
  'Vikram',
  'Sana',
  'Bilal',
  'Nadia',
  'Omar',
];

function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      language: isValidLanguage(parsed.language) ? parsed.language : 'en',
      keybinds: { ...DEFAULT_KEYBINDS, ...(parsed.keybinds || {}) },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

const BOT_HATS: HatId[] = ['none', 'beanie', 'captain_cap', 'chef_hat', 'pirate_hat', 'beanie', 'captain_cap', 'none', 'chef_hat', 'pirate_hat'];
const BOT_VISORS: VisorId[] = ['standard', 'standard', 'eyepatch', 'gold_shades', 'standard', 'night_goggles', 'standard', 'monocle', 'standard', 'eyepatch'];

export default function App() {
  const [phase, setPhase] = useState<ScreenPhase>('splash');
  const [settings, setSettings] = useState<GameSettings>(loadSettings);
  const [bugReportOpen, setBugReportOpen] = useState(false);
  const [profile, setProfile] = useState<PlayerProfile>(loadPlayerProfile);
  const profileRef = useRef<PlayerProfile>(profile);
  const [selectedMapId, setSelectedMapId] = useState<MapId>('sovereign');
  const activeMapIdRef = useRef<MapId>('sovereign');

  // Firebase Auth + Cloud Progress Sync State
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const cloudSyncTimerRef = useRef<number | null>(null);
  const settingsRef = useRef<GameSettings>(settings);
  settingsRef.current = settings;

  // Sync audio engine & localStorage whenever settings update
  useEffect(() => {
    soundEngine.updateSettings(settings);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage quota errors
    }
  }, [settings]);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  const scheduleCloudSave = useCallback(
    (nextProfile: PlayerProfile, nextName: string, userOverride?: User | null) => {
      const targetUser = userOverride ?? auth.currentUser;
      if (!targetUser) return;
      if (cloudSyncTimerRef.current !== null) {
        window.clearTimeout(cloudSyncTimerRef.current);
      }
      cloudSyncTimerRef.current = window.setTimeout(() => {
        void saveCloudProfileUpdate({
          uid: targetUser.uid,
          displayName: nextName,
          photoUrl: targetUser.photoURL,
          profile: nextProfile,
        }).catch(() => {
          // Structured error logged in handleFirestoreError
        });
      }, 1100);
    },
    [],
  );

  // Subscribe to Firebase Authentication & load cloud profile on sign-in
  useEffect(() => {
    void completeGoogleRedirectSignIn();
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) return;
      setAuthBusy(true);
      setAuthError(null);
      void loadOrCreateCloudProfile({
        uid: user.uid,
        authDisplayName: user.displayName,
        authPhotoUrl: user.photoURL,
        localProfile: profileRef.current,
        localName: settingsRef.current.playerName,
      })
        .then((res) => {
          setProfile(res.profile);
          savePlayerProfile(res.profile);
          if (res.displayName) {
            setSettings((prev) => ({ ...prev, playerName: res.displayName }));
          }
        })
        .catch((err) => {
          setAuthError(err instanceof Error ? err.message : 'Cloud sync failed');
        })
        .finally(() => {
          setAuthBusy(false);
        });
    });
    return () => {
      unsub();
      if (cloudSyncTimerRef.current !== null) {
        window.clearTimeout(cloudSyncTimerRef.current);
      }
    };
  }, []);


  const handleSignIn = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithGoogleAccount();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled or failed.';
      setAuthError(msg);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handleCancelAuth = useCallback(() => {
    cancelDesktopBrowserGoogleSignIn();
    setAuthBusy(false);
    setAuthError(null);
  }, []);

  const handleEmailSignIn = useCallback(async (email: string, pass: string) => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithEmailAccount(email, pass);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Email sign-in failed.';
      setAuthError(msg);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handleEmailSignUp = useCallback(async (email: string, pass: string, name: string) => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await createEmailAccount(email, pass, name);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Account creation failed.';
      setAuthError(msg);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signOutAccount();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-out failed.');
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handleQuitGame = useCallback(() => {
    soundEngine.stopOceanAmbience();
    voiceChat.leaveAll();
    const w = window as unknown as {
      whoRuElectron?: { quitApp?: () => Promise<unknown> };
      Capacitor?: { Plugins?: { App?: { exitApp?: () => void } } };
    };
    if (w.whoRuElectron?.quitApp) {
      void w.whoRuElectron.quitApp();
      return;
    }
    if (w.Capacitor?.Plugins?.App?.exitApp) {
      try {
        w.Capacitor.Plugins.App.exitApp();
        return;
      } catch {
        // fall through to window.close
      }
    }
    try {
      window.close();
    } catch {
      // ignore browser restrictions
    }
    setPhase('quit');
  }, []);

  const updateSettings = useCallback(
    (patch: Partial<GameSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        if (patch.playerName !== undefined && auth.currentUser) {
          scheduleCloudSave(profileRef.current, next.playerName, auth.currentUser);
        }
        return next;
      });
    },
    [scheduleCloudSave],
  );

  const updateProfile = useCallback(
    (patch: Partial<PlayerProfile>) => {
      setProfile((prev) => {
        const next = { ...prev, ...patch };
        savePlayerProfile(next);
        if (auth.currentUser) {
          scheduleCloudSave(next, settingsRef.current.playerName, auth.currentUser);
        }
        return next;
      });
    },
    [scheduleCloudSave],
  );

  // Live Match Mutable Refs (prevent tearing down WebGL on 60fps updates)
  const playersRef = useRef<PlayerState[]>([]);
  const bodiesRef = useRef<DeadBody[]>([]);
  const tasksRef = useRef<ShipTask[]>([]);
  const sabotageRef = useRef<SabotageState>({ active: 'none', timer: 0, cooldown: 0, fixPoints: [] });
  const botBrainsRef = useRef<Map<string, BotBrainState>>(new Map());
  const matchElapsedRef = useRef(0);
  const localKillsRef = useRef(0);
  const matchEndedRef = useRef(false);
  const botDifficultyRef = useRef<'casual' | 'smart' | 'ruthless'>('smart');
  const isMultiplayerRef = useRef(false);
  const triggerKnifeSwingRef = useRef<(() => void) | null>(null);
  const toggleFlashlightRef = useRef<(() => void) | null>(null);
  const mobileMoveRef = useRef({ x: 0, y: 0, sprint: false });

  // Reactive HUD & UI States
  const [localPlayerId, setLocalPlayerId] = useState('local_0');
  const [hudTick, setHudTick] = useState(0);
  const [staminaPct, setStaminaPct] = useState(100);
  const [flashlightOn, setFlashlightOn] = useState(false);
  const [introPhase, setIntroPhase] = useState<1 | 2>(1);
  const [cinematicKillerSeat, setCinematicKillerSeat] = useState(4);
  const [sonarActiveUntil, setSonarActiveUntil] = useState(0);
  const [nearPrompt, setNearPrompt] = useState<NearbyPrompt | null>(null);
  const [roomNames, setRoomNames] = useState({ en: 'Grand Saloon', ur: 'Shahi Dining Hall' });
  const [pointerLocked, setPointerLocked] = useState(false);
  const [activeTask, setActiveTask] = useState<ShipTask | null>(null);
  const [forensicToast, setForensicToast] = useState<string | null>(null);
  const [sabotageMenuOpen, setSabotageMenuOpen] = useState(false);
  const [disguiseMenuOpen, setDisguiseMenuOpen] = useState(false);
  const [shieldMenuOpen, setShieldMenuOpen] = useState(false);
  const [meeting, setMeeting] = useState<MeetingState | null>(null);
  const [meetingChat, setMeetingChat] = useState<ChatMessage[]>([]);
  const [gameOver, setGameOver] = useState<GameOverSummary | null>(null);
  const [paused, setPaused] = useState(false);
  const [lobbyWardrobeOpen, setLobbyWardrobeOpen] = useState(false);
  const lobbyPlayersRef = useRef<LobbyPlayer[]>([]);
  const lobbyRemotePosRef = useRef<Map<string, { x: number; z: number; yaw: number; speed: number }>>(new Map());

  // v1.4.0 Meta Hub, Modes, Weather, Cameras, Vitals, Highlights & Reconnect State
  const [meta, setMeta] = useState<MetaProgressState>(loadMetaState);
  const [metaHubTab, setMetaHubTab] = useState<MetaHubTab | null>(null);
  const [lobbyMiniGameOpen, setLobbyMiniGameOpen] = useState(false);
  const [camerasOpen, setCamerasOpen] = useState(false);
  const [vitalsOpen, setVitalsOpen] = useState(false);
  const [lobbyTheme, setLobbyTheme] = useState<LobbyTheme>('royal_gold');
  const [activeWeather, setActiveWeather] = useState<WeatherMode>('clear');
  const [activeTimeOfDay, setActiveTimeOfDay] = useState<TimeOfDay>('day');
  const [activeGameMode, setActiveGameMode] = useState<GameMode>('classic');

  useEffect(() => {
    if (phase === 'intro_cinematic' || phase === 'playing') {
      soundEngine.startOceanAmbience(selectedMapId, activeWeather);
    }
  }, [phase, selectedMapId, activeWeather]);
  const activeGameModeRef = useRef<GameMode>('classic');
  const activeAnonymousVotesRef = useRef(false);
  const matchHighlightsRef = useRef<MatchHighlight[]>([]);
  const meetingCluesRef = useRef<MeetingClue[]>([]);
  const spokenBotsInMeetingRef = useRef<Set<string>>(new Set());
  const cursedArtifactClaimedRef = useRef(false);
  const [reconnectRoom, setReconnectRoom] = useState<ReconnectRoomInfo | null>(loadReconnectRoom);
  const pendingJoinCodeRef = useRef<string | null>(null);

  // v1.4.5 Social, Friends, Clan+, Custom Rules, Campaign, Cases, Bots & Replays
  const [social, setSocial] = useState<SocialExpansionState>(() =>
    loadSocialState(settings.playerName || 'Captain'),
  );
  const [customRules, setCustomRules] = useState<CustomMatchRules>(loadCustomRules);
  const customRulesRef = useRef<CustomMatchRules>(customRules);
  useEffect(() => {
    customRulesRef.current = customRules;
  }, [customRules]);
  const [customBots, setCustomBots] = useState<CustomBotConfig[]>(loadCustomBots);
  const customBotsRef = useRef<CustomBotConfig[]>(customBots);
  useEffect(() => {
    customBotsRef.current = customBots;
  }, [customBots]);
  const [replays, setReplays] = useState<MatchReplayRecord[]>(loadReplays);
  const [expansionTab, setExpansionTab] = useState<ExpansionHubTab | null>(null);
  const matchHeatMapRef = useRef<MatchHeatPoint[]>([]);
  const activeSeedCodeRef = useRef<string>(generateSeedCode());
  const activeCampaignChapterRef = useRef<number | null>(null);
  const lastMatchConfigRef = useRef<MatchConfig | null>(null);

  const pushHighlight = useCallback(
    (kind: MatchHighlight['kind'], textEn: string, textUr: string, color = '#d4a353') => {
      matchHighlightsRef.current = [
        ...matchHighlightsRef.current.slice(-19),
        {
          id: `hl_${Date.now()}_${Math.random()}`,
          timeSec: Math.round(matchElapsedRef.current),
          kind,
          textEn,
          textUr,
          color,
        },
      ];
    },
    [],
  );

  // Check URL ?join=ROOMCODE or ?add=TAG on startup
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const joinCode = params.get('join')?.trim().toUpperCase();
      if (joinCode && joinCode.length >= 4) {
        pendingJoinCodeRef.current = joinCode;
        setReconnectRoom({ code: joinCode, mode: 'online', savedAt: Date.now() });
      }
      const addTag = params.get('add')?.trim();
      if (addTag && addTag.includes('#')) {
        const cleanTag = addTag.toUpperCase();
        setSocial((prev) => {
          if (
            prev.myTag === cleanTag ||
            prev.friends.some((f) => f.tag === cleanTag) ||
            prev.requests.some((r) => r.tag === cleanTag)
          ) {
            return prev;
          }
          const next: SocialExpansionState = {
            ...prev,
            requests: [
              {
                id: `req_${Date.now()}`,
                name: cleanTag.split('#')[0] || 'Sailor',
                tag: cleanTag,
                direction: 'incoming',
                createdAt: Date.now(),
              },
              ...prev.requests,
            ],
          };
          saveSocialState(next);
          return next;
        });
        setForensicToast(`Friend invite from ${cleanTag}! Check Friends Hub.`);
        window.setTimeout(() => setForensicToast(null), 4000);
      }
    } catch {
      // ignore invalid URL
    }
  }, []);

  // Multiplayer WebSocket (LAN/Hotspot), Global Cloud Relay & Voice Chat State
  const wsRef = useRef<WebSocket | null>(null);
  const wsConnectPromiseRef = useRef<Promise<WebSocket> | null>(null);
  const wsPendingQueueRef = useRef<string[]>([]);
  const wsClientIdRef = useRef<string>('');
  const activeTransportRef = useRef<'lan' | 'online'>('lan');
  const [activeTransport, setActiveTransport] = useState<'lan' | 'online'>('lan');
  const [isOnlineNet, setIsOnlineNet] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [globalCloudReady, setGlobalCloudReady] = useState<boolean>(false);
  const [globalConnecting, setGlobalConnecting] = useState<boolean>(false);
  const [globalRooms, setGlobalRooms] = useState<PublicRoomSummary[]>([]);
  const [serverBaseUrl, setServerBaseUrl] = useState('');
  const [lanIps, setLanIps] = useState<string[]>([]);
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [discoveredHosts, setDiscoveredHosts] = useState<DiscoveredLanHost[]>([]);
  const [scanningLan, setScanningLan] = useState(false);
  const [lobbyCode, setLobbyCode] = useState<string | null>(null);
  const [lobbyPlayers, setLobbyPlayers] = useState<LobbyPlayer[]>([]);
  const [lobbyHostId, setLobbyHostId] = useState<string>('');
  const [lobbyNoBots, setLobbyNoBots] = useState(false);
  const [lobbyImposterIds, setLobbyImposterIds] = useState<string[]>([]);
  const [lobbyError, setLobbyError] = useState<string | null>(null);
  const [lobbyChat, setLobbyChat] = useState<ChatMessage[]>([]);
  const [micEnabled, setMicEnabled] = useState(false);
  const [speakingIds, setSpeakingIds] = useState<string[]>([]);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const inboundHandlerRef = useRef<(msg: Record<string, unknown>) => void>(() => {});

  const getApiOrigin = useCallback((customUrl: string) => {
    const trimmed = customUrl.trim().replace(/\/+$/, '');
    if (!trimmed) return '';
    const withProto =
      trimmed.startsWith('http://') || trimmed.startsWith('https://')
        ? trimmed
        : `http://${trimmed}`;
    try {
      const u = new URL(withProto);
      if (!u.port && /^(\d{1,3}\.){3}\d{1,3}$/.test(u.hostname)) {
        u.port = '3000';
      }
      return u.origin;
    } catch {
      return withProto;
    }
  }, []);

  const scanHotspotHosts = useCallback(async (): Promise<DiscoveredLanHost[]> => {
    setScanningLan(true);
    try {
      let hosts: DiscoveredLanHost[] = [];
      if (isMobileNativeHostAvailable()) {
        hosts = await discoverMobileLanHosts();
      } else {
        const res = await fetch('/api/discover-hosts');
        if (res.ok) {
          const data = (await res.json()) as { hosts?: DiscoveredLanHost[] };
          hosts = Array.isArray(data?.hosts) ? data.hosts : [];
        }
      }
      setDiscoveredHosts(hosts);
      return hosts;
    } catch {
      return [];
    } finally {
      setScanningLan(false);
    }
  }, []);

  const fetchRoomsAndLan = useCallback(async (overrideUrl?: string) => {
    const targetUrl = overrideUrl !== undefined ? overrideUrl : serverBaseUrl;

    // 1. Refresh Global Online Rooms (ONLY if internet is online)
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsOnlineNet(false);
      setGlobalCloudReady(false);
      setGlobalRooms([]);
    } else {
      setIsOnlineNet(true);
      void globalOnlineClient
        .refreshGlobalRooms((rooms) => {
          setGlobalRooms(rooms);
        })
        .then((res) => {
          setGlobalCloudReady(res.ok);
          if (!res.ok) setGlobalRooms([]);
        });
    }

    // 2. Discover Mobile Hotspot / LAN Hosts on the current Wi-Fi in parallel
    const discoverPromise = scanHotspotHosts();

    // 3. Refresh LAN / Hotspot IPs & Local Rooms
    let localRooms: PublicRoomSummary[] = [];
    if (!targetUrl.trim() && isMobileNativeHostAvailable()) {
      const ips = await getMobileLanIps();
      setLanIps(ips);
    } else {
      try {
        const origin = getApiOrigin(targetUrl);
        const [netRes, roomRes] = await Promise.all([
          fetch(`${origin}/api/network-info`),
          fetch(`${origin}/api/rooms`),
        ]);
        if (netRes.ok) {
          const netData = await netRes.json();
          setLanIps(netData.lanIps || []);
        }
        if (roomRes.ok) {
          const rData = await roomRes.json();
          localRooms = (rData.rooms || []) as PublicRoomSummary[];
        }
      } catch {
        if (targetUrl.trim()) {
          setLobbyError(
            'Unable to reach Hotspot host. Check Hotspot Wi-Fi and IP:3000.',
          );
        }
      }
    }

    const hosts = await discoverPromise;
    const merged: PublicRoomSummary[] = [...localRooms];
    const seen = new Set(localRooms.map((r) => `${r.code}@${r.hostUrl || 'local'}`));
    for (const h of hosts) {
      for (const r of h.rooms || []) {
        const key = `${r.code}@${h.url}`;
        if (!seen.has(key)) {
          seen.add(key);
          merged.push({ ...r, hostUrl: h.url, hostIp: h.ip });
        }
      }
    }
    setPublicRooms(merged);
  }, [getApiOrigin, serverBaseUrl, scanHotspotHosts]);

  // Watch browser/device internet online/offline events
  useEffect(() => {
    const onOnline = () => {
      setIsOnlineNet(true);
      if (phase === 'multiplayer_hub') {
        void fetchRoomsAndLan();
      }
    };
    const onOffline = () => {
      setIsOnlineNet(false);
      setGlobalCloudReady(false);
      setGlobalRooms([]);
      globalOnlineClient.stopDirectoryWatch();
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [phase, fetchRoomsAndLan]);

  // Stop global room directory socket when leaving multiplayer hub
  useEffect(() => {
    if (phase !== 'multiplayer_hub') {
      globalOnlineClient.stopDirectoryWatch();
    }
  }, [phase]);

  const ensureWebSocket = useCallback((overrideUrl?: string): Promise<WebSocket> => {
    if (!overrideUrl && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      return Promise.resolve(wsRef.current);
    }
    if (!overrideUrl && wsConnectPromiseRef.current && wsRef.current?.readyState === WebSocket.CONNECTING) {
      return wsConnectPromiseRef.current;
    }
    if (overrideUrl && wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
      wsConnectPromiseRef.current = null;
      wsPendingQueueRef.current = [];
    }

    const promise = new Promise<WebSocket>((resolve, reject) => {
      const origin = getApiOrigin(overrideUrl !== undefined ? overrideUrl : serverBaseUrl);
      let wsUrl: string;
      if (origin) {
        wsUrl = origin.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:') + '/ws';
      } else {
        const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
        wsUrl = `${proto}://${window.location.host}/ws`;
      }
      let settled = false;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      const connTimer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          wsConnectPromiseRef.current = null;
          wsPendingQueueRef.current = [];
          try {
            ws.close();
          } catch {
            // ignore
          }
          reject(new Error('Hotspot WebSocket timeout'));
        }
      }, 4500);

      ws.onopen = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(connTimer);
        wsConnectPromiseRef.current = null;
        while (wsPendingQueueRef.current.length > 0 && ws.readyState === WebSocket.OPEN) {
          const next = wsPendingQueueRef.current.shift();
          if (next) ws.send(next);
        }
        resolve(ws);
      };
      ws.onerror = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(connTimer);
        wsConnectPromiseRef.current = null;
        wsPendingQueueRef.current = [];
        reject(new Error('WebSocket connection failed'));
      };
      ws.onclose = () => {
        window.clearTimeout(connTimer);
        if (!settled) {
          settled = true;
          wsConnectPromiseRef.current = null;
          reject(new Error('WebSocket closed before opening'));
        }
        wsConnectPromiseRef.current = null;
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
      };
      ws.onmessage = (evt) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(evt.data));
        } catch {
          return;
        }
        inboundHandlerRef.current(msg);
      };
    });

    wsConnectPromiseRef.current = promise;
    return promise;
  }, [getApiOrigin, serverBaseUrl]);

  const safeSendWs = useCallback((payload: unknown) => {
    if (activeTransportRef.current === 'online') {
      globalOnlineClient.send(payload as Record<string, unknown>);
      return;
    }
    const serialized = JSON.stringify(payload);
    const ws = wsRef.current;
    if (!ws) return;
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(serialized);
    } else if (ws.readyState === WebSocket.CONNECTING) {
      wsPendingQueueRef.current.push(serialized);
    }
  }, []);

  useEffect(() => {
    lobbyPlayersRef.current = lobbyPlayers;
  }, [lobbyPlayers]);

  const handleBuyOrEquipCosmetic = useCallback(
    (kind: CosmeticKind, id: string, price: number, unlockLevel: number): boolean => {
      const curr = profileRef.current;
      const unlocked = isCosmeticUnlocked(curr, kind, id, unlockLevel, price);
      if (!unlocked) {
        if (curr.coins < price) return false;
      }
      const key = makeItemKey(kind, id);
      const nextOwned =
        !unlocked && price > 0 && !curr.ownedItems.includes(key)
          ? [...curr.ownedItems, key]
          : curr.ownedItems;
      const nextCoins = !unlocked ? Math.max(0, curr.coins - price) : curr.coins;
      const patch: Partial<PlayerProfile> = {
        coins: nextCoins,
        ownedItems: nextOwned,
      };
      if (kind === 'skin') patch.skinColor = id;
      else if (kind === 'hat') patch.hatId = id as HatId;
      else if (kind === 'visor') patch.visorId = id as VisorId;
      else if (kind === 'pet') patch.petId = id as PetId;
      else if (kind === 'trail') patch.trailId = id as TrailId;
      else if (kind === 'outfit') patch.outfitId = id as OutfitId;
      else if (kind === 'weapon') patch.weaponSkinId = id as WeaponSkinId;
      else if (kind === 'finisher') patch.finisherId = id as FinisherId;

      const nextProfile: PlayerProfile = { ...curr, ...patch };
      updateProfile(patch);

      if (phase === 'lobby' && lobbyCode) {
        safeSendWs({
          type: 'player:update_look',
          name: settingsRef.current.playerName || 'Sailor',
          color: nextProfile.skinColor,
          hatId: nextProfile.hatId,
          visorId: nextProfile.visorId,
          petId: nextProfile.petId,
          trailId: nextProfile.trailId,
          outfitId: nextProfile.outfitId,
          weaponSkinId: nextProfile.weaponSkinId,
        });
        setLobbyPlayers((prev) =>
          prev.map((lp) =>
            lp.id === wsClientIdRef.current
              ? {
                  ...lp,
                  color: nextProfile.skinColor,
                  hatId: nextProfile.hatId,
                  visorId: nextProfile.visorId,
                  petId: nextProfile.petId,
                  trailId: nextProfile.trailId,
                  outfitId: nextProfile.outfitId,
                  weaponSkinId: nextProfile.weaponSkinId,
                }
              : lp,
          ),
        );
      }
      return true;
    },
    [lobbyCode, phase, safeSendWs, updateProfile],
  );

  // v1.4.0 Meta Hub, Social, Lobby & Emote Handlers
  const handleClaimDaily = useCallback(() => {
    setMeta((prev) => {
      const { nextState, coinsEarned, streakDay } = claimDailyReward(prev);
      if (coinsEarned > 0) {
        updateProfile({ coins: profileRef.current.coins + coinsEarned });
        soundEngine.playTaskComplete();
        setForensicToast(
          settingsRef.current.language === 'ur'
            ? `Day ${streakDay} Daily Reward: +${coinsEarned} Coins!`
            : `Day ${streakDay} Daily Reward: +${coinsEarned} Coins!`,
        );
        window.setTimeout(() => setForensicToast(null), 3500);
      }
      return nextState;
    });
  }, [updateProfile]);

  const handleClaimQuest = useCallback(
    (questId: string) => {
      setMeta((prev) => {
        const q = prev.quests.find((item) => item.id === questId);
        if (!q || q.claimed || q.progress < q.goal) return prev;
        const next: MetaProgressState = {
          ...prev,
          quests: prev.quests.map((item) =>
            item.id === questId ? { ...item, claimed: true } : item,
          ),
        };
        saveMetaState(next);
        updateProfile({
          coins: profileRef.current.coins + q.rewardCoins,
          xp: profileRef.current.xp + q.rewardXp,
        });
        soundEngine.playTaskComplete();
        return next;
      });
    },
    [updateProfile],
  );

  const handleOpenChest = useCallback(
    (tier: 'wooden' | 'captain' | 'royal'): ChestRewardResult | null => {
      const curr = profileRef.current;
      const { cost, result } = rollTreasureChest(curr, tier);
      if (curr.coins < cost) return null;
      const owned =
        result.itemKey && !curr.ownedItems.includes(result.itemKey)
          ? [...curr.ownedItems, result.itemKey]
          : curr.ownedItems;
      updateProfile({
        coins: Math.max(0, curr.coins - cost + result.duplicateRefund),
        ownedItems: owned,
      });
      soundEngine.playTaskComplete();
      return result;
    },
    [updateProfile],
  );

  const handleClaimPassTier = useCallback(
    (tierNum: number) => {
      const tier = BATTLE_PASS_TIERS.find((bt) => bt.tier === tierNum);
      if (!tier) return;
      if (profileRef.current.xp < tier.xpRequired) return;
      setMeta((prev) => {
        if (prev.claimedBattlePassTiers.includes(tierNum)) return prev;
        const next: MetaProgressState = {
          ...prev,
          claimedBattlePassTiers: [...prev.claimedBattlePassTiers, tierNum],
        };
        saveMetaState(next);
        const owned =
          tier.bonusItemKey && !profileRef.current.ownedItems.includes(tier.bonusItemKey)
            ? [...profileRef.current.ownedItems, tier.bonusItemKey]
            : profileRef.current.ownedItems;
        updateProfile({
          coins: profileRef.current.coins + tier.coins,
          ownedItems: owned,
        });
        soundEngine.playTaskComplete();
        return next;
      });
    },
    [updateProfile],
  );

  const handleAddFriend = useCallback((name: string, code: string) => {
    const cleanName = name.trim();
    if (!cleanName) return;
    setMeta((prev) => {
      const next: MetaProgressState = {
        ...prev,
        friends: [
          ...prev.friends,
          {
            id: `fr_${Date.now()}`,
            name: cleanName.slice(0, 20),
            code: code.trim().toUpperCase().slice(0, 10) || 'SAIL',
            status: 'online',
          },
        ],
      };
      saveMetaState(next);
      return next;
    });
  }, []);

  const handleRemoveFriend = useCallback((id: string) => {
    setMeta((prev) => {
      const next: MetaProgressState = {
        ...prev,
        friends: prev.friends.filter((f) => f.id !== id),
      };
      saveMetaState(next);
      return next;
    });
  }, []);

  const handleSaveClan = useCallback((name: string, tag: string, color: string) => {
    const cleanTag = tag.trim().toUpperCase().slice(0, 4);
    const cleanName = name.trim().slice(0, 22);
    if (!cleanName || !cleanTag) return;
    setMeta((prev) => {
      const next: MetaProgressState = {
        ...prev,
        clan: {
          name: cleanName,
          tag: cleanTag,
          color: color || '#d4a353',
          wins: prev.clan?.wins || 0,
        },
      };
      saveMetaState(next);
      return next;
    });
  }, []);

  const handleEarnLobbyCoins = useCallback(
    (coins: number, label: string) => {
      updateProfile({ coins: profileRef.current.coins + coins });
      soundEngine.playTaskComplete();
      setForensicToast(`${label}: +${coins} Coins!`);
      window.setTimeout(() => setForensicToast(null), 2600);
    },
    [updateProfile],
  );

  const handleDropMapPing = useCallback(
    (xPct: number, yPct: number) => {
      const local = playersRef.current.find((p) => p.id === localPlayerId);
      const ping = {
        id: `ping_${Date.now()}`,
        x: Math.max(2, Math.min(98, xPct)),
        y: Math.max(2, Math.min(98, yPct)),
        color: local?.color || '#d4a353',
        senderName: local?.name || settingsRef.current.playerName,
        createdAt: Date.now(),
      };
      setMeeting((prev) =>
        prev ? { ...prev, mapPings: [...(prev.mapPings || []).slice(-5), ping] } : prev,
      );
      if (isMultiplayerRef.current) {
        safeSendWs({ type: 'game:map_ping', ping });
      }
    },
    [localPlayerId, safeSendWs],
  );

  const handleTriggerEmote = useCallback(
    (emote: EmoteId) => {
      const local = playersRef.current.find((p) => p.id === localPlayerId);
      if (local) {
        local.emote = emote;
        local.emoteUntil = Date.now() + 3000;
      }
      soundEngine.playUiClick();
      setForensicToast(
        `${local?.name || settingsRef.current.playerName} • ${emote.toUpperCase()}!`,
      );
      window.setTimeout(() => setForensicToast(null), 1800);
    },
    [localPlayerId],
  );

  const handleCycleJukebox = useCallback(() => {
    const nextIdx = ((settingsRef.current.jukeboxTrack ?? 0) + 1) % JUKEBOX_TRACKS.length;
    updateSettings({ jukeboxTrack: nextIdx });
    soundEngine.playUiClick();
    const trk = JUKEBOX_TRACKS[nextIdx];
    setForensicToast(`♪ ${trk.nameEn}`);
    window.setTimeout(() => setForensicToast(null), 2000);
  }, [updateSettings]);

  useEffect(() => {
    voiceChat.configure({
      sendSignal: (msg) => safeSendWs(msg),
      sendMicState: (enabled) => safeSendWs({ type: 'rtc:mic_state', micEnabled: enabled }),
      sendSpeaking: (speaking) => safeSendWs({ type: 'rtc:speaking', speaking }),
      onLocalSpeakingChange: (speaking) => {
        const myId = wsClientIdRef.current;
        if (!myId) return;
        setSpeakingIds((prev) => {
          if (speaking) return prev.includes(myId) ? prev : [...prev, myId];
          return prev.filter((id) => id !== myId);
        });
      },
      onMicChange: (enabled) => {
        setMicEnabled(enabled);
        if (enabled) setVoiceError(null);
      },
      onError: (message) => {
        setVoiceError(message);
      },
    });
    return () => {
      voiceChat.leaveAll();
    };
  }, [safeSendWs]);

  const handleToggleMic = useCallback(() => {
    void voiceChat.toggleMic();
  }, []);

  const handleChangeServerUrl = useCallback(
    (newUrl: string) => {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      wsConnectPromiseRef.current = null;
      wsPendingQueueRef.current = [];
      setServerBaseUrl(newUrl);
      void fetchRoomsAndLan(newUrl);
    },
    [fetchRoomsAndLan],
  );

  const bootMatchFromAssignments = useCallback(
    (
      assignments: Array<{
        id: string;
        name: string;
        color: string;
        colorName: string;
        hatId?: HatId;
        visorId?: VisorId;
        petId?: PetId;
        isBot: boolean;
        role: RoleId;
        team: 'crewmate' | 'imposter';
        seatIndex: number;
      }>,
      isMulti: boolean,
      mapId: MapId = activeMapIdRef.current,
    ) => {
      isMultiplayerRef.current = isMulti;
      activeMapIdRef.current = mapId;
      setSelectedMapId(mapId);

      const mapDef = getMapDefinition(mapId);
      const myId = isMulti ? wsClientIdRef.current : 'local_0';
      setLocalPlayerId(myId);

      const players: PlayerState[] = assignments.map((a) => {
        const spawn = mapDef.saloonSpawns[a.seatIndex % mapDef.saloonSpawns.length];
        // Give each player their own distinct randomized subset of tasks
        const allTaskIds = mapDef.tasks.map((tk) => tk.id);
        const perPlayerCount = Math.min(allTaskIds.length, Math.max(2, customRulesRef.current.taskCount || 10));
        const shuffledIds = [...allTaskIds].sort(() => Math.random() - 0.5);
        const assignedTaskIds = shuffledIds.slice(0, perPlayerCount);
        return {
          id: a.id,
          name: a.name,
          color: a.color,
          colorName: a.colorName,
          hatId: a.hatId || 'none',
          visorId: a.visorId || 'standard',
          petId: a.petId || 'none',
          trailId: a.id === myId ? profileRef.current.trailId : 'none',
          outfitId: a.id === myId ? profileRef.current.outfitId : 'standard',
          weaponSkinId: a.id === myId ? profileRef.current.weaponSkinId : 'classic_steel',
          finisherId: a.id === myId ? profileRef.current.finisherId : 'cutlass',
          clanTag: a.id === myId ? meta.clan?.tag : undefined,
          isBot: a.isBot,
          isLocal: a.id === myId,
          role: a.role,
          team: a.team,
          alive: true,
          shielded: false,
          disguisedAsId: null,
          x: spawn.x,
          y: 0,
          z: spawn.z,
          yaw: spawn.yaw,
          pitch: 0,
          speed: 0,
          inVent: false,
          killCooldown: customRulesRef.current.noCooldownPractice
            ? 2
            : activeGameModeRef.current === 'hide_and_seek' && a.team === 'imposter'
              ? 8
              : customRulesRef.current.killCooldown
                ? Math.max(8, customRulesRef.current.killCooldown)
                : a.isBot
                  ? a.role === 'assassin'
                    ? 24
                    : 32
                  : a.role === 'assassin'
                    ? 12
                    : 18,
          abilityCooldown: customRulesRef.current.noCooldownPractice ? 1 : 4,
          tasksCompleted: 0,
          assignedTaskIds,
          seatIndex: a.seatIndex,
        };
      });

      playersRef.current = players;
      bodiesRef.current = [];
      tasksRef.current = mapDef.tasks.map((tk) => ({ ...tk, completed: false }));
      sabotageRef.current = { active: 'none', timer: 0, cooldown: 10, fixPoints: [] };
      botBrainsRef.current = createInitialBotBrains(players, mapId);
      matchElapsedRef.current = 0;
      localKillsRef.current = 0;
      matchEndedRef.current = false;
      matchHighlightsRef.current = [];
      matchHeatMapRef.current = [];
      cursedArtifactClaimedRef.current = false;

      const imposter = players.find((p) => p.team === 'imposter') || players[4];
      setCinematicKillerSeat(imposter.seatIndex);
      setIntroPhase(1);
      setPaused(false);
      setLobbyWardrobeOpen(false);
      setLobbyMiniGameOpen(false);
      setCamerasOpen(false);
      setVitalsOpen(false);
      setGameOver(null);
      setMeeting(null);
      setActiveTask(null);
      setPhase('intro_cinematic');
    },
    [meta.clan?.tag],
  );

  const handleStartSingleplayer = useCallback(
    (config: MatchConfig) => {
      botDifficultyRef.current = config.botDifficulty;
      const gMode: GameMode = config.gameMode || 'classic';
      setActiveGameMode(gMode);
      activeGameModeRef.current = gMode;
      setActiveWeather(config.weatherMode || 'clear');
      setActiveTimeOfDay(config.timeOfDay || 'day');
      activeAnonymousVotesRef.current = Boolean(config.anonymousVotes);
      lastMatchConfigRef.current = config;
      activeSeedCodeRef.current = config.seedCode || generateSeedCode();
      const total = Math.max(gMode === 'duel' ? 2 : 6, Math.min(10, gMode === 'duel' ? 2 : config.totalPlayers));
      const ids = ['local_0'];
      for (let i = 1; i < total; i++) ids.push(`bot_${i}`);
      const effImpCount =
        gMode === 'hide_and_seek' || gMode === 'infection' || gMode === 'duel' || gMode === 'tag'
          ? 1
          : gMode === 'chaos'
            ? Math.min(3, config.imposterCount + 1)
            : config.imposterCount;
      const roleMap = assignRoles(
        ids,
        effImpCount,
        undefined,
        config.rolePreference || 'random',
        config.specificRolePreference || 'random',
      );

      const usedColors = new Set<string>([profile.skinColor.toLowerCase()]);
      const botPalette = PLAYER_PALETTE.filter(
        (c) => c.hex.toLowerCase() !== profile.skinColor.toLowerCase(),
      );
      const localSkinInfo = SKIN_COLOR_OPTIONS.find(
        (c) => c.hex.toLowerCase() === profile.skinColor.toLowerCase(),
      );

      const assignments = ids.map((id, idx) => {
        const isLocal = id === 'local_0';
        const customBot = !isLocal ? customBotsRef.current[(idx - 1) % Math.max(1, customBotsRef.current.length)] : undefined;
        const pal = isLocal
          ? {
              hex: profile.skinColor,
              name: localSkinInfo?.nameEn || 'Custom',
            }
          : customBot?.color
            ? { hex: customBot.color, name: customBot.name }
            : botPalette[(idx - 1) % botPalette.length] || PLAYER_PALETTE[idx % PLAYER_PALETTE.length];
        if (!isLocal) usedColors.add(pal.hex.toLowerCase());
        const r = roleMap[id];
        return {
          id,
          name: isLocal
            ? settings.playerName || 'Captain'
            : customBot?.name || BOT_NAMES[idx % BOT_NAMES.length],
          color: pal.hex,
          colorName: pal.name,
          hatId: isLocal ? profile.hatId : BOT_HATS[idx % BOT_HATS.length],
          visorId: isLocal ? profile.visorId : BOT_VISORS[idx % BOT_VISORS.length],
          petId: isLocal ? profile.petId : 'none',
          isBot: !isLocal,
          role: r.role,
          team: r.team,
          seatIndex: idx,
        };
      });

      bootMatchFromAssignments(assignments, false, config.mapId || selectedMapId);
    },
    [settings.playerName, profile, selectedMapId, bootMatchFromAssignments],
  );

  const handleCreateRoom = useCallback(
    async (mode: 'lan' | 'online') => {
      const tr = TRANSLATIONS[settings.language];
      if (mode === 'online') {
        // Strict Offline Guard: NEVER create a fake room on localhost:3000 when internet is off!
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          setIsOnlineNet(false);
          setGlobalCloudReady(false);
          setLobbyError(tr.offlineOnlineError);
          return;
        }
        try {
          setLobbyError(null);
          setGlobalConnecting(true);
          if (wsRef.current) {
            wsRef.current.close();
            wsRef.current = null;
          }
          activeTransportRef.current = 'online';
          setActiveTransport('online');
          await globalOnlineClient.createOnlineRoom(
            {
              name: settings.playerName || 'Sailor',
              color: profile.skinColor,
              hatId: profile.hatId,
              visorId: profile.visorId,
              petId: profile.petId,
            },
            selectedMapId,
          );
          setGlobalCloudReady(true);
        } catch {
          setGlobalCloudReady(false);
          setLobbyError(tr.offlineOnlineError);
        } finally {
          setGlobalConnecting(false);
        }
        return;
      }

      // LAN / Hotspot mode (when hosting on mobile APK, always start local mobile host server & refresh hotspot IPs)
      try {
        setLobbyError(null);
        globalOnlineClient.leaveOnlineRoom();
        activeTransportRef.current = 'lan';
        setActiveTransport('lan');
        let targetBase: string | undefined;
        if (isMobileNativeHostAvailable()) {
          const started = await startMobileLanHost(3000);
          if (started) {
            targetBase = started.baseUrl;
            setServerBaseUrl(started.baseUrl);
            setLanIps(started.lanIps);
          }
        }
        await ensureWebSocket(targetBase);
        safeSendWs({
          type: 'room:create',
          name: settings.playerName || 'Sailor',
          color: profile.skinColor,
          hatId: profile.hatId,
          visorId: profile.visorId,
          petId: profile.petId,
          mode: 'lan',
          mapId: selectedMapId,
        });
      } catch {
        setLobbyError('Could not start LAN / Hotspot server.');
      }
    },
    [
      ensureWebSocket,
      safeSendWs,
      settings.language,
      settings.playerName,
      profile.skinColor,
      profile.hatId,
      profile.visorId,
      profile.petId,
      selectedMapId,
    ],
  );

  const handleJoinRoom = useCallback(
    async (code: string, targetMode: 'lan' | 'online' = 'online', overrideHostUrl?: string) => {
      const tr = TRANSLATIONS[settings.language];
      if (targetMode === 'online') {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          setIsOnlineNet(false);
          setGlobalCloudReady(false);
          setLobbyError(tr.offlineOnlineError);
          return;
        }
        try {
          setLobbyError(null);
          setGlobalConnecting(true);
          if (wsRef.current) {
            wsRef.current.close();
            wsRef.current = null;
          }
          activeTransportRef.current = 'online';
          setActiveTransport('online');
          await globalOnlineClient.joinOnlineRoom(code, {
            name: settings.playerName || 'Sailor',
            color: profile.skinColor,
            hatId: profile.hatId,
            visorId: profile.visorId,
            petId: profile.petId,
          });
          setGlobalCloudReady(true);
        } catch {
          setGlobalCloudReady(false);
          setLobbyError(tr.offlineOnlineError);
        } finally {
          setGlobalConnecting(false);
        }
        return;
      }

      // LAN / Hotspot join (auto-discovers Mobile Hotspot hosts if URL isn't entered manually)
      try {
        setLobbyError(null);
        globalOnlineClient.leaveOnlineRoom();
        activeTransportRef.current = 'lan';
        setActiveTransport('lan');
        const cleanCode = code.trim().toUpperCase();

        let connectUrl = overrideHostUrl?.trim() || '';
        if (!connectUrl) {
          const matchedPublic = publicRooms.find(
            (r) => r.code.toUpperCase() === cleanCode && r.hostUrl,
          );
          if (matchedPublic?.hostUrl) {
            connectUrl = matchedPublic.hostUrl;
          } else if (serverBaseUrl.trim() && !/^http:\/\/127\.0\.0\.1:3000\/?$/i.test(serverBaseUrl.trim())) {
            connectUrl = serverBaseUrl.trim();
          } else {
            const hosts = await scanHotspotHosts();
            const matchByRoom = hosts.find((h) =>
              h.rooms?.some((r) => r.code.toUpperCase() === cleanCode),
            );
            if (matchByRoom) {
              connectUrl = matchByRoom.url;
            }
          }
        }

        if (connectUrl) {
          setServerBaseUrl(connectUrl);
          await ensureWebSocket(connectUrl);
        } else if (isMobileNativeHostAvailable()) {
          setLobbyError(
            settings.language === 'ur'
              ? 'Host ka Hotspot Wi-Fi connect karein aur Scan Hotspot dabayein (ya IP:3000 likhein).'
              : 'Connect to the Host Hotspot Wi-Fi and tap Scan Hotspot (or enter IP:3000).',
          );
          return;
        } else {
          await ensureWebSocket();
        }

        safeSendWs({
          type: 'room:join',
          code: cleanCode,
          name: settings.playerName || 'Sailor',
          color: profile.skinColor,
          hatId: profile.hatId,
          visorId: profile.visorId,
          petId: profile.petId,
        });
      } catch {
        setLobbyError(
          settings.language === 'ur'
            ? 'Hotspot/LAN host se connect nahi ho saka. Wi-Fi aur IP:3000 check karein.'
            : 'Could not connect to Hotspot/LAN host. Check Wi-Fi and IP:3000.',
        );
      }
    },
    [
      ensureWebSocket,
      publicRooms,
      safeSendWs,
      scanHotspotHosts,
      serverBaseUrl,
      settings.language,
      settings.playerName,
      profile.skinColor,
      profile.hatId,
      profile.visorId,
      profile.petId,
    ],
  );

  const handleLeaveRoom = useCallback(() => {
    voiceChat.leaveAll();
    setSpeakingIds([]);
    if (activeTransportRef.current === 'online') {
      globalOnlineClient.leaveOnlineRoom();
    } else {
      safeSendWs({ type: 'room:leave' });
    }
    if (/^http:\/\/127\.0\.0\.1:3000\/?$/i.test(serverBaseUrl.trim())) {
      setServerBaseUrl('');
    }
    lobbyRemotePosRef.current.clear();
    saveReconnectRoom(null);
    setReconnectRoom(null);
    setLobbyWardrobeOpen(false);
    setLobbyMiniGameOpen(false);
    setLobbyCode(null);
    setLobbyPlayers([]);
    setLobbyImposterIds([]);
    setPhase('multiplayer_hub');
    void fetchRoomsAndLan('');
  }, [fetchRoomsAndLan, safeSendWs, serverBaseUrl]);

  const handleReconnectRoom = useCallback(() => {
    if (!reconnectRoom) return;
    void handleJoinRoom(reconnectRoom.code, reconnectRoom.mode, reconnectRoom.hostUrl);
  }, [handleJoinRoom, reconnectRoom]);

  const handleToggleNoBots = useCallback(
    (nextNoBots: boolean) => {
      setLobbyNoBots(nextNoBots);
      setLobbyError(null);
      if (nextNoBots && lobbyPlayers.length < 7) {
        setLobbyImposterIds((prev) => prev.slice(0, 1));
      }
      safeSendWs({ type: 'room:settings', noBots: nextNoBots });
    },
    [lobbyPlayers.length, safeSendWs],
  );

  const handleToggleImposterPick = useCallback(
    (playerId: string) => {
      if (playerId === '__random__') {
        setLobbyImposterIds([]);
        return;
      }
      const maxImp = lobbyNoBots ? (lobbyPlayers.length >= 7 ? 2 : 1) : 2;
      setLobbyImposterIds((prev) => {
        if (prev.includes(playerId)) {
          return prev.filter((id) => id !== playerId);
        }
        if (maxImp <= 1) {
          return [playerId];
        }
        if (prev.length >= maxImp) {
          return [...prev.slice(prev.length - maxImp + 1), playerId];
        }
        return [...prev, playerId];
      });
    },
    [lobbyNoBots, lobbyPlayers.length],
  );

  const handleLaunchMultiplayer = useCallback(() => {
    const tr = TRANSLATIONS[settings.language];
    if (lobbyNoBots && lobbyPlayers.length < 3) {
      setLobbyError(tr.need3PlayersWarn);
      return;
    }

    const humanIds = lobbyPlayers.map((p) => p.id);
    const allIds = [...humanIds];
    if (!lobbyNoBots) {
      const totalNeeded = 10;
      for (let i = humanIds.length; i < totalNeeded; i++) {
        allIds.push(`bot_${i}`);
      }
    }
    const validForced = lobbyImposterIds.filter((id) => allIds.includes(id));
    const impCount =
      validForced.length > 0 ? validForced.length : lobbyNoBots ? (allIds.length >= 7 ? 2 : 1) : 2;
    const roleMap = assignRoles(allIds, impCount, undefined, 'random', 'random', validForced);
    const assignments = allIds.map((id, idx) => {
      const lp = lobbyPlayers.find((p) => p.id === id);
      const pal = PLAYER_PALETTE[idx % PLAYER_PALETTE.length];
      const r = roleMap[id];
      return {
        id,
        name: lp ? lp.name : BOT_NAMES[idx % BOT_NAMES.length],
        color: lp ? lp.color : pal.hex,
        colorName: pal.name,
        hatId: lp ? (lp.hatId || 'none') : BOT_HATS[idx % BOT_HATS.length],
        visorId: lp ? (lp.visorId || 'standard') : BOT_VISORS[idx % BOT_VISORS.length],
        petId: lp ? (lp.petId || 'none') : 'none',
        isBot: !lp,
        role: r.role,
        team: r.team,
        seatIndex: idx,
      };
    });

    safeSendWs({
      type: 'match:start',
      assignments,
      mapId: selectedMapId,
      seed: Date.now(),
    });
  }, [lobbyImposterIds, lobbyNoBots, lobbyPlayers, selectedMapId, settings.language, safeSendWs]);

  // Transition from Intro Cinematic -> Role Reveal -> Playing
  const handleIntroComplete = useCallback(() => {
    setPhase('role_reveal');
    window.setTimeout(() => {
      setPhase((curr) => (curr === 'role_reveal' ? 'playing' : curr));
    }, 3400);
  }, []);

  const finalizeGameOver = useCallback(
    (summary: Omit<GameOverSummary, 'xpReward'>) => {
      if (matchEndedRef.current) return;
      matchEndedRef.current = true;
      const local = playersRef.current.find((p) => p.id === localPlayerId);
      const won =
        (summary.winner === 'jester'
          ? Boolean(local && local.role === 'jester')
          : Boolean(local && local.team === summary.winner)) ||
        Boolean(local && local.role === 'survivor' && local.alive);
      const { updatedProfile, reward } = awardMatchXp(profileRef.current, {
        won,
        aliveAtEnd: Boolean(local?.alive),
        tasksCompleted: local?.tasksCompleted || 0,
        killsEarned: localKillsRef.current,
        isMultiplayer: isMultiplayerRef.current,
        cursedArtifactBonus: cursedArtifactClaimedRef.current,
        isRanked: activeGameModeRef.current === 'ranked',
      });
      const doubleXp = isDoubleXpWeekend();
      const bonusXp = doubleXp ? reward.totalEarned : 0;
      const finalProfile: PlayerProfile = doubleXp
        ? { ...updatedProfile, xp: updatedProfile.xp + bonusXp }
        : updatedProfile;
      setProfile(finalProfile);
      savePlayerProfile(finalProfile);
      setMeta((prev) =>
        advanceQuestsAfterMatch(prev, {
          won,
          tasksCompleted: local?.tasksCompleted || 0,
          killsEarned: localKillsRef.current,
        }),
      );
      pushHighlight('win', summary.reasonEn, summary.reasonUr, '#34d399');

      // v1.4.5 Save replay, recent players & campaign chapter progress
      const replayRecord: MatchReplayRecord = {
        id: `rep_${Date.now()}`,
        createdAt: Date.now(),
        mapId: activeMapIdRef.current,
        gameMode: activeGameModeRef.current,
        winner: summary.winner,
        seedCode: activeSeedCodeRef.current,
        heatMap: [...matchHeatMapRef.current],
        playersCount: summary.players.length,
        highlightsCount: matchHighlightsRef.current.length,
      };
      setReplays(saveReplay(replayRecord));

      const clearedChapter = activeCampaignChapterRef.current;
      activeCampaignChapterRef.current = null;
      setSocial((prev) => {
        const recentToAdd = summary.players
          .filter((p) => !p.isLocal && !p.isBot)
          .slice(0, 6)
          .map((p) => ({
            id: p.id,
            name: p.name,
            tag: `${p.name.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5) || 'CREW'}#${1000 + Math.abs(p.name.length * 137) % 8999}`,
            color: p.color,
            playedAt: Date.now(),
          }));
        const nextRecent = [
          ...recentToAdd,
          ...prev.recentPlayers.filter((rp) => !recentToAdd.some((a) => a.name === rp.name)),
        ].slice(0, 24);
        const nextCleared =
          won && clearedChapter && !prev.campaignCleared.includes(clearedChapter)
            ? [...prev.campaignCleared, clearedChapter]
            : prev.campaignCleared;
        const nextFeed = [
          {
            id: `act_${Date.now()}`,
            textEn: won
              ? `Won a ${activeGameModeRef.current} match on ${getMapDefinition(activeMapIdRef.current).nameEn}!`
              : `Played a ${activeGameModeRef.current} match on ${getMapDefinition(activeMapIdRef.current).nameEn}.`,
            textUr: won
              ? `${getMapDefinition(activeMapIdRef.current).nameUr} par match jeet liya!`
              : `${getMapDefinition(activeMapIdRef.current).nameUr} par match khela.`,
            createdAt: Date.now(),
          },
          ...prev.activityFeed,
        ].slice(0, 30);
        const next: SocialExpansionState = {
          ...prev,
          recentPlayers: nextRecent,
          campaignCleared: nextCleared,
          activityFeed: nextFeed,
        };
        saveSocialState(next);
        return next;
      });

      if (auth.currentUser) {
        void saveCloudProfileUpdate({
          uid: auth.currentUser.uid,
          displayName: settingsRef.current.playerName,
          photoUrl: auth.currentUser.photoURL,
          profile: finalProfile,
        }).catch(() => {});
      }
      setGameOver({
        ...summary,
        xpReward: doubleXp
          ? {
              ...reward,
              totalEarned: reward.totalEarned + bonusXp,
              newXp: finalProfile.xp,
              breakdown: [
                ...reward.breakdown,
                { labelEn: 'Weekend 2x XP', labelUr: 'Weekend 2x XP', amount: bonusXp },
              ],
            }
          : reward,
        highlights: [...matchHighlightsRef.current],
        heatMap: [...matchHeatMapRef.current],
        seedCode: activeSeedCodeRef.current,
        mapId: activeMapIdRef.current,
        gameMode: activeGameModeRef.current,
      });
      setPhase('gameover');
    },
    [localPlayerId, pushHighlight],
  );

  const checkVictory = useCallback(() => {
    const players = playersRef.current;
    const aliveCrew = players.filter((p) => p.alive && p.team === 'crewmate').length;
    const aliveImp = players.filter((p) => p.alive && p.team === 'imposter').length;
    const mapNameEn = getMapDefinition(activeMapIdRef.current).nameEn;

    // Check task-completion victory (both total ship tasks & all crewmates' assigned tasks!)
    const allTasks = tasksRef.current;
    const requiredTasks = allTasks.filter((tk) => !tk.isCursedArtifact);
    const completedIds = new Set(allTasks.filter((tk) => tk.completed).map((tk) => tk.id));
    const allRequiredDone = requiredTasks.length > 0 && requiredTasks.every((tk) => tk.completed);
    const crewPlayers = players.filter((p) => p.team === 'crewmate' && p.role !== 'jester');
    const allCrewAssignedDone =
      crewPlayers.length > 0 &&
      requiredTasks.length > 0 &&
      crewPlayers.every((p) => {
        const assigned = (p.assignedTaskIds || []).filter((id) =>
          requiredTasks.some((rt) => rt.id === id),
        );
        return assigned.length > 0 && assigned.every((id) => completedIds.has(id));
      });

    if (aliveImp === 0) {
      finalizeGameOver({
        winner: 'crewmate',
        reasonEn: 'All Imposters were voted out and eliminated!',
        reasonUr: 'Sare Imposters vote se pakre gaye aur jahaz se bahar kar diye gaye!',
        players: [...players],
      });
    } else if (allRequiredDone || allCrewAssignedDone) {
      finalizeGameOver({
        winner: 'crewmate',
        reasonEn: `All ship tasks completed! Crewmates saved the ${mapNameEn}!`,
        reasonUr: 'Sare ship tasks mukammal ho gaye! Crewmates ne jahaz bacha liya!',
        players: [...players],
      });
    } else if (aliveImp >= aliveCrew) {
      finalizeGameOver({
        winner: 'imposter',
        reasonEn: `Imposters now control the deck of the ${mapNameEn}.`,
        reasonUr: 'Imposters ne samandari jahaz par qabza kar liya hai!',
        players: [...players],
      });
    }
  }, [finalizeGameOver]);

  const applyKill = useCallback(
    (killerId: string, targetId: string, broadcast = true) => {
      const killer = playersRef.current.find((p) => p.id === killerId);
      const target = playersRef.current.find((p) => p.id === targetId);
      if (!killer || !target || !target.alive || target.shielded) return;

      // Infection mode: eliminated crewmates convert into infected imposters!
      if (activeGameModeRef.current === 'infection' && target.team === 'crewmate') {
        target.team = 'imposter';
        target.infected = true;
        target.role = 'assassin';
        target.killCooldown = 14;
        pushHighlight(
          'kill',
          `${killer.name} infected ${target.name}!`,
          `${killer.name} ne ${target.name} ko infect kar diya!`,
          '#a855f7',
        );
      } else {
        target.alive = false;
        const room = getRoomAt(target.x, target.z, activeMapIdRef.current);
        bodiesRef.current.push({
          id: `body_${target.id}_${Date.now()}`,
          playerId: target.id,
          playerName: target.name,
          color: target.color,
          x: target.x,
          z: target.z,
          diedAt: matchElapsedRef.current,
          killerColorHint: killer.colorName,
          roomId: (room?.id === 'corridor' ? 'saloon' : room?.id) || 'saloon',
          reported: false,
        });
        recordKillWitnesses(killer, target, playersRef.current, botBrainsRef.current, activeMapIdRef.current);
        pushHighlight(
          'kill',
          `${target.name} eliminated in ${room?.nameEn || 'Deck'}`,
          `${target.name} ${room?.nameUr || 'Deck'} mein maara gaya`,
          '#f43f5e',
        );
        matchHeatMapRef.current.push({
          roomId: room?.id || 'saloon',
          roomNameEn: room?.nameEn || 'Deck',
          kind: 'kill',
          timeSec: Math.round(matchElapsedRef.current),
        });
      }

      if (killerId === localPlayerId) {
        localKillsRef.current += 1;
        triggerKnifeSwingRef.current?.();
      }
      if (Math.hypot(target.x - (playersRef.current.find((p) => p.id === localPlayerId)?.x || 0), target.z - (playersRef.current.find((p) => p.id === localPlayerId)?.z || 0)) < 12) {
        soundEngine.playKnifeSting();
      }

      if (broadcast && isMultiplayerRef.current) {
        safeSendWs({ type: 'game:kill', killerId, targetId });
      }
      setHudTick((v) => v + 1);
      checkVictory();
    },
    [localPlayerId, checkVictory, safeSendWs, pushHighlight],
  );

  const applySabotage = useCallback((type: SabotageType, broadcast = true) => {
    if (type === 'none') return;
    if (broadcast && sabotageRef.current.active !== 'none') return;
    soundEngine.playAlarm();
    const mapDef = getMapDefinition(activeMapIdRef.current);
    const fixPoints = mapDef.sabotageFixPoints[type].map((fp) => ({ ...fp, fixed: false }));

    sabotageRef.current = {
      active: type,
      timer: type === 'engine' || type === 'hull' || type === 'kraken' ? 45 : 0,
      cooldown: 28,
      fixPoints,
    };
    pushHighlight(
      'sabotage',
      `${type.toUpperCase()} sabotage triggered!`,
      `${type.toUpperCase()} kharab kar diya gaya!`,
      '#f59e0b',
    );

    if (broadcast && isMultiplayerRef.current) {
      safeSendWs({ type: 'game:sabotage', sabotageType: type });
    }
    setSabotageMenuOpen(false);
    setHudTick((v) => v + 1);
  }, [safeSendWs, pushHighlight]);

  const applyFixSabotage = useCallback((fixId: string, broadcast = true) => {
    const sab = sabotageRef.current;
    const fp = sab.fixPoints.find((f) => f.id === fixId);
    if (fp) fp.fixed = true;
    if (sab.fixPoints.every((f) => f.fixed)) {
      sab.active = 'none';
      sab.timer = 0;
      soundEngine.playTaskComplete();
    }
    if (broadcast && isMultiplayerRef.current) {
      safeSendWs({ type: 'game:sabotage', sabotageType: sab.active, fixId });
    }
    setHudTick((v) => v + 1);
  }, [safeSendWs]);

  const startMeeting = useCallback(
    (callerId: string, reason: 'emergency' | 'body', bodyId?: string, broadcast = true) => {
      const caller = playersRef.current.find((p) => p.id === callerId);
      if (!caller) return;

      let victimName: string | undefined;
      let victimColor: string | undefined;
      if (bodyId) {
        const body = bodiesRef.current.find((b) => b.id === bodyId);
        if (body) {
          body.reported = true;
          victimName = body.playerName;
          victimColor = body.color;
        }
      }

      // Reset players back to Saloon / Hub perimeter
      const mapDef = getMapDefinition(activeMapIdRef.current);
      playersRef.current.forEach((p, idx) => {
        const sp = mapDef.saloonSpawns[idx % mapDef.saloonSpawns.length];
        p.x = sp.x;
        p.z = sp.z;
        p.yaw = sp.yaw;
        p.inVent = false;
        p.shielded = false;
        p.disguisedAsId = null;
      });

      soundEngine.playShipBell();
      setActiveTask(null);
      setSabotageMenuOpen(false);
      setDisguiseMenuOpen(false);
      setShieldMenuOpen(false);

      meetingCluesRef.current = [];
      spokenBotsInMeetingRef.current = new Set();
      clearStaleBotEvidence(playersRef.current, botBrainsRef.current);

      setMeeting({
        callerId,
        callerName: caller.name,
        reason,
        victimName,
        victimColor,
        timeRemaining: Math.max(4, customRulesRef.current.discussTime || 8),
        votes: {},
        phase: 'discuss',
        anonymousVotes: activeAnonymousVotesRef.current,
        confirmEjects: customRulesRef.current.confirmEjects,
        ejectionAnim: customRulesRef.current.ejectionAnim,
        mapPings: [],
      });
      matchHeatMapRef.current.push({
        roomId: getRoomAt(caller.x, caller.z, activeMapIdRef.current)?.id || 'saloon',
        roomNameEn: getRoomAt(caller.x, caller.z, activeMapIdRef.current)?.nameEn || 'Saloon',
        kind: 'report',
        timeSec: Math.round(matchElapsedRef.current),
      });
      pushHighlight(
        'report',
        reason === 'body' ? `${caller.name} reported ${victimName || 'a body'}` : `${caller.name} rang the Emergency Bell`,
        reason === 'body' ? `${caller.name} ne laash report ki` : `${caller.name} ne Emergency meeting bulayi`,
        '#38bdf8',
      );
      setMeetingChat([]);
      setPhase('meeting');

      if (broadcast && isMultiplayerRef.current) {
        safeSendWs({
          type: reason === 'body' ? 'game:report' : 'game:emergency',
          callerId,
          bodyId,
        });
      }
    },
    [safeSendWs, pushHighlight],
  );

  // Unified LAN + Global Online inbound event dispatcher
  useEffect(() => {
    const handler = (msg: Record<string, unknown>) => {
      const type = String(msg.type || '');
      if (type === 'welcome') {
        wsClientIdRef.current = String(msg.clientId || '');
      } else if (type === 'room:joined') {
        const joinedCode = String(msg.code);
        setLobbyError(null);
        setLobbyCode(joinedCode);
        wsClientIdRef.current = String(msg.clientId);
        setLobbyHostId(String(msg.hostId));
        setLobbyNoBots(Boolean(msg.noBots));
        setLobbyImposterIds([]);
        const list = (msg.players as LobbyPlayer[]) || [];
        setLobbyPlayers(list);
        voiceChat.syncPeers(
          list.map((p) => p.id),
          wsClientIdRef.current,
        );
        const info: ReconnectRoomInfo = {
          code: joinedCode,
          mode: activeTransportRef.current,
          hostUrl: activeTransportRef.current === 'lan' ? serverBaseUrl || undefined : undefined,
          savedAt: Date.now(),
        };
        saveReconnectRoom(info);
        setReconnectRoom(info);
        setLobbyChat([]);
        setPhase('lobby');
      } else if (type === 'room:settings') {
        setLobbyNoBots(Boolean(msg.noBots));
      } else if (type === 'room:players') {
        setLobbyHostId(String(msg.hostId));
        const list = (msg.players as LobbyPlayer[]) || [];
        setLobbyPlayers(list);
        setLobbyImposterIds((prev) => prev.filter((id) => list.some((p) => p.id === id)));
        voiceChat.syncPeers(
          list.map((p) => p.id),
          wsClientIdRef.current,
        );
      } else if (type === 'room:error') {
        setLobbyError(String(msg.message || 'Unable to join room.'));
      } else if (type === 'room:chat') {
        const chatMsg = msg.message as ChatMessage;
        setLobbyChat((prev) => [...prev.slice(-40), chatMsg]);
        setMeetingChat((prev) => [...prev.slice(-40), chatMsg]);
      } else if (type === 'rtc:offer' || type === 'rtc:answer' || type === 'rtc:ice') {
        void voiceChat.handleSignal(msg);
      } else if (type === 'rtc:mic_state') {
        const pid = String(msg.id || '');
        const enabled = Boolean(msg.micEnabled);
        setLobbyPlayers((prev) =>
          prev.map((lp) => (lp.id === pid ? { ...lp, micEnabled: enabled } : lp)),
        );
      } else if (type === 'rtc:speaking') {
        const pid = String(msg.id || '');
        const speaking = Boolean(msg.speaking);
        setSpeakingIds((prev) => {
          if (speaking) return prev.includes(pid) ? prev : [...prev, pid];
          return prev.filter((id) => id !== pid);
        });
      } else if (type === 'match:started') {
        const assignments = msg.assignments as Array<{
          id: string;
          name: string;
          color: string;
          colorName: string;
          hatId?: HatId;
          visorId?: VisorId;
          petId?: PetId;
          isBot: boolean;
          role: RoleId;
          team: 'crewmate' | 'imposter';
          seatIndex: number;
        }>;
        const mapId = (msg.mapId as MapId) || 'sovereign';
        bootMatchFromAssignments(assignments, true, mapId);
      } else if (type === 'player:moved') {
        const pid = String(msg.id);
        lobbyRemotePosRef.current.set(pid, {
          x: Number(msg.x || 0),
          z: Number(msg.z || 0),
          yaw: Number(msg.yaw || 0),
          speed: Number(msg.speed || 0),
        });
        const p = playersRef.current.find((pl) => pl.id === pid);
        if (p) {
          p.x = Number(msg.x || 0);
          p.y = Number(msg.y || 0);
          p.z = Number(msg.z || 0);
          p.yaw = Number(msg.yaw || 0);
          p.speed = Number(msg.speed || 0);
          p.disguisedAsId = typeof msg.disguisedAsId === 'string' ? msg.disguisedAsId : null;
        }
      } else if (type === 'game:kill') {
        const killerId = String(msg.killerId);
        const targetId = String(msg.targetId);
        applyKill(killerId, targetId, false);
      } else if (type === 'game:task') {
        const taskId = String(msg.taskId);
        const actorId = typeof msg.actorId === 'string' ? msg.actorId : undefined;
        const t = tasksRef.current.find((tk) => tk.id === taskId);
        if (t && !t.completed) {
          t.completed = true;
          if (actorId) {
            const actor = playersRef.current.find((p) => p.id === actorId);
            if (actor) actor.tasksCompleted += 1;
          }
        }
        setHudTick((v) => v + 1);
        checkVictory();
      } else if (type === 'game:sabotage') {
        const sabType = msg.sabotageType as SabotageType;
        const fixId = typeof msg.fixId === 'string' ? msg.fixId : undefined;
        if (fixId) {
          applyFixSabotage(fixId, false);
        } else {
          applySabotage(sabType, false);
        }
      } else if (type === 'game:shield') {
        const targetId = String(msg.targetId);
        const tp = playersRef.current.find((p) => p.id === targetId);
        if (tp) tp.shielded = true;
      } else if (type === 'game:cloak') {
        const targetId = String(msg.targetId);
        const tp = playersRef.current.find((p) => p.id === targetId);
        if (tp) tp.cloakedUntil = Date.now() + 9000;
      } else if (type === 'game:silence') {
        const targetId = String(msg.targetId);
        const tp = playersRef.current.find((p) => p.id === targetId);
        if (tp) tp.silencedForMeeting = true;
      } else if (type === 'game:report' || type === 'game:emergency') {
        const callerId = String(msg.callerId);
        const bodyId = typeof msg.bodyId === 'string' ? msg.bodyId : undefined;
        startMeeting(callerId, bodyId ? 'body' : 'emergency', bodyId, false);
      } else if (type === 'game:vote') {
        const voterId = String(msg.voterId);
        const targetId = String(msg.targetId) as string | 'skip';
        setMeeting((prev) =>
          prev ? { ...prev, votes: { ...prev.votes, [voterId]: targetId } } : prev,
        );
      } else if (type === 'game:map_ping') {
        const ping = msg.ping as NonNullable<MeetingState['mapPings']>[number];
        if (ping) {
          setMeeting((prev) =>
            prev ? { ...prev, mapPings: [...(prev.mapPings || []).slice(-5), ping] } : prev,
          );
        }
      }
    };

    inboundHandlerRef.current = handler;
    globalOnlineClient.setEventHandler(handler);
    return () => {
      globalOnlineClient.setEventHandler(null);
    };
  }, [bootMatchFromAssignments, applyKill, checkVictory, applyFixSabotage, applySabotage, startMeeting]);

  // Meeting Countdown (Discuss -> Smart Consensus Voting -> Detailed Results -> Ejection)
  useEffect(() => {
    if (phase !== 'meeting' || !meeting) return;

    const pickNextBotSpeaker = (bots: PlayerState[]) => {
      const unspoken = bots.filter(
        (b) => !b.silencedForMeeting && !spokenBotsInMeetingRef.current.has(b.id),
      );
      if (unspoken.length === 0) return undefined;
      return (
        unspoken.find((b) => botBrainsRef.current.get(b.id)?.witnessedKillerId) ||
        unspoken.find((b) => b.role === 'detective' && botBrainsRef.current.get(b.id)?.detectiveSuspectId) ||
        unspoken.find((b) => b.id === meeting.callerId) ||
        unspoken[Math.floor(Math.random() * unspoken.length)]
      );
    };

    const emitBotStatement = (speaker: PlayerState, prev: MeetingState) => {
      spokenBotsInMeetingRef.current.add(speaker.id);
      const { text, clue } = generateBotMeetingStatement(
        speaker,
        playersRef.current,
        bodiesRef.current,
        settings.language,
        activeMapIdRef.current,
        botBrainsRef.current.get(speaker.id),
        prev.callerId,
        prev.reason,
      );
      meetingCluesRef.current.push(clue);
      setMeetingChat((c) => [
        ...c.slice(-40),
        {
          id: `botchat_${Date.now()}_${Math.random()}`,
          senderId: speaker.id,
          senderName: speaker.name,
          senderColor: speaker.color,
          text,
          timestamp: Date.now(),
        },
      ]);
    };

    const timer = window.setInterval(() => {
      setMeeting((prev) => {
        if (!prev) return null;
        const nextTime = prev.timeRemaining - 1;
        const bots = playersRef.current.filter((p) => p.isBot && p.alive);

        // PHASE 1: Short readable Discussion Phase (bots give real clues first!)
        if (prev.phase === 'discuss') {
          if (nextTime === 7 || nextTime === 5 || nextTime === 3) {
            const speaker = pickNextBotSpeaker(bots);
            if (speaker) emitBotStatement(speaker, prev);
          }
          if (nextTime <= 0) {
            return { ...prev, phase: 'voting', timeRemaining: Math.max(15, customRulesRef.current.votingTime || 30) };
          }
          return { ...prev, timeRemaining: nextTime };
        }

        // PHASE 2: Voting Phase (bots vote using real clue consensus — no random ejecting!)
        if (prev.phase === 'voting') {
          if (nextTime === 27) {
            const speaker = pickNextBotSpeaker(bots);
            if (speaker) emitBotStatement(speaker, prev);
          }

          const updatedVotes = { ...prev.votes };
          bots.forEach((b) => {
            if (!updatedVotes[b.id] && ((nextTime <= 25 && Math.random() < 0.3) || nextTime <= 3)) {
              updatedVotes[b.id] = chooseSmartBotVote(
                b,
                playersRef.current,
                botBrainsRef.current.get(b.id),
                meetingCluesRef.current,
                botDifficultyRef.current,
                prev.reason,
              );
            }
          });

          const allAliveVoted = playersRef.current
            .filter((p) => p.alive)
            .every((p) => Boolean(updatedVotes[p.id]));

          if (nextTime <= 0 || allAliveVoted) {
            // Tally votes (Captain counts 2x!)
            const tally: Record<string, number> = {};
            let skipVotes = 0;
            Object.entries(updatedVotes).forEach(([voterId, target]) => {
              const voter = playersRef.current.find((vp) => vp.id === voterId);
              const weight = voter?.role === 'captain' ? 2 : 1;
              if (target === 'skip') skipVotes += weight;
              else tally[target] = (tally[target] || 0) + weight;
            });

            let topId: string | null = null;
            let topScore = 0;
            let tie = false;
            Object.entries(tally).forEach(([id, score]) => {
              if (score > topScore) {
                topScore = score;
                topId = id;
                tie = false;
              } else if (score === topScore) {
                tie = true;
              }
            });

            let ejectedName: string | undefined;
            let ejectedColor: string | undefined;
            let ejectedWasImposter: boolean | undefined;
            let ejectedWasJester: boolean | undefined;
            let msgEn = 'No one was tossed overboard (Tie / Skipped).';
            let msgUr = 'Kisi ko jahaz se nahi phenka gaya (Vote barabar ya skip).';

            if (topId && !tie && topScore > skipVotes) {
              const victim = playersRef.current.find((p) => p.id === topId);
              if (victim) {
                victim.alive = false;
                ejectedName = victim.name;
                ejectedColor = victim.color;
                ejectedWasImposter = victim.team === 'imposter';
                ejectedWasJester = victim.role === 'jester';
                if (ejectedWasJester) {
                  msgEn = `${victim.name} was THE JESTER — Jester wins solo!`;
                  msgUr = `${victim.name} JESTER thay — Jester akelay jeet gaye!`;
                } else if (customRulesRef.current.confirmEjects === false) {
                  msgEn = `${victim.name} was tossed overboard. Role hidden.`;
                  msgUr = `${victim.name} ko samandar mein phenk diya gaya. Role chhupa hua hai.`;
                } else {
                  msgEn = `${victim.name} was tossed overboard — they ${
                    ejectedWasImposter ? 'WERE an Imposter!' : 'were NOT an Imposter.'
                  }`;
                  msgUr = `${victim.name} ko samandar mein phenk diya gaya — woh ${
                    ejectedWasImposter ? 'Imposter THAY!' : 'Imposter NAHI thay.'
                  }`;
                }
                pushHighlight('vote', msgEn, msgUr, ejectedWasJester ? '#e879f9' : '#f59e0b');
              }
            }

            return {
              ...prev,
              votes: updatedVotes,
              phase: 'results',
              timeRemaining: 7,
              ejectedName,
              ejectedColor,
              ejectedWasImposter,
              ejectedWasJester,
              resultMessageEn: msgEn,
              resultMessageUr: msgUr,
            };
          }

          return { ...prev, timeRemaining: nextTime, votes: updatedVotes };
        }

        // PHASE 3: Results (3.5s vote breakdown -> 3.5s ejection overlay -> check win)
        if (prev.phase === 'results' && nextTime <= 0) {
          window.setTimeout(() => {
            const jesterWon = prev.ejectedWasJester;
            const jesterWinnerName = prev.ejectedName;
            playersRef.current.forEach((p) => {
              p.silencedForMeeting = false;
            });
            clearStaleBotEvidence(playersRef.current, botBrainsRef.current);
            setMeeting(null);
            if (jesterWon) {
              finalizeGameOver({
                winner: 'jester',
                jesterWinnerName,
                reasonEn: `${jesterWinnerName || 'The Jester'} tricked the crew and won solo!`,
                reasonUr: `${jesterWinnerName || 'Jester'} ne sabko dhoka dekar akelay jeet hasil ki!`,
                players: [...playersRef.current],
              });
              return;
            }
            checkVictory();
            if (!matchEndedRef.current) {
              setPhase('playing');
            }
          }, 0);
          return prev;
        }

        return { ...prev, timeRemaining: nextTime };
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [phase, Boolean(meeting), settings.language, checkVictory, finalizeGameOver, pushHighlight]);

  // Per-frame Gameplay Step (Cooldowns, Bots, Sabotage Crisis, Multiplayer Sync)
  const lastSyncRef = useRef(0);
  const handleStepGameplay = useCallback(
    (dt: number) => {
      if (paused) return;
      matchElapsedRef.current += dt;

      const local = playersRef.current.find((p) => p.id === localPlayerId);
      if (local) {
        if (local.killCooldown > 0) local.killCooldown = Math.max(0, local.killCooldown - dt);
        if (local.abilityCooldown > 0) local.abilityCooldown = Math.max(0, local.abilityCooldown - dt);
      }

      // Sabotage timer
      const sab = sabotageRef.current;
      if (sab.cooldown > 0) sab.cooldown = Math.max(0, sab.cooldown - dt);
      if (sab.active === 'engine' || sab.active === 'hull' || sab.active === 'kraken') {
        sab.timer -= dt;
        if (sab.timer <= 0) {
          const mapNameEn = getMapDefinition(activeMapIdRef.current).nameEn;
          finalizeGameOver({
            winner: 'imposter',
            reasonEn:
              sab.active === 'kraken'
                ? `The Kraken dragged the ${mapNameEn} beneath the waves!`
                : `Critical vessel ${sab.active} sabotage overwhelmed the ${mapNameEn}!`,
            reasonUr:
              sab.active === 'kraken'
                ? 'Kraken ne jahaz ko samandar mein dabo diya — Imposters jeet gaye!'
                : `Jahaz ka ${sab.active} tabah ho gaya — Imposters jeet gaye!`,
            players: [...playersRef.current],
          });
          return;
        }
      }

      // Multiplayer position broadcast (15Hz) + Proximity 3D voice attenuation
      if (isMultiplayerRef.current && local && matchElapsedRef.current - lastSyncRef.current > 0.066) {
        lastSyncRef.current = matchElapsedRef.current;
        safeSendWs({
          type: 'player:move',
          x: local.x,
          y: local.y,
          z: local.z,
          yaw: local.yaw,
          speed: local.speed,
          disguisedAsId: local.disguisedAsId,
        });
        const peerPositions: Record<string, { x: number; z: number }> = {};
        for (const pl of playersRef.current) {
          if (pl.id !== local.id) peerPositions[pl.id] = { x: pl.x, z: pl.z };
        }
        voiceChat.updatePeerDistances(
          { x: local.x, z: local.z },
          peerPositions,
          Boolean(settingsRef.current.proximityVoice),
        );
      }

      // AI Bots Step (Host or Singleplayer runs bot brain with real BFS & sabotage repair)
      const isHostOrSp = !isMultiplayerRef.current || lobbyHostId === wsClientIdRef.current;
      const botEvents = stepBots(
        dt,
        playersRef.current,
        bodiesRef.current,
        tasksRef.current,
        botBrainsRef.current,
        botDifficultyRef.current,
        isHostOrSp,
        activeMapIdRef.current,
        sabotageRef.current,
        {
          moveSpeed: customRulesRef.current.moveSpeed,
          killCooldown: customRulesRef.current.killCooldown,
          killDistance:
            customRulesRef.current.killDistance === 'short'
              ? 1.9
              : customRulesRef.current.killDistance === 'long'
                ? 3.1
                : 2.35,
        },
      );

      for (const ev of botEvents) {
        if (ev.type === 'kill' && ev.targetId) {
          applyKill(ev.actorId, ev.targetId, true);
        } else if (ev.type === 'report' && ev.bodyId) {
          startMeeting(ev.actorId, 'body', ev.bodyId, true);
        } else if (ev.type === 'sabotage' && ev.sabotageType) {
          applySabotage(ev.sabotageType, true);
        } else if (ev.type === 'fix_sabotage' && ev.fixId) {
          applyFixSabotage(ev.fixId, true);
        } else if (ev.type === 'task') {
          const pending =
            (ev.taskId ? tasksRef.current.find((tk) => tk.id === ev.taskId && !tk.completed) : undefined) ||
            tasksRef.current.find((tk) => !tk.completed && !tk.isCursedArtifact);
          if (pending) {
            pending.completed = true;
            const actor = playersRef.current.find((p) => p.id === ev.actorId);
            if (actor) actor.tasksCompleted += 1;
            if (isMultiplayerRef.current) {
              safeSendWs({ type: 'game:task', taskId: pending.id, actorId: ev.actorId });
            }
            setHudTick((v) => v + 1);
            checkVictory();
          }
        }
      }

      // Periodic UI refresh (~5Hz) for cooldown counters & minimap dot
      if (Math.floor((matchElapsedRef.current - dt) * 5) !== Math.floor(matchElapsedRef.current * 5)) {
        setHudTick((v) => v + 1);
      }
    },
    [
      localPlayerId,
      lobbyHostId,
      paused,
      applyKill,
      startMeeting,
      applySabotage,
      applyFixSabotage,
      checkVictory,
      finalizeGameOver,
      safeSendWs,
    ],
  );

  // Keyboard & HUD Action Handler
  const handleActionKey = useCallback(
    (key: 'E' | 'F' | 'R' | 'Q' | 'V' | 'Tab') => {
      const local = playersRef.current.find((p) => p.id === localPlayerId);
      if (!local) return;

      // Ghosts can still complete crewmate tasks!
      if (!local.alive) {
        if (key === 'E' && nearPrompt?.kind === 'task' && local.team === 'crewmate') {
          if (document.pointerLockElement) document.exitPointerLock?.();
          const t = tasksRef.current.find((tk) => tk.id === nearPrompt.targetId);
          if (t && !t.completed) setActiveTask(t);
        }
        return;
      }

      if (key === 'E' && nearPrompt) {
        if (document.pointerLockElement) document.exitPointerLock?.();
        if (nearPrompt.kind === 'task') {
          const t = tasksRef.current.find((tk) => tk.id === nearPrompt.targetId);
          if (t && !t.completed) setActiveTask(t);
        } else if (nearPrompt.kind === 'bell') {
          startMeeting(local.id, 'emergency', undefined, true);
        } else if (nearPrompt.kind === 'fix') {
          applyFixSabotage(nearPrompt.targetId, true);
        }
      } else if (key === 'R') {
        const body = bodiesRef.current.find(
          (b) => !b.reported && Math.hypot(b.x - local.x, b.z - local.z) < 3.2,
        );
        if (body) {
          if (local.role === 'medic') {
            const age = Math.max(1, Math.round(matchElapsedRef.current - body.diedAt));
            setForensicToast(
              settings.language === 'ur'
                ? `Forensic Clue: ${age}s pehle qatl hua · Qatil ka rang ${body.killerColorHint} ke qareeb hai!`
                : `Medic Forensics: Died ${age}s ago · Trace of ${body.killerColorHint} pigment found!`,
            );
            window.setTimeout(() => setForensicToast(null), 5000);
          }
          startMeeting(local.id, 'body', body.id, true);
        }
      } else if (key === 'F' && local.team === 'imposter' && local.killCooldown <= 0) {
        const target = playersRef.current.find(
          (p) =>
            p.alive &&
            !p.shielded &&
            p.team === 'crewmate' &&
            Math.hypot(p.x - local.x, p.z - local.z) < 2.7,
        );
        if (target) {
          local.killCooldown = local.role === 'assassin' ? 12 : 18;
          applyKill(local.id, target.id, true);
        }
      } else if (key === 'V' && local.team === 'imposter') {
        const vents = getMapDefinition(activeMapIdRef.current).vents;
        const currentVent = vents.find((v) => Math.hypot(v.x - local.x, v.z - local.z) < 2.4);
        if (currentVent) {
          const nextId = currentVent.linksTo[0];
          const dest = vents.find((v) => v.id === nextId);
          if (dest) {
            soundEngine.playUiClick();
            local.x = dest.x;
            local.z = dest.z;
          }
        }
      } else if (key === 'Tab' && local.team === 'imposter') {
        if (document.pointerLockElement) document.exitPointerLock?.();
        setSabotageMenuOpen((v) => !v);
      } else if (key === 'Q' && local.abilityCooldown <= 0) {
        const def = ROLES[local.role];
        local.abilityCooldown = def.abilityCooldown;
        soundEngine.playUiClick();

        if (local.role === 'captain') {
          startMeeting(local.id, 'emergency', undefined, true);
        } else if (local.role === 'medic') {
          if (document.pointerLockElement) document.exitPointerLock?.();
          setShieldMenuOpen(true);
        } else if (local.role === 'engineer') {
          const sab = sabotageRef.current;
          if (sab.active !== 'none') {
            sab.fixPoints.forEach((fp) => (fp.fixed = true));
            sab.active = 'none';
            sab.timer = 0;
            soundEngine.playTaskComplete();
          } else {
            const nextTask = tasksRef.current.find((tk) => !tk.completed && !tk.isCursedArtifact);
            if (nextTask) {
              nextTask.completed = true;
              local.tasksCompleted += 1;
              if (isMultiplayerRef.current) {
                safeSendWs({ type: 'game:task', taskId: nextTask.id, actorId: local.id });
              }
              soundEngine.playTaskComplete();
              setHudTick((v) => v + 1);
              checkVictory();
            }
          }
        } else if (local.role === 'navigator') {
          setSonarActiveUntil(performance.now() / 1000 + 8);
        } else if (local.role === 'sheriff') {
          const target = playersRef.current.find(
            (p) => p.alive && p.id !== local.id && Math.hypot(p.x - local.x, p.z - local.z) < 4.5,
          );
          if (target) {
            if (target.team === 'imposter') {
              applyKill(local.id, target.id, true);
              setForensicToast(
                settings.language === 'ur'
                  ? `Sheriff Shot! ${target.name} IMPOSTER tha!`
                  : `Justice Shot! ${target.name} was an IMPOSTER!`,
              );
            } else {
              applyKill(target.id, local.id, true);
              setForensicToast(
                settings.language === 'ur'
                  ? `Ghalat nishana! ${target.name} masoom tha!`
                  : `Misfire! ${target.name} was innocent — Sheriff fell!`,
              );
            }
            window.setTimeout(() => setForensicToast(null), 4000);
          } else {
            local.abilityCooldown = 2;
            setForensicToast('No suspect within Sheriff range (4.5m).');
            window.setTimeout(() => setForensicToast(null), 2000);
          }
        } else if (local.role === 'detective') {
          const closestBody = bodiesRef.current.find(
            (b) => Math.hypot(b.x - local.x, b.z - local.z) < 6,
          );
          const closest = playersRef.current.find(
            (p) => p.alive && p.id !== local.id && Math.hypot(p.x - local.x, p.z - local.z) < 6,
          );
          if (closestBody) {
            setForensicToast(
              settings.language === 'ur'
                ? `Detective Scan: Qatil ka rang ${closestBody.killerColorHint} hai!`
                : `Detective Scan: Killer pigment matches ${closestBody.killerColorHint}!`,
            );
          } else if (closest) {
            setForensicToast(
              settings.language === 'ur'
                ? `Detective Scan: ${closest.name} ${closest.team === 'imposter' ? 'MUSHTABA (SUS) hai!' : 'saaf lag raha hai.'}`
                : `Detective Scan: ${closest.name} reads ${closest.team === 'imposter' ? 'HIGH SUSPICION!' : 'Clear.'}`,
            );
          } else {
            setForensicToast('Move closer to a player or body to scan.');
          }
          window.setTimeout(() => setForensicToast(null), 4200);
        } else if (local.role === 'watchman') {
          if (document.pointerLockElement) document.exitPointerLock?.();
          setCamerasOpen(true);
        } else if (local.role === 'oracle') {
          const nearImps = playersRef.current.filter(
            (p) => p.alive && p.team === 'imposter' && Math.hypot(p.x - local.x, p.z - local.z) < 22,
          ).length;
          setForensicToast(
            settings.language === 'ur'
              ? nearImps > 0
                ? `Oracle Sense: 22m ke andar ${nearImps} Imposter chhupa hai!`
                : 'Oracle Sense: Qareeb koi Imposter mehsoos nahi ho raha (Safe).'
              : nearImps > 0
                ? `Oracle Sense: ${nearImps} Imposter${nearImps > 1 ? 's' : ''} lurking within 22m!`
                : 'Oracle Sense: Area clear — no Imposters within 22m.',
          );
          window.setTimeout(() => setForensicToast(null), 4200);
        } else if (local.role === 'quartermaster') {
          local.speedBoostUntil = Date.now() + 6000;
          if (document.pointerLockElement) document.exitPointerLock?.();
          setVitalsOpen(true);
          setForensicToast(
            settings.language === 'ur'
              ? 'Quartermaster Surge: Tez raftaar (6s) + Vitals khul gaya!'
              : 'Quartermaster Surge: Swift Boost active (6s) & Vitals opened!',
          );
          window.setTimeout(() => setForensicToast(null), 3200);
        } else if (local.role === 'warden') {
          local.shielded = true;
          if (isMultiplayerRef.current) {
            safeSendWs({ type: 'game:shield', targetId: local.id });
          }
          window.setTimeout(() => {
            local.shielded = false;
            setHudTick((v) => v + 1);
          }, 14000);
          setForensicToast(
            settings.language === 'ur'
              ? 'Iron Shield aktiv (14s) — ab aap par hamla nahi ho sakta!'
              : 'Iron Armor Shield active for 14s!',
          );
          window.setTimeout(() => setForensicToast(null), 3400);
        } else if (local.role === 'alchemist') {
          setSonarActiveUntil(performance.now() / 1000 + 6);
          const near = playersRef.current
            .filter((p) => p.alive && p.id !== local.id && Math.hypot(p.x - local.x, p.z - local.z) < 24)
            .sort((a, b) => Math.hypot(a.x - local.x, a.z - local.z) - Math.hypot(b.x - local.x, b.z - local.z))
            .slice(0, 2)
            .map((p) => `${p.name} (${getRoomAt(p.x, p.z, activeMapIdRef.current)?.nameEn || 'Deck'})`);
          setForensicToast(
            near.length > 0
              ? `Elixir Trail: ${near.join(' · ')}`
              : 'Alchemist Elixir: No nearby signatures detected.',
          );
          window.setTimeout(() => setForensicToast(null), 4200);
        } else if (local.role === 'survivor') {
          local.shielded = true;
          if (isMultiplayerRef.current) {
            safeSendWs({ type: 'game:shield', targetId: local.id });
          }
          window.setTimeout(() => {
            local.shielded = false;
            setHudTick((v) => v + 1);
          }, 12000);
          setForensicToast(
            settings.language === 'ur'
              ? 'Defensive Flare: 12s ke liye hifazati shield aktiv!'
              : 'Defensive Flare: Smoke shield active for 12s!',
          );
          window.setTimeout(() => setForensicToast(null), 3200);
        } else if (local.role === 'jester') {
          setForensicToast(
            settings.language === 'ur'
              ? 'Jester Taunt: Crew ko shaq dilayein aur vote out hon!'
              : 'Jester Taunt: Act suspicious so the crew votes YOU out!',
          );
          window.setTimeout(() => setForensicToast(null), 3000);
        } else if (local.role === 'assassin') {
          local.killCooldown = Math.max(0, local.killCooldown - 6);
        } else if (local.role === 'saboteur') {
          if (document.pointerLockElement) document.exitPointerLock?.();
          setSabotageMenuOpen(true);
        } else if (local.role === 'deceiver') {
          if (document.pointerLockElement) document.exitPointerLock?.();
          setDisguiseMenuOpen(true);
        } else if (local.role === 'phantom') {
          local.cloakedUntil = Date.now() + 9000;
          if (isMultiplayerRef.current) {
            safeSendWs({ type: 'game:cloak', targetId: local.id });
          }
          window.setTimeout(() => setHudTick((v) => v + 1), 9100);
          setForensicToast(
            settings.language === 'ur'
              ? 'Shadow Cloak ON: Aap 9s ke liye ghaib ho gaye!'
              : 'Shadow Cloak ON: Invisible to Crewmates for 9s!',
          );
          window.setTimeout(() => setForensicToast(null), 3200);
        } else if (local.role === 'silencer') {
          const target = playersRef.current.find(
            (p) => p.alive && p.id !== local.id && p.team !== 'imposter' && Math.hypot(p.x - local.x, p.z - local.z) < 6.0,
          );
          if (target) {
            target.silencedForMeeting = true;
            if (isMultiplayerRef.current) {
              safeSendWs({ type: 'game:silence', targetId: target.id });
            }
            setForensicToast(
              settings.language === 'ur'
                ? `${target.name} ko agli meeting ke liye KHAMOSH kar diya!`
                : `Silenced ${target.name} for the entire next meeting!`,
            );
            window.setTimeout(() => setForensicToast(null), 3600);
          } else {
            local.abilityCooldown = 2;
            setForensicToast(
              settings.language === 'ur'
                ? 'Kisi crewmate ke 6m qareeb ja kar khamosh karein.'
                : 'Move within 6m of a crewmate to silence them.',
            );
            window.setTimeout(() => setForensicToast(null), 2200);
          }
        }
        setHudTick((v) => v + 1);
      }
    },
    [localPlayerId, nearPrompt, settings.language, startMeeting, applyFixSabotage, applyKill, checkVictory, safeSendWs],
  );

  // Determine 3D Viewport Mode
  const viewportMode: ViewportMode =
    phase === 'lobby'
      ? 'lobby_room'
      : phase === 'intro_cinematic'
        ? 'intro_cinematic'
        : phase === 'playing'
          ? paused
            ? 'frozen'
            : 'playing'
          : phase === 'meeting' || phase === 'role_reveal' || phase === 'gameover'
            ? 'frozen'
            : 'menu_preview';

  const localPlayer = playersRef.current.find((p) => p.id === localPlayerId);
  void hudTick; // keeps HUD reactive on cooldowns/tasks

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#05080f]">
      {/* Dedicated Three.js WebGL Mount */}
      <ShipViewport
        mode={viewportMode}
        mapId={selectedMapId}
        weatherMode={activeWeather}
        timeOfDay={activeTimeOfDay}
        lobbyTheme={lobbyTheme}
        settings={settings}
        playersRef={playersRef}
        bodiesRef={bodiesRef}
        tasksRef={tasksRef}
        sabotageRef={sabotageRef}
        localPlayerId={localPlayerId}
        sonarActiveUntil={sonarActiveUntil}
        cinematicKillerSeatIndex={cinematicKillerSeat}
        onIntroPhaseChange={setIntroPhase}
        onIntroComplete={handleIntroComplete}
        onStepGameplay={handleStepGameplay}
        onNearbyChange={(prompt, en, ur) => {
          setNearPrompt(prompt);
          setRoomNames({ en, ur });
        }}
        onActionKey={handleActionKey}
        onPauseToggle={() => {
          setPaused((prev) => {
            const next = !prev;
            if (next && document.pointerLockElement) document.exitPointerLock?.();
            return next;
          });
        }}
        onOpenLobbyWardrobe={() => setLobbyWardrobeOpen(true)}
        onOpenLobbyMiniGame={() => setLobbyMiniGameOpen(true)}
        onLobbyBellRing={() => {
          soundEngine.playShipBell();
          setForensicToast('🔔 Ding! Cabin Bell rung!');
          window.setTimeout(() => setForensicToast(null), 1600);
        }}
        onCycleJukebox={handleCycleJukebox}
        onPointerLockChange={setPointerLocked}
        triggerKnifeSwingRef={triggerKnifeSwingRef}
        toggleFlashlightRef={toggleFlashlightRef}
        mobileMoveRef={mobileMoveRef}
        activeTaskType={phase === 'playing' && activeTask ? activeTask.type : null}
        lobbyPlayersRef={lobbyPlayersRef}
        lobbyRemotePosRef={lobbyRemotePosRef}
        onLobbyLocalMove={(x, z, yaw, speed) => {
          if (phase === 'lobby' && lobbyCode) {
            safeSendWs({ type: 'player:move', x, y: 0, z, yaw, speed });
          }
        }}
        onMovementTelemetry={(nextStamina, nextFlashlight) => {
          setStaminaPct(nextStamina);
          setFlashlightOn(nextFlashlight);
        }}
        moveSpeedMult={
          (customRules.moveSpeed || 1) *
          (localPlayer?.speedBoostUntil && Date.now() < localPlayer.speedBoostUntil ? 1.35 : 1)
        }
      />

      {/* Splash, Main Menu, Profile, Wardrobe, Options, Singleplayer, Multiplayer & Quit UI */}
      {(phase === 'splash' ||
        phase === 'menu' ||
        phase === 'profile' ||
        phase === 'singleplayer_setup' ||
        phase === 'wardrobe' ||
        phase === 'multiplayer_hub' ||
        phase === 'lobby' ||
        phase === 'options' ||
        phase === 'quit') && (
        <SplashAndMenu
          phase={phase}
          settings={settings}
          profile={profile}
          authUser={authUser}
          authReady={authReady}
          authBusy={authBusy}
          authError={authError}
          onSignIn={handleSignIn}
          onCancelAuth={handleCancelAuth}
          onEmailSignIn={handleEmailSignIn}
          onEmailSignUp={handleEmailSignUp}
          onSignOut={handleSignOut}
          selectedMapId={selectedMapId}
          onSelectMap={(mapId) => {
            setSelectedMapId(mapId);
            activeMapIdRef.current = mapId;
            if (activeTransportRef.current === 'online') {
              globalOnlineClient.updateHostMap(mapId);
            }
          }}
          onUpdateProfile={updateProfile}
          onBuyOrEquipCosmetic={handleBuyOrEquipCosmetic}
          onUpdateSettings={updateSettings}
          onNavigate={setPhase}
          onQuitGame={handleQuitGame}
          onStartSingleplayer={handleStartSingleplayer}
          lanIps={lanIps}
          publicRooms={publicRooms}
          discoveredHosts={discoveredHosts}
          scanningLan={scanningLan}
          isNativeMobileHost={isMobileNativeHostAvailable()}
          globalRooms={globalRooms}
          isOnlineNet={isOnlineNet}
          globalCloudReady={globalCloudReady}
          globalConnecting={globalConnecting}
          activeTransport={activeTransport}
          serverBaseUrl={serverBaseUrl}
          onChangeServerUrl={handleChangeServerUrl}
          onRefreshRooms={() => void fetchRoomsAndLan()}
          onScanHotspot={() => void fetchRoomsAndLan()}
          onOpenHotspotSettings={() => void openMobileHotspotSettings()}
          onOpenWifiSettings={() => void openMobileWifiSettings()}
          lobbyCode={lobbyCode}
          lobbyPlayers={lobbyPlayers}
          isLobbyHost={lobbyHostId === wsClientIdRef.current}
          lobbyNoBots={lobbyNoBots}
          onToggleNoBots={handleToggleNoBots}
          lobbyImposterIds={lobbyImposterIds}
          onToggleImposterPick={handleToggleImposterPick}
          lobbyError={lobbyError}
          lobbyChat={lobbyChat}
          lobbyWardrobeOpen={lobbyWardrobeOpen}
          onToggleLobbyWardrobe={setLobbyWardrobeOpen}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onLeaveRoom={handleLeaveRoom}
          onSendLobbyChat={(text) => {
            const clean = sanitizeText(text, 180);
            if (!clean) return;
            safeSendWs({ type: 'room:chat', text: clean });
          }}
          onLaunchMultiplayer={handleLaunchMultiplayer}
          micEnabled={micEnabled}
          speakingIds={speakingIds}
          voiceError={voiceError}
          onToggleMic={handleToggleMic}
          onOpenMetaHub={setMetaHubTab}
          lobbyTheme={lobbyTheme}
          onChangeLobbyTheme={setLobbyTheme}
          onOpenLobbyMiniGame={() => setLobbyMiniGameOpen(true)}
          onCycleJukebox={handleCycleJukebox}
          onTriggerLobbyEmote={handleTriggerEmote}
          reconnectRoom={reconnectRoom}
          onReconnectRoom={handleReconnectRoom}
          onDismissReconnect={() => {
            saveReconnectRoom(null);
            setReconnectRoom(null);
          }}
          hasDailyReward={canClaimDailyReward(meta)}
          onOpenExpansionHub={setExpansionTab}
          friendBadgeCount={social.requests.filter((r) => r.direction === 'incoming').length}
          onOpenBugReport={() => setBugReportOpen(true)}
        />
      )}

      {/* First-Person HUD, Intro Cinematic Subtitles, Role Reveal & Game Over */}
      <GameHud
        phase={phase}
        mapId={selectedMapId}
        language={settings.language}
        keybinds={settings.keybinds || DEFAULT_KEYBINDS}
        players={playersRef.current}
        localPlayer={localPlayer}
        tasks={tasksRef.current}
        sabotage={sabotageRef.current}
        roomNameEn={roomNames.en}
        roomNameUr={roomNames.ur}
        nearPrompt={nearPrompt}
        pointerLocked={pointerLocked}
        introPhase={introPhase}
        onSkipIntro={handleIntroComplete}
        forensicToast={forensicToast}
        sabotageMenuOpen={sabotageMenuOpen}
        disguiseMenuOpen={disguiseMenuOpen}
        shieldMenuOpen={shieldMenuOpen}
        onClosePickers={() => {
          setSabotageMenuOpen(false);
          setDisguiseMenuOpen(false);
          setShieldMenuOpen(false);
        }}
        onTriggerSabotage={(type) => applySabotage(type, true)}
        onSelectDisguise={(targetId) => {
          if (localPlayer) {
            localPlayer.disguisedAsId = targetId;
            setDisguiseMenuOpen(false);
            window.setTimeout(() => {
              if (localPlayer) localPlayer.disguisedAsId = null;
            }, 15000);
          }
        }}
        onSelectShield={(targetId) => {
          const tp = playersRef.current.find((p) => p.id === targetId);
          if (tp) {
            tp.shielded = true;
            if (isMultiplayerRef.current) {
              safeSendWs({ type: 'game:shield', targetId });
            }
            window.setTimeout(() => {
              tp.shielded = false;
            }, 20000);
          }
          setShieldMenuOpen(false);
        }}
        onActionKey={handleActionKey}
        gameOver={gameOver}
        onReturnToMenu={() => {
          voiceChat.leaveAll();
          setSpeakingIds([]);
          if (activeTransportRef.current === 'online') {
            globalOnlineClient.leaveOnlineRoom();
          } else {
            safeSendWs({ type: 'room:leave' });
          }
          setPaused(false);
          setLobbyCode(null);
          setLobbyPlayers([]);
          setLobbyImposterIds([]);
          setPhase('menu');
        }}
        isMultiplayer={isMultiplayerRef.current}
        micEnabled={micEnabled}
        speakingIds={speakingIds}
        onToggleMic={handleToggleMic}
        touchControls={settings.touchControls}
        mobileMoveRef={mobileMoveRef}
        paused={paused}
        onTogglePause={() => {
          setPaused((prev) => {
            const next = !prev;
            if (next && document.pointerLockElement) document.exitPointerLock?.();
            return next;
          });
        }}
        muted={settings.muted}
        onToggleMute={() => updateSettings({ muted: !settings.muted })}
        onOpenSettings={() => {
          setPaused(false);
          setPhase('options');
        }}
        onQuitGame={handleQuitGame}
        onOpenCameras={() => {
          if (document.pointerLockElement) document.exitPointerLock?.();
          setCamerasOpen(true);
        }}
        onOpenVitals={() => {
          if (document.pointerLockElement) document.exitPointerLock?.();
          setVitalsOpen(true);
        }}
        onTriggerEmote={handleTriggerEmote}
        touchScale={settings.touchScale}
        touchOffsetY={settings.touchOffsetY}
        uiOpacity={settings.uiOpacity}
        leftHanded={settings.leftHanded}
        colorblindMode={settings.colorblindMode}
        taskBarUpdates={customRules.taskBarUpdates}
        onQuickRestart={
          lastMatchConfigRef.current
            ? () => handleStartSingleplayer(lastMatchConfigRef.current!)
            : undefined
        }
        onAddAllCrewmates={
          gameOver && gameOver.players.some((p) => !p.isLocal && !p.isBot)
            ? () => {
                if (!gameOver) return;
                const realPlayers = gameOver.players.filter((p) => !p.isLocal && !p.isBot);
                if (realPlayers.length === 0) {
                  setForensicToast(
                    settings.language === 'ur'
                      ? 'Bots ko friend nahi banaya ja sakta! Sirf asli players add ho sakte hain.'
                      : 'AI bots cannot be added as friends — only real players.',
                  );
                  window.setTimeout(() => setForensicToast(null), 3000);
                  return;
                }
                setSocial((prev) => {
                  const added = realPlayers
                    .filter((p) => !prev.friends.some((f) => f.name === p.name))
                    .map((p) => ({
                      id: `fr_${p.id}_${Date.now()}`,
                      name: p.name,
                      tag: `${p.name.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5) || 'CREW'}#${1000 + (p.name.length * 91) % 8999}`,
                      status: 'online' as const,
                      mutualCount: 0,
                      friendshipLevel: 1,
                      gamesTogether: 1,
                      winsAgainst: 0,
                    }));
                  const next: SocialExpansionState = { ...prev, friends: [...added, ...prev.friends] };
                  saveSocialState(next);
                  return next;
                });
                setForensicToast(
                  settings.language === 'ur'
                    ? 'Asli players ko Friend list mein add kar diya!'
                    : 'Added real players to your Friends list!',
                );
                window.setTimeout(() => setForensicToast(null), 3000);
              }
            : undefined
        }
        onCommendPlayer={(playerName) => {
          const target = gameOver?.players.find((p) => p.name === playerName);
          if (!target || target.isLocal || target.isBot) return;
          setSocial((prev) => {
            const next: SocialExpansionState = {
              ...prev,
              commendations: {
                ...prev.commendations,
                team_player: (prev.commendations.team_player || 0) + 1,
              },
            };
            saveSocialState(next);
            return next;
          });
          setForensicToast(
            settings.language === 'ur'
              ? `${playerName} ko Commend kar diya!`
              : `Commended ${playerName}!`,
          );
          window.setTimeout(() => setForensicToast(null), 2500);
        }}
        staminaPct={staminaPct}
        flashlightOn={flashlightOn}
        onToggleFlashlight={() => toggleFlashlightRef.current?.()}
        onOpenBugReport={() => {
          if (document.pointerLockElement) document.exitPointerLock?.();
          setBugReportOpen(true);
        }}
      />

      {/* Interactive Task Mini-Game Modal */}
      {phase === 'playing' && activeTask && localPlayer && (
        <TaskMiniGameModal
          task={activeTask}
          playerRole={localPlayer.role}
          language={settings.language}
          onComplete={(taskId) => {
            const tk = tasksRef.current.find((item) => item.id === taskId);
            if (tk) {
              tk.completed = true;
              if (tk.isCursedArtifact && !cursedArtifactClaimedRef.current) {
                cursedArtifactClaimedRef.current = true;
                updateProfile({ coins: profileRef.current.coins + 50 });
                setForensicToast(
                  settings.language === 'ur'
                    ? 'Cursed Artifact mil gaya! +50 Bonus Coins & 2x Match Coins!'
                    : 'Cursed Artifact claimed! +50 Bonus Coins & 2x Match Coins!',
                );
                window.setTimeout(() => setForensicToast(null), 4000);
              }
            }
            if (localPlayer) localPlayer.tasksCompleted += 1;
            if (isMultiplayerRef.current) {
              safeSendWs({ type: 'game:task', taskId, actorId: localPlayerId });
            }
            setActiveTask(null);
            setHudTick((v) => v + 1);
            checkVictory();
          }}
          onClose={() => setActiveTask(null)}
        />
      )}

      {/* Saloon Debate & Voting Screen */}
      {phase === 'meeting' && meeting && (
        <MeetingModal
          meeting={meeting}
          players={playersRef.current}
          localPlayerId={localPlayerId}
          chatMessages={meetingChat}
          language={settings.language}
          onCastVote={(targetId) => {
            setMeeting((prev) =>
              prev && prev.phase === 'voting'
                ? { ...prev, votes: { ...prev.votes, [localPlayerId]: targetId } }
                : prev,
            );
            if (isMultiplayerRef.current) {
              safeSendWs({ type: 'game:vote', voterId: localPlayerId, targetId });
            }
          }}
          onSkipDiscuss={() => {
            setMeeting((prev) =>
              prev && prev.phase === 'discuss'
                ? { ...prev, phase: 'voting', timeRemaining: 30 }
                : prev,
            );
          }}
          onSendChat={(text, imposterOnly) => {
            if (!localPlayer) return;
            const clean = sanitizeText(text, 180);
            if (!clean) return;
            if (isMultiplayerRef.current) {
              safeSendWs({ type: 'room:chat', text: clean, imposterOnly });
            } else {
              setMeetingChat((prev) => [
                ...prev.slice(-40),
                {
                  id: `chat_${Date.now()}`,
                  senderId: localPlayer.id,
                  senderName: localPlayer.name,
                  senderColor: localPlayer.color,
                  text: clean,
                  timestamp: Date.now(),
                  imposterOnly,
                },
              ]);
            }
          }}
          onDropMapPing={handleDropMapPing}
          isMultiplayer={isMultiplayerRef.current}
          micEnabled={micEnabled}
          speakingIds={speakingIds}
          onToggleMic={handleToggleMic}
        />
      )}

      {/* v1.4.0 Meta Hub (Daily, Quests, Chests, Battle Pass, Ranked, Friends/Clans, Guide) */}
      {metaHubTab && (
        <MetaHubModal
          tab={metaHubTab}
          onChangeTab={setMetaHubTab}
          onClose={() => setMetaHubTab(null)}
          language={settings.language}
          playerName={settings.playerName}
          profile={profile}
          meta={meta}
          onClaimDaily={handleClaimDaily}
          onClaimQuest={handleClaimQuest}
          onOpenChest={handleOpenChest}
          onClaimPassTier={handleClaimPassTier}
          onAddFriend={handleAddFriend}
          onRemoveFriend={handleRemoveFriend}
          onSaveClan={handleSaveClan}
          onStartPractice={() => {
            setMetaHubTab(null);
            handleStartSingleplayer({
              mode: 'singleplayer',
              gameMode: 'classic',
              mapId: selectedMapId,
              weatherMode: 'clear',
              timeOfDay: 'day',
              totalPlayers: 6,
              imposterCount: 1,
              botDifficulty: 'casual',
              rolePreference: 'crewmate',
            });
          }}
          lastRoomCode={lobbyCode || undefined}
        />
      )}

      {/* v1.4.0 Lobby Mini-Games (+Coins) */}
      {lobbyMiniGameOpen && (
        <LobbyMiniGameModal
          language={settings.language}
          onClose={() => setLobbyMiniGameOpen(false)}
          onEarnCoins={handleEarnLobbyCoins}
        />
      )}

      {/* v1.4.0 Security Cameras */}
      {camerasOpen && phase === 'playing' && (
        <SecurityCameraModal
          players={playersRef.current}
          mapId={selectedMapId}
          onClose={() => setCamerasOpen(false)}
        />
      )}

      {/* v1.4.0 Vitals / ECG Monitor */}
      {vitalsOpen && phase === 'playing' && (
        <VitalsMonitorModal
          players={playersRef.current}
          onClose={() => setVitalsOpen(false)}
        />
      )}

      {/* v1.4.5 Expansion Hub (Friends, Clan+, Host Rules, Campaign, Case Files, Solo+ Arcade) */}
      {expansionTab && (
        <ExpansionHubModal
          tab={expansionTab}
          onChangeTab={setExpansionTab}
          onClose={() => setExpansionTab(null)}
          language={settings.language}
          profile={profile}
          social={social}
          onUpdateSocial={(updater) => {
            setSocial((prev) => {
              const next = updater(prev);
              saveSocialState(next);
              return next;
            });
          }}
          onAwardCoins={(coins, xp, label) => {
            const nextProfile: PlayerProfile = {
              ...profileRef.current,
              coins: clampSafeCoins(profileRef.current.coins, coins),
              xp: clampSafeCoins(profileRef.current.xp, xp),
            };
            setProfile(nextProfile);
            savePlayerProfile(nextProfile);
            setForensicToast(`${label} (+${coins} Coins${xp ? `, +${xp} XP` : ''})`);
            window.setTimeout(() => setForensicToast(null), 3200);
          }}
          rules={customRules}
          onUpdateRules={(next) => {
            setCustomRules(next);
            saveCustomRules(next);
          }}
          customBots={customBots}
          onUpdateCustomBots={(next) => {
            setCustomBots(next);
            saveCustomBots(next);
          }}
          replays={replays}
          onLaunchCampaign={(chapterId, mapId, mode) => {
            activeCampaignChapterRef.current = chapterId;
            setExpansionTab(null);
            handleStartSingleplayer({
              mode: 'singleplayer',
              gameMode: mode,
              mapId,
              weatherMode: chapterId % 3 === 0 ? 'storm' : 'clear',
              timeOfDay: chapterId % 2 === 0 ? 'night' : 'day',
              totalPlayers: 8,
              imposterCount: mode === 'duel' ? 1 : 2,
              botDifficulty: chapterId > 6 ? 'ruthless' : chapterId > 3 ? 'smart' : 'casual',
              rolePreference: 'crewmate',
              customRules,
            });
          }}
          onLaunchMode={(mode, seedCode) => {
            activeCampaignChapterRef.current = null;
            setExpansionTab(null);
            handleStartSingleplayer({
              mode: 'singleplayer',
              gameMode: mode,
              mapId: selectedMapId,
              weatherMode: activeWeather,
              timeOfDay: activeTimeOfDay,
              totalPlayers: mode === 'duel' ? 2 : 8,
              imposterCount: mode === 'chaos' ? 3 : 1,
              botDifficulty: 'smart',
              rolePreference: 'random',
              seedCode,
              customRules,
            });
          }}
          onImportJson={(raw) => {
            try {
              const parsed = JSON.parse(raw) as {
                profile?: Partial<PlayerProfile>;
                social?: Partial<SocialExpansionState>;
                rules?: Partial<CustomMatchRules>;
              };
              if (parsed.profile) {
                const p = parsed.profile;
                const cur = profileRef.current;
                const nextProfile: PlayerProfile = {
                  ...cur,
                  ...p,
                  coins: clampInt(Number(p.coins ?? cur.coins), 0, 9999999, cur.coins),
                  xp: clampInt(Number(p.xp ?? cur.xp), 0, 9999999, cur.xp),
                  trophies: clampInt(Number(p.trophies ?? cur.trophies), 0, 999999, cur.trophies),
                  matchesPlayed: clampInt(Number(p.matchesPlayed ?? cur.matchesPlayed), 0, 999999, cur.matchesPlayed),
                  wins: clampInt(Number(p.wins ?? cur.wins), 0, 999999, cur.wins),
                  kills: clampInt(Number(p.kills ?? cur.kills), 0, 999999, cur.kills),
                  tasksDone: clampInt(Number(p.tasksDone ?? cur.tasksDone), 0, 999999, cur.tasksDone),
                };
                setProfile(nextProfile);
                savePlayerProfile(nextProfile);
              }
              if (parsed.social) {
                const nextSocial = { ...social, ...parsed.social };
                setSocial(nextSocial);
                saveSocialState(nextSocial);
              }
              if (parsed.rules) {
                const nextRules = { ...customRules, ...parsed.rules };
                setCustomRules(nextRules);
                saveCustomRules(nextRules);
              }
              return true;
            } catch {
              return false;
            }
          }}
          activeRoomCode={lobbyCode}
          onInviteFriendToRoom={(friendName) => {
            setForensicToast(`Invite sent to ${friendName}! Room: ${lobbyCode || 'Offline'}`);
            window.setTimeout(() => setForensicToast(null), 3000);
          }}
          onToast={(msg) => {
            setForensicToast(msg);
            window.setTimeout(() => setForensicToast(null), 3000);
          }}
        />
      )}

      {/* Lightweight Toast in Lobby / Menu */}
      {forensicToast && phase !== 'playing' && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-xl bg-[#0c1320]/95 border border-[#d4a353]/60 text-xs font-bold text-[#f3d082] shadow-xl pointer-events-none">
          {forensicToast}
        </div>
      )}

      <BugReportModal
        open={bugReportOpen}
        onClose={() => setBugReportOpen(false)}
        language={settings.language}
        playerName={settings.playerName}
        userEmail={authUser?.email}
        phase={phase}
        mapId={selectedMapId}
      />
    </div>
  );
}
