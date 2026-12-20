export type Language =
  | 'en'
  | 'ur'
  | 'hi'
  | 'ar'
  | 'es'
  | 'fr'
  | 'de'
  | 'pt'
  | 'ru'
  | 'zh'
  | 'ja'
  | 'ko'
  | 'tr'
  | 'id'
  | 'it'
  | 'bn';

export type ScreenPhase =
  | 'splash'
  | 'menu'
  | 'singleplayer_setup'
  | 'wardrobe'
  | 'profile'
  | 'multiplayer_hub'
  | 'lobby'
  | 'options'
  | 'intro_cinematic'
  | 'role_reveal'
  | 'playing'
  | 'meeting'
  | 'gameover'
  | 'quit';

export type Team = 'crewmate' | 'imposter';

export type MapId = 'sovereign' | 'submersible' | 'galleon' | 'island';

export type GameMode =
  | 'classic'
  | 'hide_and_seek'
  | 'infection'
  | 'ranked'
  | 'duel'
  | 'chaos'
  | 'speedrun'
  | 'battle_royale'
  | 'tag';

export type BotPersonality = 'balanced' | 'aggressive' | 'cautious' | 'liar' | 'detective' | 'silent';

export type EjectionAnim = 'plank' | 'cannon' | 'shark';

export type LobbyRegion = 'AUTO' | 'ASIA' | 'EU' | 'ME' | 'US';

export type PlayerPresence = 'online' | 'away' | 'dnd' | 'invisible';

export type CommendationId = 'team_player' | 'genius_mind' | 'funny_jester';

export interface CustomMatchRules {
  moveSpeed: number; // 0.75..2.0
  killCooldown: number; // 5..45
  taskCount: number; // 2..7
  discussTime: number; // 0..20
  votingTime: number; // 15..60
  visualTasks: boolean;
  confirmEjects: boolean;
  taskBarUpdates: 'always' | 'meetings' | 'never';
  killDistance: 'short' | 'medium' | 'long';
  emergencyMeetings: number; // 1..5
  emergencyCooldown: number; // 10..40
  ejectionAnim: EjectionAnim;
  roomPassword: string;
  region: LobbyRegion;
  roomTags: string[];
  friendsOnly: boolean;
  noCooldownPractice: boolean;
  roleOdds: {
    sheriff: number;
    jester: number;
    detective: number;
  };
}

export interface MatchHeatPoint {
  roomId: string;
  roomNameEn: string;
  kind: 'kill' | 'report' | 'sabotage';
  timeSec: number;
}

export type WeatherMode = 'clear' | 'rain' | 'storm' | 'fog';

export type TimeOfDay = 'day' | 'sunset' | 'night';

export type LobbyTheme = 'royal_gold' | 'pirate_tavern' | 'winter_snow' | 'halloween';

export type EmoteId = 'none' | 'wave' | 'laugh' | 'salute' | 'dance' | 'sus';

export type FinisherId = 'cutlass' | 'anchor' | 'lantern';

export type TrailId =
  | 'none'
  | 'golden_sparkles'
  | 'sea_bubbles'
  | 'shadow_smoke'
  | 'storm_lightning'
  | 'emerald_mist';

export type OutfitId =
  | 'standard'
  | 'admiral_coat'
  | 'shadow_ninja'
  | 'deep_diver'
  | 'royal_pharaoh'
  | 'cyber_pirate';

export type WeaponSkinId =
  | 'classic_steel'
  | 'golden_cutlass'
  | 'kraken_fang'
  | 'frost_blade'
  | 'solar_wrench';

export type HatId =
  | 'none'
  | 'beanie'
  | 'captain_cap'
  | 'chef_hat'
  | 'pirate_hat'
  | 'diving_helm'
  | 'crown'
  | 'top_hat'
  | 'viking_helm'
  | 'halo'
  | 'wizard_hat';

export type VisorId =
  | 'standard'
  | 'eyepatch'
  | 'gold_shades'
  | 'night_goggles'
  | 'monocle'
  | 'cyber_visor'
  | 'captain_shades'
  | 'diver_mask'
  | 'masquerade';

export type PetId =
  | 'none'
  | 'ship_cat'
  | 'parrot'
  | 'brass_drone'
  | 'sea_pup'
  | 'mini_kraken';

export type RoleId =
  | 'captain'
  | 'medic'
  | 'engineer'
  | 'navigator'
  | 'sheriff'
  | 'detective'
  | 'jester'
  | 'assassin'
  | 'saboteur'
  | 'deceiver';

