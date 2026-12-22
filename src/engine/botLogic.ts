import type { DeadBody, Language, MapId, PlayerState, RoleId, ShipTask } from '../types/game';
import { getMapDefinition, getRoomAt } from './shipLayout';

export interface PlayerSighting {
  roomId: string;
  roomNameEn: string;
  roomNameUr: string;
  seenAt: number;
}

export interface BotBrainState {
  targetWpId: string;
  prevWpId: string;
  pauseTimer: number;
  taskTimer: number;
  activeTaskId?: string;
  fleeSteps: number;
  sabotageCooldown: number;
  detectiveCooldown: number;
  currentRoomId?: string;
  currentRoomNameEn?: string;
  currentRoomNameUr?: string;
  lastRoomNameEn?: string;
  lastRoomNameUr?: string;
  lastSeen: Record<string, PlayerSighting>;
  witnessedKillerId?: string;
  witnessedKillerName?: string;
  witnessedVictimName?: string;
  witnessedRoomName?: string;
  witnessedBodyId?: string;
  witnessReportTimer?: number;
  detectiveSuspectId?: string;
  detectiveClearedIds: string[];
  pendingReportBodyId?: string;
  pendingReportTimer?: number;
  matchClock: number;
}

export interface MeetingClue {
  speakerId: string;
  kind: 'eyewitness' | 'detective_imp' | 'detective_clear' | 'proximity' | 'reporter' | 'defense' | 'accuse' | 'skip';
  targetId?: string;
  roomEn?: string;
  roomUr?: string;
}

export interface BotActionEvent {
  type: 'kill' | 'report' | 'task' | 'sabotage' | 'fix_sabotage';
  actorId: string;
  targetId?: string;
  bodyId?: string;
  taskId?: string;
  fixId?: string;
  sabotageType?: 'lights' | 'engine' | 'comms' | 'kraken';
}

export interface ActiveSabotageHint {
  active: string;
  fixPoints: Array<{ id: string; x: number; z: number; fixed: boolean }>;
}

const CREW_ROLES: RoleId[] = [
  'captain',
  'medic',
  'engineer',
  'navigator',
  'sheriff',
  'detective',
  'watchman',
  'oracle',
  'quartermaster',
  'warden',
  'alchemist',
  'survivor',
  'jester',
];
const IMPOSTER_ROLES: RoleId[] = ['assassin', 'saboteur', 'deceiver', 'phantom', 'silencer'];

export function recordKillWitnesses(
  killer: PlayerState,
  victim: PlayerState,
  players: PlayerState[],
  brains: Map<string, BotBrainState>,
  mapId: MapId = 'sovereign',
): void {
  const room = getRoomAt(victim.x, victim.z, mapId);
  for (const p of players) {
    if (!p.isBot || !p.alive || p.id === killer.id || p.id === victim.id) continue;
    const dist = Math.hypot(p.x - victim.x, p.z - victim.z);
    if (dist <= 10.5) {
      const brain = brains.get(p.id);
      if (!brain) continue;
      if (p.team === 'crewmate' && p.role !== 'jester') {
        brain.witnessedKillerId = killer.id;
        brain.witnessedKillerName = killer.name;
        brain.witnessedVictimName = victim.name;
        brain.witnessedRoomName = room?.nameEn || 'the deck';
        brain.witnessReportTimer = 0.9;
      }
      brain.lastSeen[killer.id] = {
        roomId: room?.id || 'saloon',
        roomNameEn: room?.nameEn || 'the deck',
        roomNameUr: room?.nameUr || 'deck',
        seenAt: brain.matchClock,
      };
    }
  }
}

