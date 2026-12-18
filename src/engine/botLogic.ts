import type { DeadBody, MapId, PlayerState, RoleId, ShipTask } from '../types/game';
import { getMapDefinition, getRoomAt } from './shipLayout';

export interface BotBrainState {
  targetWpId: string;
  prevWpId: string;
  pauseTimer: number;
  taskTimer: number;
  witnessedKillerId?: string;
  witnessedKillerName?: string;
  witnessedVictimName?: string;
  witnessedRoomName?: string;
  witnessReportTimer?: number;
}

export function recordKillWitnesses(
  killer: PlayerState,
  victim: PlayerState,
  players: PlayerState[],
  brains: Map<string, BotBrainState>,
  mapId: MapId = 'sovereign',
): void {
  const room = getRoomAt(victim.x, victim.z, mapId);
  for (const p of players) {
    if (!p.isBot || !p.alive || p.team !== 'crewmate' || p.id === killer.id || p.id === victim.id) continue;
    const dist = Math.hypot(p.x - victim.x, p.z - victim.z);
    if (dist <= 9.5) {
      const brain = brains.get(p.id);
      if (brain) {
        brain.witnessedKillerId = killer.id;
        brain.witnessedKillerName = killer.name;
        brain.witnessedVictimName = victim.name;
        brain.witnessedRoomName = room?.nameEn || 'the deck';
        brain.witnessReportTimer = 1.1;
      }
    }
  }
}

const CREW_ROLES: RoleId[] = ['captain', 'medic', 'engineer', 'navigator', 'sheriff', 'detective', 'jester'];
const IMPOSTER_ROLES: RoleId[] = ['assassin', 'saboteur', 'deceiver'];

export function assignRoles(
  playerIds: string[],
  imposterCount: number,
  seedRandom?: () => number,
  localPreference: 'random' | 'crewmate' | 'imposter' = 'random',
  specificRolePreference: 'random' | RoleId = 'random',
  forcedImposterIds?: string[],
): Record<string, { role: RoleId; team: 'crewmate' | 'imposter' }> {
  const rand = seedRandom || Math.random;
  const impCount = Math.min(Math.max(1, imposterCount), Math.max(1, Math.floor(playerIds.length / 3)));
  const result: Record<string, { role: RoleId; team: 'crewmate' | 'imposter' }> = {};

  if (forcedImposterIds && forcedImposterIds.length > 0) {
    const validForced = Array.from(new Set(forcedImposterIds)).filter((id) => playerIds.includes(id));
    if (validForced.length > 0) {
      const forcedSet = new Set(validForced);
      const shuffledImpRoles = [...IMPOSTER_ROLES].sort(() => rand() - 0.5);
      validForced.forEach((id, idx) => {
        result[id] = {
          role: shuffledImpRoles[idx % shuffledImpRoles.length],
          team: 'imposter',
        };
      });
      const crewIds = playerIds.filter((id) => !forcedSet.has(id)).sort(() => rand() - 0.5);
      crewIds.forEach((id, idx) => {
        const role = idx < CREW_ROLES.length ? CREW_ROLES[idx] : 'navigator';
        result[id] = { role, team: 'crewmate' };
      });
      return result;
    }
  }

  if (localPreference !== 'random' && playerIds.length > 0) {
    const localId = playerIds[0];
    const others = [...playerIds.slice(1)].sort(() => rand() - 0.5);

    if (localPreference === 'imposter') {
      const impIds = [localId, ...others.slice(0, Math.max(0, impCount - 1))];
      const crewIds = others.slice(Math.max(0, impCount - 1));
      const chosenImpRole =
        specificRolePreference !== 'random' && IMPOSTER_ROLES.includes(specificRolePreference)
          ? specificRolePreference
          : IMPOSTER_ROLES[Math.floor(rand() * IMPOSTER_ROLES.length)];
      impIds.forEach((id, idx) => {
        const pickRole =
          idx === 0
            ? chosenImpRole
            : IMPOSTER_ROLES[idx % IMPOSTER_ROLES.length];
        result[id] = { role: pickRole, team: 'imposter' };
      });
      crewIds.forEach((id, idx) => {
        const role = idx < CREW_ROLES.length ? CREW_ROLES[idx] : 'navigator';
        result[id] = { role, team: 'crewmate' };
      });
      return result;
    }

    if (localPreference === 'crewmate') {
      const impIds = others.slice(0, impCount);
      const crewIds = [localId, ...others.slice(impCount)];
      const chosenCrewRole =
        specificRolePreference !== 'random' && CREW_ROLES.includes(specificRolePreference)
          ? specificRolePreference
          : CREW_ROLES[Math.floor(rand() * CREW_ROLES.length)];
      impIds.forEach((id, idx) => {
        result[id] = { role: IMPOSTER_ROLES[idx % IMPOSTER_ROLES.length], team: 'imposter' };
      });
      crewIds.forEach((id, idx) => {
        const role =
          idx === 0
            ? chosenCrewRole
            : idx < CREW_ROLES.length
              ? CREW_ROLES[idx]
              : 'navigator';
        result[id] = { role, team: 'crewmate' };
      });
      return result;
    }
  }

  const shuffled = [...playerIds].sort(() => rand() - 0.5);
  shuffled.forEach((id, idx) => {
    if (idx < impCount) {
      const role = IMPOSTER_ROLES[idx % IMPOSTER_ROLES.length];
      result[id] = { role, team: 'imposter' };
    } else {
      const crewIdx = idx - impCount;
      const role = crewIdx < CREW_ROLES.length ? CREW_ROLES[crewIdx] : 'navigator';
      result[id] = { role, team: 'crewmate' };
    }
  });

  return result;
}

