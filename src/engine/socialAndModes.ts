import type {
  BotPersonality,
  CommendationId,
  CustomMatchRules,
  GameMode,
  MapId,
  MatchHeatPoint,
  PlayerPresence,
  Team,
} from '../types/game';
import type { PlayerProfile } from './progression';

const SOCIAL_KEY = 'whoru_farfx_social_v145';
const RULES_KEY = 'whoru_farfx_rules_v145';
const REPLAY_KEY = 'whoru_farfx_replays_v145';
const BOT_ROSTER_KEY = 'whoru_farfx_bots_v145';

export const DEFAULT_CUSTOM_RULES: CustomMatchRules = {
  moveSpeed: 1.0,
  killCooldown: 20,
  taskCount: 4,
  discussTime: 8,
  votingTime: 30,
  visualTasks: true,
  confirmEjects: true,
  taskBarUpdates: 'always',
  killDistance: 'medium',
  emergencyMeetings: 2,
  emergencyCooldown: 15,
  ejectionAnim: 'plank',
  roomPassword: '',
  region: 'AUTO',
  roomTags: ['#Urdu', '#English', '#MicOn'],
  friendsOnly: false,
  noCooldownPractice: false,
  roleOdds: { sheriff: 80, jester: 60, detective: 80 },
};

export interface SocialFriend {
  id: string;
  name: string;
  tag: string;
  status: PlayerPresence | 'in_lobby' | 'in_match' | 'offline';
  note?: string;
  favorite?: boolean;
  mutualCount: number;
  friendshipLevel: number;
  gamesTogether: number;
  winsAgainst: number;
  lastGiftDate?: string;
}

export interface FriendRequestItem {
  id: string;
  name: string;
  tag: string;
  direction: 'incoming' | 'sent';
  createdAt: number;
}

export interface DirectMessage {
  id: string;
  friendId: string;
  fromMe: boolean;
  text: string;
  timestamp: number;
}

export interface RecentPlayerEntry {
  id: string;
  name: string;
  tag: string;
  color: string;
  playedAt: number;
}

export interface ActivityFeedItem {
  id: string;
  textEn: string;
  textUr: string;
  createdAt: number;
}

export interface ClanEventItem {
  id: string;
  title: string;
  whenLabel: string;
  rsvp: boolean;
}

export interface TradeOfferItem {
  id: string;
  fromName: string;
  giveLabel: string;
  wantLabel: string;
  status: 'open' | 'done';
}

export interface CampaignChapter {
  id: number;
  titleEn: string;
  titleUr: string;
  mapId: MapId;
  mode: GameMode;
  goalEn: string;
  rewardCoins: number;
  rewardXp: number;
}

export interface DetectiveCaseFile {
  id: number;
  title: string;
  clue1: string;
  clue2: string;
  clue3: string;
  suspects: string[];
  culpritIdx: number;
  rewardCoins: number;
}

export interface CustomBotConfig {
  name: string;
  color: string;
  personality: BotPersonality;
}

export interface MatchReplayRecord {
  id: string;
  createdAt: number;
  mapId: MapId;
  gameMode: GameMode;
  winner: Team | 'jester';
  seedCode: string;
  heatMap: MatchHeatPoint[];
  playersCount: number;
  highlightsCount: number;
}

export interface SocialExpansionState {
  myTag: string;
  referralUsed: boolean;
  friends: SocialFriend[];
  requests: FriendRequestItem[];
  blocked: Array<{ id: string; name: string; tag: string }>;
  dms: Record<string, DirectMessage[]>;
  unreadDms: Record<string, number>;
  recentPlayers: RecentPlayerEntry[];
  partyMembers: string[];
  activityFeed: ActivityFeedItem[];
  clanChat: Array<{ id: string; sender: string; text: string; ts: number }>;
  clanVaultCoins: number;
  clanEmblem: 'anchor' | 'skull' | 'kraken' | 'crown';
  clanEvents: ClanEventItem[];
  trades: TradeOfferItem[];
  commendations: Record<CommendationId, number>;
  guestbook: Array<{ id: string; author: string; message: string }>;
  campaignCleared: number[];
  solvedCases: number[];
  claimedAchievements: string[];
  quizBestScore: number;
  fishCaught: number;
  mealsCooked: number;
  roleTrialsDone: string[];
  loreFound: number[];
}

