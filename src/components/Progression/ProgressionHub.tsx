import { useEffect, useState } from 'react';
import {
  Award,
  BarChart3,
  BookMarked,
  CalendarClock,
  Check,
  Coins,
  Crown,
  Gift,
  Lock,
  Shield,
  ShoppingBag,
  Sparkles,
  Trophy,
  User,
  X,
} from 'lucide-react';
import {
  ACHIEVEMENTS,
  COLLECTION_ITEMS,
  COSMETIC_SHOP,
  DAILY_CHALLENGES,
  DEFAULT_XP_REWARDS,
  getLevelForTotalXp,
  getLevelRewardCoins,
  RARITY_COLORS,
  RARITY_LABELS,
  SEASONAL_EVENTS,
  WEEKLY_CHALLENGES,
} from '../../game/progression/progressionData';
import { progressionClient } from '../../game/progression/progressionClient';
import type {
  AchievementCategory,
  CollectionCategory,
  CosmeticCategory,
  CosmeticItemDef,
  LeaderboardCategory,
  LeaderboardScope,
} from '../../game/progression/progressionTypes';
import { useGameStore } from '../../stores/gameStore';
import { useMpStore } from '../../stores/mpStore';
import { useProgressionStore } from '../../stores/progressionStore';

type HubTab =
  | 'progress'
  | 'achievements'
  | 'stats'
  | 'shop'
  | 'challenges'
  | 'leaderboard'
  | 'profile'
  | 'collection'
  | 'rewards'
  | 'admin';

interface ProgressionHubProps {
  onClose: () => void;
}

const ACH_CATS: { id: 'all' | AchievementCategory; uz: string; en: string }[] = [
  { id: 'all', uz: 'Barchasi', en: 'All' },
  { id: 'explorer', uz: 'Kashfiyotchi', en: 'Explorer' },
  { id: 'survivor', uz: 'Omon qoluvchi', en: 'Survivor' },
  { id: 'crafter', uz: 'Usta', en: 'Crafter' },
  { id: 'adventurer', uz: 'Sarguzasht', en: 'Adventurer' },
  { id: 'social', uz: 'Ijtimoiy', en: 'Social' },
  { id: 'collector', uz: 'Kollektor', en: 'Collector' },
];

const SHOP_CATS: { id: 'all' | CosmeticCategory; uz: string; en: string }[] = [
  { id: 'all', uz: 'Barchasi', en: 'All' },
  { id: 'character', uz: 'Personaj', en: 'Character' },
  { id: 'emotes', uz: 'Emotsiyalar', en: 'Emotes' },
  { id: 'decorations', uz: 'Bezaklar', en: 'Decorations' },
  { id: 'profile', uz: 'Profil', en: 'Profile' },
];

const COL_CATS: { id: 'all' | CollectionCategory; uz: string; en: string }[] = [
  { id: 'all', uz: 'Barchasi', en: 'All' },
  { id: 'artifacts', uz: 'Artefaktlar', en: 'Artifacts' },
  { id: 'rare_plants', uz: 'Noyob tabiat', en: 'Rare Nature' },
  { id: 'island_memories', uz: 'Xotiralar', en: 'Memories' },
  { id: 'hidden_documents', uz: 'Hujjatlar', en: 'Documents' },
  { id: 'special_discoveries', uz: 'Maxsus', en: 'Special' },
];