export function createInitialBotBrains(
  players: PlayerState[],
  mapId: MapId = 'sovereign',
): Map<string, BotBrainState> {
  const waypoints = getMapDefinition(mapId).waypoints;
  const brains = new Map<string, BotBrainState>();
  players.forEach((p, idx) => {
    if (p.isBot) {
      const startWp = waypoints[idx % waypoints.length];
      brains.set(p.id, {
        targetWpId: startWp.id,
        prevWpId: startWp.id,
        pauseTimer: 0.5 + Math.random() * 1.5,
        taskTimer: 4 + Math.random() * 6,
      });
    }
  });
  return brains;
}

export interface BotActionEvent {
  type: 'kill' | 'report' | 'task' | 'sabotage';
  actorId: string;
  targetId?: string;
  bodyId?: string;
}

export function stepBots(
  dt: number,
  players: PlayerState[],
  bodies: DeadBody[],
  tasks: ShipTask[],
  brains: Map<string, BotBrainState>,
  difficulty: 'casual' | 'smart' | 'ruthless',
  canAct: boolean,
  mapId: MapId = 'sovereign',
): BotActionEvent[] {
  const events: BotActionEvent[] = [];
  if (!canAct) return events;

  const waypoints = getMapDefinition(mapId).waypoints;
  const wpMap = new Map(waypoints.map((w) => [w.id, w]));
  const speedBase = difficulty === 'ruthless' ? 4.3 : difficulty === 'smart' ? 3.8 : 3.3;

  for (const bot of players) {
    if (!bot.isBot || !bot.alive) continue;

    if (bot.killCooldown > 0) bot.killCooldown = Math.max(0, bot.killCooldown - dt);
    if (bot.abilityCooldown > 0) bot.abilityCooldown = Math.max(0, bot.abilityCooldown - dt);

    const brain = brains.get(bot.id);
    if (!brain) continue;

    if (bot.team === 'crewmate') {
      if (brain.witnessReportTimer !== undefined) {
        brain.witnessReportTimer -= dt;
        const bodyForWitness = bodies.find((b) => !b.reported);
        if (brain.witnessReportTimer <= 0 && bodyForWitness) {
          brain.witnessReportTimer = undefined;
          events.push({ type: 'report', actorId: bot.id, bodyId: bodyForWitness.id });
          return events;
        }
      }
      const seenBody = bodies.find((b) => !b.reported && Math.hypot(b.x - bot.x, b.z - bot.z) < 5.0);
      if (seenBody && Math.random() < 0.14) {
        events.push({ type: 'report', actorId: bot.id, bodyId: seenBody.id });
        return events;
      }
    }

    if (bot.team === 'imposter' && bot.killCooldown <= 0) {
      const killRange = difficulty === 'ruthless' ? 2.4 : 2.0;
      const victim = players.find(
        (p) =>
          p.alive &&
          !p.shielded &&
          p.team === 'crewmate' &&
          Math.hypot(p.x - bot.x, p.z - bot.z) < killRange,
      );
      if (victim) {
        const witnesses = players.filter(
          (w) =>
            w.alive &&
            w.id !== bot.id &&
            w.id !== victim.id &&
            Math.hypot(w.x - victim.x, w.z - victim.z) < 8.5,
        );
        const riskThreshold = difficulty === 'casual' ? 0.18 : difficulty === 'smart' ? 0.45 : 0.72;
        if (witnesses.length === 0 || Math.random() < riskThreshold) {
          events.push({ type: 'kill', actorId: bot.id, targetId: victim.id });
          const baseCd = bot.role === 'assassin' ? 28 : 36;
          bot.killCooldown = difficulty === 'casual' ? baseCd + 10 : difficulty === 'smart' ? baseCd + 4 : baseCd;
          return events;
        }
      }
    }

    if (brain.pauseTimer > 0) {
      brain.pauseTimer -= dt;
      bot.speed = 0;
      if (bot.team === 'crewmate' && brain.pauseTimer <= 0.1) {
        brain.taskTimer -= 1;
        if (brain.taskTimer <= 0) {
          brain.taskTimer = 10 + Math.random() * 12;
          const unfinished = tasks.find((t) => !t.completed);
          if (unfinished && Math.random() < 0.35) {
            events.push({ type: 'task', actorId: bot.id });
          }
        }
      }
      continue;
    }

    const wp = wpMap.get(brain.targetWpId);
    if (!wp) continue;

    const dx = wp.x - bot.x;
    const dz = wp.z - bot.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.45) {
      bot.speed = 0;
      const candidates = wp.neighbors.filter((n) => n !== brain.prevWpId);
      const pool = candidates.length > 0 ? candidates : wp.neighbors;
      const nextId = pool[Math.floor(Math.random() * pool.length)];
      brain.prevWpId = brain.targetWpId;
      brain.targetWpId = nextId;
      brain.pauseTimer = 0.6 + Math.random() * 2.2;
    } else {
      const moveDist = Math.min(dist, speedBase * dt);
      bot.x += (dx / dist) * moveDist;
      bot.z += (dz / dist) * moveDist;
      bot.yaw = Math.atan2(dx, dz);
      bot.speed = speedBase;
    }
  }

  return events;
}