export const CAMPAIGN_CHAPTERS: CampaignChapter[] = [
  { id: 1, titleEn: 'Ch.1: Storm Warning', titleUr: 'Baab 1: Toofan ki Chitaavni', mapId: 'sovereign', mode: 'classic', goalEn: 'Survive your first watch on Sovereign.', rewardCoins: 60, rewardXp: 90 },
  { id: 2, titleEn: 'Ch.2: Missing Compass', titleUr: 'Baab 2: Gumshuda Qutubnuma', mapId: 'sovereign', mode: 'classic', goalEn: 'Expose the thief in the Grand Saloon.', rewardCoins: 75, rewardXp: 110 },
  { id: 3, titleEn: 'Ch.3: Engine Sabotage', titleUr: 'Baab 3: Engine ki Kharabi', mapId: 'sovereign', mode: 'speedrun', goalEn: 'Finish all ship repairs fast.', rewardCoins: 90, rewardXp: 120 },
  { id: 4, titleEn: 'Ch.4: Silent Abyss', titleUr: 'Baab 4: Gehra Samandar', mapId: 'submersible', mode: 'classic', goalEn: 'Uncover the leak aboard Leviathan.', rewardCoins: 100, rewardXp: 140 },
  { id: 5, titleEn: 'Ch.5: Sonar Echoes', titleUr: 'Baab 5: Sonar ki Awaazein', mapId: 'submersible', mode: 'hide_and_seek', goalEn: 'Evade the hunter in the dark sub.', rewardCoins: 110, rewardXp: 150 },
  { id: 6, titleEn: 'Ch.6: Haunted Lantern', titleUr: 'Baab 6: Bhootia Laaltein', mapId: 'galleon', mode: 'classic', goalEn: 'Board the Black Kraken Galleon.', rewardCoins: 125, rewardXp: 165 },
  { id: 7, titleEn: 'Ch.7: Cursed Mutiny', titleUr: 'Baab 7: Shahi Baghawat', mapId: 'galleon', mode: 'infection', goalEn: 'Outlast the cursed crew infection.', rewardCoins: 140, rewardXp: 180 },
  { id: 8, titleEn: 'Ch.8: Smuggler Cove', titleUr: 'Baab 8: Smuggler Jazeera', mapId: 'island', mode: 'classic', goalEn: 'Track clues across Pirate Island.', rewardCoins: 160, rewardXp: 200 },
  { id: 9, titleEn: 'Ch.9: Sheriff Showdown', titleUr: 'Baab 9: Sheriff Muqabla', mapId: 'island', mode: 'duel', goalEn: 'Win a tense high-stakes duel.', rewardCoins: 180, rewardXp: 220 },
  { id: 10, titleEn: 'Ch.10: Kraken Finale', titleUr: 'Baab 10: Kraken ka Aakhri Jung', mapId: 'galleon', mode: 'chaos', goalEn: 'Defeat the Admiral Imposter & Kraken!', rewardCoins: 300, rewardXp: 400 },
];

