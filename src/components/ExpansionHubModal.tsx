import React, { useState } from 'react';
import {
  Anchor,
  Award,
  BookOpen,
  Bot,
  Check,
  Coins,
  Copy,
  Download,
  Fish,
  Flame,
  Gift,
  Heart,
  History,
  Lock,
  MessageSquare,
  Search,
  Send,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Star,
  Swords,
  Trophy,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  BotPersonality,
  CustomMatchRules,
  EjectionAnim,
  GameMode,
  Language,
  LobbyRegion,
  MapId,
} from '../types/game';
import { PLAYER_PALETTE } from '../types/game';
import type { PlayerProfile } from '../engine/progression';
import { buildQrMatrix, makeRoomShareUrl } from '../engine/metaSystems';
import { sanitizeText } from '../engine/safeStorage';
import { APP_VERSION } from '../version';
import {
  ACHIEVEMENTS_LIST,
  CAMPAIGN_CHAPTERS,
  DEFAULT_CUSTOM_RULES,
  DETECTIVE_CASES,
  ROLE_MASTERY_TRIALS,
  SHIP_QUIZ_QUESTIONS,
  exportAllProgressJson,
  isDoubleXpWeekend,
  makeFriendAddUrl,
  type CustomBotConfig,
  type MatchReplayRecord,
  type SocialExpansionState,
} from '../engine/socialAndModes';

export type ExpansionHubTab = 'friends' | 'clan' | 'rules' | 'campaign' | 'cases' | 'solo';

interface ExpansionHubModalProps {
  tab: ExpansionHubTab;
  onChangeTab: (tab: ExpansionHubTab) => void;
  onClose: () => void;
  language: Language;
  profile: PlayerProfile;
  social: SocialExpansionState;
  onUpdateSocial: (updater: (prev: SocialExpansionState) => SocialExpansionState) => void;
  onAwardCoins: (coins: number, xp: number, label: string) => void;
  rules: CustomMatchRules;
  onUpdateRules: (next: CustomMatchRules) => void;
  customBots: CustomBotConfig[];
  onUpdateCustomBots: (next: CustomBotConfig[]) => void;
  replays: MatchReplayRecord[];
  onLaunchCampaign: (chapterId: number, mapId: MapId, mode: GameMode) => void;
  onLaunchMode: (mode: GameMode, seedCode?: string) => void;
  onImportJson: (raw: string) => boolean;
  activeRoomCode?: string | null;
  onInviteFriendToRoom?: (friendName: string) => void;
  onToast: (msg: string) => void;
}

const ROOM_TAG_POOL = ['#Urdu', '#English', '#MicOn', '#Pro', '#Chill', '#Ranked'];
const PERSONALITIES: BotPersonality[] = ['balanced', 'aggressive', 'cautious', 'liar', 'detective', 'silent'];
const EXTRA_MODES: Array<{ id: GameMode; label: string }> = [
  { id: 'classic', label: 'Classic' },
  { id: 'ranked', label: 'Ranked' },
  { id: 'hide_and_seek', label: 'Hide & Seek' },
  { id: 'infection', label: 'Infection' },
  { id: 'duel', label: '1v1 Duel' },
  { id: 'chaos', label: 'Chaos' },
  { id: 'speedrun', label: 'Speedrun' },
  { id: 'battle_royale', label: 'Battle Royale' },
  { id: 'tag', label: 'Tag Mode' },
];