export interface RoleDefinition {
  id: RoleId;
  team: Team;
  nameEn: string;
  nameUr: string;
  titleEn: string;
  titleUr: string;
  descEn: string;
  descUr: string;
  abilityNameEn: string;
  abilityNameUr: string;
  abilityCooldown: number;
  color: string;
}

export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface GameSettings {
  language: Language;
  graphicsQuality: GraphicsQuality;
  fov: number;
  shadows: boolean;
  headBob: boolean;
  mouseSensitivity: number;
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  muted: boolean;
  playerName: string;
  touchControls: boolean;
  proximityVoice?: boolean;
  touchScale?: number;
  touchOffsetY?: number;
  jukeboxTrack?: number;
  anonymousVotes?: boolean;
  // v1.4.5 Accessibility, Controls & Social Privacy
  colorblindMode?: boolean;
  uiOpacity?: number; // 0.45..1.0
  leftHanded?: boolean;
  fpsCap?: 30 | 60 | 120;
  safeChatOnly?: boolean;
  hideFriendRequests?: boolean;
  pushToTalk?: boolean;
  playerStatus?: PlayerPresence;
  playerBio?: string;
}

export type RoomId =
  | 'saloon'
  | 'bridge'
  | 'engine'
  | 'cargo'
  | 'medbay'
  | 'comms'
  | 'galley'
  | 'deck_bow'
  | 'deck_port'
  | 'deck_starboard';

export interface ShipTask {
  id: string;
  roomId: RoomId;
  type: 'wires' | 'valves' | 'radar' | 'medscan' | 'manifest' | 'helm' | 'fuel' | 'artifact';
  labelEn: string;
  labelUr: string;
  x: number;
  z: number;
  completed: boolean;
  isCursedArtifact?: boolean;
}

export type SabotageType = 'none' | 'lights' | 'engine' | 'comms' | 'hull' | 'kraken';

export interface SabotageState {
  active: SabotageType;
  timer: number; // seconds remaining for critical sabotages (engine/hull/kraken)
  cooldown: number;
  fixPoints: Array<{ id: string; roomId: RoomId; x: number; z: number; fixed: boolean }>;
}

export interface FootprintClue {
  id: string;
  x: number;
  z: number;
  color: string;
  createdAt: number;
  ownerId: string;
}

export interface GhostPing {
  id: string;
  x: number;
  z: number;
  senderName: string;
  createdAt: number;
}

export interface MapPing {
  id: string;
  x: number; // normalized 0..100
  y: number; // normalized 0..100
  color: string;
  senderName: string;
  createdAt: number;
}

export interface MatchHighlight {
  id: string;
  timeSec: number;
  kind: 'kill' | 'report' | 'sabotage' | 'vote' | 'ability' | 'win';
  textEn: string;
  textUr: string;
  color: string;
}

export interface PlayerState {
  id: string;
  name: string;
  color: string;
  colorName: string;
  hatId?: HatId;
  visorId?: VisorId;
  petId?: PetId;
  trailId?: TrailId;
  outfitId?: OutfitId;
  weaponSkinId?: WeaponSkinId;
  finisherId?: FinisherId;
  emote?: EmoteId;
  emoteUntil?: number;
  infected?: boolean;
  clanTag?: string;
  isBot: boolean;
  isLocal: boolean;
  role: RoleId;
  team: Team;
  alive: boolean;
  shielded: boolean;
  disguisedAsId: string | null;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  speed: number;
  inVent: boolean;
  killCooldown: number;
  abilityCooldown: number;
  tasksCompleted: number;
  assignedTaskIds?: string[];
  seatIndex: number;
}

export interface DeadBody {
  id: string;
  playerId: string;
  playerName: string;
  color: string;
  x: number;
  z: number;
  diedAt: number; // elapsed match seconds
  killerColorHint: string;
  roomId: RoomId;
  reported: boolean;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderColor: string;
  text: string;
  timestamp: number;
  isSystem?: boolean;
  imposterOnly?: boolean;
}

export interface MatchConfig {
  mode: 'singleplayer' | 'multiplayer';
  gameMode?: GameMode;
  mapId: MapId;
  weatherMode?: WeatherMode;
  timeOfDay?: TimeOfDay;
  lobbyTheme?: LobbyTheme;
  anonymousVotes?: boolean;
  totalPlayers: number;
  imposterCount: number;
  botDifficulty: 'casual' | 'smart' | 'ruthless';
  rolePreference?: 'random' | 'crewmate' | 'imposter';
  specificRolePreference?: 'random' | RoleId;
  roomCode?: string;
  customRules?: CustomMatchRules;
  seedCode?: string;
}

export interface PublicRoomSummary {
  code: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  status: 'lobby' | 'playing';
  mode: 'lan' | 'online';
  mapId?: MapId;
  noBots?: boolean;
  hostUrl?: string;
  hostIp?: string;
}

