import type { HatId, MatchXpReward, VisorId } from '../types/game';

const PROFILE_STORAGE_KEY = 'whoru_farfx_profile_v1';

export interface SkinColorOption {
  hex: string;
  nameEn: string;
  nameUr: string;
  unlockLevel: number;
}

export interface CosmeticOption<T extends string> {
  id: T;
  nameEn: string;
  nameUr: string;
  unlockLevel: number;
}

export interface PlayerProfile {
  xp: number;
  matchesPlayed: number;
  wins: number;
  kills: number;
  tasksDone: number;
  skinColor: string;
  hatId: HatId;
  visorId: VisorId;
}

export const SKIN_COLOR_OPTIONS: SkinColorOption[] = [
  { hex: '#e11d48', nameEn: 'Crimson Guard', nameUr: 'Surkh Sipahi', unlockLevel: 1 },
  { hex: '#2563eb', nameEn: 'Cobalt Sailor', nameUr: 'Neela Mallah', unlockLevel: 1 },
  { hex: '#10b981', nameEn: 'Emerald Medic', nameUr: 'Sabz Doctor', unlockLevel: 1 },
  { hex: '#f59e0b', nameEn: 'Amber Brass', nameUr: 'Sunehri Brass', unlockLevel: 1 },
  { hex: '#8b5cf6', nameEn: 'Violet Mystic', nameUr: 'Banafshi Raaz', unlockLevel: 1 },
  { hex: '#06b6d4', nameEn: 'Abyssal Cyan', nameUr: 'Samandari Cyan', unlockLevel: 1 },
  { hex: '#ec4899', nameEn: 'Coral Rose', nameUr: 'Gulabi Coral', unlockLevel: 1 },
  { hex: '#e2e8f0', nameEn: 'Ivory Admiral', nameUr: 'Safed Admiral', unlockLevel: 1 },
  { hex: '#fbbf24', nameEn: 'Sovereign Gold', nameUr: 'Shahi Sona', unlockLevel: 2 },
  { hex: '#14b8a6', nameEn: 'Deep Kraken', nameUr: 'Gehra Kraken', unlockLevel: 3 },
  { hex: '#991b1b', nameEn: 'Corsair Maroon', nameUr: 'Qazzaq Surkh', unlockLevel: 4 },
  { hex: '#94a3b8', nameEn: 'Phantom Steel', nameUr: 'Bhoot Steel', unlockLevel: 5 },
];

export const HAT_OPTIONS: CosmeticOption<HatId>[] = [
  { id: 'none', nameEn: 'No Hat', nameUr: 'Bina Topi', unlockLevel: 1 },
  { id: 'beanie', nameEn: 'Deck Beanie', nameUr: 'Mallah Cap', unlockLevel: 1 },
  { id: 'captain_cap', nameEn: 'Officer Peak Cap', nameUr: 'Captain Topi', unlockLevel: 1 },
  { id: 'chef_hat', nameEn: 'Galley Chef Toque', nameUr: 'Bawarchi Topi', unlockLevel: 2 },
  { id: 'pirate_hat', nameEn: 'Corsair Tricorn', nameUr: 'Qazzaq Hat', unlockLevel: 3 },
  { id: 'diving_helm', nameEn: 'Brass Diving Helm', nameUr: 'Ghota-Khor Helm', unlockLevel: 4 },
  { id: 'crown', nameEn: 'Sovereign Crown', nameUr: 'Shahi Taj', unlockLevel: 6 },
];

export const VISOR_OPTIONS: CosmeticOption<VisorId>[] = [
  { id: 'standard', nameEn: 'Ocean Visor', nameUr: 'Aam Sheesha', unlockLevel: 1 },
  { id: 'eyepatch', nameEn: 'Pirate Eyepatch', nameUr: 'Aankh Patti', unlockLevel: 1 },
  { id: 'gold_shades', nameEn: 'Golden Shades', nameUr: 'Sunehri Chashma', unlockLevel: 2 },
  { id: 'night_goggles', nameEn: 'Sonar Goggles', nameUr: 'Sonar Ainak', unlockLevel: 3 },
  { id: 'monocle', nameEn: 'Brass Monocle', nameUr: 'Shahi Monocle', unlockLevel: 5 },
];

export const DEFAULT_PROFILE: PlayerProfile = {
  xp: 0,
  matchesPlayed: 0,
  wins: 0,
  kills: 0,
  tasksDone: 0,
  skinColor: '#2563eb',
  hatId: 'captain_cap',
  visorId: 'standard',
};

export function xpRequiredForLevel(level: number): number {
  if (level <= 1) return 0;
  // Smooth progression: L2=100, L3=240, L4=420, L5=640, L6=900...
  return (level - 1) * (80 + (level - 1) * 20);
}