export const ExpansionHubModal: React.FC<ExpansionHubModalProps> = ({
  tab,
  onChangeTab,
  onClose,
  language,
  profile,
  social,
  onUpdateSocial,
  onAwardCoins,
  rules,
  onUpdateRules,
  customBots,
  onUpdateCustomBots,
  replays,
  onLaunchCampaign,
  onLaunchMode,
  onImportJson,
  activeRoomCode,
  onInviteFriendToRoom,
  onToast,
}) => {
  const isUr = language === 'ur';
  const [friendSubTab, setFriendSubTab] = useState<'list' | 'requests' | 'recent' | 'blocked'>('list');
  const [searchTag, setSearchTag] = useState('');
  const [dmFriendId, setDmFriendId] = useState<string | null>(null);
  const [dmText, setDmText] = useState('');
  const [clanMsg, setClanMsg] = useState('');
  const [guestText, setGuestText] = useState('');
  const [refInput, setRefInput] = useState('');
  const [selectedCaseId, setSelectedCaseId] = useState<number>(1);
  const [caseFeedback, setCaseFeedback] = useState<string>('');
  const [soloSubTab, setSoloSubTab] = useState<'achievements' | 'bots' | 'arcade' | 'replays' | 'backup'>('achievements');
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);
  const [fishState, setFishState] = useState<'idle' | 'waiting' | 'bite'>('idle');
  const [seedInput, setSeedInput] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showQr, setShowQr] = useState(false);

  const today = new Date().toISOString().slice(0, 10);
  const totalUnread = Object.values(social.unreadDms).reduce((a, b) => a + b, 0);
  const activeDmFriend = social.friends.find((f) => f.id === dmFriendId) || null;
  const activeCase = DETECTIVE_CASES.find((c) => c.id === selectedCaseId) || DETECTIVE_CASES[0];
  const doubleXp = isDoubleXpWeekend();

  const copyText = (val: string, key: string) => {
    try {
      void navigator.clipboard?.writeText(val);
    } catch {
      // ignore
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleAddFriendByTag = () => {
    const clean = sanitizeText(searchTag, 24);
    if (!clean || !/^[A-Za-z0-9_ .-]+#\d{4}$/.test(clean)) {
      onToast(isUr ? 'Asli player tag dalein (misal: Ali#1234).' : 'Enter a valid real player tag (e.g. Ali#1234).');
      return;
    }
    if (clean.toLowerCase() === social.myTag.toLowerCase()) {
      onToast(isUr ? 'Aap apna hi tag add nahi kar sakte.' : 'You cannot add your own tag.');
      return;
    }
    const name = clean.split('#')[0].trim();
    if (/^bot\b/i.test(name)) {
      onToast(isUr ? 'Bots ko friend nahi banaya ja sakta!' : 'AI bots cannot be added as friends.');
      return;
    }
    if (social.friends.some((f) => f.tag.toLowerCase() === clean.toLowerCase())) {
      onToast(`${clean} is already in your Friends list.`);
      return;
    }
    onUpdateSocial((prev) => ({
      ...prev,
      requests: [
        { id: `req_${Date.now()}`, name, tag: clean, direction: 'sent', createdAt: Date.now() },
        ...prev.requests,
      ],
      activityFeed: [
        { id: `act_${Date.now()}`, textEn: `Sent friend request to ${clean}`, textUr: `${clean} ko friend request bheji`, createdAt: Date.now() },
        ...prev.activityFeed.slice(0, 14),
      ],
    }));
    setSearchTag('');
    onToast(`Friend request sent to ${clean}!`);
  };

  const tabs: Array<{ id: ExpansionHubTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'friends', label: isUr ? 'Dost' : 'Friends', icon: <UserPlus className="w-3.5 h-3.5" />, badge: social.requests.filter((r) => r.direction === 'incoming').length + totalUnread },
    { id: 'clan', label: isUr ? 'Clan' : 'Clan & Trade', icon: <Shield className="w-3.5 h-3.5" /> },
    { id: 'rules', label: isUr ? 'Rules' : 'Host Rules', icon: <SlidersHorizontal className="w-3.5 h-3.5" /> },
    { id: 'campaign', label: isUr ? 'Story' : 'Campaign', icon: <BookOpen className="w-3.5 h-3.5" /> },
    { id: 'cases', label: isUr ? 'Cases' : 'Case Files', icon: <Search className="w-3.5 h-3.5" /> },
    { id: 'solo', label: isUr ? 'Solo+' : 'Solo & Bots', icon: <Trophy className="w-3.5 h-3.5" /> },
  ];

  const sortedFriends = [...social.friends].sort((a, b) => Number(Boolean(b.favorite)) - Number(Boolean(a.favorite)));
  const statusColor = (st: string) =>
    st === 'online'
      ? 'bg-emerald-400'
      : st === 'in_lobby'
        ? 'bg-sky-400'
        : st === 'in_match'
          ? 'bg-amber-400'
          : 'bg-slate-500';

  const applyPreset = (preset: 'fast' | 'classic' | 'chaos' | 'pro') => {
    if (preset === 'fast') {
      onUpdateRules({ ...rules, moveSpeed: 1.4, killCooldown: 12, taskCount: 6, discussTime: 5, votingTime: 20 });
    } else if (preset === 'classic') {
      onUpdateRules({ ...DEFAULT_CUSTOM_RULES });
    } else if (preset === 'chaos') {
      onUpdateRules({ ...rules, moveSpeed: 1.5, killCooldown: 10, discussTime: 5, confirmEjects: false, ejectionAnim: 'cannon', roleOdds: { sheriff: 100, jester: 100, detective: 100 } });
    } else {
      onUpdateRules({ ...rules, moveSpeed: 1.0, killCooldown: 24, confirmEjects: false, taskBarUpdates: 'meetings', discussTime: 12, votingTime: 35, killDistance: 'short' });
    }
    onToast(`Preset applied: ${preset.toUpperCase()}`);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/82 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-4xl max-h-[92dvh] bg-[#0b1220] border border-[#d4a353]/50 rounded-2xl flex flex-col overflow-hidden shadow-2xl">
        {/* Top Bar */}
        <div className="px-4 py-3 bg-[#070b12] border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-[#d4a353]" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-white flex items-center gap-2">
                Who RU <span className="text-[#d4a353] text-xs font-mono-tabular">v1.4.5 Hub</span>
                {doubleXp && (
                  <span className="px-2 py-0.5 rounded bg-emerald-950/90 border border-emerald-400/50 text-[10px] font-sans text-emerald-300">
                    2x XP Weekend!
                  </span>
                )}
              </h2>
              <p className="text-[11px] text-slate-400">
                Tag: <strong className="text-amber-300">{social.myTag}</strong> · Coins: <strong className="text-amber-300">{profile.coins}</strong>
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg bg-[#121a2a] text-slate-300 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-3 py-2 bg-[#080d17] border-b border-white/10 flex gap-1.5 overflow-x-auto shrink-0">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onChangeTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap border ${
                tab === t.id
                  ? 'bg-[#d4a353] text-[#070b12] border-[#d4a353]'
                  : 'bg-[#111929] text-slate-300 border-white/10 hover:border-[#d4a353]/60'
              }`}
            >
              {t.icon}
              {t.label}
              {t.badge ? (
                <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-mono-tabular">
                  {t.badge}
                </span>
              ) : null}
            </button>
          ))}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4 text-xs">
          {/* ==================== FRIENDS TAB ==================== */}
          {tab === 'friends' && (
            <div className="space-y-4">
              {/* My Friend Tag + QR + Referral */}
              <div className="p-3 rounded-xl bg-[#070b12] border border-[#d4a353]/35 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-[11px] text-slate-400">Your Friend Tag (Share to add):</p>
                  <p className="text-sm font-mono-tabular font-bold text-[#f3d082]">{social.myTag}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => copyText(makeFriendAddUrl(social.myTag), 'addlink')}
                      className="px-2.5 py-1 rounded bg-[#141e30] border border-white/15 text-[11px] font-semibold text-white flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" />
                      {copiedKey === 'addlink' ? 'Copied!' : 'Copy Add Link'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowQr((v) => !v)}
                      className="px-2.5 py-1 rounded bg-[#141e30] border border-sky-500/40 text-[11px] font-semibold text-sky-200"
                    >
                      {showQr ? 'Hide QR' : 'QR Card'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          activeRoomCode
                            ? `Join my Who RU room! ${makeRoomShareUrl(activeRoomCode)}`
                            : `Add me on Who RU! Tag: ${social.myTag} ${makeFriendAddUrl(social.myTag)}`,
                          'wa',
                        )
                      }
                      className="px-2.5 py-1 rounded bg-emerald-950/70 border border-emerald-500/40 text-[11px] font-semibold text-emerald-200"
                    >
                      {copiedKey === 'wa' ? 'Share Text Copied!' : 'WhatsApp/Discord Text'}
                    </button>
                  </div>
                </div>
                {showQr && (
                  <div className="p-1.5 bg-white rounded-lg grid grid-cols-[repeat(15,minmax(0,1fr))] w-20 h-20">
                    {buildQrMatrix(makeFriendAddUrl(social.myTag), 15).flatMap((r, ri) =>
                      r.map((cell, ci) => <span key={`${ri}-${ci}`} className={cell ? 'bg-black' : 'bg-white'} />),
                    )}
                  </div>
                )}
              </div>

              {/* Search & Add Friend */}
              <div className="flex gap-2">
                <input
                  value={searchTag}
                  onChange={(e) => setSearchTag(e.target.value)}
                  placeholder="Enter real player tag (Name#1234)..."
                  className="flex-1 px-3 py-2 rounded-lg bg-[#070b12] border border-white/15 text-white text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddFriendByTag}
                  className="px-4 py-2 rounded-lg bg-[#d4a353] text-[#070b12] font-bold flex items-center gap-1"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>

              {/* Sub Tabs */}
              <div className="flex gap-1.5 flex-wrap">
                {(['list', 'requests', 'recent', 'blocked'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setFriendSubTab(st)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize border ${
                      friendSubTab === st ? 'bg-sky-500/20 border-sky-400 text-sky-200' : 'bg-[#070b12] border-white/10 text-slate-400'
                    }`}
                  >
                    {st === 'list'
                      ? `Friends (${social.friends.length})`
                      : st === 'requests'
                        ? `Requests (${social.requests.length})`
                        : st === 'recent'
                          ? `Recent (${social.recentPlayers.length})`
                          : `Blocked (${social.blocked.length})`}
                  </button>
                ))}
              </div>

              {/* Friends List + DM panel */}
              {friendSubTab === 'list' && (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                  <div className="md:col-span-7 space-y-2">
                    {sortedFriends.length === 0 && (
                      <div className="p-4 rounded-xl bg-[#070b12] border border-white/10 text-center space-y-1">
                        <p className="text-white font-semibold">
                          {isUr ? 'Abhi koi dost add nahi hai' : 'No friends added yet'}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {isUr
                            ? 'Apna #Tag ya link real doston ko bhejein — AI bots friend nahi ban sakte.'
                            : 'Share your #Tag or invite link with real players — AI bots cannot be added as friends.'}
                        </p>
                      </div>
                    )}
                    {sortedFriends.map((f) => {
                      const canGift = f.lastGiftDate !== today;
                      const inParty = social.partyMembers.includes(f.id);
                      const unread = social.unreadDms[f.id] || 0;
                      return (
                        <div key={f.id} className="p-2.5 rounded-xl bg-[#070b12] border border-white/10 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${statusColor(f.status)}`} />
                              <div className="min-w-0">
                                <p className="font-bold text-white truncate flex items-center gap-1">
                                  {f.name} <span className="text-[10px] text-slate-400 font-mono-tabular">{f.tag}</span>
                                  {f.favorite && <Star className="w-3 h-3 text-amber-400 fill-amber-400" />}
                                </p>
                                <p className="text-[10px] text-slate-400">
                                  Lv.{f.friendshipLevel} Bond · {f.gamesTogether} games · {f.mutualCount} mutual · vs wins: {f.winsAgainst}
                                  {f.note ? ` · "${f.note}"` : ''}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateSocial((prev) => ({
                                  ...prev,
                                  friends: prev.friends.map((x) => (x.id === f.id ? { ...x, favorite: !x.favorite } : x)),
                                }))
                              }
                              className="p-1 text-slate-400 hover:text-amber-400"
                              title="Pin Favorite"
                            >
                              <Star className={`w-3.5 h-3.5 ${f.favorite ? 'text-amber-400 fill-amber-400' : ''}`} />
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setDmFriendId(f.id);
                                onUpdateSocial((prev) => ({ ...prev, unreadDms: { ...prev.unreadDms, [f.id]: 0 } }));
                              }}
                              className="px-2 py-1 rounded bg-[#141e30] border border-white/15 text-[10px] text-white flex items-center gap-1"
                            >
                              <MessageSquare className="w-3 h-3" />
                              Chat {unread > 0 && <span className="text-rose-400">({unread})</span>}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (onInviteFriendToRoom) onInviteFriendToRoom(f.name);
                                onToast(`Invited ${f.name} to your room!`);
                              }}
                              className="px-2 py-1 rounded bg-sky-950/70 border border-sky-500/40 text-[10px] text-sky-200"
                            >
                              Invite
                            </button>
                            <button
                              type="button"
                              disabled={!canGift}
                              onClick={() => {
                                onUpdateSocial((prev) => ({
                                  ...prev,
                                  friends: prev.friends.map((x) =>
                                    x.id === f.id ? { ...x, lastGiftDate: today, friendshipLevel: x.friendshipLevel + 1 } : x,
                                  ),
                                }));
                                onAwardCoins(15, 10, `Daily Gift to ${f.name}`);
                              }}
                              className={`px-2 py-1 rounded border text-[10px] flex items-center gap-1 ${
                                canGift ? 'bg-amber-950/60 border-amber-500/40 text-amber-200' : 'opacity-40 border-white/10 text-slate-400'
                              }`}
                            >
                              <Gift className="w-3 h-3" />
                              {canGift ? 'Gift +15' : 'Gifted'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateSocial((prev) => ({
                                  ...prev,
                                  partyMembers: inParty
                                    ? prev.partyMembers.filter((id) => id !== f.id)
                                    : [...prev.partyMembers, f.id].slice(0, 4),
                                }))
                              }
                              className={`px-2 py-1 rounded border text-[10px] ${
                                inParty ? 'bg-emerald-950/70 border-emerald-400 text-emerald-200' : 'bg-[#141e30] border-white/15 text-slate-300'
                              }`}
                            >
                              {inParty ? 'In Party ✓' : '+ Party'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateSocial((prev) => ({
                                  ...prev,
                                  friends: prev.friends.filter((x) => x.id !== f.id),
                                  blocked: [...prev.blocked, { id: f.id, name: f.name, tag: f.tag }],
                                }))
                              }
                              className="px-2 py-1 rounded bg-rose-950/40 border border-rose-500/30 text-[10px] text-rose-300"
                            >
                              Block
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Direct Message Panel + Activity */}
                  <div className="md:col-span-5 flex flex-col gap-2">
                    <div className="p-2.5 rounded-xl bg-[#070b12] border border-white/10 flex flex-col h-56">
                      <p className="font-bold text-[#d4a353] pb-1.5 border-b border-white/10">
                        {activeDmFriend ? `DM: ${activeDmFriend.name}` : 'Select a friend to chat'}
                      </p>
                      <div className="flex-1 overflow-y-auto py-2 space-y-1.5">
                        {activeDmFriend
                          ? (social.dms[activeDmFriend.id] || []).map((dm) => (
                              <div
                                key={dm.id}
                                className={`px-2 py-1 rounded-lg max-w-[85%] ${
                                  dm.fromMe ? 'ml-auto bg-[#d4a353]/20 text-amber-100' : 'bg-white/10 text-slate-200'
                                }`}
                              >
                                {dm.text}
                              </div>
                            ))
                          : (
                            <p className="text-slate-500 text-center py-8">Tap Chat on any friend.</p>
                          )}
                      </div>
                      {activeDmFriend && (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (!dmText.trim()) return;
                            const msg = { id: `dm_${Date.now()}`, friendId: activeDmFriend.id, fromMe: true, text: dmText.trim(), timestamp: Date.now() };
                            onUpdateSocial((prev) => ({
                              ...prev,
                              dms: { ...prev.dms, [activeDmFriend.id]: [...(prev.dms[activeDmFriend.id] || []), msg] },
                            }));
                            setDmText('');
                          }}
                          className="flex gap-1.5 pt-1.5 border-t border-white/10"
                        >
                          <input
                            value={dmText}
                            onChange={(e) => setDmText(e.target.value)}
                            placeholder="Message..."
                            className="flex-1 px-2 py-1 rounded bg-[#0e1626] border border-white/15 text-white text-xs"
                          />
                          <button type="submit" className="px-2.5 py-1 rounded bg-[#d4a353] text-[#070b12] font-bold">
                            <Send className="w-3 h-3" />
                          </button>
                        </form>
                      )}
                    </div>

                    {/* Referral Bonus */}
                    {!social.referralUsed && (
                      <div className="p-2.5 rounded-xl bg-emerald-950/30 border border-emerald-500/35 flex gap-1.5">
                        <input
                          value={refInput}
                          onChange={(e) => setRefInput(e.target.value)}
                          placeholder="Friend referral code (+250 Coins)"
                          className="flex-1 px-2 py-1 rounded bg-[#070b12] border border-white/15 text-white text-[11px]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const code = refInput.trim();
                            if (!/^[A-Za-z0-9_ .-]+#\d{4}$/.test(code) || code.toLowerCase() === social.myTag.toLowerCase()) {
                              onToast(isUr ? 'Apne dost ka asli Tag dalein (Name#1234).' : 'Enter a real friend tag (Name#1234), not your own.');
                              return;
                            }
                            onUpdateSocial((prev) => ({ ...prev, referralUsed: true }));
                            onAwardCoins(250, 100, 'Referral Bonus');
                          }}
                          className="px-2.5 py-1 rounded bg-emerald-500 text-[#050b09] font-bold text-[11px]"
                        >
                          Claim
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {friendSubTab === 'requests' && (
                <div className="space-y-2">
                  {social.requests.length === 0 && <p className="text-slate-400">No pending requests.</p>}
                  {social.requests.map((r) => (
                    <div key={r.id} className="p-2.5 rounded-xl bg-[#070b12] border border-white/10 flex items-center justify-between">
                      <div>
                        <p className="font-bold text-white">{r.name} <span className="text-slate-400 font-mono-tabular">{r.tag}</span></p>
                        <p className="text-[10px] text-slate-400 uppercase">{r.direction}</p>
                      </div>
                      <div className="flex gap-1.5">
                        {r.direction === 'incoming' && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateSocial((prev) => ({
                                ...prev,
                                requests: prev.requests.filter((x) => x.id !== r.id),
                                friends: [
                                  { id: `fr_${Date.now()}`, name: r.name, tag: r.tag, status: 'online', mutualCount: 0, friendshipLevel: 1, gamesTogether: 0, winsAgainst: 0 },
                                  ...prev.friends,
                                ],
                              }))
                            }
                            className="px-2.5 py-1 rounded bg-emerald-500 text-[#050b09] font-bold"
                          >
                            Accept
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onUpdateSocial((prev) => ({ ...prev, requests: prev.requests.filter((x) => x.id !== r.id) }))}
                          className="px-2.5 py-1 rounded bg-rose-950/60 border border-rose-500/40 text-rose-200 font-bold"
                        >
                          {r.direction === 'incoming' ? 'Decline' : 'Cancel'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {friendSubTab === 'recent' && (
                <div className="space-y-2">
                  {social.recentPlayers.length === 0 ? (
                    <p className="text-slate-400">
                      {isUr
                        ? 'Online asli players ke sath khelein — AI bots yahan kabhi add nahi hote.'
                        : 'Play online with real players to see them here — AI bots are never added.'}
                    </p>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateSocial((prev) => {
                            const existing = new Set(prev.friends.map((f) => f.tag));
                            const additions = prev.recentPlayers
                              .filter((rp) => !rp.id.toLowerCase().startsWith('bot_') && !existing.has(rp.tag))
                              .map((rp) => ({
                                id: `fr_${rp.id}`,
                                name: rp.name,
                                tag: rp.tag,
                                status: 'online' as const,
                                mutualCount: 0,
                                friendshipLevel: 1,
                                gamesTogether: 1,
                                winsAgainst: 0,
                              }));
                            return { ...prev, friends: [...additions, ...prev.friends] };
                          });
                          onToast('Added all recent real players!');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#d4a353] text-[#070b12] font-bold"
                      >
                        Add All Real Players
                      </button>
                      {social.recentPlayers
                        .filter((rp) => !rp.id.toLowerCase().startsWith('bot_'))
                        .map((rp) => (
                        <div key={rp.id} className="p-2.5 rounded-xl bg-[#070b12] border border-white/10 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="w-3.5 h-3.5 rounded-sm" style={{ backgroundColor: rp.color }} />
                            <span className="font-bold text-white">{rp.name}</span>
                            <span className="text-slate-400 font-mono-tabular">{rp.tag}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateSocial((prev) => ({
                                ...prev,
                                friends: prev.friends.some((f) => f.tag === rp.tag)
                                  ? prev.friends
                                  : [{ id: `fr_${rp.id}`, name: rp.name, tag: rp.tag, status: 'online', mutualCount: 0, friendshipLevel: 1, gamesTogether: 1, winsAgainst: 0 }, ...prev.friends],
                              }))
                            }
                            className="px-2.5 py-1 rounded bg-sky-950/70 border border-sky-500/40 text-sky-200 font-bold"
                          >
                            + Add
                          </button>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              )}

              {friendSubTab === 'blocked' && (
                <div className="space-y-2">
                  {social.blocked.length === 0 && <p className="text-slate-400">No blocked users.</p>}
                  {social.blocked.map((b) => (
                    <div key={b.id} className="p-2.5 rounded-xl bg-[#070b12] border border-white/10 flex items-center justify-between">
                      <span className="text-white font-semibold">{b.name} ({b.tag})</span>
                      <button
                        type="button"
                        onClick={() => onUpdateSocial((prev) => ({ ...prev, blocked: prev.blocked.filter((x) => x.id !== b.id) }))}
                        className="px-2.5 py-1 rounded bg-[#141e30] border border-white/20 text-slate-200"
                      >
                        Unblock
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Activity Feed */}
              <div className="p-3 rounded-xl bg-[#070b12] border border-white/10 space-y-1">
                <p className="text-[11px] font-bold text-[#d4a353] uppercase">Friend Activity Feed</p>
                {social.activityFeed.length === 0 && (
                  <p className="text-[11px] text-slate-500">{isUr ? 'Abhi koi activity nahi.' : 'No activity yet — play a match to start!'}</p>
                )}
                {social.activityFeed.slice(0, 5).map((item) => (
                  <p key={item.id} className="text-[11px] text-slate-300">• {isUr ? item.textUr : item.textEn}</p>
                ))}
              </div>
            </div>
          )}

          {/* ==================== CLAN / TRADE / GUESTBOOK TAB ==================== */}
          {tab === 'clan' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-[#070b12] border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#d4a353] flex items-center gap-1.5">
                    <Anchor className="w-4 h-4" /> Clan Vault: {social.clanVaultCoins} Coins
                  </span>
                  <button
                    type="button"
                    disabled={profile.coins < 50}
                    onClick={() => {
                      if (profile.coins < 50) return;
                      onAwardCoins(-50, 25, 'Clan Vault Donation');
                      onUpdateSocial((prev) => ({ ...prev, clanVaultCoins: prev.clanVaultCoins + 50 }));
                    }}
                    className="px-2.5 py-1 rounded bg-[#d4a353] text-[#070b12] font-bold disabled:opacity-40"
                  >
                    Donate 50
                  </button>
                </div>
                <div className="flex gap-1.5">
                  {(['anchor', 'skull', 'kraken', 'crown'] as const).map((emb) => (
                    <button
                      key={emb}
                      type="button"
                      onClick={() => onUpdateSocial((prev) => ({ ...prev, clanEmblem: emb }))}
                      className={`px-2 py-1 rounded border capitalize text-[11px] ${
                        social.clanEmblem === emb ? 'bg-[#d4a353] text-[#070b12] border-[#d4a353] font-bold' : 'bg-[#0e1626] border-white/15 text-slate-300'
                      }`}
                    >
                      {emb}
                    </button>
                  ))}
                </div>
                <div className="space-y-1.5">
                  <p className="font-bold text-slate-200">Clan Events & RSVP</p>
                  {social.clanEvents.length === 0 && (
                    <p className="text-[11px] text-slate-500">{isUr ? 'Koi clan event scheduled nahi hai.' : 'No clan events scheduled yet.'}</p>
                  )}
                  {social.clanEvents.map((ev) => (
                    <div key={ev.id} className="p-2 rounded bg-[#0e1626] border border-white/10 flex items-center justify-between">
                      <div>
                        <p className="text-white font-semibold">{ev.title}</p>
                        <p className="text-[10px] text-slate-400">{ev.whenLabel}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSocial((prev) => ({
                            ...prev,
                            clanEvents: prev.clanEvents.map((x) => (x.id === ev.id ? { ...x, rsvp: !x.rsvp } : x)),
                          }))
                        }
                        className={`px-2.5 py-1 rounded text-[10px] font-bold ${ev.rsvp ? 'bg-emerald-500 text-[#050b09]' : 'bg-[#141e30] border border-white/20 text-white'}`}
                      >
                        {ev.rsvp ? 'Going ✓' : 'RSVP'}
                      </button>
                    </div>
                  ))}
                </div>
                <div className="space-y-1 pt-2 border-t border-white/10">
                  <p className="font-bold text-slate-200">Your Commendations</p>
                  <div className="flex gap-2 flex-wrap">
                    <span className="px-2 py-1 rounded bg-emerald-950/60 border border-emerald-500/35 text-emerald-200">Team Player: {social.commendations.team_player}</span>
                    <span className="px-2 py-1 rounded bg-sky-950/60 border border-sky-500/35 text-sky-200">Genius Mind: {social.commendations.genius_mind}</span>
                    <span className="px-2 py-1 rounded bg-fuchsia-950/60 border border-fuchsia-500/35 text-fuchsia-200">Funny Jester: {social.commendations.funny_jester}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                {/* Private Clan Chat */}
                <div className="p-3 rounded-xl bg-[#070b12] border border-white/10 space-y-2">
                  <p className="font-bold text-white">Private Clan Chat</p>
                  <div className="h-24 overflow-y-auto space-y-1 text-[11px]">
                    {social.clanChat.length === 0 && (
                      <p className="text-slate-500">{isUr ? 'Abhi koi message nahi.' : 'No clan messages yet.'}</p>
                    )}
                    {social.clanChat.map((c) => (
                      <p key={c.id}><strong className="text-[#d4a353]">{c.sender}:</strong> <span className="text-slate-200">{c.text}</span></p>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const clean = sanitizeText(clanMsg, 180);
                      if (!clean) return;
                      onUpdateSocial((prev) => ({
                        ...prev,
                        clanChat: [...prev.clanChat.slice(-25), { id: `cc_${Date.now()}`, sender: social.myTag.split('#')[0], text: clean, ts: Date.now() }],
                      }));
                      setClanMsg('');
                    }}
                    className="flex gap-1.5"
                  >
                    <input maxLength={180} value={clanMsg} onChange={(e) => setClanMsg(e.target.value)} placeholder="Clan message..." className="flex-1 px-2 py-1 rounded bg-[#0e1626] border border-white/15 text-white" />
                    <button type="submit" className="px-3 py-1 rounded bg-[#d4a353] text-[#070b12] font-bold">Send</button>
                  </form>
                </div>

                {/* Trading Post */}
                <div className="p-3 rounded-xl bg-[#070b12] border border-white/10 space-y-2">
                  <p className="font-bold text-amber-300">Cosmetic Trading Post</p>
                  {social.trades.length === 0 && (
                    <p className="text-[11px] text-slate-500">{isUr ? 'Abhi koi real trade offer nahi hai.' : 'No live trade offers yet.'}</p>
                  )}
                  {social.trades.map((tr) => (
                    <div key={tr.id} className="p-2 rounded bg-[#0e1626] border border-white/10 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-white font-semibold">{tr.fromName}</p>
                        <p className="text-[10px] text-slate-400">Gives: {tr.giveLabel} · Wants: {tr.wantLabel}</p>
                      </div>
                      <button
                        type="button"
                        disabled={tr.status === 'done'}
                        onClick={() => {
                          if (tr.status === 'done') return;
                          onUpdateSocial((prev) => ({
                            ...prev,
                            trades: prev.trades.map((x) => (x.id === tr.id ? { ...x, status: 'done' } : x)),
                          }));
                          onAwardCoins(35, 20, 'Trade Complete');
                        }}
                        className="px-2.5 py-1 rounded bg-emerald-500 text-[#050b09] font-bold text-[10px] disabled:opacity-40"
                      >
                        {tr.status === 'done' ? 'Traded' : 'Accept'}
                      </button>
                    </div>
                  ))}
                </div>

                {/* Cabin Guestbook */}
                <div className="p-3 rounded-xl bg-[#070b12] border border-white/10 space-y-2">
                  <p className="font-bold text-white flex items-center gap-1"><Heart className="w-3.5 h-3.5 text-rose-400" /> Cabin Guestbook</p>
                  <div className="max-h-20 overflow-y-auto space-y-1 text-[11px]">
                    {social.guestbook.length === 0 && (
                      <p className="text-slate-500">{isUr ? 'Guestbook khali hai — pehla note likhein!' : 'Guestbook is empty — leave the first note!'}</p>
                    )}
                    {social.guestbook.map((g) => (
                      <p key={g.id}><strong className="text-sky-300">{g.author}:</strong> {g.message}</p>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const clean = sanitizeText(guestText, 140);
                      if (!clean) return;
                      onUpdateSocial((prev) => ({
                        ...prev,
                        guestbook: [...prev.guestbook.slice(-15), { id: `gb_${Date.now()}`, author: social.myTag, message: clean }],
                      }));
                      setGuestText('');
                    }}
                    className="flex gap-1.5"
                  >
                    <input maxLength={140} value={guestText} onChange={(e) => setGuestText(e.target.value)} placeholder="Sign guestbook..." className="flex-1 px-2 py-1 rounded bg-[#0e1626] border border-white/15 text-white" />
                    <button type="submit" className="px-2.5 py-1 rounded bg-sky-500 text-[#050b09] font-bold">Sign</button>
                  </form>
                </div>
              </div>
            </div>
          )}

          {/* ==================== HOST CUSTOM RULES TAB ==================== */}
          {tab === 'rules' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-slate-400 font-semibold">Presets:</span>
                {(['fast', 'classic', 'chaos', 'pro'] as const).map((pr) => (
                  <button key={pr} type="button" onClick={() => applyPreset(pr)} className="px-3 py-1 rounded-lg bg-[#141e30] border border-[#d4a353]/40 text-[#f3d082] font-bold capitalize">
                    {pr}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                <label className="p-2.5 rounded-xl bg-[#070b12] border border-white/10 space-y-1">
                  <span className="flex justify-between"><span>Move Speed</span><strong className="text-[#d4a353]">{rules.moveSpeed.toFixed(2)}×</strong></span>
                  <input type="range" min={0.75} max={2} step={0.05} value={rules.moveSpeed} onChange={(e) => onUpdateRules({ ...rules, moveSpeed: Number(e.target.value) })} className="w-full" />
                </label>
                <label className="p-2.5 rounded-xl bg-[#070b12] border border-white/10 space-y-1">
                  <span className="flex justify-between"><span>Kill Cooldown</span><strong className="text-[#d4a353]">{rules.killCooldown}s</strong></span>
                  <input type="range" min={5} max={45} step={1} value={rules.killCooldown} onChange={(e) => onUpdateRules({ ...rules, killCooldown: Number(e.target.value) })} className="w-full" />
                </label>
                <label className="p-2.5 rounded-xl bg-[#070b12] border border-white/10 space-y-1">
                  <span className="flex justify-between"><span>Tasks / Player</span><strong className="text-[#d4a353]">{rules.taskCount}</strong></span>
                  <input type="range" min={4} max={16} step={1} value={rules.taskCount} onChange={(e) => onUpdateRules({ ...rules, taskCount: Number(e.target.value) })} className="w-full" />
                </label>
                <label className="p-2.5 rounded-xl bg-[#070b12] border border-white/10 space-y-1">
                  <span className="flex justify-between"><span>Discuss Time</span><strong className="text-[#d4a353]">{rules.discussTime}s</strong></span>
                  <input type="range" min={0} max={20} step={1} value={rules.discussTime} onChange={(e) => onUpdateRules({ ...rules, discussTime: Number(e.target.value) })} className="w-full" />
                </label>
                <label className="p-2.5 rounded-xl bg-[#070b12] border border-white/10 space-y-1">
                  <span className="flex justify-between"><span>Voting Time</span><strong className="text-[#d4a353]">{rules.votingTime}s</strong></span>
                  <input type="range" min={15} max={60} step={5} value={rules.votingTime} onChange={(e) => onUpdateRules({ ...rules, votingTime: Number(e.target.value) })} className="w-full" />
                </label>
                <label className="p-2.5 rounded-xl bg-[#070b12] border border-white/10 space-y-1">
                  <span className="flex justify-between"><span>Emergency Bells</span><strong className="text-[#d4a353]">{rules.emergencyMeetings}</strong></span>
                  <input type="range" min={1} max={5} step={1} value={rules.emergencyMeetings} onChange={(e) => onUpdateRules({ ...rules, emergencyMeetings: Number(e.target.value) })} className="w-full" />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-2.5 rounded-xl bg-[#070b12] border border-white/10 space-y-1">
                  <p className="text-slate-400">Ejection Animation</p>
                  <select value={rules.ejectionAnim} onChange={(e) => onUpdateRules({ ...rules, ejectionAnim: e.target.value as EjectionAnim })} className="w-full px-2 py-1.5 rounded bg-[#0e1626] border border-white/15 text-white">
                    <option value="plank">Walk the Plank</option>
                    <option value="cannon">Cannon Launch</option>
                    <option value="shark">Shark Bite</option>
                  </select>
                </div>
                <div className="p-2.5 rounded-xl bg-[#070b12] border border-white/10 space-y-1">
                  <p className="text-slate-400">Server Region</p>
                  <select value={rules.region} onChange={(e) => onUpdateRules({ ...rules, region: e.target.value as LobbyRegion })} className="w-full px-2 py-1.5 rounded bg-[#0e1626] border border-white/15 text-white">
                    <option value="AUTO">Auto (Fastest)</option>
                    <option value="ASIA">Asia (Pakistan / IN)</option>
                    <option value="ME">Middle East</option>
                    <option value="EU">Europe</option>
                    <option value="US">North America</option>
                  </select>
                </div>
                <div className="p-2.5 rounded-xl bg-[#070b12] border border-white/10 space-y-1">
                  <p className="text-slate-400 flex items-center gap-1"><Lock className="w-3 h-3" /> Private Password</p>
                  <input value={rules.roomPassword} onChange={(e) => onUpdateRules({ ...rules, roomPassword: e.target.value })} placeholder="Optional" className="w-full px-2 py-1.5 rounded bg-[#0e1626] border border-white/15 text-white" />
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {([
                  ['confirmEjects', 'Confirm Ejects'],
                  ['visualTasks', 'Visual Tasks'],
                  ['friendsOnly', 'Friends-Only Room'],
                  ['noCooldownPractice', 'No-Cooldown Practice'],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onUpdateRules({ ...rules, [key]: !rules[key] })}
                    className={`px-3 py-1.5 rounded-lg border font-bold ${
                      rules[key] ? 'bg-emerald-950/70 border-emerald-400 text-emerald-200' : 'bg-[#070b12] border-white/15 text-slate-400'
                    }`}
                  >
                    {label}: {rules[key] ? 'ON' : 'OFF'}
                  </button>
                ))}
              </div>

              {/* Room Tags */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-slate-400">Room Tags:</span>
                {ROOM_TAG_POOL.map((tag) => {
                  const active = rules.roomTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() =>
                        onUpdateRules({
                          ...rules,
                          roomTags: active ? rules.roomTags.filter((t) => t !== tag) : [...rules.roomTags, tag],
                        })
                      }
                      className={`px-2 py-1 rounded border text-[11px] font-bold ${
                        active ? 'bg-[#d4a353]/20 border-[#d4a353] text-[#f3d082]' : 'bg-[#070b12] border-white/10 text-slate-400'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>

              {/* Quick Launch Any New Mode */}
              <div className="p-3 rounded-xl bg-[#070b12] border border-white/10 space-y-2">
                <p className="font-bold text-[#d4a353]">Launch Any v1.4.5 Mode (Solo with Smart Bots)</p>
                <div className="flex flex-wrap gap-1.5">
                  {EXTRA_MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onLaunchMode(m.id)}
                      className="px-3 py-1.5 rounded-lg bg-[#141e30] border border-white/15 hover:border-[#d4a353] text-white font-semibold"
                    >
                      ▶ {m.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================== 10-CHAPTER CAMPAIGN TAB ==================== */}
          {tab === 'campaign' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {CAMPAIGN_CHAPTERS.map((ch) => {
                const cleared = social.campaignCleared.includes(ch.id);
                return (
                  <div key={ch.id} className={`p-3 rounded-xl border space-y-1.5 ${cleared ? 'bg-emerald-950/25 border-emerald-500/40' : 'bg-[#070b12] border-white/10'}`}>
                    <div className="flex items-center justify-between">
                      <p className="font-bold text-white">{isUr ? ch.titleUr : ch.titleEn}</p>
                      {cleared && <Check className="w-4 h-4 text-emerald-400" />}
                    </div>
                    <p className="text-[11px] text-slate-400">{ch.goalEn}</p>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[10px] text-amber-300 font-bold">+{ch.rewardCoins} Coins · +{ch.rewardXp} XP</span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => onLaunchCampaign(ch.id, ch.mapId, ch.mode)}
                          className="px-2.5 py-1 rounded bg-[#d4a353] text-[#070b12] font-bold"
                        >
                          Play
                        </button>
                        {!cleared && (
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateSocial((prev) => ({ ...prev, campaignCleared: [...prev.campaignCleared, ch.id] }));
                              onAwardCoins(ch.rewardCoins, ch.rewardXp, ch.titleEn);
                            }}
                            className="px-2 py-1 rounded bg-[#141e30] border border-white/15 text-slate-300"
                          >
                            Mark Done
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ==================== 15 DETECTIVE CASE FILES TAB ==================== */}
          {tab === 'cases' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-5 space-y-1.5 max-h-80 overflow-y-auto">
                {DETECTIVE_CASES.map((c) => {
                  const solved = social.solvedCases.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => { setSelectedCaseId(c.id); setCaseFeedback(''); }}
                      className={`w-full text-left px-3 py-2 rounded-lg border flex items-center justify-between ${
                        selectedCaseId === c.id ? 'bg-[#d4a353]/20 border-[#d4a353] text-white' : 'bg-[#070b12] border-white/10 text-slate-300'
                      }`}
                    >
                      <span className="font-semibold truncate">{c.title}</span>
                      {solved ? <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> : <span className="text-[10px] text-amber-300">+{c.rewardCoins}</span>}
                    </button>
                  );
                })}
              </div>
              <div className="md:col-span-7 p-4 rounded-xl bg-[#070b12] border border-[#d4a353]/35 space-y-3">
                <h3 className="font-display text-base font-bold text-[#f3d082]">{activeCase.title}</h3>
                <ul className="space-y-1.5 text-slate-200">
                  <li>🔎 {activeCase.clue1}</li>
                  <li>🧪 {activeCase.clue2}</li>
                  <li>👁️ {activeCase.clue3}</li>
                </ul>
                <p className="text-[11px] text-slate-400 pt-1">Who is the Imposter?</p>
                <div className="grid grid-cols-3 gap-2">
                  {activeCase.suspects.map((sus, idx) => (
                    <button
                      key={sus}
                      type="button"
                      onClick={() => {
                        if (idx === activeCase.culpritIdx) {
                          const already = social.solvedCases.includes(activeCase.id);
                          setCaseFeedback(`CORRECT! ${sus} was the culprit!`);
                          if (!already) {
                            onUpdateSocial((prev) => ({ ...prev, solvedCases: [...prev.solvedCases, activeCase.id] }));
                            onAwardCoins(activeCase.rewardCoins, 55, activeCase.title);
                          }
                        } else {
                          setCaseFeedback(`Not ${sus} — re-read the clues carefully!`);
                        }
                      }}
                      className="py-2 rounded-lg bg-[#141e30] border border-white/15 hover:border-[#d4a353] font-bold text-white"
                    >
                      {sus}
                    </button>
                  ))}
                </div>
                {caseFeedback && (
                  <p className={`font-bold ${caseFeedback.startsWith('CORRECT') ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {caseFeedback}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* ==================== SOLO, ACHIEVEMENTS, BOTS, ARCADE, REPLAYS, BACKUP ==================== */}
          {tab === 'solo' && (
            <div className="space-y-3">
              <div className="flex gap-1.5 flex-wrap">
                {([
                  ['achievements', 'Achievements', <Award className="w-3 h-3" />],
                  ['bots', 'Bot Crew Editor', <Bot className="w-3 h-3" />],
                  ['arcade', 'Arcade & Quiz', <Fish className="w-3 h-3" />],
                  ['replays', 'Replays & Seed', <History className="w-3 h-3" />],
                  ['backup', 'Backup JSON', <Download className="w-3 h-3" />],
                ] as const).map(([id, label, icon]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSoloSubTab(id)}
                    className={`px-2.5 py-1.5 rounded-lg border font-bold flex items-center gap-1 ${
                      soloSubTab === id ? 'bg-[#d4a353] text-[#070b12] border-[#d4a353]' : 'bg-[#070b12] border-white/10 text-slate-300'
                    }`}
                  >
                    {icon} {label}
                  </button>
                ))}
              </div>

              {soloSubTab === 'achievements' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {ACHIEVEMENTS_LIST.map((ach) => {
                      const unlocked = ach.check(profile, social);
                      const claimed = social.claimedAchievements.includes(ach.id);
                      return (
                        <div key={ach.id} className={`p-2.5 rounded-xl border space-y-1 ${claimed ? 'bg-emerald-950/25 border-emerald-500/40' : unlocked ? 'bg-amber-950/25 border-[#d4a353]/50' : 'bg-[#070b12] border-white/10 opacity-75'}`}>
                          <p className="font-bold text-white">{ach.title}</p>
                          <p className="text-[10px] text-slate-400">{ach.desc}</p>
                          <div className="flex justify-between items-center pt-1">
                            <span className="text-[10px] text-amber-300 font-bold">+{ach.rewardCoins} Coins</span>
                            {claimed ? (
                              <span className="text-[10px] text-emerald-400 font-bold">Claimed ✓</span>
                            ) : unlocked ? (
                              <button
                                type="button"
                                onClick={() => {
                                  onUpdateSocial((prev) => ({ ...prev, claimedAchievements: [...prev.claimedAchievements, ach.id] }));
                                  onAwardCoins(ach.rewardCoins, 40, ach.title);
                                }}
                                className="px-2 py-0.5 rounded bg-[#d4a353] text-[#070b12] font-bold text-[10px]"
                              >
                                Claim
                              </button>
                            ) : (
                              <span className="text-[10px] text-slate-500">Locked</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="p-3 rounded-xl bg-[#070b12] border border-white/10 space-y-1.5">
                    <p className="font-bold text-[#d4a353]">Role Mastery Trials</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {ROLE_MASTERY_TRIALS.map((rt) => {
                        const done = social.roleTrialsDone.includes(rt.id);
                        return (
                          <div key={rt.id} className="p-2 rounded bg-[#0e1626] border border-white/10 flex items-center justify-between gap-2">
                            <div>
                              <p className="font-bold text-white">{rt.role}</p>
                              <p className="text-[10px] text-slate-400">{rt.task}</p>
                            </div>
                            <button
                              type="button"
                              disabled={done}
                              onClick={() => {
                                onUpdateSocial((prev) => ({ ...prev, roleTrialsDone: [...prev.roleTrialsDone, rt.id] }));
                                onAwardCoins(rt.coins, 50, `${rt.role} Trial`);
                              }}
                              className="px-2 py-1 rounded bg-sky-500 text-[#050b09] font-bold text-[10px] disabled:opacity-40"
                            >
                              {done ? 'Done' : `+${rt.coins}`}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {soloSubTab === 'bots' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                  {customBots.map((bot, idx) => (
                    <div key={idx} className="p-2.5 rounded-xl bg-[#070b12] border border-white/10 space-y-2">
                      <input
                        value={bot.name}
                        onChange={(e) => {
                          const next = [...customBots];
                          next[idx] = { ...bot, name: e.target.value.slice(0, 14) };
                          onUpdateCustomBots(next);
                        }}
                        className="w-full px-2 py-1 rounded bg-[#0e1626] border border-white/15 text-white font-bold"
                      />
                      <select
                        value={bot.personality}
                        onChange={(e) => {
                          const next = [...customBots];
                          next[idx] = { ...bot, personality: e.target.value as BotPersonality };
                          onUpdateCustomBots(next);
                        }}
                        className="w-full px-2 py-1 rounded bg-[#0e1626] border border-white/15 text-slate-200 capitalize"
                      >
                        {PERSONALITIES.map((per) => <option key={per} value={per}>{per}</option>)}
                      </select>
                      <div className="flex flex-wrap gap-1">
                        {PLAYER_PALETTE.slice(0, 6).map((pal) => (
                          <button
                            key={pal.hex}
                            type="button"
                            onClick={() => {
                              const next = [...customBots];
                              next[idx] = { ...bot, color: pal.hex };
                              onUpdateCustomBots(next);
                            }}
                            className={`w-5 h-5 rounded-sm border ${bot.color === pal.hex ? 'border-white scale-110' : 'border-transparent'}`}
                            style={{ backgroundColor: pal.hex }}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {soloSubTab === 'arcade' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {/* Fishing + Cooking */}
                  <div className="p-3 rounded-xl bg-[#070b12] border border-white/10 space-y-3">
                    <p className="font-bold text-sky-300 flex items-center gap-1.5"><Fish className="w-4 h-4" /> Stern Deck Fishing (Caught: {social.fishCaught})</p>
                    <button
                      type="button"
                      onClick={() => {
                        if (fishState === 'idle') {
                          setFishState('waiting');
                          window.setTimeout(() => setFishState('bite'), 1200 + Math.random() * 1400);
                        } else if (fishState === 'bite') {
                          setFishState('idle');
                          onUpdateSocial((prev) => ({ ...prev, fishCaught: prev.fishCaught + 1 }));
                          onAwardCoins(20, 10, 'Fresh Catch!');
                        }
                      }}
                      className={`w-full py-3 rounded-xl font-bold ${fishState === 'bite' ? 'bg-emerald-500 text-[#050b09] animate-pulse' : 'bg-sky-950/70 border border-sky-500/40 text-sky-200'}`}
                    >
                      {fishState === 'idle' ? 'Cast Line 🎣' : fishState === 'waiting' ? 'Waiting for a bite...' : 'REEL IT IN NOW! (+20 Coins)'}
                    </button>
                    <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                      <span className="font-bold text-amber-300 flex items-center gap-1"><Flame className="w-4 h-4" /> Galley Cook ({social.mealsCooked})</span>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateSocial((prev) => ({ ...prev, mealsCooked: prev.mealsCooked + 1 }));
                          onAwardCoins(18, 10, 'Captain Stew Cooked!');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#d4a353] text-[#070b12] font-bold"
                      >
                        Cook Stew (+18)
                      </button>
                    </div>
                  </div>

                  {/* Ship Blueprint Quiz */}
                  <div className="p-3 rounded-xl bg-[#070b12] border border-white/10 space-y-2.5">
                    <p className="font-bold text-[#d4a353]">Ship Blueprint Quiz (Best: {social.quizBestScore}/{SHIP_QUIZ_QUESTIONS.length})</p>
                    {quizDone ? (
                      <div className="space-y-2 text-center py-4">
                        <p className="text-lg font-bold text-emerald-400">Score: {quizScore}/{SHIP_QUIZ_QUESTIONS.length}</p>
                        <button type="button" onClick={() => { setQuizIdx(0); setQuizScore(0); setQuizDone(false); }} className="px-4 py-1.5 rounded bg-[#d4a353] text-[#070b12] font-bold">Play Again</button>
                      </div>
                    ) : (
                      <>
                        <p className="text-white font-semibold">{SHIP_QUIZ_QUESTIONS[quizIdx].q}</p>
                        <div className="space-y-1.5">
                          {SHIP_QUIZ_QUESTIONS[quizIdx].options.map((opt, oi) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => {
                                const nextScore = quizScore + (oi === SHIP_QUIZ_QUESTIONS[quizIdx].answer ? 1 : 0);
                                setQuizScore(nextScore);
                                if (quizIdx + 1 >= SHIP_QUIZ_QUESTIONS.length) {
                                  setQuizDone(true);
                                  onUpdateSocial((prev) => ({ ...prev, quizBestScore: Math.max(prev.quizBestScore, nextScore) }));
                                  onAwardCoins(nextScore * 10, 20, 'Ship Quiz Complete!');
                                } else {
                                  setQuizIdx(quizIdx + 1);
                                }
                              }}
                              className="w-full text-left px-3 py-1.5 rounded bg-[#141e30] border border-white/15 hover:border-[#d4a353] text-white"
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}

              {soloSubTab === 'replays' && (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-[#070b12] border border-white/10 flex flex-wrap gap-2 items-center">
                    <input value={seedInput} onChange={(e) => setSeedInput(e.target.value)} placeholder="Enter Seed Code (e.g. WR-AB12CD)" className="flex-1 px-3 py-1.5 rounded bg-[#0e1626] border border-white/15 text-white font-mono-tabular" />
                    <button type="button" onClick={() => onLaunchMode('classic', seedInput.trim() || undefined)} className="px-3 py-1.5 rounded bg-[#d4a353] text-[#070b12] font-bold">
                      Play Seed
                    </button>
                  </div>
                  <p className="font-bold text-slate-300">Last 5 Match Replays & Kill Heat Maps</p>
                  {replays.length === 0 ? (
                    <p className="text-slate-500">Finish a match to record a replay & heat map!</p>
                  ) : (
                    replays.map((rp) => (
                      <div key={rp.id} className="p-3 rounded-xl bg-[#070b12] border border-white/10 space-y-1">
                        <div className="flex justify-between font-bold text-white">
                          <span className="capitalize">{rp.mapId} · {rp.gameMode} · Winner: {rp.winner}</span>
                          <span className="font-mono-tabular text-[#d4a353]">{rp.seedCode}</span>
                        </div>
                        <p className="text-[10px] text-slate-400">
                          {rp.playersCount} players · {rp.highlightsCount} highlights · Heat points:{' '}
                          {rp.heatMap.map((h) => h.roomNameEn).slice(0, 4).join(', ') || 'Quiet voyage'}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              )}

              {soloSubTab === 'backup' && (
                <div className="p-4 rounded-xl bg-[#070b12] border border-white/10 space-y-3">
                  <p className="font-bold text-white">Offline Progress Backup (Export / Import JSON)</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const json = exportAllProgressJson(profile, social, rules);
                        const blob = new Blob([json], { type: 'application/json' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `who-ru-backup-v${APP_VERSION}.json`;
                        a.click();
                        URL.revokeObjectURL(url);
                        onToast('Backup JSON downloaded!');
                      }}
                      className="px-4 py-2 rounded-lg bg-[#d4a353] text-[#070b12] font-bold flex items-center gap-1.5"
                    >
                      <Download className="w-4 h-4" /> Export Backup JSON
                    </button>
                    <label className="px-4 py-2 rounded-lg bg-[#141e30] border border-white/20 text-white font-bold flex items-center gap-1.5 cursor-pointer">
                      <Upload className="w-4 h-4" /> Import Backup JSON
                      <input
                        type="file"
                        accept=".json"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => {
                            const ok = onImportJson(String(reader.result || ''));
                            onToast(ok ? 'Backup restored!' : 'Invalid backup file.');
                          };
                          reader.readAsText(file);
                        }}
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