export const DETECTIVE_CASES: DetectiveCaseFile[] = [
  { id: 1, title: 'Case #01: Broken Lantern', clue1: 'Victim fell in Cargo.', clue2: 'Crimson paint scraped near crate.', clue3: 'Hamza was in Bridge; Zoya wore Crimson.', suspects: ['Hamza', 'Zoya', 'Tariq'], culpritIdx: 1, rewardCoins: 45 },
  { id: 2, title: 'Case #02: Frozen Valve', clue1: 'Engine died at 12:04.', clue2: 'Only Elena & Bilal had wrenches.', clue3: 'Elena was with the Captain on MedScan.', suspects: ['Elena', 'Bilal', 'Nadia'], culpritIdx: 1, rewardCoins: 45 },
  { id: 3, title: 'Case #03: Ghost Footsteps', clue1: 'Wet boots led from Vent B to Galley.', clue2: 'Maya arrived dry from Bow.', clue3: 'Omar stood by the Galley vent.', suspects: ['Maya', 'Omar', 'Sana'], culpritIdx: 1, rewardCoins: 50 },
  { id: 4, title: 'Case #04: Forged Logbook', clue1: 'Comms log erased at 03:11.', clue2: 'Ink stains found on Vikram gloves.', clue3: 'Zoya & Sana played cards together.', suspects: ['Zoya', 'Sana', 'Vikram'], culpritIdx: 2, rewardCoins: 50 },
  { id: 5, title: 'Case #05: Poisoned Tea', clue1: 'Captain collapsed after tea.', clue2: 'Cup smelled of bitter oil.', clue3: 'Tariq stayed in Engine; Nadia brewed tea.', suspects: ['Tariq', 'Nadia', 'Elena'], culpritIdx: 1, rewardCoins: 55 },
  { id: 6, title: 'Case #06: Silent Alarm', clue1: 'Bell cable cut clean.', clue2: 'Knife mark matched Cobalt blade.', clue3: 'Bilal carried Cobalt cutlass.', suspects: ['Maya', 'Bilal', 'Hamza'], culpritIdx: 1, rewardCoins: 55 },
  { id: 7, title: 'Case #07: Double Alibi', clue1: 'Two players claimed Medbay alone.', clue2: 'CCTV showed only Sana inside.', clue3: 'Omar lied about Medbay.', suspects: ['Sana', 'Omar', 'Tariq'], culpritIdx: 1, rewardCoins: 60 },
  { id: 8, title: 'Case #08: Missing Keycard', clue1: 'Helm locked during storm.', clue2: 'Keycard dropped by Starboard door.', clue3: 'Elena rushed from Starboard empty-handed.', suspects: ['Elena', 'Nadia', 'Vikram'], culpritIdx: 0, rewardCoins: 60 },
  { id: 9, title: 'Case #09: Flooded Hold', clue1: 'Drain hatch pried open at night.', clue2: 'Seaweed stuck on Hamza cuff.', clue3: 'Zoya stayed in Saloon.', suspects: ['Zoya', 'Hamza', 'Maya'], culpritIdx: 1, rewardCoins: 65 },
  { id: 10, title: 'Case #10: False Witness', clue1: 'Vikram blamed dead crewmate.', clue2: 'Body died 20s before Vikram arrived.', clue3: 'Only Vikram could know room.', suspects: ['Vikram', 'Tariq', 'Sana'], culpritIdx: 0, rewardCoins: 65 },
  { id: 11, title: 'Case #11: Kraken Whistle', clue1: 'Horn lured Kraken to bow.', clue2: 'Brass polish found on Nadia sleeve.', clue3: 'Bilal watched Comms.', suspects: ['Bilal', 'Nadia', 'Omar'], culpritIdx: 1, rewardCoins: 70 },
  { id: 12, title: 'Case #12: Dark Corridor', clue1: 'Lights cut right before attack.', clue2: 'Tariq knew exact victim position.', clue3: 'Maya had no night vision.', suspects: ['Maya', 'Tariq', 'Elena'], culpritIdx: 1, rewardCoins: 70 },
  { id: 13, title: 'Case #13: Mirror Trick', clue1: 'Deceiver mimicked Zoya.', clue2: 'Real Zoya was scanned safe.', clue3: 'Omar vanished after lights flickered.', suspects: ['Zoya', 'Omar', 'Hamza'], culpritIdx: 1, rewardCoins: 75 },
  { id: 14, title: 'Case #14: Cursed Coin', clue1: 'Artifact stolen from Bow chest.', clue2: 'Gold dust led to Cargo locker.', clue3: 'Sana guarded Cargo locker.', suspects: ['Sana', 'Vikram', 'Nadia'], culpritIdx: 0, rewardCoins: 80 },
  { id: 15, title: 'Case #15: Admiral Betrayal', clue1: 'Final radio ping came from Bridge.', clue2: 'Only Elena held Admiral cipher.', clue3: 'Crew confirmed Elena never did tasks.', suspects: ['Hamza', 'Tariq', 'Elena'], culpritIdx: 2, rewardCoins: 100 },
];

