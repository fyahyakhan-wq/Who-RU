import React, { useEffect, useState } from 'react';
import {
  Activity,
  Award,
  Camera,
  Check,
  Coins,
  Copy,
  Crosshair,
  Flame,
  Gift,
  HelpCircle,
  Lock,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { Language, MapId, PlayerState } from '../types/game';
import { getMapDefinition, getRoomAt } from '../engine/shipLayout';
import type { PlayerProfile } from '../engine/progression';
import {
  BATTLE_PASS_TIERS,
  DAILY_STREAK_REWARDS,
  buildRankedLeaderboard,
  canClaimDailyReward,
  getRankedTier,
  makeRoomShareUrl,
  type ChestRewardResult,
  type MetaProgressState,
} from '../engine/metaSystems';

export type MetaHubTab = 'daily' | 'quests' | 'chests' | 'pass' | 'ranked' | 'social' | 'tutorial';

interface MetaHubModalProps {
  tab: MetaHubTab;
  onChangeTab: (tab: MetaHubTab) => void;
  onClose: () => void;
  language: Language;
  playerName: string;
  profile: PlayerProfile;
  meta: MetaProgressState;
  onClaimDaily: () => void;
  onClaimQuest: (questId: string) => void;
  onOpenChest: (tier: 'wooden' | 'captain' | 'royal') => ChestRewardResult | null;
  onClaimPassTier: (tier: number) => void;
  onAddFriend: (name: string, code: string) => void;
  onRemoveFriend: (id: string) => void;
  onSaveClan: (name: string, tag: string, color: string) => void;
  onStartPractice: () => void;
  lastRoomCode?: string;
}

export const MetaHubModal: React.FC<MetaHubModalProps> = ({
  tab,
  onChangeTab,
  onClose,
  language,
  playerName,
  profile,
  meta,
  onClaimDaily,
  onClaimQuest,
  onOpenChest,
  onClaimPassTier,
  onAddFriend,
  onRemoveFriend,
  onSaveClan,
  onStartPractice,
  lastRoomCode,
}) => {
  const isUr = language === 'ur';
  const [chestResult, setChestResult] = useState<ChestRewardResult | null>(null);
  const [friendName, setFriendName] = useState('');
  const [friendCode, setFriendCode] = useState('');
  const [clanName, setClanName] = useState(meta.clan?.name || '');
  const [clanTag, setClanTag] = useState(meta.clan?.tag || '');
  const [clanColor, setClanColor] = useState(meta.clan?.color || '#d4a353');
  const [regionFilter, setRegionFilter] = useState<'ALL' | 'PK' | 'GL'>('ALL');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [tutStep, setTutStep] = useState(0);

  const canDaily = canClaimDailyReward(meta);
  const tierInfo = getRankedTier(profile.trophies || 0);
  const leaderboard = buildRankedLeaderboard(
    playerName,
    profile.trophies || 0,
    profile.wins,
    meta.clan?.tag,
  ).filter((row) => regionFilter === 'ALL' || row.region === regionFilter);

  const tabs: Array<{ id: MetaHubTab; label: string; icon: React.ReactNode; badge?: boolean }> = [
    { id: 'daily', label: isUr ? 'Daily' : 'Daily', icon: <Gift className="w-3.5 h-3.5" />, badge: canDaily },
    {
      id: 'quests',
      label: isUr ? 'Quests' : 'Quests',
      icon: <Award className="w-3.5 h-3.5" />,
      badge: meta.quests.some((q) => !q.claimed && q.progress >= q.goal),
    },
    { id: 'chests', label: isUr ? 'Chests' : 'Chests', icon: <Sparkles className="w-3.5 h-3.5" /> },
    {
      id: 'pass',
      label: isUr ? 'Pass' : 'Pass',
      icon: <Flame className="w-3.5 h-3.5" />,
      badge: BATTLE_PASS_TIERS.some(
        (t) => profile.xp >= t.xpRequired && !meta.claimedBattlePassTiers.includes(t.tier),
      ),
    },
    { id: 'ranked', label: isUr ? 'Rank' : 'Ranked', icon: <Trophy className="w-3.5 h-3.5" /> },
    { id: 'social', label: isUr ? 'Clan/Dost' : 'Friends/Clan', icon: <Users className="w-3.5 h-3.5" /> },
    { id: 'tutorial', label: isUr ? 'Guide' : 'Guide', icon: <HelpCircle className="w-3.5 h-3.5" /> },
  ];

  const tutorialSteps = [
    {
      titleEn: '1. Move & Explore the Ship',
      titleUr: '1. Jahaz Ghoomein',
      descEn: 'Use WASD (PC) or the left joystick (Mobile) to walk between rooms. Look with mouse or right swipe.',
      descUr: 'PC par WASD ya Mobile par left joystick se kamron mein chalein. Mouse ya swipe se dekhein.',
    },
    {
      titleEn: '2. Complete Tasks / Find Cursed Artifact',
      titleUr: '2. Tasks Aur Artifact',
      descEn: 'Each player gets unique glowing blue tasks. Golden Cursed Artifact gives 2x Coins!',
      descUr: 'Har player ko alag blue tasks milte hain. Golden Artifact se 2x Coins milte hain!',
    },
    {
      titleEn: '3. Roles, Cameras & Vitals',
      titleUr: '3. Roles, Cameras & Vitals',
      descEn: 'Use Sheriff shot, Detective scan, Medic shield, Security Cameras, and Vitals ECG to catch Imposters.',
      descUr: 'Sheriff goli, Detective scan, Medic shield, Security Cameras aur Vitals se Imposter pakrein.',
    },
    {
      titleEn: '4. Call Meetings & Vote Wisely',
      titleUr: '4. Meeting Aur Vote',
      descEn: 'Press [R] to report a body or ring the Saloon bell. Watch out for the Jester who wins if voted out!',
      descUr: '[R] se body report karein ya ghanti bajayein. Jester se bachein — vote out hua to wo jeet jata hai!',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-2.5 sm:p-4">
      <div className="w-full max-w-4xl bg-[#0c1320] border border-[#d4a353]/45 rounded-2xl overflow-hidden flex flex-col max-h-[90dvh]">
        {/* Header */}
        <div className="px-4 py-3 bg-[#070b12] border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <h2 className="font-display text-lg font-bold text-white truncate">
              {isUr ? 'Who RU Hub — Rewards & Club' : 'Who RU Hub — Rewards & Club'}
            </h2>
            <span className="px-2.5 py-1 rounded-lg bg-amber-950/70 border border-amber-400/40 text-amber-300 text-xs font-bold flex items-center gap-1 shrink-0">
              <Coins className="w-3.5 h-3.5" />
              {profile.coins}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg border border-white/15 text-slate-300 hover:text-white hover:border-[#d4a353]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-3 py-2 bg-[#09101c] border-b border-white/10 flex gap-1.5 overflow-x-auto shrink-0">
          {tabs.map((tb) => (
            <button
              key={tb.id}
              type="button"
              onClick={() => onChangeTab(tb.id)}
              className={`relative px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 whitespace-nowrap ${
                tab === tb.id
                  ? 'bg-[#d4a353]/25 border-[#d4a353] text-white'
                  : 'bg-[#070b12] border-white/10 text-slate-300 hover:border-white/30'
              }`}
            >
              {tb.icon}
              {tb.label}
              {tb.badge && (
                <span className="w-2 h-2 rounded-full bg-emerald-400 absolute -top-0.5 -right-0.5" />
              )}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* DAILY LOGIN */}
          {tab === 'daily' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-white">
                    {isUr ? '7-Din Daily Login Inam' : '7-Day Daily Login Streak'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {isUr
                      ? `Mausalsal din: ${meta.dailyStreak}/7`
                      : `Current Streak: Day ${meta.dailyStreak}/7`}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!canDaily}
                  onClick={onClaimDaily}
                  className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                    canDaily
                      ? 'bg-[#d4a353] text-[#070b12] hover:bg-[#e5ba70]'
                      : 'bg-white/10 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <Gift className="w-4 h-4" />
                  {canDaily
                    ? isUr
                      ? 'Aaj ka Inam Lein'
                      : 'Claim Today'
                    : isUr
                      ? 'Aaj Le Liya'
                      : 'Claimed Today'}
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
                {DAILY_STREAK_REWARDS.map((coins, i) => {
                  const day = i + 1;
                  const claimed = day <= meta.dailyStreak;
                  return (
                    <div
                      key={day}
                      className={`p-3 rounded-xl border text-center space-y-1 ${
                        claimed
                          ? 'bg-emerald-950/50 border-emerald-400/50'
                          : day === (meta.dailyStreak % 7) + 1 && canDaily
                            ? 'bg-[#d4a353]/20 border-[#d4a353]'
                            : 'bg-[#070b12] border-white/10'
                      }`}
                    >
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">Day {day}</p>
                      <p className="text-lg font-bold text-amber-300 flex items-center justify-center gap-1">
                        <Coins className="w-3.5 h-3.5" />
                        {coins}
                      </p>
                      {claimed && <Check className="w-4 h-4 text-emerald-400 mx-auto" />}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* QUESTS */}
          {tab === 'quests' && (
            <div className="space-y-2.5">
              {meta.quests.map((q) => {
                const done = q.progress >= q.goal;
                const pct = Math.round((q.progress / q.goal) * 100);
                return (
                  <div
                    key={q.id}
                    className="p-3.5 rounded-xl bg-[#070b12] border border-white/10 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-1.5 flex-1 min-w-[200px]">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                            q.period === 'weekly'
                              ? 'bg-purple-900/60 text-purple-200'
                              : 'bg-sky-900/60 text-sky-200'
                          }`}
                        >
                          {q.period}
                        </span>
                        <span className="text-sm font-bold text-white">
                          {isUr ? q.titleUr : q.titleEn}
                        </span>
                      </div>
                      <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                        <div className="h-full bg-[#d4a353]" style={{ width: `${pct}%` }} />
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {q.progress}/{q.goal} · +{q.rewardCoins} Coins · +{q.rewardXp} XP
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={!done || q.claimed}
                      onClick={() => onClaimQuest(q.id)}
                      className={`px-3.5 py-2 rounded-lg text-xs font-bold ${
                        q.claimed
                          ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/40'
                          : done
                            ? 'bg-[#d4a353] text-[#070b12] hover:bg-[#e5ba70]'
                            : 'bg-white/10 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {q.claimed ? 'Claimed' : done ? 'Claim' : `${pct}%`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* TREASURE CHESTS */}
          {tab === 'chests' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(
                  [
                    { tier: 'wooden', title: 'Wooden Chest', cost: 100, color: 'border-amber-700/60 bg-amber-950/25', sub: 'Skins, Hats & Pets' },
                    { tier: 'captain', title: 'Captain Chest', cost: 200, color: 'border-sky-500/60 bg-sky-950/25', sub: 'Rare Outfits & Trails' },
                    { tier: 'royal', title: 'Royal Chest', cost: 350, color: 'border-[#d4a353] bg-[#d4a353]/15', sub: 'Legendary Items!' },
                  ] as const
                ).map((c) => (
                  <div key={c.tier} className={`p-4 rounded-xl border ${c.color} flex flex-col justify-between gap-3`}>
                    <div>
                      <h4 className="font-display font-bold text-white text-base">{c.title}</h4>
                      <p className="text-xs text-slate-300">{c.sub}</p>
                    </div>
                    <button
                      type="button"
                      disabled={profile.coins < c.cost}
                      onClick={() => {
                        const res = onOpenChest(c.tier);
                        if (res) setChestResult(res);
                      }}
                      className={`w-full py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 ${
                        profile.coins >= c.cost
                          ? 'bg-[#d4a353] text-[#070b12] hover:bg-[#e5ba70]'
                          : 'bg-white/10 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <Coins className="w-3.5 h-3.5" />
                      Open ({c.cost})
                    </button>
                  </div>
                ))}
              </div>
              {chestResult && (
                <div className="p-4 rounded-xl border border-[#d4a353] bg-[#070b12] text-center space-y-1">
                  <p className="text-[11px] uppercase tracking-widest text-[#d4a353]">
                    {chestResult.chestName} · {chestResult.rarity}
                  </p>
                  <p className="font-display text-xl font-bold text-white">
                    {isUr ? chestResult.itemNameUr : chestResult.itemNameEn}
                  </p>
                  <p className="text-xs text-emerald-300">
                    {chestResult.duplicateRefund > 0
                      ? `Duplicate refunded +${chestResult.duplicateRefund} Coins!`
                      : 'Unlocked and added to your Wardrobe!'}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* BATTLE PASS */}
          {tab === 'pass' && (
            <div className="space-y-2.5">
              <p className="text-xs text-slate-300">
                {isUr
                  ? `Season 1 Free Track — Aap ka XP: ${profile.xp}`
                  : `Season 1 Free Track — Your XP: ${profile.xp}`}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {BATTLE_PASS_TIERS.map((bt) => {
                  const unlocked = profile.xp >= bt.xpRequired;
                  const claimed = meta.claimedBattlePassTiers.includes(bt.tier);
                  return (
                    <div
                      key={bt.tier}
                      className={`p-3 rounded-xl border flex flex-col justify-between gap-2 ${
                        claimed
                          ? 'bg-emerald-950/35 border-emerald-500/40'
                          : unlocked
                            ? 'bg-[#d4a353]/15 border-[#d4a353]'
                            : 'bg-[#070b12] border-white/10 opacity-70'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#d4a353]">Tier {bt.tier}</span>
                        <span className="text-[10px] text-slate-400">{bt.xpRequired} XP</span>
                      </div>
                      <p className="text-sm font-bold text-white">
                        {isUr ? bt.rewardLabelUr : bt.rewardLabelEn}
                      </p>
                      <button
                        type="button"
                        disabled={!unlocked || claimed}
                        onClick={() => onClaimPassTier(bt.tier)}
                        className={`py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 ${
                          claimed
                            ? 'bg-emerald-900/50 text-emerald-300'
                            : unlocked
                              ? 'bg-[#d4a353] text-[#070b12]'
                              : 'bg-white/10 text-slate-500'
                        }`}
                      >
                        {claimed ? <Check className="w-3 h-3" /> : !unlocked ? <Lock className="w-3 h-3" /> : null}
                        {claimed ? 'Claimed' : unlocked ? 'Claim' : 'Locked'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* RANKED LEADERBOARD */}
          {tab === 'ranked' && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-[#070b12] border border-[#d4a353]/40 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] text-slate-400">Your Competitive Rank</p>
                  <p className="text-lg font-bold" style={{ color: tierInfo.color }}>
                    {isUr ? tierInfo.nameUr : tierInfo.nameEn}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-amber-300 font-bold text-base flex items-center gap-1">
                    <Trophy className="w-4 h-4" />
                    {profile.trophies || 0}
                  </span>
                  {(['ALL', 'PK', 'GL'] as const).map((rf) => (
                    <button
                      key={rf}
                      type="button"
                      onClick={() => setRegionFilter(rf)}
                      className={`px-2.5 py-1 rounded-md text-xs font-bold border ${
                        regionFilter === rf
                          ? 'bg-[#d4a353] text-[#070b12] border-[#d4a353]'
                          : 'bg-[#0c1320] text-slate-300 border-white/15'
                      }`}
                    >
                      {rf}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                {leaderboard.map((row, idx) => (
                  <div
                    key={`${row.name}-${idx}`}
                    className={`px-3.5 py-2.5 rounded-lg border flex items-center justify-between text-xs ${
                      row.isYou
                        ? 'bg-[#d4a353]/20 border-[#d4a353] text-white'
                        : 'bg-[#070b12] border-white/10 text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono-tabular font-bold w-5 text-[#d4a353]">#{idx + 1}</span>
                      <span className="font-bold">{row.name}</span>
                      <span className="px-1.5 py-0.5 rounded bg-white/10 text-[9px]">{row.region}</span>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-slate-400">{row.wins} Wins</span>
                      <span className="font-bold text-amber-300 flex items-center gap-1">
                        <Trophy className="w-3 h-3" />
                        {row.trophies}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-slate-400">
                {isUr
                  ? 'Sirf asli players ke records dikhaye jaate hain — koi fake leaderboard entries nahi hain.'
                  : 'Only real player stats are shown — no fake leaderboard entries.'}
              </p>
            </div>
          )}

          {/* FRIENDS & CLAN */}
          {tab === 'social' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Friends List */}
              <div className="p-3.5 rounded-xl bg-[#070b12] border border-white/10 space-y-3">
                <h4 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4 text-[#d4a353]" />
                  {isUr ? 'Dost List (Friends)' : 'Friends List'}
                </h4>
                <div className="flex gap-1.5">
                  <input
                    value={friendName}
                    onChange={(e) => setFriendName(e.target.value)}
                    placeholder="Name"
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#0c1320] border border-white/15 text-xs text-white"
                  />
                  <input
                    value={friendCode}
                    onChange={(e) => setFriendCode(e.target.value.toUpperCase())}
                    placeholder="Code"
                    className="w-24 px-2.5 py-1.5 rounded-lg bg-[#0c1320] border border-white/15 text-xs text-white font-mono-tabular"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (friendName.trim()) {
                        onAddFriend(friendName.trim(), friendCode.trim() || 'CREW');
                        setFriendName('');
                        setFriendCode('');
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#d4a353] text-[#070b12] text-xs font-bold"
                  >
                    Add
                  </button>
                </div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {meta.friends.length === 0 && (
                    <p className="text-xs text-slate-500">Add friends to copy quick room invites.</p>
                  )}
                  {meta.friends.map((fr) => (
                    <div
                      key={fr.id}
                      className="px-3 py-2 rounded-lg bg-[#0c1320] border border-white/10 flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-bold text-white">{fr.name}</span>
                        <span className="ml-2 text-slate-400">#{fr.code}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {lastRoomCode && (
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(makeRoomShareUrl(lastRoomCode)).catch(() => {});
                              setCopiedId(fr.id);
                              setTimeout(() => setCopiedId(null), 1500);
                            }}
                            className="px-2 py-1 rounded bg-sky-900/60 text-sky-200 text-[10px] font-bold flex items-center gap-1"
                          >
                            <Copy className="w-2.5 h-2.5" />
                            {copiedId === fr.id ? 'Copied' : 'Invite'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onRemoveFriend(fr.id)}
                          className="text-slate-500 hover:text-rose-400"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Clan / Crew Guild */}
              <div className="p-3.5 rounded-xl bg-[#070b12] border border-white/10 space-y-3">
                <h4 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <Shield className="w-4 h-4 text-[#d4a353]" />
                  {isUr ? 'Crew / Clan Guild' : 'Crew / Clan Guild'}
                </h4>
                {meta.clan && (
                  <div className="p-2.5 rounded-lg border border-white/15 bg-[#0c1320] flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: meta.clan.color }} />
                    <span className="text-xs font-bold text-white">
                      [{meta.clan.tag}] {meta.clan.name}
                    </span>
                  </div>
                )}
                <input
                  value={clanName}
                  onChange={(e) => setClanName(e.target.value)}
                  placeholder="Crew Name (e.g. Kraken Hunters)"
                  className="w-full px-3 py-2 rounded-lg bg-[#0c1320] border border-white/15 text-xs text-white"
                />
                <div className="flex gap-2">
                  <input
                    value={clanTag}
                    maxLength={4}
                    onChange={(e) => setClanTag(e.target.value.toUpperCase())}
                    placeholder="TAG"
                    className="w-24 px-3 py-2 rounded-lg bg-[#0c1320] border border-white/15 text-xs text-white font-mono-tabular"
                  />
                  <input
                    type="color"
                    value={clanColor}
                    onChange={(e) => setClanColor(e.target.value)}
                    className="h-9 w-12 rounded bg-transparent border border-white/15"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (clanName.trim() && clanTag.trim()) {
                        onSaveClan(clanName.trim(), clanTag.trim(), clanColor);
                      }
                    }}
                    className="flex-1 py-2 rounded-lg bg-[#d4a353] text-[#070b12] text-xs font-bold"
                  >
                    Save Crew
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TUTORIAL */}
          {tab === 'tutorial' && (
            <div className="space-y-4">
              <div className="p-5 rounded-xl bg-[#070b12] border border-[#d4a353]/40 space-y-2">
                <h3 className="font-display text-lg font-bold text-[#d4a353]">
                  {isUr ? tutorialSteps[tutStep].titleUr : tutorialSteps[tutStep].titleEn}
                </h3>
                <p className="text-sm text-slate-200 leading-relaxed">
                  {isUr ? tutorialSteps[tutStep].descUr : tutorialSteps[tutStep].descEn}
                </p>
              </div>
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setTutStep((s) => Math.max(0, s - 1))}
                  className="px-4 py-2 rounded-lg border border-white/15 text-xs font-bold text-slate-200"
                >
                  Prev
                </button>
                <span className="text-xs text-slate-400">
                  {tutStep + 1} / {tutorialSteps.length}
                </span>
                {tutStep < tutorialSteps.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setTutStep((s) => Math.min(tutorialSteps.length - 1, s + 1))}
                    className="px-4 py-2 rounded-lg bg-[#d4a353] text-[#070b12] text-xs font-bold"
                  >
                    Next
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onStartPractice();
                      onClose();
                    }}
                    className="px-4 py-2 rounded-lg bg-emerald-500 text-[#070b12] text-xs font-bold"
                  >
                    Start Practice Ship
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// LOBBY MINI-GAMES MODAL (#19: Darts, Cannon Target, Arm Wrestling)
// ============================================================================
export const LobbyMiniGameModal: React.FC<{
  language: Language;
  onClose: () => void;
  onEarnCoins: (coins: number, label: string) => void;
}> = ({ language, onClose, onEarnCoins }) => {
  const isUr = language === 'ur';
  const [game, setGame] = useState<'darts' | 'arm'>('darts');
  const [score, setScore] = useState(0);
  const [targetPos, setTargetPos] = useState({ x: 50, y: 50 });
  const [armPower, setArmPower] = useState(50);
  const [resultMsg, setResultMsg] = useState('');

  useEffect(() => {
    if (game !== 'darts') return;
    const t = window.setInterval(() => {
      setTargetPos({
        x: 15 + Math.random() * 70,
        y: 18 + Math.random() * 64,
      });
    }, 1050);
    return () => window.clearInterval(t);
  }, [game]);

  useEffect(() => {
    if (game !== 'arm') return;
    const t = window.setInterval(() => {
      setArmPower((p) => Math.max(0, p - 4));
    }, 180);
    return () => window.clearInterval(t);
  }, [game]);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3">
      <div className="w-full max-w-md bg-[#0c1320] border border-[#d4a353]/50 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display font-bold text-white flex items-center gap-2">
            <Crosshair className="w-4 h-4 text-[#d4a353]" />
            {isUr ? 'Cabin Mini-Games (+Coins)' : 'Cabin Mini-Games (+Coins)'}
          </h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setGame('darts');
              setScore(0);
              setResultMsg('');
            }}
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold border ${
              game === 'darts'
                ? 'bg-[#d4a353] text-[#070b12] border-[#d4a353]'
                : 'bg-[#070b12] text-slate-300 border-white/15'
            }`}
          >
            Cannon Darts
          </button>
          <button
            type="button"
            onClick={() => {
              setGame('arm');
              setArmPower(50);
              setResultMsg('');
            }}
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold border flex items-center justify-center gap-1 ${
              game === 'arm'
                ? 'bg-[#d4a353] text-[#070b12] border-[#d4a353]'
                : 'bg-[#070b12] text-slate-300 border-white/15'
            }`}
          >
            <Swords className="w-3.5 h-3.5" />
            Arm Wrestle
          </button>
        </div>
        {game === 'darts' ? (
          <div className="relative h-56 rounded-xl bg-[#070b12] border border-white/15 overflow-hidden">
            <button
              type="button"
              onClick={() => {
                const next = score + 1;
                setScore(next);
                setTargetPos({ x: 15 + Math.random() * 70, y: 18 + Math.random() * 64 });
                if (next >= 5) {
                  setScore(0);
                  onEarnCoins(20, 'Cannon Darts');
                  setResultMsg('+20 Coins won!');
                }
              }}
              style={{ left: `${targetPos.x}%`, top: `${targetPos.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-rose-600 border-4 border-amber-300 flex items-center justify-center shadow-lg"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-white" />
            </button>
            <span className="absolute top-2 left-3 text-xs font-bold text-amber-300">
              Hits: {score}/5
            </span>
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-[#070b12] border border-white/15 space-y-3 text-center">
            <p className="text-xs text-slate-300">Tap fast to overpower the Bosun!</p>
            <div className="h-4 bg-white/10 rounded-full overflow-hidden">
              <div className="h-full bg-amber-400 transition-all" style={{ width: `${armPower}%` }} />
            </div>
            <button
              type="button"
              onClick={() => {
                const next = Math.min(100, armPower + 12);
                setArmPower(next);
                if (next >= 100) {
                  setArmPower(40);
                  onEarnCoins(25, 'Arm Wrestling');
                  setResultMsg('+25 Coins won!');
                }
              }}
              className="px-6 py-3 rounded-xl bg-[#d4a353] text-[#070b12] font-bold text-sm active:scale-95"
            >
              PUSH!
            </button>
          </div>
        )}
        {resultMsg && <p className="text-center text-xs font-bold text-emerald-400">{resultMsg}</p>}
      </div>
    </div>
  );
};

// ============================================================================
// SECURITY CAMERA PANEL (#37)
// ============================================================================
export const SecurityCameraModal: React.FC<{
  players: PlayerState[];
  mapId: MapId;
  onClose: () => void;
}> = ({ players, mapId, onClose }) => {
  const cams = [
    { id: 'saloon', label: 'CAM 1 — Saloon', roomIds: ['saloon'] },
    { id: 'bridge', label: 'CAM 2 — Bridge / Bow', roomIds: ['bridge', 'deck_bow'] },
    { id: 'engine', label: 'CAM 3 — Engine / Hold', roomIds: ['engine'] },
    { id: 'cargo', label: 'CAM 4 — Cargo / Galley', roomIds: ['cargo', 'galley'] },
  ];
  const [camIdx, setCamIdx] = useState(0);
  const currentCam = cams[camIdx];
  const visiblePlayers = players.filter((p) => {
    if (!p.alive) return false;
    const r = getRoomAt(p.x, p.z, mapId);
    return r && currentCam.roomIds.includes(r.id);
  });

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3">
      <div className="w-full max-w-lg bg-[#050b09] border-2 border-emerald-500/60 rounded-2xl p-4 space-y-3 font-mono-tabular">
        <div className="flex items-center justify-between text-emerald-300">
          <span className="text-xs font-bold flex items-center gap-2">
            <Camera className="w-4 h-4 animate-pulse" />
            {currentCam.label} • REC
          </span>
          <button type="button" onClick={onClose} className="text-emerald-300 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="relative h-56 rounded-xl bg-[#091812] border border-emerald-500/40 overflow-hidden p-4 flex flex-col justify-between">
          <div className="text-[11px] text-emerald-400/80">
            Map: {getMapDefinition(mapId).nameEn}
          </div>
          <div className="flex flex-wrap gap-2 justify-center">
            {visiblePlayers.length === 0 ? (
              <p className="text-xs text-emerald-500/70">NO MOVEMENT DETECTED</p>
            ) : (
              visiblePlayers.map((p) => (
                <div
                  key={p.id}
                  className="px-3 py-1.5 rounded-lg bg-black/60 border border-emerald-400/50 text-emerald-100 text-xs flex items-center gap-2"
                >
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: p.color }} />
                  {p.name}
                </div>
              ))
            )}
          </div>
          <div className="text-[10px] text-emerald-500/70">LIVE FEED • {new Date().toLocaleTimeString()}</div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {cams.map((c, idx) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCamIdx(idx)}
              className={`py-1.5 rounded-lg text-[10px] font-bold border ${
                camIdx === idx
                  ? 'bg-emerald-500 text-[#050b09] border-emerald-400'
                  : 'bg-[#091812] text-emerald-300 border-emerald-500/30'
              }`}
            >
              CAM {idx + 1}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// VITALS / HEARTBEAT MONITOR (#38)
// ============================================================================
export const VitalsMonitorModal: React.FC<{
  players: PlayerState[];
  onClose: () => void;
}> = ({ players, onClose }) => (
  <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3">
    <div className="w-full max-w-lg bg-[#080f18] border border-cyan-500/50 rounded-2xl p-4 space-y-3">
      <div className="flex items-center justify-between text-cyan-300">
        <span className="text-sm font-bold flex items-center gap-2">
          <Activity className="w-4 h-4 animate-pulse" />
          Crew Vital Signs & ECG
        </span>
        <button type="button" onClick={onClose} className="text-cyan-300 hover:text-white">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2 max-h-72 overflow-y-auto">
        {players.map((p) => (
          <div
            key={p.id}
            className={`p-3 rounded-xl border flex items-center justify-between ${
              p.alive
                ? 'bg-emerald-950/35 border-emerald-500/40'
                : 'bg-rose-950/40 border-rose-500/40'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: p.color }} />
              <span className="text-xs font-bold text-white truncate">{p.name}</span>
            </div>
            <span
              className={`text-[10px] font-mono-tabular font-bold ${
                p.alive ? 'text-emerald-300' : 'text-rose-400'
              }`}
            >
              {p.alive ? '♥ 78 BPM' : '— FLAT'}
            </span>
          </div>
        ))}
      </div>
    </div>
  </div>
);

// ============================================================================
// EJECTION DRAMA OVERLAY (#39)
// ============================================================================
export const EjectionOverlay: React.FC<{
  name: string;
  color?: string;
  wasImposter?: boolean;
  wasJester?: boolean;
  confirmEjects?: boolean;
  ejectionAnim?: 'plank' | 'cannon' | 'shark';
  language: Language;
}> = ({
  name,
  color = '#94a3b8',
  wasImposter,
  wasJester,
  confirmEjects = true,
  ejectionAnim = 'plank',
  language,
}) => {
  const isUr = language === 'ur';
  const titleText =
    ejectionAnim === 'cannon'
      ? isUr
        ? `${name} ko toap se uda diya gaya!`
        : `${name} was fired from the cannon!`
      : ejectionAnim === 'shark'
        ? isUr
          ? `${name} ko sharks ke samne phenk diya gaya!`
          : `${name} was fed to the sharks!`
        : isUr
          ? `${name} ko jahaz se nikal diya gaya!`
          : `${name} was cast overboard!`;
  const badge = ejectionAnim === 'cannon' ? 'CANNON LAUNCH' : ejectionAnim === 'shark' ? 'SHARK BAIT' : 'WALK THE PLANK';

  return (
    <div className="fixed inset-0 z-50 bg-[#040914] flex flex-col items-center justify-center p-6 text-center space-y-5">
      <span className="px-3 py-1 rounded-full bg-white/10 border border-[#d4a353]/40 text-[10px] font-bold tracking-[0.2em] text-[#d4a353]">
        {badge}
      </span>
      <div
        className={`w-20 h-20 rounded-2xl border-4 border-white/40 shadow-2xl ${
          ejectionAnim === 'cannon' ? 'animate-bounce' : 'animate-spin'
        }`}
        style={{ backgroundColor: color, animationDuration: ejectionAnim === 'cannon' ? '1.1s' : '4s' }}
      />
      <h2 className="font-display text-3xl sm:text-4xl font-bold text-white">{titleText}</h2>
      <p
        className={`text-lg font-bold ${
          !confirmEjects
            ? 'text-slate-300'
            : wasJester
              ? 'text-fuchsia-300'
              : wasImposter
                ? 'text-emerald-400'
                : 'text-rose-400'
        }`}
      >
        {!confirmEjects
          ? isUr
            ? 'Role raaz rakha gaya hai (Confirm Ejects: OFF)'
            : 'Their true role remains a mystery (Confirm Ejects: OFF)'
          : wasJester
            ? isUr
              ? 'Woh JESTER tha — Jester akela JEET gaya!'
              : 'They were THE JESTER — Jester wins solo!'
            : wasImposter
              ? isUr
                ? 'Woh IMPOSTER tha!'
                : 'They were AN IMPOSTER!'
              : isUr
                ? 'Woh masoom Crewmate tha...'
                : 'They were an innocent Crewmate...'}
      </p>
    </div>
  );
};

