import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore';
import type { HatId, PetId, VisorId } from '../types/game';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  HAT_OPTIONS,
  PET_OPTIONS,
  SKIN_COLOR_OPTIONS,
  VISOR_OPTIONS,
  type PlayerProfile,
} from './progression';

const VALID_SKIN_SET = new Set(SKIN_COLOR_OPTIONS.map((c) => c.hex.toLowerCase()));
const VALID_HAT_SET = new Set<string>(HAT_OPTIONS.map((h) => h.id));
const VALID_VISOR_SET = new Set<string>(VISOR_OPTIONS.map((v) => v.id));
const VALID_PET_SET = new Set<string>(PET_OPTIONS.map((p) => p.id));

interface CloudUserProfileDoc {
  uid: string;
  displayName: string;
  photoUrl?: string;
  xp: number;
  coins?: number;
  matchesPlayed: number;
  wins: number;
  kills: number;
  tasksDone: number;
  skinColor: string;
  hatId: string;
  visorId: string;
  petId?: string;
  ownedItems?: string[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

function sanitizeDisplayName(name: string): string {
  const clean = name.trim().slice(0, 32);
  return clean || 'Captain';
}

function sanitizeSkinColor(hex: string): string {
  const lower = String(hex || '').trim().toLowerCase();
  if (VALID_SKIN_SET.has(lower) && /^#[0-9a-f]{6}$/.test(lower)) {
    return lower;
  }
  return '#2563eb';
}

function sanitizeHatId(id: string): HatId {
  return (VALID_HAT_SET.has(id) ? id : 'captain_cap') as HatId;
}

function sanitizeVisorId(id: string): VisorId {
  return (VALID_VISOR_SET.has(id) ? id : 'standard') as VisorId;
}

function sanitizePetId(id?: string): PetId {
  return (id && VALID_PET_SET.has(id) ? id : 'none') as PetId;
}

function sanitizeOwnedItems(list?: unknown): string[] {
  if (!Array.isArray(list)) return [];
  const clean: string[] = [];
  for (const item of list) {
    if (typeof item === 'string' && item.length <= 48 && !clean.includes(item)) {
      clean.push(item);
      if (clean.length >= 120) break;
    }
  }
  return clean;
}

function clampStat(val: number, max: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(max, Math.floor(val)));
}

export async function loadOrCreateCloudProfile(params: {
  uid: string;
  authDisplayName: string | null;
  authPhotoUrl: string | null;
  localProfile: PlayerProfile;
  localName: string;
}): Promise<{
  profile: PlayerProfile;
  displayName: string;
  existed: boolean;
}> {
  const path = `users/${params.uid}`;
  const ref = doc(db, 'users', params.uid);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const displayName = sanitizeDisplayName(
        params.authDisplayName || params.localName || 'Captain',
      );
      const cleanProfile: PlayerProfile = {
        xp: clampStat(params.localProfile.xp, 10000000),
        coins: clampStat(params.localProfile.coins ?? 120, 10000000),
        matchesPlayed: clampStat(params.localProfile.matchesPlayed, 1000000),
        wins: clampStat(params.localProfile.wins, 1000000),
        kills: clampStat(params.localProfile.kills, 1000000),
        tasksDone: clampStat(params.localProfile.tasksDone, 1000000),
        skinColor: sanitizeSkinColor(params.localProfile.skinColor),
        hatId: sanitizeHatId(params.localProfile.hatId),
        visorId: sanitizeVisorId(params.localProfile.visorId),
        petId: sanitizePetId(params.localProfile.petId),
        ownedItems: sanitizeOwnedItems(params.localProfile.ownedItems),
      };

      const payload: Record<string, unknown> = {
        uid: params.uid,
        displayName,
        xp: cleanProfile.xp,
        coins: cleanProfile.coins,
        matchesPlayed: cleanProfile.matchesPlayed,
        wins: cleanProfile.wins,
        kills: cleanProfile.kills,
        tasksDone: cleanProfile.tasksDone,
        skinColor: cleanProfile.skinColor,
        hatId: cleanProfile.hatId,
        visorId: cleanProfile.visorId,
        petId: cleanProfile.petId,
        ownedItems: cleanProfile.ownedItems,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (params.authPhotoUrl && params.authPhotoUrl.length <= 512) {
        payload.photoUrl = params.authPhotoUrl;
      }

      await setDoc(ref, payload);
      return { profile: cleanProfile, displayName, existed: false };
    }

    const data = snap.data() as CloudUserProfileDoc;
    const mergedOwned = sanitizeOwnedItems([
      ...(data.ownedItems || []),
      ...(params.localProfile.ownedItems || []),
    ]);
    const mergedProfile: PlayerProfile = {
      xp: Math.max(clampStat(data.xp, 10000000), clampStat(params.localProfile.xp, 10000000)),
      coins: Math.max(
        clampStat(data.coins ?? 120, 10000000),
        clampStat(params.localProfile.coins ?? 0, 10000000),
      ),
      matchesPlayed: Math.max(
        clampStat(data.matchesPlayed, 1000000),
        clampStat(params.localProfile.matchesPlayed, 1000000),
      ),
      wins: Math.max(clampStat(data.wins, 1000000), clampStat(params.localProfile.wins, 1000000)),
      kills: Math.max(clampStat(data.kills, 1000000), clampStat(params.localProfile.kills, 1000000)),
      tasksDone: Math.max(
        clampStat(data.tasksDone, 1000000),
        clampStat(params.localProfile.tasksDone, 1000000),
      ),
      skinColor: sanitizeSkinColor(data.skinColor),
      hatId: sanitizeHatId(data.hatId),
      visorId: sanitizeVisorId(data.visorId),
      petId: sanitizePetId(data.petId || params.localProfile.petId),
      ownedItems: mergedOwned,
    };

    const resolvedName = sanitizeDisplayName(
      data.displayName || params.authDisplayName || params.localName,
    );

    if (
      mergedProfile.xp > clampStat(data.xp, 10000000) ||
      mergedProfile.coins > clampStat(data.coins ?? 0, 10000000) ||
      mergedOwned.length > (data.ownedItems || []).length
    ) {
      await updateDoc(ref, {
        xp: mergedProfile.xp,
        coins: mergedProfile.coins,
        matchesPlayed: mergedProfile.matchesPlayed,
        wins: mergedProfile.wins,
        kills: mergedProfile.kills,
        tasksDone: mergedProfile.tasksDone,
        ownedItems: mergedOwned,
        updatedAt: serverTimestamp(),
      });
    }

    return {
      profile: mergedProfile,
      displayName: resolvedName,
      existed: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudProfileUpdate(params: {
  uid: string;
  displayName: string;
  photoUrl?: string | null;
  profile: PlayerProfile;
}): Promise<void> {
  const path = `users/${params.uid}`;
  const ref = doc(db, 'users', params.uid);

  const patch: Record<string, unknown> = {
    displayName: sanitizeDisplayName(params.displayName),
    xp: clampStat(params.profile.xp, 10000000),
    coins: clampStat(params.profile.coins ?? 0, 10000000),
    matchesPlayed: clampStat(params.profile.matchesPlayed, 1000000),
    wins: clampStat(params.profile.wins, 1000000),
    kills: clampStat(params.profile.kills, 1000000),
    tasksDone: clampStat(params.profile.tasksDone, 1000000),
    skinColor: sanitizeSkinColor(params.profile.skinColor),
    hatId: sanitizeHatId(params.profile.hatId),
    visorId: sanitizeVisorId(params.profile.visorId),
    petId: sanitizePetId(params.profile.petId),
    ownedItems: sanitizeOwnedItems(params.profile.ownedItems),
    updatedAt: serverTimestamp(),
  };

  if (params.photoUrl && params.photoUrl.length <= 512) {
    patch.photoUrl = params.photoUrl;
  }

  try {
    await updateDoc(ref, patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