export interface DiscoveredLanHost {
  ip: string;
  port: number;
  url: string;
  rooms: PublicRoomSummary[];
}

export interface LobbyPlayer {
  id: string;
  name: string;
  color: string;
  hatId?: HatId;
  visorId?: VisorId;
  petId?: PetId;
  trailId?: TrailId;
  outfitId?: OutfitId;
  weaponSkinId?: WeaponSkinId;
  emote?: EmoteId;
  clanTag?: string;
  isHost: boolean;
  ready: boolean;
  micEnabled?: boolean;
}

export interface MeetingState {
  callerId: string;
  callerName: string;
  reason: 'emergency' | 'body';
  victimName?: string;
  victimColor?: string;
  timeRemaining: number;
  votes: Record<string, string | 'skip'>; // voterId -> targetId | 'skip'
  phase: 'discuss' | 'voting' | 'results';
  ejectedName?: string;
  ejectedColor?: string;
  ejectedWasImposter?: boolean;
  ejectedWasJester?: boolean;
  resultMessageEn?: string;
  resultMessageUr?: string;
  anonymousVotes?: boolean;
  confirmEjects?: boolean;
  ejectionAnim?: EjectionAnim;
  mapPings?: MapPing[];
}

export interface MatchXpReward {
  totalEarned: number;
  coinsEarned?: number;
  trophiesEarned?: number;
  oldXp: number;
  newXp: number;
  oldLevel: number;
  newLevel: number;
  breakdown: Array<{ labelEn: string; labelUr: string; amount: number }>;
  newlyUnlockedNames: string[];
}

export interface GameOverSummary {
  winner: Team | 'jester';
  reasonEn: string;
  reasonUr: string;
  players: PlayerState[];
  xpReward?: MatchXpReward;
  highlights?: MatchHighlight[];
  heatMap?: MatchHeatPoint[];
  mapId?: MapId;
  gameMode?: GameMode;
  jesterWinnerName?: string;
  seedCode?: string;
}

export const PLAYER_PALETTE: Array<{ hex: string; name: string }> = [
  { hex: '#e11d48', name: 'Crimson' },
  { hex: '#2563eb', name: 'Cobalt' },
  { hex: '#10b981', name: 'Emerald' },
  { hex: '#f59e0b', name: 'Amber' },
  { hex: '#8b5cf6', name: 'Violet' },
  { hex: '#06b6d4', name: 'Cyan' },
  { hex: '#ec4899', name: 'Rose' },
  { hex: '#84cc16', name: 'Lime' },
  { hex: '#f97316', name: 'Tangerine' },
  { hex: '#e2e8f0', name: 'Ivory' },
];