export const SHIP_QUIZ_QUESTIONS = [
  { q: 'Where is the Emergency Meeting Bell on Sovereign?', options: ['Grand Saloon', 'Engine Room', 'Cargo Hold'], answer: 0 },
  { q: 'Which room holds the ship steering wheel?', options: ['Galley', 'Bridge / Bow', 'Medbay'], answer: 1 },
  { q: 'Where do you fix the Lights sabotage?', options: ['Cargo', 'Comms', 'Deck Bow'], answer: 0 },
  { q: 'Which role gets a 2x vote during meetings?', options: ['Medic', 'Captain', 'Jester'], answer: 1 },
  { q: 'How does the Jester win the match?', options: ['Finish all tasks', 'Get voted out', 'Fix Kraken'], answer: 1 },
  { q: 'Which task grants 2x match coins bonus?', options: ['Wires', 'Cursed Artifact', 'Fuel'], answer: 1 },
];

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  rewardCoins: number;
  check: (p: PlayerProfile, s: SocialExpansionState) => boolean;
}

export const ACHIEVEMENTS_LIST: AchievementDef[] = [
  { id: 'ach_1', title: 'First Voyage', desc: 'Play 1 match', rewardCoins: 25, check: (p) => p.matchesPlayed >= 1 },
  { id: 'ach_2', title: 'First Victory', desc: 'Win 1 match', rewardCoins: 40, check: (p) => p.wins >= 1 },
  { id: 'ach_3', title: 'Veteran Sailor', desc: 'Play 5 matches', rewardCoins: 60, check: (p) => p.matchesPlayed >= 5 },
  { id: 'ach_4', title: 'Winning Streak', desc: 'Win 3 matches', rewardCoins: 75, check: (p) => p.wins >= 3 },
  { id: 'ach_5', title: 'Task Master', desc: 'Complete 5 tasks', rewardCoins: 50, check: (p) => p.tasksDone >= 5 },
  { id: 'ach_6', title: 'Chief Engineer', desc: 'Complete 20 tasks', rewardCoins: 100, check: (p) => p.tasksDone >= 20 },
  { id: 'ach_7', title: 'Shadow Assassin', desc: 'Score 3 eliminations', rewardCoins: 70, check: (p) => p.kills >= 3 },
  { id: 'ach_8', title: 'Coin Collector', desc: 'Hold 300+ coins', rewardCoins: 45, check: (p) => p.coins >= 300 },
  { id: 'ach_9', title: 'Rich Admiral', desc: 'Hold 1000+ coins', rewardCoins: 120, check: (p) => p.coins >= 1000 },
  { id: 'ach_10', title: 'Trophy Hunter', desc: 'Reach 150 trophies', rewardCoins: 80, check: (p) => (p.trophies || 0) >= 150 },
  { id: 'ach_11', title: 'Fashion Captain', desc: 'Own 3+ cosmetics', rewardCoins: 60, check: (p) => p.ownedItems.length >= 3 },
  { id: 'ach_12', title: 'Wardrobe King', desc: 'Own 8+ cosmetics', rewardCoins: 150, check: (p) => p.ownedItems.length >= 8 },
  { id: 'ach_13', title: 'Campaign Starter', desc: 'Clear Chapter 1', rewardCoins: 50, check: (_p, s) => s.campaignCleared.includes(1) },
  { id: 'ach_14', title: 'Story Hero', desc: 'Clear 5 chapters', rewardCoins: 120, check: (_p, s) => s.campaignCleared.length >= 5 },
  { id: 'ach_15', title: 'Kraken Slayer', desc: 'Clear Chapter 10', rewardCoins: 200, check: (_p, s) => s.campaignCleared.includes(10) },
  { id: 'ach_16', title: 'Sleuth Rookie', desc: 'Solve 1 detective case', rewardCoins: 45, check: (_p, s) => s.solvedCases.length >= 1 },
  { id: 'ach_17', title: 'Master Detective', desc: 'Solve 5 detective cases', rewardCoins: 110, check: (_p, s) => s.solvedCases.length >= 5 },
  { id: 'ach_18', title: 'Sherlock of the Sea', desc: 'Solve all 15 cases', rewardCoins: 250, check: (_p, s) => s.solvedCases.length >= 15 },
  { id: 'ach_19', title: 'Social Sailor', desc: 'Add 1 friend', rewardCoins: 40, check: (_p, s) => s.friends.length >= 1 },
  { id: 'ach_20', title: 'Popular Captain', desc: 'Add 5 friends', rewardCoins: 100, check: (_p, s) => s.friends.length >= 5 },
  { id: 'ach_21', title: 'Master Angler', desc: 'Catch 3 fish', rewardCoins: 50, check: (_p, s) => s.fishCaught >= 3 },
  { id: 'ach_22', title: 'Galley Chef', desc: 'Cook 3 meals', rewardCoins: 50, check: (_p, s) => s.mealsCooked >= 3 },
  { id: 'ach_23', title: 'Quiz Ace', desc: 'Score 5+ on Ship Quiz', rewardCoins: 75, check: (_p, s) => s.quizBestScore >= 5 },
  { id: 'ach_24', title: 'Generous Mate', desc: 'Earn 1 commendation', rewardCoins: 55, check: (_p, s) => s.commendations.team_player + s.commendations.genius_mind + s.commendations.funny_jester >= 1 },
];