export function ProgressionHub({ onClose }: ProgressionHubProps) {
  const { settings, customization } = useGameStore();
  const isUz = settings.language === 'uz';
  const lang = settings.language;
  const mpProfile = useMpStore((s) => s.profile);
  const {
    state,
    syncedWithServer,
    loading,
    error,
    activeEvent,
    serverConfig,
    adminLogs,
    leaderboard,
    myRank,
    totalLeaderboardPlayers,
    inspectedProfile,
    setInspectedProfile,
  } = useProgressionStore();

  const [tab, setTab] = useState<HubTab>('progress');
  const [achFilter, setAchFilter] = useState<'all' | AchievementCategory>('all');
  const [shopFilter, setShopFilter] = useState<'all' | CosmeticCategory>('all');
  const [colFilter, setColFilter] = useState<'all' | CollectionCategory>('all');
  const [confirmItem, setConfirmItem] = useState<CosmeticItemDef | null>(null);
  const [lbCategory, setLbCategory] = useState<LeaderboardCategory>('xp');
  const [lbScope, setLbScope] = useState<LeaderboardScope>('global');
  const [statusMsg, setStatusMsg] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);

  // Admin draft
  const [adminEventId, setAdminEventId] = useState('winter_island_2026');
  const [adminPriceMult, setAdminPriceMult] = useState(1);
  const [adminQuestXp, setAdminQuestXp] = useState(100);

  useEffect(() => {
    progressionClient.syncMe();
  }, []);

  useEffect(() => {
    if (tab === 'leaderboard') {
      progressionClient.fetchLeaderboard(lbCategory, lbScope);
    }
    if (tab === 'admin' && state.isAdmin) {
      progressionClient.fetchAdminConfig().then(() => {
        const cfg = useProgressionStore.getState().serverConfig;
        if (cfg) {
          setAdminEventId(cfg.activeEventId);
          setAdminPriceMult(cfg.priceMultiplier);
          setAdminQuestXp(cfg.xpRewards.quest_complete ?? 100);
        }
      });
    }
  }, [tab, lbCategory, lbScope, state.isAdmin]);

  const lvl = getLevelForTotalXp(state.totalXp);
  const xpPct = Math.min(100, Math.round((lvl.xpIntoLevel / Math.max(1, lvl.xpForNextLevel)) * 100));
  const unlockedCount = Object.keys(state.achievements).length;
  const colCount = Object.keys(state.collection).length;
  const priceMult = serverConfig?.priceMultiplier ?? 1;

  const flash = (text: string, tone: 'ok' | 'err') => {
    setStatusMsg({ text, tone });
    setTimeout(() => setStatusMsg(null), 2600);
  };

  const handleConfirmBuy = async () => {
    if (!confirmItem) return;
    const res = await progressionClient.buyCosmetic(confirmItem.id);
    if (res.ok) {
      flash(isUz ? `${confirmItem.name.uz} sotib olindi!` : `Purchased ${confirmItem.name.en}!`, 'ok');
    } else {
      flash(res.error || 'Error', 'err');
    }
    setConfirmItem(null);
  };

  const tabs: { id: HubTab; label: string; icon: React.ReactNode }[] = [
    { id: 'progress', label: isUz ? 'Progress' : 'Progress', icon: <Sparkles className="h-3.5 w-3.5" /> },
    { id: 'achievements', label: isUz ? 'Yutuqlar' : 'Achievements', icon: <Award className="h-3.5 w-3.5" /> },
    { id: 'stats', label: isUz ? 'Statistika' : 'Stats', icon: <BarChart3 className="h-3.5 w-3.5" /> },
    { id: 'shop', label: isUz ? 'Do‘kon' : 'Shop', icon: <ShoppingBag className="h-3.5 w-3.5" /> },
    { id: 'challenges', label: isUz ? 'Vazifalar' : 'Challenges', icon: <CalendarClock className="h-3.5 w-3.5" /> },
    { id: 'leaderboard', label: isUz ? 'Reyting' : 'Leaderboard', icon: <Trophy className="h-3.5 w-3.5" /> },
    { id: 'profile', label: isUz ? 'Profil' : 'Profile', icon: <User className="h-3.5 w-3.5" /> },
    { id: 'collection', label: isUz ? 'Kolleksiya' : 'Collection', icon: <BookMarked className="h-3.5 w-3.5" /> },
    { id: 'rewards', label: isUz ? 'Mukofotlar' : 'Rewards', icon: <Gift className="h-3.5 w-3.5" /> },
  ];
  if (state.isAdmin) {
    tabs.push({ id: 'admin', label: 'Admin', icon: <Shield className="h-3.5 w-3.5" /> });
  }

  const formatTime = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    return h > 0 ? `${h}s ${m}d` : `${m} daq`;
  };

  const getEquipSlot = (item: CosmeticItemDef): keyof typeof state.equipped => {
    if (item.category === 'character') return 'character';
    if (item.category === 'emotes') return 'emote';
    if (item.category === 'decorations') return 'decoration';
    if (item.id.includes('frame')) return 'frame';
    if (item.id.includes('theme')) return 'theme';
    return 'badge';
  };

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-3 sm:p-5">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#091824] text-white shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0b1d2b] px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f4b942] text-[#091824] font-display text-lg font-extrabold">
              {lvl.level}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-lg font-bold">
                  {isUz ? 'Rivojlanish & Iqtisodiyot' : 'Progression & Economy'}
                </h2>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                    syncedWithServer ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {syncedWithServer ? (isUz ? 'Serverda' : 'Synced') : isUz ? 'Oflayn' : 'Offline'}
                </span>
              </div>
              <div className="text-[11px] text-white/65">
                {mpProfile?.username || customization.name} · {state.totalXp} XP · {unlockedCount}/{ACHIEVEMENTS.length}{' '}
                {isUz ? 'yutuq' : 'achievements'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 rounded-xl border border-[#f4b942]/40 bg-[#f4b942]/12 px-3 py-1.5 text-sm font-bold text-[#f4b942]">
              <Coins className="h-4 w-4" />
              <span>{state.coins}</span>
              <span className="text-[10px] font-medium text-[#f4e4bc] hidden sm:inline">ISLAND COINS</span>
            </div>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-white/65 hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label={isUz ? 'Yopish' : 'Close'}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-1 overflow-x-auto border-b border-white/10 bg-[#081520] px-4 py-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                tab === t.id
                  ? 'bg-[#f4b942] text-[#091824]'
                  : 'text-white/70 hover:bg-white/10 hover:text-white'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        {/* Status feedback */}
        {(statusMsg || error) && (
          <div
            className={`mx-5 mt-3 rounded-lg border px-3 py-2 text-xs ${
              statusMsg?.tone === 'ok'
                ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-200'
                : 'border-amber-500/35 bg-amber-500/15 text-amber-200'
            }`}
          >
            {statusMsg?.text || error}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {loading && !syncedWithServer && (
            <div className="mb-3 text-xs text-white/55">{isUz ? 'Yuklanmoqda...' : 'Loading...'}</div>
          )}

          {/* 1. PROGRESS */}
          {tab === 'progress' && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-white/12 bg-[#0d2233] p-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#f4b942]">
                      {isUz ? 'Hozirgi daraja' : 'Current Level'}
                    </div>
                    <div className="mt-1 font-display text-4xl font-extrabold">Level {lvl.level}</div>
                    <div className="mt-1 text-xs text-white/70">
                      {lvl.xpIntoLevel} / {lvl.xpForNextLevel} XP ({xpPct}%) ·{' '}
                      {isUz ? 'Jami' : 'Total'}: {state.totalXp} XP
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#f4b942]/30 bg-[#091824] px-4 py-3 text-right">
                    <div className="text-[11px] text-white/60">
                      {isUz ? 'Keyingi daraja mukofoti' : 'Next Level Reward'}
                    </div>
                    <div className="mt-1 flex items-center justify-end gap-1.5 text-lg font-bold text-[#f4b942]">
                      <Coins className="h-4 w-4" />+{getLevelRewardCoins(lvl.level + 1)} Coins
                    </div>
                  </div>
                </div>
                <div className="mt-4 h-3 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-[#f4b942] transition-all duration-500"
                    style={{ width: `${xpPct}%` }}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <MiniStat label={isUz ? 'Yutuqlar' : 'Achievements'} value={`${unlockedCount}/${ACHIEVEMENTS.length}`} color="#f4b942" />
                <MiniStat label={isUz ? 'Kolleksiya' : 'Collection'} value={`${colCount}/${COLLECTION_ITEMS.length}`} color="#38bdf8" />
                <MiniStat label={isUz ? 'Kosmetik buyumlar' : 'Cosmetics'} value={`${state.ownedCosmetics.length}/${COSMETIC_SHOP.length}`} color="#c084fc" />
                <MiniStat label={isUz ? 'Topshiriqlar' : 'Quests'} value={`${state.stats.questsCompleted}`} color="#34d399" />
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0d2233] p-4">
                <div className="mb-3 text-xs font-semibold text-white/80">
                  {isUz ? 'XP Mukofot tizimi (Server nazoratida)' : 'XP Rewards Table (Server Verified)'}
                </div>
                <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 text-xs">
                  {(
                    [
                      ['region_discover', isUz ? 'Yangi hudud ochish' : 'Discover region'],
                      ['quest_complete', isUz ? 'Quest bajarish' : 'Complete quest'],
                      ['discovery_found', isUz ? 'Discovery topish' : 'Find discovery'],
                      ['puzzle_solved', isUz ? 'Jumboq yechish' : 'Solve puzzle'],
                      ['item_craft', isUz ? 'Buyum yaratish' : 'Craft item'],
                      ['building_placed', isUz ? 'Baza qurish' : 'Place building'],
                      ['coop_quest', isUz ? 'Hamkorlik topshirig‘i' : 'Co-op quest'],
                      ['resource_collect', isUz ? 'Resurs yig‘ish (limitli)' : 'Gather resource (capped)'],
                      ['wildlife_found', isUz ? 'Hayvon kashfiyoti' : 'Wildlife discovery'],
                    ] as [keyof typeof DEFAULT_XP_REWARDS, string][]
                  ).map(([key, label]) => (
                    <div key={key} className="flex items-center justify-between rounded-lg bg-[#081520] px-3 py-2">
                      <span className="text-white/80">{label}</span>
                      <span className="font-bold text-[#38bdf8]">
                        +{serverConfig?.xpRewards[key] ?? DEFAULT_XP_REWARDS[key]} XP
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 2. ACHIEVEMENTS */}
          {tab === 'achievements' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {ACH_CATS.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setAchFilter(c.id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer ${
                      achFilter === c.id ? 'bg-[#34b5c9] text-[#081520] font-bold' : 'bg-white/10 text-white/75 hover:bg-white/15'
                    }`}
                  >
                    {c[lang]}
                  </button>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {ACHIEVEMENTS.filter((a) => achFilter === 'all' || a.category === achFilter).map((a) => {
                  const unlocked = state.achievements[a.id];
                  const val =
                    a.statKey === 'collectionCount'
                      ? colCount
                      : a.statKey === 'achievementsCount'
                        ? unlockedCount
                        : state.stats[a.statKey] || 0;
                  const pct = Math.min(100, Math.round((val / a.target) * 100));
                  const col = RARITY_COLORS[a.rarity];
                  return (
                    <div
                      key={a.id}
                      className={`rounded-xl border p-3.5 ${
                        unlocked ? 'bg-[#0f293c]' : 'bg-[#0b1d2b]/80 opacity-80'
                      }`}
                      style={{ borderColor: unlocked ? col : 'rgba(255,255,255,0.1)' }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#081520]"
                            style={{ backgroundColor: unlocked ? col : 'rgba(255,255,255,0.15)' }}
                          >
                            {unlocked ? <Award className="h-5 w-5" /> : <Lock className="h-4 w-4 text-white/70" />}
                          </div>
                          <div>
                            <div className="font-semibold text-sm leading-tight">{a.name[lang]}</div>
                            <span className="text-[10px] font-bold uppercase" style={{ color: col }}>
                              {RARITY_LABELS[a.rarity][lang]}
                            </span>
                          </div>
                        </div>
                        {unlocked && <Check className="h-4 w-4 text-emerald-400 shrink-0" />}
                      </div>
                      <p className="mt-2 text-[11px] text-white/70">{a.description[lang]}</p>
                      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: col }} />
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[10px] text-white/60">
                        <span>
                          {Math.min(val, a.target)} / {a.target}
                        </span>
                        <span className="text-[#f4b942] font-semibold">
                          +{a.xpReward} XP · +{a.coinReward}🪙
                        </span>
                      </div>
                      {unlocked && (
                        <div className="mt-1 flex items-center justify-between text-[10px] text-emerald-300/80">
                          <span>{new Date(unlocked.unlockedAt).toLocaleDateString()}</span>
                          <button
                            onClick={() => progressionClient.updateEquip({ favoriteAchievementId: a.id })}
                            className="hover:underline cursor-pointer"
                          >
                            {state.favoriteAchievementId === a.id
                              ? isUz
                                ? '★ Sevimli'
                                : '★ Favorite'
                              : isUz
                                ? 'Sevimli qilish'
                                : 'Pin favorite'}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. STATISTICS */}
          {tab === 'stats' && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <MiniStat label={isUz ? 'Hozirgi Level' : 'Current Level'} value={`${state.level}`} color="#f4b942" />
              <MiniStat label={isUz ? 'Jami XP' : 'Total XP'} value={`${state.totalXp}`} color="#38bdf8" />
              <MiniStat label={isUz ? 'O‘yin vaqti' : 'Total Playtime'} value={formatTime(state.stats.playtimeSec)} color="#34d399" />
              <MiniStat label={isUz ? 'Bajarilgan questlar' : 'Quests Completed'} value={`${state.stats.questsCompleted}`} color="#f4b942" />
              <MiniStat label={isUz ? 'Topilgan kashfiyotlar' : 'Discoveries Found'} value={`${state.stats.discoveriesFound}`} color="#38bdf8" />
              <MiniStat label={isUz ? 'O‘rganilgan hududlar' : 'Regions Explored'} value={`${state.stats.regionsExplored}/6`} color="#34d399" />
              <MiniStat label={isUz ? 'Yaratilgan buyumlar' : 'Items Crafted'} value={`${state.stats.itemsCrafted}`} color="#fb923c" />
              <MiniStat label={isUz ? 'Qurilgan binolar' : 'Buildings Created'} value={`${state.stats.buildingsCreated}`} color="#facc15" />
              <MiniStat label={isUz ? 'Yig‘ilgan resurslar' : 'Resources Collected'} value={`${state.stats.resourcesCollected}`} color="#4ade80" />
              <MiniStat label={isUz ? 'Yechilgan jumboqlar' : 'Puzzles Solved'} value={`${state.stats.puzzlesSolved}`} color="#c084fc" />
              <MiniStat label={isUz ? 'Multiplayer sessiyalar' : 'MP Sessions'} value={`${state.stats.mpSessions}`} color="#22d3ee" />
              <MiniStat label={isUz ? 'Ochilgan yutuqlar' : 'Achievements'} value={`${unlockedCount}/${ACHIEVEMENTS.length}`} color="#f4b942" />
            </div>
          )}

          {/* 4. COSMETIC SHOP */}
          {tab === 'shop' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {SHOP_CATS.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => setShopFilter(c.id)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer ${
                        shopFilter === c.id ? 'bg-[#f4b942] text-[#081520] font-bold' : 'bg-white/10 text-white/75 hover:bg-white/15'
                      }`}
                    >
                      {c[lang]}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] text-white/55">
                  {isUz ? 'Faqat kosmetik — o‘yin balansiga ta’sir qilmaydi' : 'Cosmetic only — no gameplay advantage'}
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {COSMETIC_SHOP.filter((i) => shopFilter === 'all' || i.category === shopFilter).map((item) => {
                  const owned = state.ownedCosmetics.includes(item.id);
                  const slot = getEquipSlot(item);
                  const equipped = state.equipped[slot] === item.id;
                  const lockedLvl = Boolean(item.minLevel && state.level < item.minLevel);
                  const price = Math.max(10, Math.round(item.price * priceMult));
                  return (
                    <div
                      key={item.id}
                      className="flex flex-col rounded-xl border border-white/12 bg-[#0d2233] p-4"
                    >
                      <div
                        className="mb-3 flex h-20 items-center justify-center rounded-xl border border-white/10"
                        style={{
                          background: `linear-gradient(135deg, ${item.previewColor}55, ${item.secondaryColor || '#091824'})`,
                        }}
                      >
                        <div
                          className="h-10 w-10 rounded-full border-2 border-white/70 shadow-lg"
                          style={{ backgroundColor: item.previewColor }}
                        />
                      </div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold">{item.name[lang]}</div>
                          <span
                            className="text-[10px] font-bold uppercase"
                            style={{ color: RARITY_COLORS[item.rarity] }}
                          >
                            {RARITY_LABELS[item.rarity][lang]}
                          </span>
                        </div>
                        {owned && (
                          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                            {isUz ? 'Mavjud' : 'Owned'}
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 flex-1 text-[11px] text-white/70">{item.description[lang]}</p>
                      <div className="mt-3">
                        {owned ? (
                          <button
                            onClick={() =>
                              progressionClient.updateEquip({
                                equipped: { ...state.equipped, [slot]: equipped ? '' : item.id },
                              })
                            }
                            className={`w-full rounded-lg py-2 text-xs font-bold cursor-pointer ${
                              equipped
                                ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-500/40'
                                : 'bg-[#34b5c9] text-[#081520] hover:bg-[#52cee0]'
                            }`}
                          >
                            {equipped ? (isUz ? 'Taqilgan' : 'Equipped') : isUz ? 'Taqish' : 'Equip'}
                          </button>
                        ) : lockedLvl ? (
                          <div className="flex items-center justify-center gap-1 rounded-lg bg-white/10 py-2 text-xs text-white/60">
                            <Lock className="h-3.5 w-3.5" /> Level {item.minLevel} {isUz ? 'kerak' : 'required'}
                          </div>
                        ) : (
                          <button
                            onClick={() => setConfirmItem(item)}
                            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#f4b942] py-2 text-xs font-bold text-[#081520] hover:bg-[#ffc95c] cursor-pointer"
                          >
                            <Coins className="h-3.5 w-3.5" /> {price} Coins
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 5. CHALLENGES & SEASONAL EVENTS */}
          {tab === 'challenges' && (
            <div className="space-y-5">
              {/* Active Seasonal Event */}
              {activeEvent && (
                <div
                  className="rounded-2xl border-2 bg-[#0d2233] p-4"
                  style={{ borderColor: activeEvent.accentColor }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: activeEvent.accentColor }}>
                        {activeEvent.active
                          ? isUz
                            ? 'FAOL MAVSUMIY EVENT'
                            : 'ACTIVE SEASONAL EVENT'
                          : isUz
                            ? 'EVENT TUGAGAN'
                            : 'EVENT INACTIVE'}
                      </div>
                      <h3 className="font-display text-lg font-bold">{activeEvent.name[lang]}</h3>
                      <p className="text-xs text-white/70">{activeEvent.description[lang]}</p>
                    </div>
                    <div className="text-[11px] text-white/60">
                      {new Date(activeEvent.startIso).toLocaleDateString()} —{' '}
                      {new Date(activeEvent.endIso).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                    {activeEvent.tasks.map((task) => {
                      const prog = state.eventProgress[activeEvent.id]?.[task.id] || 0;
                      const claimed = state.claimedRewards.includes(`event:${activeEvent.id}:${task.id}`);
                      const canClaim = activeEvent.active && prog >= task.target && !claimed;
                      return (
                        <div key={task.id} className="rounded-xl bg-[#081520] p-3 text-xs">
                          <div className="font-semibold">{task.title[lang]}</div>
                          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.min(100, Math.round((prog / task.target) * 100))}%`,
                                backgroundColor: activeEvent.accentColor,
                              }}
                            />
                          </div>
                          <div className="mt-1.5 flex items-center justify-between text-[10px] text-white/65">
                            <span>
                              {prog}/{task.target}
                            </span>
                            <span className="text-[#f4b942]">
                              +{task.xpReward} XP · +{task.coinReward}🪙
                            </span>
                          </div>
                          {claimed ? (
                            <div className="mt-2 text-center text-[10px] font-bold text-emerald-400">
                              ✓ {isUz ? 'Olingan' : 'Claimed'}
                            </div>
                          ) : (
                            <button
                              disabled={!canClaim}
                              onClick={async () => {
                                const r = await progressionClient.claimChallenge('event', task.id);
                                flash(r.ok ? (isUz ? 'Event mukofoti olindi!' : 'Claimed!') : r.error || 'Error', r.ok ? 'ok' : 'err');
                              }}
                              className="mt-2 w-full rounded-lg bg-[#f4b942] py-1 text-[11px] font-bold text-[#081520] disabled:bg-white/10 disabled:text-white/40 cursor-pointer"
                            >
                              {isUz ? 'Mukofotni olish' : 'Claim'}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2.5">
                  <h4 className="font-display text-sm font-bold text-[#38bdf8]">
                    {isUz ? 'Kunlik vazifalar' : 'Daily Challenges'} ({state.dailyKey})
                  </h4>
                  {DAILY_CHALLENGES.map((c) => {
                    const prog = state.dailyProgress[c.id] || 0;
                    const claimed = state.claimedRewards.includes(`daily:${state.dailyKey}:${c.id}`);
                    const canClaim = prog >= c.target && !claimed;
                    return (
                      <div key={c.id} className="rounded-xl border border-white/10 bg-[#0d2233] p-3 text-xs">
                        <div className="flex justify-between gap-2">
                          <span className="font-semibold">{c.title[lang]}</span>
                          <span className="text-[#f4b942] font-semibold">
                            +{c.xpReward} XP · +{c.coinReward}🪙
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full bg-[#38bdf8]"
                            style={{ width: `${Math.min(100, Math.round((prog / c.target) * 100))}%` }}
                          />
                        </div>
                        <div className="mt-2 flex items-center justify-between">
                          <span className="text-[11px] text-white/65">
                            {prog}/{c.target}
                          </span>
                          {claimed ? (
                            <span className="text-emerald-400 font-semibold">✓ {isUz ? 'Olingan' : 'Claimed'}</span>
                          ) : (
                            <button
                              disabled={!canClaim}
                              onClick={async () => {
                                const r = await progressionClient.claimChallenge('daily', c.id);
                                flash(r.ok ? (isUz ? 'Mukofot olindi!' : 'Claimed!') : r.error || 'Error', r.ok ? 'ok' : 'err');
                              }}
                              className="rounded-lg bg-[#38bdf8] px-3 py-1 text-[11px] font-bold text-[#081520] disabled:bg-white/10 disabled:text-white/40 cursor-pointer"
                            >
                              {isUz ? 'Olish' : 'Claim'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-2.5">
                  <h4 className="font-display text-sm font-bold text-[#c084fc]">
                    {isUz ? 'Haftalik vazifalar' : 'Weekly Challenges'} ({state.weeklyKey})
                  </h4>
                  {WEEKLY_CHALLENGES.map((c) => {
                    const prog = state.weeklyProgress[c.id] || 0;
                    const claimed = state.claimedRewards.includes(`weekly:${state.weeklyKey}:${c.id}`);
                    const canClaim = prog >= c.target && !claimed;
                    return (
                      <div key={c.id} className="rounded-xl border border-white/10 bg-[#0d2233] p-3 text-xs">
                        <div className="flex justify-between gap-2">
                          <span className="font-semibold">{c.title[lang]}</span>
                          <span className="text-[#f4b942] font-semibold">
                            +{c.xpReward} XP · +{c.coinReward}🪙
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full bg-[#c084fc]"
                            style={{ width: `${Math.min(100, Math.round((prog / c.target) * 100))}%` }}
                          />
                        </div>
                        <div className="mt-2 flex items-center justify-between">
                          <span className="text-[11px] text-white/65">
                            {prog}/{c.target}
                          </span>
                          {claimed ? (
                            <span className="text-emerald-400 font-semibold">✓ {isUz ? 'Olingan' : 'Claimed'}</span>
                          ) : (
                            <button
                              disabled={!canClaim}
                              onClick={async () => {
                                const r = await progressionClient.claimChallenge('weekly', c.id);
                                flash(r.ok ? (isUz ? 'Mukofot olindi!' : 'Claimed!') : r.error || 'Error', r.ok ? 'ok' : 'err');
                              }}
                              className="rounded-lg bg-[#c084fc] px-3 py-1 text-[11px] font-bold text-[#081520] disabled:bg-white/10 disabled:text-white/40 cursor-pointer"
                            >
                              {isUz ? 'Olish' : 'Claim'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 6. LEADERBOARD */}
          {tab === 'leaderboard' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['xp', isUz ? 'Eng ko‘p XP' : 'Most XP'],
                      ['level', 'Level'],
                      ['discoveries', isUz ? 'Kashfiyotlar' : 'Discoveries'],
                      ['quests', isUz ? 'Questlar' : 'Quests'],
                      ['achievements', isUz ? 'Yutuqlar' : 'Achievements'],
                      ['playtime', isUz ? 'Vaqt (daq)' : 'Playtime'],
                    ] as [LeaderboardCategory, string][]
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      onClick={() => setLbCategory(id)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer ${
                        lbCategory === id ? 'bg-[#f4b942] text-[#081520] font-bold' : 'bg-white/10 text-white/75'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="flex gap-1">
                  {(['global', 'friends', 'weekly', 'monthly'] as LeaderboardScope[]).map((sc) => (
                    <button
                      key={sc}
                      onClick={() => setLbScope(sc)}
                      className={`rounded-md px-2 py-1 text-[11px] font-semibold uppercase cursor-pointer ${
                        lbScope === sc ? 'bg-[#34b5c9] text-[#081520]' : 'bg-white/5 text-white/65'
                      }`}
                    >
                      {sc}
                    </button>
                  ))}
                </div>
              </div>

              {myRank && (
                <div className="rounded-xl border border-[#f4b942]/35 bg-[#f4b942]/12 px-4 py-2 text-xs text-[#f4e4bc]">
                  {isUz ? 'Sizning o‘rningiz' : 'Your rank'}: <span className="font-bold text-[#f4b942]">#{myRank}</span> / {totalLeaderboardPlayers}
                </div>
              )}

              {leaderboard.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-[#0d2233]/60 px-4 py-8 text-center text-xs text-white/55">
                  {isUz ? 'Reytingda hozircha ma’lumot yo‘q.' : 'No leaderboard entries yet.'}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {leaderboard.map((row) => (
                    <button
                      key={row.playerId}
                      onClick={async () => {
                        await progressionClient.fetchPublicProfile(row.playerId);
                        setTab('profile');
                      }}
                      className={`flex w-full items-center justify-between rounded-xl border px-4 py-2.5 text-left text-sm transition cursor-pointer ${
                        row.playerId === mpProfile?.playerId
                          ? 'border-[#f4b942]/60 bg-[#f4b942]/12'
                          : 'border-white/10 bg-[#0d2233] hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-7 font-mono text-xs font-bold text-[#f4b942]">
                          {row.rank === 1 ? <Crown className="h-4 w-4 text-[#f4b942]" /> : `#${row.rank}`}
                        </span>
                        <span
                          className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-[#081520]"
                          style={{ backgroundColor: row.avatarColor || '#34b5c9' }}
                        >
                          {(row.username[0] || 'S').toUpperCase()}
                        </span>
                        <div>
                          <div className="font-semibold">{row.username}</div>
                          <div className="text-[10px] text-white/60">Level {row.level}</div>
                        </div>
                      </div>
                      <span className="font-mono text-sm font-bold text-[#38bdf8]">{row.score}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 7. PLAYER PROFILE */}
          {tab === 'profile' && (
            <div className="space-y-4">
              {inspectedProfile && inspectedProfile.playerId !== mpProfile?.playerId && (
                <div className="flex items-center justify-between rounded-xl border border-[#34b5c9]/35 bg-[#34b5c9]/10 px-4 py-2 text-xs">
                  <span>
                    {isUz ? 'Ko‘rilayotgan profil:' : 'Viewing:'}{' '}
                    <strong className="text-white">{inspectedProfile.username}</strong>
                  </span>
                  <button
                    onClick={() => setInspectedProfile(null)}
                    className="text-[#7ae6f5] hover:underline cursor-pointer"
                  >
                    {isUz ? 'O‘z profilimga qaytish' : 'Back to my profile'}
                  </button>
                </div>
              )}

              {(() => {
                const view = inspectedProfile && inspectedProfile.playerId !== mpProfile?.playerId ? inspectedProfile : null;
                const displayName = view ? view.username : mpProfile?.username || customization.name;
                const displayLvl = view ? view.level : state.level;
                const displayXp = view ? view.totalXp : state.totalXp;
                const displayCoins = view ? view.coins : state.coins;
                const displayFav = view ? view.favoriteAchievementId : state.favoriteAchievementId;
                const favDef = displayFav ? ACHIEVEMENTS.find((a) => a.id === displayFav) : null;
                const joined = view ? view.joinedAt : state.joinedAt;
                return (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-white/12 bg-[#0d2233] p-5">
                      <div
                        className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 text-2xl font-extrabold text-[#081520]"
                        style={{
                          backgroundColor: view?.avatarColor || mpProfile?.avatarColor || '#34b5c9',
                          borderColor:
                            state.equipped.frame === 'cos_frame_gold' ? '#f4b942' : '#34b5c9',
                        }}
                      >
                        {(displayName[0] || 'S').toUpperCase()}
                      </div>
                      <div className="flex-1">
                        <div className="font-display text-2xl font-bold">{displayName}</div>
                        <div className="text-xs text-white/65">
                          Level {displayLvl} · {displayXp} XP ·{' '}
                          {isUz ? 'Qo‘shilgan:' : 'Joined:'} {new Date(joined).toLocaleDateString()}
                        </div>
                        {favDef && (
                          <div className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-[#f4b942]/18 px-2 py-0.5 text-[11px] font-semibold text-[#f4b942]">
                            <Award className="h-3 w-3" /> {favDef.name[lang]}
                          </div>
                        )}
                      </div>
                      {displayCoins !== undefined && (
                        <div className="flex items-center gap-1.5 rounded-xl bg-[#091824] px-3.5 py-2 text-sm font-bold text-[#f4b942]">
                          <Coins className="h-4 w-4" /> {displayCoins}
                        </div>
                      )}
                    </div>

                    {!view && (
                      <div className="rounded-xl border border-white/10 bg-[#0d2233] p-4 space-y-2.5 text-xs">
                        <div className="font-semibold text-white/80">
                          {isUz ? 'Profil maxfiylik sozlamalari' : 'Profile Privacy'}
                        </div>
                        {(
                          [
                            ['showStats', isUz ? 'Statistikani ko‘rsatish' : 'Show statistics'],
                            ['showAchievements', isUz ? 'Yutuqlarni ko‘rsatish' : 'Show achievements'],
                            ['showPlaytime', isUz ? 'O‘yin vaqtini ko‘rsatish' : 'Show playtime'],
                            ['showCoins', isUz ? 'Coin balansini ko‘rsatish' : 'Show coins'],
                          ] as [keyof typeof state.privacy, string][]
                        ).map(([k, label]) => (
                          <label key={k} className="flex items-center justify-between cursor-pointer">
                            <span>{label}</span>
                            <input
                              type="checkbox"
                              checked={state.privacy[k]}
                              onChange={() =>
                                progressionClient.updateEquip({
                                  privacy: { [k]: !state.privacy[k] },
                                })
                              }
                              className="accent-[#f4b942]"
                            />
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          {/* 8. COLLECTION BOOK */}
          {tab === 'collection' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {COL_CATS.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => setColFilter(c.id)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer ${
                        colFilter === c.id ? 'bg-[#34b5c9] text-[#081520] font-bold' : 'bg-white/10 text-white/75'
                      }`}
                    >
                      {c[lang]}
                    </button>
                  ))}
                </div>
                <span className="text-xs font-semibold text-[#38bdf8]">
                  {colCount} / {COLLECTION_ITEMS.length}
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {COLLECTION_ITEMS.filter((c) => colFilter === 'all' || c.category === colFilter).map((item) => {
                  const found = state.collection[item.id];
                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-3.5 ${
                        found ? 'border-[#38bdf8]/45 bg-[#0f293c]' : 'border-white/10 bg-[#0b1d2b]/70 opacity-70'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                          style={{ backgroundColor: found ? item.color : 'rgba(255,255,255,0.12)' }}
                        >
                          {found ? <BookMarked className="h-5 w-5 text-[#081520]" /> : <Lock className="h-4 w-4 text-white/50" />}
                        </div>
                        <div>
                          <div className="text-sm font-bold">{found ? item.name[lang] : isUz ? 'Topilmagan' : 'Undiscovered'}</div>
                          <div className="text-[10px] text-white/55">{item.region}</div>
                        </div>
                      </div>
                      <p className="mt-2 text-[11px] text-white/70">{item.description[lang]}</p>
                      {found && (
                        <div className="mt-1.5 text-[10px] text-emerald-300">
                          {new Date(found.foundAt).toLocaleDateString()}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 9. REWARD CENTER */}
          {tab === 'rewards' && (
            <div className="space-y-3">
              <div className="text-xs font-semibold text-white/75">
                {isUz ? 'Mukofotlar va xaridlar tarixi' : 'Reward & Transaction History'}
              </div>
              {state.rewardHistory.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-[#0d2233]/60 px-4 py-8 text-center text-xs text-white/55">
                  {isUz ? 'Hozircha yozuvlar yo‘q.' : 'No history entries yet.'}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {state.rewardHistory.map((h) => (
                    <div
                      key={h.id}
                      className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0d2233] px-4 py-2.5 text-xs"
                    >
                      <div>
                        <div className="font-semibold">{h.title}</div>
                        <div className="text-[10px] text-white/50">
                          {h.kind.toUpperCase()} · {new Date(h.createdAt).toLocaleString()}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 font-mono font-bold">
                        {h.xp > 0 && <span className="text-[#38bdf8]">+{h.xp} XP</span>}
                        {h.coins !== 0 && (
                          <span className={h.coins > 0 ? 'text-[#f4b942]' : 'text-rose-300'}>
                            {h.coins > 0 ? `+${h.coins}` : h.coins}🪙
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 10. ADMIN CONFIGURATION */}
          {tab === 'admin' && state.isAdmin && (
            <div className="space-y-4 text-xs">
              <div className="rounded-xl border border-[#f4b942]/35 bg-[#0d2233] p-4 space-y-3">
                <div className="font-display text-sm font-bold text-[#f4b942]">
                  Admin Konfiguratsiya
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="space-y-1">
                    <span className="text-white/70">Faol Event</span>
                    <select
                      value={adminEventId}
                      onChange={(e) => setAdminEventId(e.target.value)}
                      className="w-full rounded bg-[#081520] px-2 py-1.5 text-white border border-white/15"
                    >
                      {SEASONAL_EVENTS.map((ev) => (
                        <option key={ev.id} value={ev.id}>
                          {ev.name.uz}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-white/70">Narx koeffitsiyenti</span>
                    <input
                      type="number"
                      step="0.1"
                      min="0.5"
                      max="3"
                      value={adminPriceMult}
                      onChange={(e) => setAdminPriceMult(Number(e.target.value))}
                      className="w-full rounded bg-[#081520] px-2 py-1.5 text-white border border-white/15"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-white/70">Quest XP mukofoti</span>
                    <input
                      type="number"
                      min="0"
                      max="1000"
                      value={adminQuestXp}
                      onChange={(e) => setAdminQuestXp(Number(e.target.value))}
                      className="w-full rounded bg-[#081520] px-2 py-1.5 text-white border border-white/15"
                    />
                  </label>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={async () => {
                      const r = await progressionClient.saveAdminConfig({
                        activeEventId: adminEventId,
                        priceMultiplier: adminPriceMult,
                        xpRewards: { ...(serverConfig?.xpRewards || DEFAULT_XP_REWARDS), quest_complete: adminQuestXp },
                      });
                      flash(r.ok ? 'Sozlamalar saqlandi!' : r.error || 'Error', r.ok ? 'ok' : 'err');
                    }}
                    className="rounded-lg bg-[#f4b942] px-4 py-1.5 font-bold text-[#081520] cursor-pointer"
                  >
                    Saqlash
                  </button>
                  <button
                    onClick={async () => {
                      const r = await progressionClient.saveAdminConfig({ resetWeeklyLeaderboard: true });
                      flash(r.ok ? 'Haftalik reyting tozalandi' : r.error || 'Error', r.ok ? 'ok' : 'err');
                    }}
                    className="rounded-lg bg-rose-500/20 px-4 py-1.5 font-semibold text-rose-200 cursor-pointer"
                  >
                    Haftalik reytingni reset
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#0d2233] p-4 space-y-1.5">
                <div className="font-semibold text-white/80">Audit Log</div>
                {adminLogs.map((l) => (
                  <div key={l.id} className="flex justify-between text-[11px] text-white/65">
                    <span>
                      <strong className="text-white">{l.adminName}:</strong> {l.summary}
                    </span>
                    <span>{new Date(l.createdAt).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Purchase Confirmation Modal */}
      {confirmItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[#f4b942]/45 bg-[#091824] p-5 text-white shadow-2xl">
            <h3 className="font-display text-lg font-bold">
              {isUz ? 'Xaridni tasdiqlang' : 'Confirm Purchase'}
            </h3>
            <p className="mt-2 text-xs text-white/75">
              <strong>{confirmItem.name[lang]}</strong> —{' '}
              <span className="font-bold text-[#f4b942]">
                {Math.max(10, Math.round(confirmItem.price * priceMult))} Island Coins
              </span>
            </p>
            <div className="mt-4 flex gap-2">
              <button
                onClick={handleConfirmBuy}
                className="flex-1 rounded-xl bg-[#f4b942] py-2 text-xs font-bold text-[#081520] hover:bg-[#ffc95c] cursor-pointer"
              >
                {isUz ? 'Sotib olish' : 'Confirm'}
              </button>
              <button
                onClick={() => setConfirmItem(null)}
                className="flex-1 rounded-xl border border-white/20 py-2 text-xs text-white/80 hover:bg-white/10 cursor-pointer"
              >
                {isUz ? 'Bekor qilish' : 'Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MiniStat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-[#0d2233] p-3.5">
      <div className="text-[11px] text-white/65">{label}</div>
      <div className="mt-1 font-display text-2xl font-extrabold" style={{ color }}>
        {value}
      </div>
    </div>
  );
}