export const ROLES: Record<RoleId, RoleDefinition> = {
  captain: {
    id: 'captain',
    team: 'crewmate',
    nameEn: 'Ship Captain',
    nameUr: 'Jahaz ka Captain',
    titleEn: 'Command & Authority',
    titleUr: 'Kaman aur Ikhtiyar',
    descEn: 'Your vote counts twice in meetings. Use Emergency Recall from anywhere once.',
    descUr: 'Meeting mein aapka vote 2 gunna gina jata hai. Kahin se bhi Emergency bula sakte hain.',
    abilityNameEn: 'Captain Decree (Remote Bell)',
    abilityNameUr: 'Fauri Meeting',
    abilityCooldown: 45,
    color: '#f59e0b',
  },
  medic: {
    id: 'medic',
    team: 'crewmate',
    nameEn: 'Ship Medic',
    nameUr: 'Jahaz ka Doctor',
    titleEn: 'Forensics & Protection',
    titleUr: 'Ilaj aur Tehaffuz',
    descEn: 'Shield a living crewmate from harm or inspect bodies for forensic killer clues.',
    descUr: 'Kisi crewmate ko shield dein ya laash check karke qatil ka suragh hasil karein.',
    abilityNameEn: 'Aegis Shield',
    abilityNameUr: 'Hifazati Shield',
    abilityCooldown: 25,
    color: '#10b981',
  },
  engineer: {
    id: 'engineer',
    team: 'crewmate',
    nameEn: 'Chief Engineer',
    nameUr: 'Chief Engineer',
    titleEn: 'Rapid Repair & Vents',
    titleUr: 'Tez Marammat aur Vents',
    descEn: 'Completes tasks twice as fast, repairs sabotages quickly, and can sneak through vents.',
    descUr: 'Tasks dugni raftaar se karein, kharabiyan foran theek karein aur vents use karein.',
    abilityNameEn: 'Overdrive Repair',
    abilityNameUr: 'Tez Marammat',
    abilityCooldown: 20,
    color: '#38bdf8',
  },
  navigator: {
    id: 'navigator',
    team: 'crewmate',
    nameEn: 'Deck Navigator',
    nameUr: 'Jahaz ka Mallah',
    titleEn: 'Sonar & Task Specialist',
    titleUr: 'Sonar aur Rasta Shanas',
    descEn: 'Trigger a ship-wide sonar pulse to highlight nearby tasks and crew movements.',
    descUr: 'Sonar pulse chalayein jo qareebi tasks aur crew ki harkat dikhata hai.',
    abilityNameEn: 'Sonar Pulse',
    abilityNameUr: 'Sonar Pulse',
    abilityCooldown: 18,
    color: '#a78bfa',
  },
  sheriff: {
    id: 'sheriff',
    team: 'crewmate',
    nameEn: 'Deck Sheriff',
    nameUr: 'Jahaz ka Sheriff',
    titleEn: 'Justice Shot',
    titleUr: 'Faisla-Kun Goli',
    descEn: 'Shoot a suspect! Hit the Imposter to save the ship — hit an innocent and you fall.',
    descUr: 'Shaki player ko shoot karein! Imposter laga to jeet, Crewmate laga to aap khud out.',
    abilityNameEn: 'Justice Shot',
    abilityNameUr: 'Faisla-Kun Goli',
    abilityCooldown: 24,
    color: '#eab308',
  },
  detective: {
    id: 'detective',
    team: 'crewmate',
    nameEn: 'Ship Detective',
    nameUr: 'Jahaz ka Jasoos',
    titleEn: 'Footprints & Clues',
    titleUr: 'Qadmon ke Nishaan',
    descEn: 'Scan nearby decks to reveal glowing player footprints and forensic killer trails.',
    descUr: 'Deck scan karein aur chamakte qadmon ke nishaan aur qatil ka suragh dekhein.',
    abilityNameEn: 'Forensic Scan',
    abilityNameUr: 'Jasoosi Scan',
    abilityCooldown: 16,
    color: '#22d3ee',
  },
  jester: {
    id: 'jester',
    team: 'crewmate',
    nameEn: 'The Jester',
    nameUr: 'Shararti Jester',
    titleEn: 'Chaos Trickster',
    titleUr: 'Chaalbaaz',
    descEn: 'Wild card! Trick the crew into voting YOU out during a meeting to win solo!',
    descUr: 'Akela jeetne wala role! Logon ko dhoka de kar khud ko vote out karwayein!',
    abilityNameEn: 'Fake Spark / Taunt',
    abilityNameUr: 'Shokhi / Dhoka',
    abilityCooldown: 15,
    color: '#d946ef',
  },
  assassin: {
    id: 'assassin',
    team: 'imposter',
    nameEn: 'Shadow Assassin',
    nameUr: 'Khufiya Qatil',
    titleEn: 'Silent Blade',
    titleUr: 'Tez Chaku',
    descEn: 'Wields the hidden blade with a reduced kill cooldown and deadly lunge.',
    descUr: 'Chupa hua chaku istemal karein, kam cooldown ke sath tezi se hamla karein.',
    abilityNameEn: 'Shadow Sprint',
    abilityNameUr: 'Tez Daud',
    abilityCooldown: 16,
    color: '#ef4444',
  },
  saboteur: {
    id: 'saboteur',
    team: 'imposter',
    nameEn: 'Master Saboteur',
    nameUr: 'Takheer-kar',
    titleEn: 'Systems Disruption',
    titleUr: 'Nizam Tabah-kar',
    descEn: 'Triggers blackouts, engine overloads, comms jams, and Kraken attacks to trap the crew.',
    descUr: 'Bijli band karein, engine overload karein aur Kraken hamla bhej kar crew ko phansayein.',
    abilityNameEn: 'System Sabotage',
    abilityNameUr: 'Sabotage Chalayein',
    abilityCooldown: 20,
    color: '#f97316',
  },
  deceiver: {
    id: 'deceiver',
    team: 'imposter',
    nameEn: 'The Deceiver',
    nameUr: 'Behrupiya',
    titleEn: 'Shapeshifting Phantom',
    titleUr: 'Roop Badalne Wala',
    descEn: 'Disguise yourself as another crewmate for 15 seconds to frame the innocent.',
    descUr: '15 second ke liye kisi aur crewmate ka roop dhaar kar ilzam un par daalein.',
    abilityNameEn: 'Mimic Disguise',
    abilityNameUr: 'Roop Badlein',
    abilityCooldown: 26,
    color: '#ec4899',
  },
};
