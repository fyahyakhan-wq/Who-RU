import type {
  FinisherId,
  HatId,
  MatchXpReward,
  OutfitId,
  PetId,
  TrailId,
  VisorId,
  WeaponSkinId,
} from '../types/game';

const PROFILE_STORAGE_KEY = 'whoru_farfx_profile_v1';

export interface SkinColorOption {
  hex: string;
  nameEn: string;
  nameUr: string;
  unlockLevel: number;
  price: number;
}

export interface CosmeticOption<T extends string> {
  id: T;
  nameEn: string;
  nameUr: string;
  unlockLevel: number;
  price: number;
}

export interface PlayerProfile {
  xp: number;
  coins: number;
  trophies: number;
  matchesPlayed: number;
  wins: number;
  kills: number;
  tasksDone: number;
  skinColor: string;
  hatId: HatId;
  visorId: VisorId;
  petId: PetId;
  trailId: TrailId;
  outfitId: OutfitId;
  weaponSkinId: WeaponSkinId;
  finisherId: FinisherId;
  ownedItems: string[];
}

export const SKIN_COLOR_OPTIONS: SkinColorOption[] = [
  { hex: '#e11d48', nameEn: 'Crimson Guard', nameUr: 'Surkh Sipahi', unlockLevel: 1, price: 0 },
  { hex: '#2563eb', nameEn: 'Cobalt Sailor', nameUr: 'Neela Mallah', unlockLevel: 1, price: 0 },
  { hex: '#10b981', nameEn: 'Emerald Medic', nameUr: 'Sabz Doctor', unlockLevel: 1, price: 0 },
  { hex: '#f59e0b', nameEn: 'Amber Brass', nameUr: 'Sunehri Brass', unlockLevel: 1, price: 0 },
  { hex: '#8b5cf6', nameEn: 'Violet Mystic', nameUr: 'Banafshi Raaz', unlockLevel: 1, price: 0 },
  { hex: '#06b6d4', nameEn: 'Abyssal Cyan', nameUr: 'Samandari Cyan', unlockLevel: 1, price: 0 },
  { hex: '#ec4899', nameEn: 'Coral Rose', nameUr: 'Gulabi Coral', unlockLevel: 1, price: 0 },
  { hex: '#e2e8f0', nameEn: 'Ivory Admiral', nameUr: 'Safed Admiral', unlockLevel: 1, price: 0 },
  { hex: '#fbbf24', nameEn: 'Sovereign Gold', nameUr: 'Shahi Sona', unlockLevel: 2, price: 80 },
  { hex: '#14b8a6', nameEn: 'Deep Kraken', nameUr: 'Gehra Kraken', unlockLevel: 3, price: 110 },
  { hex: '#991b1b', nameEn: 'Corsair Maroon', nameUr: 'Qazzaq Surkh', unlockLevel: 4, price: 130 },
  { hex: '#94a3b8', nameEn: 'Phantom Steel', nameUr: 'Bhoot Steel', unlockLevel: 5, price: 150 },
  { hex: '#0f172a', nameEn: 'Midnight Obsidian', nameUr: 'Kaali Raat', unlockLevel: 6, price: 180 },
  { hex: '#f97316', nameEn: 'Solar Flare', nameUr: 'Aatish Narangi', unlockLevel: 7, price: 200 },
];