export function clearStaleBotEvidence(
  players: PlayerState[],
  brains: Map<string, BotBrainState>,
): void {
  const aliveIds = new Set(players.filter((p) => p.alive).map((p) => p.id));
  brains.forEach((brain) => {
    if (brain.witnessedKillerId && !aliveIds.has(brain.witnessedKillerId)) {
      brain.witnessedKillerId = undefined;
      brain.witnessedKillerName = undefined;
      brain.witnessedVictimName = undefined;
      brain.witnessedRoomName = undefined;
    }
    if (brain.detectiveSuspectId && !aliveIds.has(brain.detectiveSuspectId)) {
      brain.detectiveSuspectId = undefined;
    }
    brain.witnessReportTimer = undefined;
    brain.pendingReportBodyId = undefined;
    brain.pendingReportTimer = undefined;
  });
}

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

  const shuffledCrewPool = [...CREW_ROLES].sort(() => rand() - 0.5);
  const shuffledImpPool = [...IMPOSTER_ROLES].sort(() => rand() - 0.5);

  if (forcedImposterIds && forcedImposterIds.length > 0) {
    const validForced = Array.from(new Set(forcedImposterIds)).filter((id) => playerIds.includes(id));
    if (validForced.length > 0) {
      const forcedSet = new Set(validForced);
      validForced.forEach((id, idx) => {
        result[id] = {
          role: shuffledImpPool[idx % shuffledImpPool.length],
          team: 'imposter',
        };
      });
      const crewIds = playerIds.filter((id) => !forcedSet.has(id)).sort(() => rand() - 0.5);
      crewIds.forEach((id, idx) => {
        const role = shuffledCrewPool[idx % shuffledCrewPool.length];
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
          : shuffledImpPool[0];
      const remImpPool = shuffledImpPool.filter((r) => r !== chosenImpRole);
      impIds.forEach((id, idx) => {
        const pickRole = idx === 0 ? chosenImpRole : remImpPool[(idx - 1) % Math.max(1, remImpPool.length)];
        result[id] = { role: pickRole, team: 'imposter' };
      });
      crewIds.forEach((id, idx) => {
        result[id] = { role: shuffledCrewPool[idx % shuffledCrewPool.length], team: 'crewmate' };
      });
      return result;
    }

    if (localPreference === 'crewmate') {
      const impIds = others.slice(0, impCount);
      const crewIds = [localId, ...others.slice(impCount)];
      const chosenCrewRole =
        specificRolePreference !== 'random' && CREW_ROLES.includes(specificRolePreference)
          ? specificRolePreference
          : shuffledCrewPool[0];
      const remCrewPool = shuffledCrewPool.filter((r) => r !== chosenCrewRole);
      impIds.forEach((id, idx) => {
        result[id] = { role: shuffledImpPool[idx % shuffledImpPool.length], team: 'imposter' };
      });
      crewIds.forEach((id, idx) => {
        const role =
          idx === 0
            ? chosenCrewRole
            : remCrewPool[(idx - 1) % Math.max(1, remCrewPool.length)];
        result[id] = { role, team: 'crewmate' };
      });
      return result;
    }
  }

  // Random preference: still honor specificRolePreference if user picked one
  if (specificRolePreference !== 'random' && playerIds.length > 0) {
    const localId = playerIds[0];
    const wantImp = IMPOSTER_ROLES.includes(specificRolePreference);
    const others = [...playerIds.slice(1)].sort(() => rand() - 0.5);
    if (wantImp) {
      const impIds = [localId, ...others.slice(0, Math.max(0, impCount - 1))];
      const crewIds = others.slice(Math.max(0, impCount - 1));
      const remImpPool = shuffledImpPool.filter((r) => r !== specificRolePreference);
      impIds.forEach((id, idx) => {
        result[id] = {
          role: idx === 0 ? specificRolePreference : remImpPool[(idx - 1) % Math.max(1, remImpPool.length)],
          team: 'imposter',
        };
      });
      crewIds.forEach((id, idx) => {
        result[id] = { role: shuffledCrewPool[idx % shuffledCrewPool.length], team: 'crewmate' };
      });
      return result;
    }
    const impIds = others.slice(0, impCount);
    const crewIds = [localId, ...others.slice(impCount)];
    const remCrewPool = shuffledCrewPool.filter((r) => r !== specificRolePreference);
    impIds.forEach((id, idx) => {
      result[id] = { role: shuffledImpPool[idx % shuffledImpPool.length], team: 'imposter' };
    });
    crewIds.forEach((id, idx) => {
      result[id] = {
        role: idx === 0 ? specificRolePreference : remCrewPool[(idx - 1) % Math.max(1, remCrewPool.length)],
        team: 'crewmate',
      };
    });
    return result;
  }

  const shuffled = [...playerIds].sort(() => rand() - 0.5);
  shuffled.forEach((id, idx) => {
    if (idx < impCount) {
      const role = shuffledImpPool[idx % shuffledImpPool.length];
      result[id] = { role, team: 'imposter' };
    } else {
      const crewIdx = idx - impCount;
      const role = shuffledCrewPool[crewIdx % shuffledCrewPool.length];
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
        pauseTimer: 0.6 + Math.random() * 1.4,
        taskTimer: 16 + idx * 3 + Math.random() * 12,
        fleeSteps: 0,
        sabotageCooldown: 24 + Math.random() * 16,
        detectiveCooldown: 14 + Math.random() * 8,
        lastSeen: {},
        detectiveClearedIds: [],
        matchClock: 0,
      });
    }
  });
  return brains;
}

