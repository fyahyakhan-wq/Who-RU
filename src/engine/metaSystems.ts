import {
  FINISHER_OPTIONS,
  HAT_OPTIONS,
  OUTFIT_OPTIONS,
  PET_OPTIONS,
  SKIN_COLOR_OPTIONS,
  TRAIL_OPTIONS,
  VISOR_OPTIONS,
  WEAPON_SKIN_OPTIONS,
  makeItemKey,
  type CosmeticKind,
  type PlayerProfile,
} from './progression';
import type { GameOverSummary } from '../types/game';

const META_STORAGE_KEY = 'whoru_meta_v140';
const RECONNECT_KEY = 'whoru_reconnect_room_v140';

export interface DailyQuestState {
  id: string;
  titleEn: string;
  titleUr: string;
  goal: number;
  progress: number;
  rewardCoins: number;
  rewardXp: number;
  claimed: boolean;
  period: 'daily' | 'weekly';
}

export interface FriendEntry {
  id: string;
  name: string;
  code: string;
  status: 'online' | 'offline';
}

export interface ClanInfo {
  name: string;
  tag: string;
  color: string;
  wins: number;
}

export interface MetaProgressState {
  dailyStreak: number;
  lastDailyClaimDate: string;
  questResetDate: string;
  quests: DailyQuestState[];
  claimedBattlePassTiers: number[];
  friends: FriendEntry[];
  clan: ClanInfo | null;
  tutorialDone: boolean;
  chestsOpened: number;
}

export interface BattlePassTier {
  tier: number;
  xpRequired: number;
  rewardLabelEn: string;
  rewardLabelUr: string;
  coins: number;
  bonusItemKey?: string;
}

export interface ChestRewardResult {
  chestName: string;
  itemNameEn: string;
  itemNameUr: string;
  kind: CosmeticKind | 'coins';
  itemKey?: string;
  rarity: 'common' | 'rare' | 'legendary';
  duplicateRefund: number;
}

export interface ReconnectRoomInfo {
  code: string;
  mode: 'lan' | 'online';
  hostUrl?: string;
  savedAt: number;
}

export const BATTLE_PASS_TIERS: BattlePassTier[] = Array.from({ length: 12 }, (_, idx) => {
  const tier = idx + 1;
  return {
    tier,
    xpRequired: tier * 120,
    coins: 45 + tier * 25,
    rewardLabelEn:
      tier === 12
        ? 'Crown + 345 Coins'
        : tier === 8
          ? 'Ghost Mist + 245 Coins'
          : tier === 4
            ? 'Gold Shades + 145 Coins'
            : `${45 + tier * 25} Coins`,
    rewardLabelUr:
      tier === 12
        ? 'Shahi Taj + 345 Coins'
        : tier === 8
          ? 'Ghost Mist + 245 Coins'
          : tier === 4
            ? 'Sunehri Chashma + 145 Coins'
            : `${45 + tier * 25} Coins`,
    bonusItemKey:
      tier === 4
        ? 'visor:gold_shades'
        : tier === 8
          ? 'trail:emerald_mist'
          : tier === 12
            ? 'hat:crown'
            : undefined,
  };
});

export const DAILY_STREAK_REWARDS = [40, 60, 80, 100, 125, 150, 260];

export const QUICK_CHAT_PRESETS: Array<{ id: string; en: string; ur: string }> = [
  { id: 'saloon', en: 'I was in Grand Saloon.', ur: 'Main Grand Saloon mein tha.' },
  { id: 'engine', en: 'I was fixing Engine tasks.', ur: 'Main Engine ke task kar raha tha.' },
  { id: 'bridge', en: 'Saw someone near Bridge!', ur: 'Bridge ke paas kisi ko dekha!' },
  { id: 'medbay', en: 'Doing Medbay scan now.', ur: 'Medbay scan kar raha hoon.' },
  { id: 'sus', en: 'Someone is acting very sus!', ur: 'Koi bohot sus lag raha hai!' },
  { id: 'where', en: 'Where was the body found?', ur: 'Laash kahan mili thi?' },
  { id: 'skip', en: 'Skip for now, not enough proof.', ur: 'Abhi Skip karein, pakka saboot nahi.' },
  { id: 'trust', en: 'We stayed together, trust us.', ur: 'Hum saath thay, bharosa rakho.' },
];

export const QUICK_EMOTES: Array<{ id: 'wave' | 'laugh' | 'salute' | 'dance' | 'sus'; label: string; emoji: string }> = [
  { id: 'wave', label: 'Wave', emoji: '👋' },
  { id: 'laugh', label: 'Laugh', emoji: '😂' },
  { id: 'salute', label: 'Salute', emoji: '🫡' },
  { id: 'dance', label: 'Dance', emoji: '💃' },
  { id: 'sus', label: 'Sus!', emoji: '🧐' },
];