export const HAT_OPTIONS: CosmeticOption<HatId>[] = [
  { id: 'none', nameEn: 'No Hat', nameUr: 'Bina Topi', unlockLevel: 1, price: 0 },
  { id: 'beanie', nameEn: 'Deck Beanie', nameUr: 'Mallah Cap', unlockLevel: 1, price: 0 },
  { id: 'captain_cap', nameEn: 'Officer Peak Cap', nameUr: 'Captain Topi', unlockLevel: 1, price: 0 },
  { id: 'chef_hat', nameEn: 'Galley Chef Toque', nameUr: 'Bawarchi Topi', unlockLevel: 2, price: 90 },
  { id: 'pirate_hat', nameEn: 'Corsair Tricorn', nameUr: 'Qazzaq Hat', unlockLevel: 3, price: 140 },
  { id: 'top_hat', nameEn: 'Victorian Top Hat', nameUr: 'Shahi Top Hat', unlockLevel: 3, price: 150 },
  { id: 'diving_helm', nameEn: 'Brass Diving Helm', nameUr: 'Ghota-Khor Helm', unlockLevel: 4, price: 180 },
  { id: 'viking_helm', nameEn: 'Viking Sea Helm', nameUr: 'Viking Helm', unlockLevel: 5, price: 220 },
  { id: 'wizard_hat', nameEn: 'Storm Wizard Hat', nameUr: 'Jadu Topi', unlockLevel: 5, price: 240 },
  { id: 'crown', nameEn: 'Sovereign Crown', nameUr: 'Shahi Taj', unlockLevel: 6, price: 320 },
  { id: 'halo', nameEn: 'Starlight Halo', nameUr: 'Noorani Halo', unlockLevel: 7, price: 360 },
];

export const VISOR_OPTIONS: CosmeticOption<VisorId>[] = [
  { id: 'standard', nameEn: 'Ocean Visor', nameUr: 'Aam Sheesha', unlockLevel: 1, price: 0 },
  { id: 'eyepatch', nameEn: 'Pirate Eyepatch', nameUr: 'Aankh Patti', unlockLevel: 1, price: 0 },
  { id: 'gold_shades', nameEn: 'Golden Shades', nameUr: 'Sunehri Chashma', unlockLevel: 2, price: 85 },
  { id: 'captain_shades', nameEn: 'Aviator Shades', nameUr: 'Captain Ainak', unlockLevel: 2, price: 95 },
  { id: 'night_goggles', nameEn: 'Sonar Goggles', nameUr: 'Sonar Ainak', unlockLevel: 3, price: 130 },
  { id: 'diver_mask', nameEn: 'Deep Diver Mask', nameUr: 'Ghota Mask', unlockLevel: 4, price: 160 },
  { id: 'monocle', nameEn: 'Brass Monocle', nameUr: 'Shahi Monocle', unlockLevel: 5, price: 175 },
  { id: 'cyber_visor', nameEn: 'Neon Cyber Visor', nameUr: 'Cyber Visor', unlockLevel: 5, price: 220 },
  { id: 'masquerade', nameEn: 'Grand Masquerade', nameUr: 'Shahi Naqab', unlockLevel: 6, price: 260 },
];

export const PET_OPTIONS: CosmeticOption<PetId>[] = [
  { id: 'none', nameEn: 'No Pet', nameUr: 'Koi Pet Nahi', unlockLevel: 1, price: 0 },
  { id: 'ship_cat', nameEn: 'Ship Cat', nameUr: 'Jahazi Billi', unlockLevel: 1, price: 60 },
  { id: 'parrot', nameEn: 'Golden Parrot', nameUr: 'Sunehri Tota', unlockLevel: 2, price: 120 },
  { id: 'sea_pup', nameEn: 'Deck Sea Pup', nameUr: 'Pyara Kutta', unlockLevel: 3, price: 180 },
  { id: 'brass_drone', nameEn: 'Brass Compass Bot', nameUr: 'Brass Drone', unlockLevel: 4, price: 240 },
  { id: 'mini_kraken', nameEn: 'Baby Kraken', nameUr: 'Chhota Kraken', unlockLevel: 6, price: 350 },
];

export const TRAIL_OPTIONS: CosmeticOption<TrailId>[] = [
  { id: 'none', nameEn: 'No Trail', nameUr: 'Koi Trail Nahi', unlockLevel: 1, price: 0 },
  { id: 'golden_sparkles', nameEn: 'Golden Sparkles', nameUr: 'Sunehri Chamak', unlockLevel: 1, price: 75 },
  { id: 'sea_bubbles', nameEn: 'Sea Bubbles', nameUr: 'Samandari Bulbulay', unlockLevel: 2, price: 110 },
  { id: 'shadow_smoke', nameEn: 'Shadow Smoke', nameUr: 'Kaala Dhuwan', unlockLevel: 3, price: 160 },
  { id: 'emerald_mist', nameEn: 'Ghost Mist', nameUr: 'Bhoot Dhund', unlockLevel: 4, price: 200 },
  { id: 'storm_lightning', nameEn: 'Storm Sparks', nameUr: 'Toofani Bijli', unlockLevel: 5, price: 260 },
];