export const COLORBLIND_SYMBOLS: Record<string, string> = {
  '#e11d48': '▲',
  '#2563eb': '●',
  '#10b981': '■',
  '#f59e0b': '◆',
  '#8b5cf6': '★',
  '#06b6d4': '⬟',
  '#ec4899': '♥',
  '#84cc16': '✚',
  '#f97316': '⬢',
  '#e2e8f0': '○',
};

export const ROLE_MASTERY_TRIALS = [
  { id: 'tr_cap', role: 'Captain', task: 'Use Emergency Recall once in a match', coins: 60 },
  { id: 'tr_med', role: 'Medic', task: 'Shield a crewmate before a sabotage', coins: 60 },
  { id: 'tr_eng', role: 'Engineer', task: 'Repair 2 sabotages fast', coins: 65 },
  { id: 'tr_shf', role: 'Sheriff', task: 'Eliminate a real Imposter', coins: 85 },
  { id: 'tr_det', role: 'Detective', task: 'Scan 3 suspects in one voyage', coins: 70 },
  { id: 'tr_jes', role: 'Jester', task: 'Win solo by getting voted out', coins: 120 },
];

export function generatePlayerTag(name: string): string {
  const clean = (name || 'Sailor').replace(/[^a-zA-Z0-9]/g, '').slice(0, 10) || 'Sailor';
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${clean}#${num}`;
}

export function generateSeedCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'WR-';
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export function isDoubleXpWeekend(): boolean {
  const day = new Date().getDay();
  return day === 5 || day === 6 || day === 0;
}