export function getLevelInfo(xp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
  rankEn: string;
  rankUr: string;
} {
  let level = 1;
  while (level < 50 && xp >= xpRequiredForLevel(level + 1)) {
    level++;
  }
  const floorXp = xpRequiredForLevel(level);
  const ceilXp = xpRequiredForLevel(level + 1);
  const span = Math.max(1, ceilXp - floorXp);
  const progressPct = Math.min(100, Math.max(0, Math.round(((xp - floorXp) / span) * 100)));

  const ranks: Array<[number, string, string]> = [
    [1, 'Deckhand', 'Naya Mallah'],
    [2, 'Sailor', 'Samandari Sipahi'],
    [3, 'Quartermaster', 'Kaman-dar'],
    [4, 'Bosun', 'Jahaz Sardar'],
    [5, 'First Mate', 'Naib Captain'],
    [6, 'Captain', 'Shahi Captain'],
    [8, 'Commodore', 'Bada Commodore'],
    [10, 'Admiral', 'Samandari Admiral'],
  ];
  let rankEn = 'Deckhand';
  let rankUr = 'Naya Mallah';
  for (const [minLv, en, ur] of ranks) {
    if (level >= minLv) {
      rankEn = en;
      rankUr = ur;
    }
  }

  return {
    level,
    currentLevelXp: xp - floorXp,
    nextLevelXp: ceilXp - floorXp,
    progressPct,
    rankEn,
    rankUr,
  };
}

export function loadPlayerProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_PROFILE;
}

export function savePlayerProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage errors
  }
}

export function awardMatchXp(
  current: PlayerProfile,
  params: {
    won: boolean;
    aliveAtEnd: boolean;
    tasksCompleted: number;
    killsEarned: number;
    isMultiplayer: boolean;
  },
): { updatedProfile: PlayerProfile; reward: MatchXpReward } {
  const breakdown: Array<{ labelEn: string; labelUr: string; amount: number }> = [
    { labelEn: 'Voyage Completed', labelUr: 'Safar Mukammal', amount: 45 },
  ];
  if (params.won) {
    breakdown.push({ labelEn: 'Victory Bonus', labelUr: 'Jeet ka Inam', amount: 85 });
  }
  if (params.aliveAtEnd) {
    breakdown.push({ labelEn: 'Survived Match', labelUr: 'Zinda Bachne ka Inam', amount: 25 });
  }
  if (params.tasksCompleted > 0) {
    breakdown.push({
      labelEn: `Tasks (${params.tasksCompleted})`,
      labelUr: `Kaam (${params.tasksCompleted})`,
      amount: params.tasksCompleted * 20,
    });
  }
  if (params.killsEarned > 0) {
    breakdown.push({
      labelEn: `Eliminations (${params.killsEarned})`,
      labelUr: `Shikar (${params.killsEarned})`,
      amount: params.killsEarned * 35,
    });
  }
  if (params.isMultiplayer) {
    breakdown.push({ labelEn: 'Multiplayer Bonus', labelUr: 'Multiplayer Bonus', amount: 30 });
  }

  const totalEarned = breakdown.reduce((sum, item) => sum + item.amount, 0);
  const oldXp = current.xp;
  const newXp = oldXp + totalEarned;
  const oldLevel = getLevelInfo(oldXp).level;
  const newLevel = getLevelInfo(newXp).level;

  const newlyUnlockedNames: string[] = [];
  if (newLevel > oldLevel) {
    SKIN_COLOR_OPTIONS.forEach((c) => {
      if (c.unlockLevel > oldLevel && c.unlockLevel <= newLevel) newlyUnlockedNames.push(c.nameEn);
    });
    HAT_OPTIONS.forEach((h) => {
      if (h.unlockLevel > oldLevel && h.unlockLevel <= newLevel) newlyUnlockedNames.push(h.nameEn);
    });
    VISOR_OPTIONS.forEach((v) => {
      if (v.unlockLevel > oldLevel && v.unlockLevel <= newLevel) newlyUnlockedNames.push(v.nameEn);
    });
  }

  const updatedProfile: PlayerProfile = {
    ...current,
    xp: newXp,
    matchesPlayed: current.matchesPlayed + 1,
    wins: current.wins + (params.won ? 1 : 0),
    kills: current.kills + params.killsEarned,
    tasksDone: current.tasksDone + params.tasksCompleted,
  };
  savePlayerProfile(updatedProfile);

  return {
    updatedProfile,
    reward: {
      totalEarned,
      oldXp,
      newXp,
      oldLevel,
      newLevel,
      breakdown,
      newlyUnlockedNames,
    },
  };
}