export const OUTFIT_OPTIONS: CosmeticOption<OutfitId>[] = [
  { id: 'standard', nameEn: 'Crew Tunic', nameUr: 'Aam Libas', unlockLevel: 1, price: 0 },
  { id: 'admiral_coat', nameEn: 'Admiral Coat', nameUr: 'Admiral Coat', unlockLevel: 2, price: 120 },
  { id: 'shadow_ninja', nameEn: 'Shadow Ninja', nameUr: 'Khufiya Ninja', unlockLevel: 3, price: 180 },
  { id: 'deep_diver', nameEn: 'Deep Diver Suit', nameUr: 'Ghota-Khor Suit', unlockLevel: 4, price: 220 },
  { id: 'royal_pharaoh', nameEn: 'Royal Pharaoh', nameUr: 'Shahi Firaun', unlockLevel: 5, price: 280 },
  { id: 'cyber_pirate', nameEn: 'Cyber Pirate', nameUr: 'Cyber Qazzaq', unlockLevel: 6, price: 340 },
];

export const WEAPON_SKIN_OPTIONS: CosmeticOption<WeaponSkinId>[] = [
  { id: 'classic_steel', nameEn: 'Classic Steel', nameUr: 'Aam Steel', unlockLevel: 1, price: 0 },
  { id: 'golden_cutlass', nameEn: 'Golden Cutlass', nameUr: 'Sunehri Talwar', unlockLevel: 2, price: 95 },
  { id: 'kraken_fang', nameEn: 'Kraken Fang', nameUr: 'Kraken Dant', unlockLevel: 4, price: 185 },
  { id: 'frost_blade', nameEn: 'Frost Blade', nameUr: 'Barfeela Chaku', unlockLevel: 5, price: 225 },
  { id: 'solar_wrench', nameEn: 'Solar Edge', nameUr: 'Aatish Blade', unlockLevel: 6, price: 280 },
];

export const FINISHER_OPTIONS: CosmeticOption<FinisherId>[] = [
  { id: 'cutlass', nameEn: 'Swift Cutlass', nameUr: 'Tez Talwar', unlockLevel: 1, price: 0 },
  { id: 'anchor', nameEn: 'Anchor Slam', nameUr: 'Langar Zarb', unlockLevel: 2, price: 130 },
  { id: 'lantern', nameEn: 'Lantern Blaze', nameUr: 'Lalten Aag', unlockLevel: 4, price: 190 },
];

export const DEFAULT_PROFILE: PlayerProfile = {
  xp: 0,
  coins: 160,
  trophies: 120,
  matchesPlayed: 0,
  wins: 0,
  kills: 0,
  tasksDone: 0,
  skinColor: '#2563eb',
  hatId: 'captain_cap',
  visorId: 'standard',
  petId: 'none',
  trailId: 'none',
  outfitId: 'standard',
  weaponSkinId: 'classic_steel',
  finisherId: 'cutlass',
  ownedItems: [],
};

export type CosmeticKind = 'skin' | 'hat' | 'visor' | 'pet' | 'trail' | 'outfit' | 'weapon' | 'finisher';

export function makeItemKey(kind: CosmeticKind, id: string): string {
  return `${kind}:${id.toLowerCase()}`;
}

export function isCosmeticUnlocked(
  profile: PlayerProfile,
  kind: CosmeticKind,
  id: string,
  unlockLevel: number,
  price: number,
): boolean {
  if (price === 0 && unlockLevel <= 1) return true;
  if (price === 0) return true;
  const level = getLevelInfo(profile.xp).level;
  if (level >= unlockLevel) return true;
  return (profile.ownedItems || []).includes(makeItemKey(kind, id));
}