export function loadCustomRules(): CustomMatchRules {
  try {
    const raw = localStorage.getItem(RULES_KEY);
    if (!raw) return DEFAULT_CUSTOM_RULES;
    return { ...DEFAULT_CUSTOM_RULES, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_CUSTOM_RULES;
  }
}

export function saveCustomRules(rules: CustomMatchRules): void {
  try {
    localStorage.setItem(RULES_KEY, JSON.stringify(rules));
  } catch {
    // ignore storage errors
  }
}

export function loadCustomBots(): CustomBotConfig[] {
  const defaults: CustomBotConfig[] = [
    { name: 'Zoya', color: '#2563eb', personality: 'detective' },
    { name: 'Hamza', color: '#10b981', personality: 'cautious' },
    { name: 'Elena', color: '#f59e0b', personality: 'balanced' },
    { name: 'Tariq', color: '#8b5cf6', personality: 'aggressive' },
    { name: 'Maya', color: '#06b6d4', personality: 'silent' },
    { name: 'Vikram', color: '#ec4899', personality: 'liar' },
    { name: 'Sana', color: '#84cc16', personality: 'balanced' },
    { name: 'Bilal', color: '#f97316', personality: 'cautious' },
    { name: 'Nadia', color: '#e2e8f0', personality: 'detective' },
  ];
  try {
    const raw = localStorage.getItem(BOT_ROSTER_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as CustomBotConfig[];
    return Array.isArray(parsed) && parsed.length >= 6 ? parsed : defaults;
  } catch {
    return defaults;
  }
}

export function saveCustomBots(bots: CustomBotConfig[]): void {
  try {
    localStorage.setItem(BOT_ROSTER_KEY, JSON.stringify(bots));
  } catch {
    // ignore
  }
}

export function loadSocialState(playerName: string): SocialExpansionState {
  try {
    const raw = localStorage.getItem(SOCIAL_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SocialExpansionState>;
      return {
        myTag: parsed.myTag || generatePlayerTag(playerName),
        referralUsed: Boolean(parsed.referralUsed),
        friends: Array.isArray(parsed.friends) ? parsed.friends : [],
        requests: Array.isArray(parsed.requests) ? parsed.requests : [],
        blocked: Array.isArray(parsed.blocked) ? parsed.blocked : [],
        dms: parsed.dms || {},
        unreadDms: parsed.unreadDms || {},
        recentPlayers: Array.isArray(parsed.recentPlayers) ? parsed.recentPlayers : [],
        partyMembers: Array.isArray(parsed.partyMembers) ? parsed.partyMembers : [],
        activityFeed: Array.isArray(parsed.activityFeed) ? parsed.activityFeed : [],
        clanChat: Array.isArray(parsed.clanChat) ? parsed.clanChat : [],
        clanVaultCoins: Number(parsed.clanVaultCoins || 0),
        clanEmblem: parsed.clanEmblem || 'anchor',
        clanEvents: Array.isArray(parsed.clanEvents)
          ? parsed.clanEvents
          : [{ id: 'ev_1', title: 'Crew Night (PK 9 PM)', whenLabel: 'Tonight 9:00 PM', rsvp: false }],
        trades: Array.isArray(parsed.trades) ? parsed.trades : [],
        commendations: parsed.commendations || { team_player: 0, genius_mind: 0, funny_jester: 0 },
        guestbook: Array.isArray(parsed.guestbook) ? parsed.guestbook : [],
        campaignCleared: Array.isArray(parsed.campaignCleared) ? parsed.campaignCleared : [],
        solvedCases: Array.isArray(parsed.solvedCases) ? parsed.solvedCases : [],
        claimedAchievements: Array.isArray(parsed.claimedAchievements) ? parsed.claimedAchievements : [],
        quizBestScore: Number(parsed.quizBestScore || 0),
        fishCaught: Number(parsed.fishCaught || 0),
        mealsCooked: Number(parsed.mealsCooked || 0),
        roleTrialsDone: Array.isArray(parsed.roleTrialsDone) ? parsed.roleTrialsDone : [],
        loreFound: Array.isArray(parsed.loreFound) ? parsed.loreFound : [],
      };
    }
  } catch {
    // ignore corrupt JSON
  }

  const initial: SocialExpansionState = {
    myTag: generatePlayerTag(playerName),
    referralUsed: false,
    friends: [
      { id: 'fr_seed1', name: 'Hamza', tag: 'Hamza#4821', status: 'online', mutualCount: 2, friendshipLevel: 3, gamesTogether: 7, winsAgainst: 4 },
      { id: 'fr_seed2', name: 'Zoya', tag: 'Zoya#9034', status: 'in_lobby', mutualCount: 1, friendshipLevel: 2, gamesTogether: 3, winsAgainst: 1 },
    ],
    requests: [
      { id: 'req_seed1', name: 'Bilal', tag: 'Bilal#7712', direction: 'incoming', createdAt: Date.now() - 3600_000 },
    ],
    blocked: [],
    dms: {
      fr_seed1: [
        { id: 'dm_1', friendId: 'fr_seed1', fromMe: false, text: 'Bhai aaj raat 9 baje crew match lagate hain!', timestamp: Date.now() - 1200_000 },
      ],
    },
    unreadDms: { fr_seed1: 1 },
    recentPlayers: [],
    partyMembers: [],
    activityFeed: [
      { id: 'act_1', textEn: 'v1.4.5 Mega Expansion is live!', textUr: 'v1.4.5 Mega Expansion live ho gaya!', createdAt: Date.now() },
      { id: 'act_2', textEn: 'Hamza reached First Mate rank!', textUr: 'Hamza First Mate rank par pohanch gaye!', createdAt: Date.now() - 800000 },
    ],
    clanChat: [
      { id: 'cc_1', sender: 'System', text: 'Welcome to your Crew Clan chat!', ts: Date.now() },
    ],
    clanVaultCoins: 150,
    clanEmblem: 'anchor',
    clanEvents: [
      { id: 'ev_1', title: 'Crew Night (PK 9 PM)', whenLabel: 'Tonight 9:00 PM', rsvp: false },
    ],
    trades: [
      { id: 'tr_1', fromName: 'Zoya#9034', giveLabel: 'Sea Bubbles Trail', wantLabel: 'Crown Hat', status: 'open' },
    ],
    commendations: { team_player: 2, genius_mind: 1, funny_jester: 0 },
    guestbook: [
      { id: 'gb_1', author: 'Hamza#4821', message: 'Awesome Captain Cabin!' },
    ],
    campaignCleared: [],
    solvedCases: [],
    claimedAchievements: [],
    quizBestScore: 0,
    fishCaught: 0,
    mealsCooked: 0,
    roleTrialsDone: [],
    loreFound: [],
  };
  saveSocialState(initial);
  return initial;
}

export function saveSocialState(state: SocialExpansionState): void {
  try {
    localStorage.setItem(SOCIAL_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export function loadReplays(): MatchReplayRecord[] {
  try {
    const raw = localStorage.getItem(REPLAY_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as MatchReplayRecord[];
    return Array.isArray(arr) ? arr.slice(0, 5) : [];
  } catch {
    return [];
  }
}

export function saveReplay(record: MatchReplayRecord): MatchReplayRecord[] {
  const next = [record, ...loadReplays()].slice(0, 5);
  try {
    localStorage.setItem(REPLAY_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function makeFriendAddUrl(tag: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://whoru.app';
  return `${origin}/?add=${encodeURIComponent(tag)}`;
}

export function exportAllProgressJson(profile: PlayerProfile, social: SocialExpansionState, rules: CustomMatchRules): string {
  return JSON.stringify(
    { app: 'Who RU', version: '1.4.5', exportedAt: new Date().toISOString(), profile, social, rules },
    null,
    2,
  );
}