export const JUKEBOX_TRACKS: Array<{ id: number; nameEn: string; nameUr: string; freq: number }> = [
  { id: 0, nameEn: 'Calm Harbor', nameUr: 'Pur-Sukoon Samandar', freq: 196 },
  { id: 1, nameEn: 'Corsair Shanty', nameUr: 'Qazzaq Geet', freq: 247 },
  { id: 2, nameEn: 'Storm Suspense', nameUr: 'Toofani Raaz', freq: 147 },
  { id: 3, nameEn: 'Golden Tavern', nameUr: 'Sunehri Mehfil', freq: 262 },
];

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function defaultQuests(): DailyQuestState[] {
  return [
    {
      id: 'q_tasks_3',
      titleEn: 'Complete 3 Ship Tasks',
      titleUr: '3 Ship Tasks Mukammal Karein',
      goal: 3,
      progress: 0,
      rewardCoins: 75,
      rewardXp: 60,
      claimed: false,
      period: 'daily',
    },
    {
      id: 'q_play_2',
      titleEn: 'Finish 2 Voyages',
      titleUr: '2 Matches Khelein',
      goal: 2,
      progress: 0,
      rewardCoins: 90,
      rewardXp: 70,
      claimed: false,
      period: 'daily',
    },
    {
      id: 'q_win_1',
      titleEn: 'Win 1 Match',
      titleUr: '1 Match Jeetein',
      goal: 1,
      progress: 0,
      rewardCoins: 120,
      rewardXp: 100,
      claimed: false,
      period: 'daily',
    },
    {
      id: 'q_kill_2',
      titleEn: 'Score 2 Eliminations (Weekly)',
      titleUr: '2 Eliminations Karein (Weekly)',
      goal: 2,
      progress: 0,
      rewardCoins: 200,
      rewardXp: 160,
      claimed: false,
      period: 'weekly',
    },
    {
      id: 'q_win_5',
      titleEn: 'Win 5 Matches (Weekly)',
      titleUr: '5 Matches Jeetein (Weekly)',
      goal: 5,
      progress: 0,
      rewardCoins: 350,
      rewardXp: 250,
      claimed: false,
      period: 'weekly',
    },
  ];
}

export function loadMetaState(): MetaProgressState {
  try {
    const raw = localStorage.getItem(META_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MetaProgressState>;
      const today = todayKey();
      const needsReset = parsed.questResetDate !== today;
      const existingQuests = Array.isArray(parsed.quests) && parsed.quests.length > 0 ? parsed.quests : defaultQuests();
      const quests = needsReset
        ? existingQuests.map((q) => (q.period === 'daily' ? { ...q, progress: 0, claimed: false } : q))
        : existingQuests;
      return {
        dailyStreak: Number.isFinite(parsed.dailyStreak) ? Math.max(0, parsed.dailyStreak!) : 0,
        lastDailyClaimDate: parsed.lastDailyClaimDate || '',
        questResetDate: today,
        quests,
        claimedBattlePassTiers: Array.isArray(parsed.claimedBattlePassTiers) ? parsed.claimedBattlePassTiers : [],
        friends: Array.isArray(parsed.friends) ? parsed.friends : [],
        clan: parsed.clan || null,
        tutorialDone: Boolean(parsed.tutorialDone),
        chestsOpened: Number.isFinite(parsed.chestsOpened) ? parsed.chestsOpened! : 0,
      };
    }
  } catch {
    // ignore storage error
  }
  return {
    dailyStreak: 0,
    lastDailyClaimDate: '',
    questResetDate: todayKey(),
    quests: defaultQuests(),
    claimedBattlePassTiers: [],
    friends: [],
    clan: null,
    tutorialDone: false,
    chestsOpened: 0,
  };
}