export function generateBotMeetingChat(
  bot: PlayerState,
  players: PlayerState[],
  bodies: DeadBody[],
  lang: 'en' | 'ur',
  mapId: MapId = 'sovereign',
  brain?: BotBrainState,
): string {
  const room = getRoomAt(bot.x, bot.z, mapId);
  const roomName = lang === 'ur' ? room?.nameUr || 'Saloon' : room?.nameEn || 'Saloon';
  const latestBody = bodies[bodies.length - 1];

  const others = players.filter((p) => p.id !== bot.id && p.alive);
  const randomSuspect = others[Math.floor(Math.random() * others.length)];

  if (bot.team === 'crewmate' && brain?.witnessedKillerId) {
    const killerStillAlive = players.find((p) => p.id === brain.witnessedKillerId && p.alive);
    const killerName = killerStillAlive?.name || brain.witnessedKillerName || 'that player';
    const victimName = brain.witnessedVictimName || 'a crewmate';
    const where = brain.witnessedRoomName || roomName;
    if (lang === 'ur') {
      return `Maine APNI AANKHON se ${killerName} ko ${victimName} ko ${where} mein maarte dekha! Sab ${killerName} ko vote karein!`;
    }
    return `I WITNESSED ${killerName} kill ${victimName} right in ${where}! Vote ${killerName} out!`;
  }

  if (bot.team === 'imposter') {
    if (lang === 'ur') {
      const lines = [
        `Main ${roomName} mein apna kaam kar raha tha, mujhe ${randomSuspect?.name || 'koi'} par shak hai.`,
        `Mujhe lagta hai ${randomSuspect?.name || 'kisi'} ko corridor ke paas dekha tha.`,
        `Kisi ke paas saboot nahi hai, abhi skip karna behtar hoga.`,
      ];
      return lines[Math.floor(Math.random() * lines.length)];
    }
    const lines = [
      `I was near ${roomName} checking systems. ${randomSuspect?.name || 'Someone'} looked suspicious.`,
      `I saw ${randomSuspect?.name || 'a passenger'} rushing away from that wing!`,
      `No solid proof yet — let us be careful before tossing anyone overboard.`,
    ];
    return lines[Math.floor(Math.random() * lines.length)];
  }

  if (latestBody && Math.random() < 0.55) {
    const bodyRoom = getRoomAt(latestBody.x, latestBody.z, mapId);
    const bRoomName = lang === 'ur' ? bodyRoom?.nameUr || 'Jahaz' : bodyRoom?.nameEn || 'the deck';
    if (lang === 'ur') {
      return `${latestBody.playerName} ki laash ${bRoomName} mein mili! Main ${roomName} mein tha.`;
    }
    return `Poor ${latestBody.playerName} was found near ${bRoomName}! I was at ${roomName}.`;
  }

  if (lang === 'ur') {
    const lines = [
      `Main ${roomName} mein tasks mukammal kar raha tha.`,
      `${randomSuspect?.name || 'Bhai'} aap kahan thay itni der se?`,
      `Dhyan se vote karein, jahaz par qatil ghoom raha hai.`,
    ];
    return lines[Math.floor(Math.random() * lines.length)];
  }
  const lines = [
    `I was busy completing tasks around ${roomName}.`,
    `Where was ${randomSuspect?.name || 'everyone'} just before the bell rang?`,
    `Keep your eyes open — an imposter is walking among us.`,
  ];
  return lines[Math.floor(Math.random() * lines.length)];
}