export function xpRequiredForLevel(level: number): number {
  if (level <= 1) return 0;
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
      const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
      return {
        ...DEFAULT_PROFILE,
        ...parsed,
        coins: Number.isFinite(parsed.coins) ? Math.max(0, Math.floor(parsed.coins!)) : DEFAULT_PROFILE.coins,
        trophies: Number.isFinite(parsed.trophies) ? Math.max(0, Math.floor(parsed.trophies!)) : DEFAULT_PROFILE.trophies,
        petId: parsed.petId || 'none',
        trailId: parsed.trailId || 'none',
        outfitId: parsed.outfitId || 'standard',
        weaponSkinId: parsed.weaponSkinId || 'classic_steel',
        finisherId: parsed.finisherId || 'cutlass',
        ownedItems: Array.isArray(parsed.ownedItems) ? parsed.ownedItems : [],
      };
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
    cursedArtifactBonus?: boolean;
    isRanked?: boolean;
  },
): { updatedProfile: PlayerProfile; reward: MatchXpReward } {
  const breakdown: Array<{ labelEn: string; labelUr: string; amount: number }> = [
    { labelEn: 'Voyage Completed', labelUr: 'Safar Mukammal', amount: 45 },
  ];
  let coinsEarned = 35;
  let trophiesEarned = params.won ? 28 : params.isRanked ? -8 : 6;

  if (params.won) {
    breakdown.push({ labelEn: 'Victory Bonus', labelUr: 'Jeet ka Inam', amount: 85 });
    coinsEarned += 75;
  }
  if (params.aliveAtEnd) {
    breakdown.push({ labelEn: 'Survived Match', labelUr: 'Zinda Bachne ka Inam', amount: 25 });
    coinsEarned += 20;
    trophiesEarned += 4;
  }
  if (params.tasksCompleted > 0) {
    breakdown.push({
      labelEn: `Tasks (${params.tasksCompleted})`,
      labelUr: `Kaam (${params.tasksCompleted})`,
      amount: params.tasksCompleted * 20,
    });
    coinsEarned += params.tasksCompleted * 15;
    trophiesEarned += params.tasksCompleted * 2;
  }
  if (params.killsEarned > 0) {
    breakdown.push({
      labelEn: `Eliminations (${params.killsEarned})`,
      labelUr: `Shikar (${params.killsEarned})`,
      amount: params.killsEarned * 35,
    });
    coinsEarned += params.killsEarned * 25;
    trophiesEarned += params.killsEarned * 5;
  }
  if (params.isMultiplayer) {
    breakdown.push({ labelEn: 'Multiplayer Bonus', labelUr: 'Multiplayer Bonus', amount: 30 });
    coinsEarned += 40;
  }
  if (params.cursedArtifactBonus) {
    breakdown.push({ labelEn: 'Cursed Artifact Bonus', labelUr: 'Shahi Artifact Bonus', amount: 60 });
    coinsEarned += 90;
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
    PET_OPTIONS.forEach((p) => {
      if (p.unlockLevel > oldLevel && p.unlockLevel <= newLevel) newlyUnlockedNames.push(p.nameEn);
    });
    TRAIL_OPTIONS.forEach((t) => {
      if (t.unlockLevel > oldLevel && t.unlockLevel <= newLevel) newlyUnlockedNames.push(t.nameEn);
    });
    OUTFIT_OPTIONS.forEach((o) => {
      if (o.unlockLevel > oldLevel && o.unlockLevel <= newLevel) newlyUnlockedNames.push(o.nameEn);
    });
    WEAPON_SKIN_OPTIONS.forEach((w) => {
      if (w.unlockLevel > oldLevel && w.unlockLevel <= newLevel) newlyUnlockedNames.push(w.nameEn);
    });
    FINISHER_OPTIONS.forEach((f) => {
      if (f.unlockLevel > oldLevel && f.unlockLevel <= newLevel) newlyUnlockedNames.push(f.nameEn);
    });
  }

  const updatedProfile: PlayerProfile = {
    ...current,
    xp: newXp,
    coins: (current.coins || 0) + coinsEarned,
    trophies: Math.max(0, (current.trophies || 0) + trophiesEarned),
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
      coinsEarned,
      trophiesEarned,
      oldXp,
      newXp,
      oldLevel,
      newLevel,
      breakdown,
      newlyUnlockedNames,
    },
  };
}