export function saveMetaState(state: MetaProgressState): void {
  try {
    localStorage.setItem(META_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage error
  }
}

export function canClaimDailyReward(state: MetaProgressState): boolean {
  return state.lastDailyClaimDate !== todayKey();
}

export function claimDailyReward(state: MetaProgressState): {
  nextState: MetaProgressState;
  coinsEarned: number;
  streakDay: number;
} {
  const today = todayKey();
  if (state.lastDailyClaimDate === today) {
    return { nextState: state, coinsEarned: 0, streakDay: state.dailyStreak };
  }
  const streakDay = (state.dailyStreak % 7) + 1;
  const coinsEarned = DAILY_STREAK_REWARDS[streakDay - 1] || 50;
  const nextState: MetaProgressState = {
    ...state,
    dailyStreak: streakDay,
    lastDailyClaimDate: today,
  };
  saveMetaState(nextState);
  return { nextState, coinsEarned, streakDay };
}

export function advanceQuestsAfterMatch(
  state: MetaProgressState,
  stats: { won: boolean; tasksCompleted: number; killsEarned: number },
): MetaProgressState {
  const nextQuests = state.quests.map((q) => {
    if (q.claimed) return q;
    let inc = 0;
    if (q.id === 'q_tasks_3') inc = stats.tasksCompleted;
    else if (q.id === 'q_play_2') inc = 1;
    else if (q.id === 'q_win_1' || q.id === 'q_win_5') inc = stats.won ? 1 : 0;
    else if (q.id === 'q_kill_2') inc = stats.killsEarned;
    return { ...q, progress: Math.min(q.goal, q.progress + inc) };
  });
  const next = { ...state, quests: nextQuests };
  saveMetaState(next);
  return next;
}

export function getRankedTier(trophies: number): {
  nameEn: string;
  nameUr: string;
  color: string;
} {
  if (trophies >= 800) return { nameEn: 'Kraken Master', nameUr: 'Kraken Ustad', color: '#f97316' };
  if (trophies >= 550) return { nameEn: 'Grand Admiral', nameUr: 'Shahi Admiral', color: '#eab308' };
  if (trophies >= 350) return { nameEn: 'Commodore', nameUr: 'Commodore', color: '#38bdf8' };
  if (trophies >= 200) return { nameEn: 'First Mate', nameUr: 'Naib Captain', color: '#34d399' };
  return { nameEn: 'Deckhand', nameUr: 'Naya Mallah', color: '#94a3b8' };
}

export function buildRankedLeaderboard(
  playerName: string,
  trophies: number,
  wins: number,
  clanTag?: string,
): Array<{ name: string; region: 'PK' | 'GL'; trophies: number; wins: number; isYou?: boolean }> {
  const base = [
    { name: '[PKX] Hamza', region: 'PK' as const, trophies: 842, wins: 41 },
    { name: '[SEA] CaptainNoor', region: 'GL' as const, trophies: 765, wins: 36 },
    { name: '[LHR] BilalOp', region: 'PK' as const, trophies: 618, wins: 29 },
    { name: '[ARV] NovaBlade', region: 'GL' as const, trophies: 512, wins: 24 },
    { name: '[KHI] Tariq99', region: 'PK' as const, trophies: 388, wins: 18 },
    { name: '[BRV] StormFox', region: 'GL' as const, trophies: 274, wins: 12 },
    {
      name: clanTag ? `[${clanTag}] ${playerName}` : playerName,
      region: 'PK' as const,
      trophies,
      wins,
      isYou: true,
    },
  ];
  return base.sort((a, b) => b.trophies - a.trophies);
}

export function rollTreasureChest(
  profile: PlayerProfile,
  tier: 'wooden' | 'captain' | 'royal',
): { cost: number; result: ChestRewardResult } {
  const cost = tier === 'wooden' ? 100 : tier === 'captain' ? 200 : 350;
  const pool: Array<{ kind: CosmeticKind; id: string; nameEn: string; nameUr: string; price: number }> = [
    ...SKIN_COLOR_OPTIONS.filter((s) => s.price > 0).map((s) => ({
      kind: 'skin' as const,
      id: s.hex,
      nameEn: s.nameEn,
      nameUr: s.nameUr,
      price: s.price,
    })),
    ...HAT_OPTIONS.filter((h) => h.price > 0).map((h) => ({
      kind: 'hat' as const,
      id: h.id,
      nameEn: h.nameEn,
      nameUr: h.nameUr,
      price: h.price,
    })),
    ...VISOR_OPTIONS.filter((v) => v.price > 0).map((v) => ({
      kind: 'visor' as const,
      id: v.id,
      nameEn: v.nameEn,
      nameUr: v.nameUr,
      price: v.price,
    })),
    ...PET_OPTIONS.filter((p) => p.price > 0).map((p) => ({
      kind: 'pet' as const,
      id: p.id,
      nameEn: p.nameEn,
      nameUr: p.nameUr,
      price: p.price,
    })),
    ...TRAIL_OPTIONS.filter((t) => t.price > 0).map((t) => ({
      kind: 'trail' as const,
      id: t.id,
      nameEn: t.nameEn,
      nameUr: t.nameUr,
      price: t.price,
    })),
    ...OUTFIT_OPTIONS.filter((o) => o.price > 0).map((o) => ({
      kind: 'outfit' as const,
      id: o.id,
      nameEn: o.nameEn,
      nameUr: o.nameUr,
      price: o.price,
    })),
    ...WEAPON_SKIN_OPTIONS.filter((w) => w.price > 0).map((w) => ({
      kind: 'weapon' as const,
      id: w.id,
      nameEn: w.nameEn,
      nameUr: w.nameUr,
      price: w.price,
    })),
    ...FINISHER_OPTIONS.filter((f) => f.price > 0).map((f) => ({
      kind: 'finisher' as const,
      id: f.id,
      nameEn: f.nameEn,
      nameUr: f.nameUr,
      price: f.price,
    })),
  ];

  const minPrice = tier === 'royal' ? 180 : tier === 'captain' ? 110 : 0;
  const eligible = pool.filter((item) => item.price >= minPrice);
  const pick = eligible[Math.floor(Math.random() * eligible.length)] || pool[0];
  const itemKey = makeItemKey(pick.kind, pick.id);
  const alreadyOwned = (profile.ownedItems || []).includes(itemKey);
  const rarity: 'common' | 'rare' | 'legendary' =
    pick.price >= 240 ? 'legendary' : pick.price >= 140 ? 'rare' : 'common';
  const duplicateRefund = alreadyOwned ? Math.max(50, Math.round(cost * 0.6)) : 0;

  return {
    cost,
    result: {
      chestName: tier === 'royal' ? 'Royal Chest' : tier === 'captain' ? 'Captain Chest' : 'Wooden Chest',
      itemNameEn: pick.nameEn,
      itemNameUr: pick.nameUr,
      kind: pick.kind,
      itemKey,
      rarity,
      duplicateRefund,
    },
  };
}

export function saveReconnectRoom(info: ReconnectRoomInfo | null): void {
  try {
    if (!info) {
      sessionStorage.removeItem(RECONNECT_KEY);
    } else {
      sessionStorage.setItem(RECONNECT_KEY, JSON.stringify(info));
    }
  } catch {
    // ignore storage errors
  }
}

export function loadReconnectRoom(): ReconnectRoomInfo | null {
  try {
    const raw = sessionStorage.getItem(RECONNECT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ReconnectRoomInfo;
    if (Date.now() - parsed.savedAt > 30 * 60 * 1000) {
      sessionStorage.removeItem(RECONNECT_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function generateVictoryCardDataUrl(
  gameOver: GameOverSummary,
  playerName: string,
  rankTitle: string,
): string {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 540;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const grad = ctx.createLinearGradient(0, 0, 960, 540);
  grad.addColorStop(0, '#070b12');
  grad.addColorStop(0.55, gameOver.winner === 'jester' ? '#3b0764' : gameOver.winner === 'crewmate' ? '#064e3b' : '#4c0519');
  grad.addColorStop(1, '#0c1320');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 960, 540);

  ctx.strokeStyle = '#d4a353';
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, 912, 492);

  ctx.fillStyle = '#d4a353';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('WHO RU  •  FARFX GAMES  •  v1.4.0', 60, 82);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 62px serif';
  const heading =
    gameOver.winner === 'jester'
      ? 'JESTER VICTORY!'
      : gameOver.winner === 'crewmate'
        ? 'CREWMATES WIN!'
        : 'IMPOSTERS WIN!';
  ctx.fillText(heading, 60, 175);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '26px sans-serif';
  ctx.fillText(gameOver.reasonEn.slice(0, 62), 60, 228);

  ctx.fillStyle = 'rgba(7,11,18,0.75)';
  ctx.fillRect(60, 275, 840, 165);
  ctx.strokeStyle = 'rgba(212,163,83,0.4)';
  ctx.lineWidth = 2;
  ctx.strokeRect(60, 275, 840, 165);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`${playerName}  (${rankTitle})`, 90, 330);

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 26px monospace';
  const coins = gameOver.xpReward?.coinsEarned ?? 0;
  const xp = gameOver.xpReward?.totalEarned ?? 0;
  const tr = gameOver.xpReward?.trophiesEarned ?? 0;
  ctx.fillText(`+${xp} XP   |   +${coins} COINS   |   ${tr >= 0 ? '+' : ''}${tr} TROPHIES`, 90, 385);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '20px sans-serif';
  ctx.fillText('Play Who RU — 3D Social Deduction (Mobile & PC Cross-Play)', 60, 482);

  return canvas.toDataURL('image/png');
}

export function makeRoomShareUrl(code: string): string {
  try {
    const base = `${window.location.origin}${window.location.pathname}`;
    return `${base}?join=${encodeURIComponent(code.toUpperCase())}`;
  } catch {
    return `?join=${encodeURIComponent(code.toUpperCase())}`;
  }
}

export function buildQrMatrix(text: string, size = 15): boolean[][] {
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const border = r === 0 || r === 4 || c === 0 || c === 4;
        const center = r === 2 && c === 2;
        if (r0 + r < size && c0 + c < size) grid[r0 + r][c0 + c] = border || center;
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 5);
  drawFinder(size - 5, 0);

  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inFinder = (r < 6 && c < 6) || (r < 6 && c >= size - 6) || (r >= size - 6 && c < 6);
      if (inFinder) continue;
      hash = Math.imul(hash ^ (r * 31 + c * 17), 16777619);
      grid[r][c] = (Math.abs(hash) % 10) < 5;
    }
  }
  return grid;
}