function findNearestWaypointId(
  x: number,
  z: number,
  waypoints: Array<{ id: string; x: number; z: number }>,
): string {
  let bestId = waypoints[0].id;
  let bestDist = Infinity;
  for (const wp of waypoints) {
    const d = Math.hypot(wp.x - x, wp.z - z);
    if (d < bestDist) {
      bestDist = d;
      bestId = wp.id;
    }
  }
  return bestId;
}

function findNextWaypointToward(
  fromId: string,
  goalId: string,
  wpMap: Map<string, { id: string; x: number; z: number; neighbors: string[] }>,
): string | null {
  if (fromId === goalId) return fromId;
  const queue: string[] = [fromId];
  const parent = new Map<string, string | null>();
  parent.set(fromId, null);

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (curr === goalId) break;
    const node = wpMap.get(curr);
    if (!node) continue;
    for (const nb of node.neighbors) {
      if (!parent.has(nb) && wpMap.has(nb)) {
        parent.set(nb, curr);
        queue.push(nb);
      }
    }
  }

  if (!parent.has(goalId)) return null;
  let step = goalId;
  while (parent.get(step) && parent.get(step) !== fromId) {
    step = parent.get(step)!;
  }
  return step;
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
  sabotage?: ActiveSabotageHint,
  ruleOverrides?: { moveSpeed?: number; killCooldown?: number; killDistance?: number },
): BotActionEvent[] {
  const events: BotActionEvent[] = [];
  if (!canAct) return events;

  const mapDef = getMapDefinition(mapId);
  const waypoints = mapDef.waypoints;
  const wpMap = new Map(waypoints.map((w) => [w.id, w]));
  const speedMult = ruleOverrides?.moveSpeed ? Math.max(0.6, Math.min(2.0, ruleOverrides.moveSpeed)) : 1;
  const speedBase = (difficulty === 'ruthless' ? 4.35 : difficulty === 'smart' ? 3.85 : 3.35) * speedMult;

  for (const bot of players) {
    if (!bot.isBot || !bot.alive) continue;

    if (bot.killCooldown > 0) bot.killCooldown = Math.max(0, bot.killCooldown - dt);
    if (bot.abilityCooldown > 0) bot.abilityCooldown = Math.max(0, bot.abilityCooldown - dt);

    const brain = brains.get(bot.id);
    if (!brain) continue;
    brain.matchClock += dt;
    if (brain.taskTimer > 0) brain.taskTimer = Math.max(0, brain.taskTimer - dt);
    if (brain.sabotageCooldown > 0) brain.sabotageCooldown = Math.max(0, brain.sabotageCooldown - dt);
    if (brain.detectiveCooldown > 0) brain.detectiveCooldown = Math.max(0, brain.detectiveCooldown - dt);

    // Track actual room memory
    const currRoom = getRoomAt(bot.x, bot.z, mapId);
    if (currRoom) {
      if (brain.currentRoomId && brain.currentRoomId !== currRoom.id) {
        brain.lastRoomNameEn = brain.currentRoomNameEn || currRoom.nameEn;
        brain.lastRoomNameUr = brain.currentRoomNameUr || currRoom.nameUr;
      }
      brain.currentRoomId = currRoom.id;
      brain.currentRoomNameEn = currRoom.nameEn;
      brain.currentRoomNameUr = currRoom.nameUr;
      if (!brain.lastRoomNameEn) {
        brain.lastRoomNameEn = currRoom.nameEn;
        brain.lastRoomNameUr = currRoom.nameUr;
      }
    }

    // Track nearby living players for smart alibis & sightings
    for (const other of players) {
      if (!other.alive || other.id === bot.id) continue;
      if (Math.hypot(other.x - bot.x, other.z - bot.z) <= 8.5) {
        const r = getRoomAt(other.x, other.z, mapId);
        brain.lastSeen[other.id] = {
          roomId: r?.id || currRoom?.id || 'saloon',
          roomNameEn: r?.nameEn || currRoom?.nameEn || 'the deck',
          roomNameUr: r?.nameUr || currRoom?.nameUr || 'deck',
          seenAt: brain.matchClock,
        };
      }
    }

    // Crewmate: Witness report, body discovery, detective scan & sheriff justice
    if (bot.team === 'crewmate') {
      // Detective bot quietly scans nearby players
      if (bot.role === 'detective' && brain.detectiveCooldown <= 0) {
        const scanTarget = players.find(
          (p) =>
            p.alive &&
            p.id !== bot.id &&
            p.id !== brain.detectiveSuspectId &&
            !brain.detectiveClearedIds.includes(p.id) &&
            Math.hypot(p.x - bot.x, p.z - bot.z) < 6.5,
        );
        if (scanTarget) {
          brain.detectiveCooldown = difficulty === 'ruthless' ? 16 : 22;
          if (scanTarget.team === 'imposter') {
            brain.detectiveSuspectId = scanTarget.id;
          } else {
            brain.detectiveClearedIds.push(scanTarget.id);
          }
        }
      }

      // Sheriff bot executes witnessed killer if off cooldown!
      if (bot.role === 'sheriff' && bot.abilityCooldown <= 0 && brain.witnessedKillerId) {
        const killerTarget = players.find(
          (p) => p.id === brain.witnessedKillerId && p.alive && Math.hypot(p.x - bot.x, p.z - bot.z) < 4.5,
        );
        if (killerTarget) {
          bot.abilityCooldown = 30;
          events.push({ type: 'kill', actorId: bot.id, targetId: killerTarget.id });
          return events;
        }
      }

      // Eyewitness immediately calls report after short reaction beat
      if (brain.witnessReportTimer !== undefined) {
        brain.witnessReportTimer -= dt;
        const bodyForWitness =
          bodies.find((b) => !b.reported && Math.hypot(b.x - bot.x, b.z - bot.z) < 12) ||
          bodies.find((b) => !b.reported);
        if (brain.witnessReportTimer <= 0 && bodyForWitness) {
          brain.witnessReportTimer = undefined;
          events.push({ type: 'report', actorId: bot.id, bodyId: bodyForWitness.id });
          return events;
        }
      }

      // Report any dead body spotted reliably (with natural 0.55s reaction beat)
      if (brain.pendingReportBodyId && brain.pendingReportTimer !== undefined) {
        const body = bodies.find((b) => b.id === brain.pendingReportBodyId && !b.reported);
        if (!body) {
          brain.pendingReportBodyId = undefined;
          brain.pendingReportTimer = undefined;
        } else {
          brain.pendingReportTimer -= dt;
          if (brain.pendingReportTimer <= 0) {
            brain.pendingReportBodyId = undefined;
            brain.pendingReportTimer = undefined;
            events.push({ type: 'report', actorId: bot.id, bodyId: body.id });
            return events;
          }
        }
      } else {
        const seenBody = bodies.find((b) => !b.reported && Math.hypot(b.x - bot.x, b.z - bot.z) < 5.8);
        if (seenBody) {
          brain.pendingReportBodyId = seenBody.id;
          brain.pendingReportTimer = 0.55;
        }
      }
    }

    // Imposter: smart isolation kills, flee immediately after, occasional sabotage
    if (bot.team === 'imposter') {
      if (
        sabotage &&
        sabotage.active === 'none' &&
        brain.sabotageCooldown <= 0 &&
        brain.matchClock > 22
      ) {
        const roll = Math.random();
        if (roll < (difficulty === 'ruthless' ? 0.008 : 0.004)) {
          const choices: Array<'lights' | 'comms' | 'engine' | 'kraken'> = [
            'lights',
            'comms',
            'engine',
            'kraken',
          ];
          const sabotageType = choices[Math.floor(Math.random() * choices.length)];
          brain.sabotageCooldown = 42;
          events.push({ type: 'sabotage', actorId: bot.id, sabotageType });
          return events;
        }
      }

      if (bot.killCooldown <= 0) {
        const defaultKillRange = difficulty === 'ruthless' ? 2.6 : 2.25;
        const killRange = ruleOverrides?.killDistance
          ? Math.max(1.8, Math.min(4.2, ruleOverrides.killDistance))
          : defaultKillRange;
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
              w.team !== 'imposter' &&
              Math.hypot(w.x - victim.x, w.z - victim.z) < 9.5,
          );
          // Smart imposters wait until victim is isolated!
          const allowRiskyKill =
            witnesses.length === 0 ||
            (difficulty === 'casual' && witnesses.length === 1 && Math.random() < 0.04) ||
            (difficulty === 'smart' && witnesses.length === 1 && Math.random() < 0.015);
          if (allowRiskyKill) {
            events.push({ type: 'kill', actorId: bot.id, targetId: victim.id });
            const baseCd = ruleOverrides?.killCooldown
              ? Math.max(8, Math.min(60, ruleOverrides.killCooldown))
              : bot.role === 'assassin'
                ? 24
                : 30;
            bot.killCooldown =
              ruleOverrides?.killCooldown
                ? baseCd
                : difficulty === 'casual'
                  ? baseCd + 10
                  : difficulty === 'smart'
                    ? baseCd + 3
                    : baseCd;
            // Flee away from the corpse immediately
            brain.fleeSteps = 3;
            brain.pauseTimer = 0;
            const farWp = [...waypoints].sort(
              (a, b) => Math.hypot(b.x - victim.x, b.z - victim.z) - Math.hypot(a.x - victim.x, a.z - victim.z),
            )[0];
            if (farWp) {
              const myWpId = findNearestWaypointId(bot.x, bot.z, waypoints);
              brain.targetWpId = findNextWaypointToward(myWpId, farWp.id, wpMap) || farWp.id;
            }
            return events;
          }
        }
      }
    }

    // Check active sabotage fix for crewmates
    let activeGoalPos: { x: number; z: number; kind: 'fix' | 'task'; id: string } | null = null;
    if (bot.team === 'crewmate' && bot.role !== 'jester' && sabotage && sabotage.active !== 'none') {
      const unfixed = sabotage.fixPoints
        .filter((fp) => !fp.fixed)
        .sort((a, b) => Math.hypot(a.x - bot.x, a.z - bot.z) - Math.hypot(b.x - bot.x, b.z - bot.z))[0];
      if (unfixed) {
        const distFix = Math.hypot(unfixed.x - bot.x, unfixed.z - bot.z);
        if (distFix < 2.2) {
          brain.pauseTimer = 0;
          events.push({ type: 'fix_sabotage', actorId: bot.id, fixId: unfixed.id });
          return events;
        }
        activeGoalPos = { x: unfixed.x, z: unfixed.z, kind: 'fix', id: unfixed.id };
      }
    }

    // Pick a real assigned uncompleted task for crewmate bots (only after inter-task cooldown expires)
    if (!activeGoalPos && bot.team === 'crewmate' && bot.role !== 'jester' && brain.taskTimer <= 0) {
      const myIds = bot.assignedTaskIds && bot.assignedTaskIds.length > 0
        ? new Set(bot.assignedTaskIds)
        : null;
      const availableTasks = tasks.filter(
        (tk) => !tk.completed && !tk.isCursedArtifact && (!myIds || myIds.has(tk.id)),
      );
      const fallbackTasks = tasks.filter((tk) => !tk.completed && !tk.isCursedArtifact);
      const pool = availableTasks.length > 0 ? availableTasks : fallbackTasks;
      let targetTask = pool.find((tk) => tk.id === brain.activeTaskId);
      if (!targetTask && pool.length > 0) {
        targetTask = pool[Math.floor(Math.random() * pool.length)];
        brain.activeTaskId = targetTask.id;
      }
      if (targetTask) {
        activeGoalPos = { x: targetTask.x, z: targetTask.z, kind: 'task', id: targetTask.id };
      }
    }

    // Pause at task/waypoint to perform action realistically
    if (brain.pauseTimer > 0) {
      brain.pauseTimer -= dt;
      bot.speed = 0;
      if (
        bot.team === 'crewmate' &&
        bot.role !== 'jester' &&
        activeGoalPos?.kind === 'task' &&
        Math.hypot(activeGoalPos.x - bot.x, activeGoalPos.z - bot.z) < 4.5 &&
        brain.pauseTimer <= 0.1
      ) {
        const tk = tasks.find((t) => t.id === activeGoalPos!.id && !t.completed);
        if (tk) {
          brain.activeTaskId = undefined;
          brain.taskTimer =
            difficulty === 'casual'
              ? 28 + Math.random() * 18
              : difficulty === 'smart'
                ? 23 + Math.random() * 15
                : 18 + Math.random() * 12;
          events.push({ type: 'task', actorId: bot.id, taskId: tk.id });
        }
      }
      continue;
    }

    // Steer directly to task/fix point when close, else follow BFS waypoint path
    if (activeGoalPos && Math.hypot(activeGoalPos.x - bot.x, activeGoalPos.z - bot.z) < 7.0) {
      const dx = activeGoalPos.x - bot.x;
      const dz = activeGoalPos.z - bot.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1.15) {
        bot.speed = 0;
        if (activeGoalPos.kind === 'fix') {
          events.push({ type: 'fix_sabotage', actorId: bot.id, fixId: activeGoalPos.id });
          return events;
        }
        brain.pauseTimer = difficulty === 'casual' ? 12.5 : difficulty === 'smart' ? 10.5 : 8.5;
        continue;
      }
      const moveDist = Math.min(dist, speedBase * dt);
      bot.x += (dx / dist) * moveDist;
      bot.z += (dz / dist) * moveDist;
      bot.yaw = Math.atan2(dx, dz);
      bot.speed = speedBase;
      continue;
    }

    const wp = wpMap.get(brain.targetWpId);
    if (!wp) {
      brain.targetWpId = findNearestWaypointId(bot.x, bot.z, waypoints);
      continue;
    }

    const dx = wp.x - bot.x;
    const dz = wp.z - bot.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.5) {
      bot.speed = 0;
      if (brain.fleeSteps > 0) brain.fleeSteps -= 1;

      if (activeGoalPos && brain.fleeSteps <= 0) {
        const goalWpId = findNearestWaypointId(activeGoalPos.x, activeGoalPos.z, waypoints);
        const nextHop = findNextWaypointToward(brain.targetWpId, goalWpId, wpMap);
        if (nextHop && nextHop !== brain.targetWpId) {
          brain.prevWpId = brain.targetWpId;
          brain.targetWpId = nextHop;
          brain.pauseTimer = 0.2 + Math.random() * 0.4;
          continue;
        }
      }

      const candidates = wp.neighbors.filter((n) => n !== brain.prevWpId);
      const pool = candidates.length > 0 ? candidates : wp.neighbors;
      const nextId = pool[Math.floor(Math.random() * pool.length)];
      brain.prevWpId = brain.targetWpId;
      brain.targetWpId = nextId;
      brain.pauseTimer = brain.fleeSteps > 0 ? 0.05 : 0.6 + Math.random() * 1.6;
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

export function generateBotMeetingStatement(
  bot: PlayerState,
  players: PlayerState[],
  bodies: DeadBody[],
  lang: Language,
  mapId: MapId = 'sovereign',
  brain?: BotBrainState,
  callerId?: string,
  reason?: 'emergency' | 'body',
): { text: string; clue: MeetingClue } {
  const latestBody = bodies[bodies.length - 1];
  const bodyRoom = latestBody ? getRoomAt(latestBody.x, latestBody.z, mapId) : undefined;
  const bRoomEn = bodyRoom?.nameEn || 'the deck';
  const bRoomUr = bodyRoom?.nameUr || 'deck';
  const myRoomEn = brain?.lastRoomNameEn || 'Saloon';
  const myRoomUr = brain?.lastRoomNameUr || 'Saloon';

  const aliveOthers = players.filter((p) => p.id !== bot.id && p.alive);
  const aliveCrewOthers = aliveOthers.filter((p) => p.team !== 'imposter');

  // 1. Eyewitness crewmate calls out killer directly!
  if (bot.team === 'crewmate' && bot.role !== 'jester' && brain?.witnessedKillerId) {
    const killer = players.find((p) => p.id === brain.witnessedKillerId && p.alive);
    if (killer) {
      const victimName = brain.witnessedVictimName || 'a crewmate';
      const where = brain.witnessedRoomName || bRoomEn;
      return {
        text:
          lang === 'ur'
            ? `Maine APNI AANKHON se ${killer.name} ko ${victimName} ko ${where} mein maarte dekha! Sab ${killer.name} ko vote karein!`
            : `I SAW ${killer.name} kill ${victimName} right in ${where}! Everyone vote ${killer.name}!`,
        clue: { speakerId: bot.id, kind: 'eyewitness', targetId: killer.id, roomEn: where, roomUr: where },
      };
    }
  }

  // 2. Detective shares real scan result!
  if (bot.role === 'detective' && brain?.detectiveSuspectId) {
    const suspect = players.find((p) => p.id === brain.detectiveSuspectId && p.alive);
    if (suspect) {
      return {
        text:
          lang === 'ur'
            ? `Detective Scan Result: ${suspect.name} MUSHTABA (Imposter) nikla hai! Vote ${suspect.name}!`
            : `Detective Scan confirms: ${suspect.name} is HIGHLY SUS (Imposter)! Vote ${suspect.name}!`,
        clue: { speakerId: bot.id, kind: 'detective_imp', targetId: suspect.id },
      };
    }
  }

  // 3. Body reporter reports exact location & who they saw nearby
  if (bot.id === callerId && reason === 'body' && latestBody) {
    const nearSighting = Object.entries(brain?.lastSeen || {})
      .filter(([id, s]) => id !== bot.id && id !== latestBody.playerId && aliveOthers.some((o) => o.id === id) && s.roomId === bodyRoom?.id)
      .sort((a, b) => b[1].seenAt - a[1].seenAt)[0];
    if (nearSighting) {
      const sus = players.find((p) => p.id === nearSighting[0]);
      if (sus) {
        return {
          text:
            lang === 'ur'
              ? `Mujhe ${latestBody.playerName} ki laash ${bRoomUr} mein mili! Maine ${sus.name} ko bilkul wahan qareeb dekha tha.`
              : `I found ${latestBody.playerName}'s body in ${bRoomEn}! I saw ${sus.name} near ${bRoomEn} right before!`,
          clue: { speakerId: bot.id, kind: 'proximity', targetId: sus.id, roomEn: bRoomEn, roomUr: bRoomUr },
        };
      }
    }
    return {
      text:
        lang === 'ur'
          ? `Mujhe ${latestBody.playerName} ki laash ${bRoomUr} mein mili! Kisi ne wahan kisi ko dekha?`
          : `I found ${latestBody.playerName}'s body in ${bRoomEn}! Did anyone see someone heading there?`,
      clue: { speakerId: bot.id, kind: 'reporter', roomEn: bRoomEn, roomUr: bRoomUr },
    };
  }

  // 4. Jester bot deliberately acts suspicious to bait votes!
  if (bot.role === 'jester') {
    const rand = aliveOthers[Math.floor(Math.random() * aliveOthers.length)];
    return {
      text:
        lang === 'ur'
          ? `Uh... mujh se mat pucho main ${myRoomUr} mein kya kar raha tha. Shayad ${rand?.name || 'koi'} jhoot bol raha hai.`
          : `Uh... don't ask what I was doing in ${myRoomEn}. Vote me if you dare, or skip.`,
      clue: { speakerId: bot.id, kind: 'defense' },
    };
  }

  // 5. Imposter bot lies smartly (deflects onto an innocent, never outs teammate!)
  if (bot.team === 'imposter') {
    const frameTarget = aliveCrewOthers[Math.floor(Math.random() * aliveCrewOthers.length)];
    if (reason === 'body' && frameTarget && Math.random() < 0.65) {
      return {
        text:
          lang === 'ur'
            ? `Main ${myRoomUr} mein tasks kar raha tha. Mujhe ${frameTarget.name} ${bRoomUr} ke paas jaldi mein jata dikha.`
            : `I was doing tasks in ${myRoomEn}. I saw ${frameTarget.name} rushing away from ${bRoomEn}!`,
        clue: { speakerId: bot.id, kind: 'accuse', targetId: frameTarget.id },
      };
    }
    return {
      text:
        lang === 'ur'
          ? `Main ${myRoomUr} mein tha — kisi ke paas pakka saboot nahi, abhi skip karna behtar hai.`
          : `I was in ${myRoomEn}. No solid proof yet — we should probably skip this vote.`,
      clue: { speakerId: bot.id, kind: 'skip' },
    };
  }

  // 6. Regular Crewmate shares real last sighting near body OR clears someone they walked with
  if (reason === 'body' && bodyRoom && brain) {
    const nearBody = Object.entries(brain.lastSeen)
      .filter(([id, s]) => id !== bot.id && aliveOthers.some((o) => o.id === id) && s.roomId === bodyRoom.id)
      .sort((a, b) => b[1].seenAt - a[1].seenAt)[0];
    if (nearBody) {
      const sus = players.find((p) => p.id === nearBody[0]);
      if (sus) {
        return {
          text:
            lang === 'ur'
              ? `Wait — maine ${sus.name} ko thodi der pehle ${bRoomUr} mein dekha tha!`
              : `Wait — I actually saw ${sus.name} near ${bRoomEn} just moments ago!`,
          clue: { speakerId: bot.id, kind: 'proximity', targetId: sus.id, roomEn: bRoomEn, roomUr: bRoomUr },
        };
      }
    }
  }

  if (brain?.detectiveClearedIds.length) {
    const cleared = players.find((p) => p.alive && brain.detectiveClearedIds.includes(p.id));
    if (cleared) {
      return {
        text:
          lang === 'ur'
            ? `Main confirm kar sakta hoon ${cleared.name} masoom (safe) hai. Abhi skip karein ya saboot dekhein.`
            : `Detective check: ${cleared.name} is SAFE. Let's focus on who was near ${bRoomEn}.`,
        clue: { speakerId: bot.id, kind: 'detective_clear', targetId: cleared.id },
      };
    }
  }

  if (reason === 'emergency') {
    return {
      text:
        lang === 'ur'
          ? `Main ${myRoomUr} mein kaam kar raha tha. Koi saboot nahi hai to skip kar dete hain.`
          : `I was working in ${myRoomEn}. If nobody has proof, let's skip.`,
      clue: { speakerId: bot.id, kind: 'skip' },
    };
  }

  return {
    text:
      lang === 'ur'
        ? `Main ${myRoomUr} mein tha jab alarm baja. Kisi ko ${bRoomUr} ke paas dekha?`
        : `I was in ${myRoomEn} when the body was found. Anyone see movement near ${bRoomEn}?`,
    clue: { speakerId: bot.id, kind: 'skip' },
  };
}

export function generateBotMeetingChat(
  bot: PlayerState,
  players: PlayerState[],
  bodies: DeadBody[],
  lang: Language,
  mapId: MapId = 'sovereign',
  brain?: BotBrainState,
): string {
  return generateBotMeetingStatement(bot, players, bodies, lang, mapId, brain).text;
}

export function chooseSmartBotVote(
  bot: PlayerState,
  players: PlayerState[],
  brain: BotBrainState | undefined,
  clues: MeetingClue[],
  difficulty: 'casual' | 'smart' | 'ruthless',
  reason: 'emergency' | 'body',
): string | 'skip' {
  const aliveOthers = players.filter((p) => p.alive && p.id !== bot.id);
  if (aliveOthers.length === 0) return 'skip';

  const isAlive = (id?: string) => Boolean(id && aliveOthers.some((p) => p.id === id));

  // Imposter bot: NEVER randomly vote fellow imposter, try to push accusations or skip
  if (bot.team === 'imposter') {
    const hardAccuse = clues.find(
      (c) =>
        (c.kind === 'eyewitness' || c.kind === 'detective_imp' || c.kind === 'accuse' || c.kind === 'proximity') &&
        isAlive(c.targetId) &&
        players.find((p) => p.id === c.targetId)?.team !== 'imposter',
    );
    if (hardAccuse?.targetId && Math.random() < 0.72) {
      return hardAccuse.targetId;
    }
    return Math.random() < 0.55 ? 'skip' : aliveOthers.find((p) => p.team !== 'imposter')?.id || 'skip';
  }

  // Own eyewitness or Detective scan takes 100% priority!
  if (brain?.witnessedKillerId && isAlive(brain.witnessedKillerId)) {
    return brain.witnessedKillerId;
  }
  if (bot.role === 'detective' && brain?.detectiveSuspectId && isAlive(brain.detectiveSuspectId)) {
    return brain.detectiveSuspectId;
  }

  // Listen to eyewitness / Detective clues from other players!
  const strongClue = clues.find(
    (c) => (c.kind === 'eyewitness' || c.kind === 'detective_imp') && isAlive(c.targetId),
  );
  if (strongClue?.targetId) {
    const believeChance = difficulty === 'ruthless' ? 0.92 : difficulty === 'smart' ? 0.82 : 0.65;
    if (Math.random() < believeChance) return strongClue.targetId;
  }

  // Proximity/accusation clues: partial consensus, cautious skipping
  const susCounts = new Map<string, number>();
  for (const c of clues) {
    if ((c.kind === 'proximity' || c.kind === 'accuse') && isAlive(c.targetId)) {
      susCounts.set(c.targetId!, (susCounts.get(c.targetId!) || 0) + 1);
    }
  }
  if (susCounts.size > 0) {
    const topSus = Array.from(susCounts.entries()).sort((a, b) => b[1] - a[1])[0];
    if (topSus && (topSus[1] >= 2 || Math.random() < (difficulty === 'ruthless' ? 0.55 : 0.42))) {
      return topSus[0];
    }
  }

  // No real evidence -> smart crewmates SKIP instead of randomly ejecting friends!
  if (reason === 'emergency') return 'skip';
  return Math.random() < (difficulty === 'ruthless' ? 0.82 : 0.72) ? 'skip' : aliveOthers[Math.floor(Math.random() * aliveOthers.length)].id;
}
