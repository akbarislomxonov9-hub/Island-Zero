import { mpClient } from '../multiplayer/mpClient';
import {
  ACHIEVEMENTS,
  COLLECTION_ITEMS,
  DAILY_CHALLENGES,
  DAILY_XP_CAPS,
  DEFAULT_XP_REWARDS,
  getLevelForTotalXp,
  getLevelRewardCoins,
  getServerDateKey,
  getServerWeekKey,
  SEASONAL_EVENTS,
  WEEKLY_CHALLENGES,
} from './progressionData';
import type {
  AdminConfig,
  EquippedCosmetics,
  LeaderboardCategory,
  LeaderboardScope,
  PrivacySettings,
  ProgressionEventType,
  ProgressionState,
  StatKey,
} from './progressionTypes';
import { useMpStore } from '../../stores/mpStore';
import { useProgressionStore, type ActiveEventInfo } from '../../stores/progressionStore';

const STAT_BY_EVENT: Partial<Record<ProgressionEventType, StatKey>> = {
  region_discover: 'regionsExplored',
  quest_complete: 'questsCompleted',
  discovery_found: 'discoveriesFound',
  puzzle_solved: 'puzzlesSolved',
  item_craft: 'itemsCrafted',
  building_placed: 'buildingsCreated',
  resource_collect: 'resourcesCollected',
  coop_quest: 'coopQuestsCompleted',
  mp_session: 'mpSessions',
  friend_added: 'friendsCount',
  wildlife_found: 'wildlifeFound',
};

const EVENT_LABELS_UZ: Record<ProgressionEventType, string> = {
  region_discover: 'Yangi hudud!',
  quest_complete: 'Topshiriq bajarildi!',
  discovery_found: 'Kashfiyot topildi!',
  puzzle_solved: 'Jumboq yechildi!',
  item_craft: 'Buyum yaratildi',
  building_placed: 'Inshoot qurildi',
  resource_collect: 'Resurs yig‘ildi',
  coop_quest: 'Hamkorlik topshirig‘i!',
  mp_session: 'Multiplayer sessiya',
  friend_added: 'Yangi do‘st!',
  wildlife_found: 'Yovvoyi tabiat kashfiyoti!',
  playtime_tick: 'Omon qolish tajribasi',
};

function authHeaders(): HeadersInit {
  const token = useMpStore.getState().token;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function getLocalFallbackEvent(): ActiveEventInfo {
  const ev = SEASONAL_EVENTS[0];
  const now = Date.now();
  return {
    ...ev,
    active: now >= Date.parse(ev.startIso) && now <= Date.parse(ev.endIso),
  };
}

function applyLocalOfflineEvent(
  eventType: ProgressionEventType,
  opts?: { eventKey?: string; amount?: number; metaId?: string }
): void {
  const store = useProgressionStore.getState();
  const prev = store.state;
  const p: ProgressionState = {
    ...prev,
    stats: { ...prev.stats },
    achievements: { ...prev.achievements },
    collection: { ...prev.collection },
    seenEventKeys: [...prev.seenEventKeys],
    dailyXpEarned: { ...prev.dailyXpEarned },
    dailyProgress: { ...prev.dailyProgress },
    weeklyProgress: { ...prev.weeklyProgress },
    eventProgress: { ...prev.eventProgress },
    rewardHistory: [...prev.rewardHistory],
  };

  if (opts?.eventKey) {
    const key = `${eventType}:${opts.eventKey}`;
    if (p.seenEventKeys.includes(key)) return;
    p.seenEventKeys.push(key);
  }

  const dKey = getServerDateKey();
  if (p.dailyKey !== dKey) {
    p.dailyKey = dKey;
    p.dailyXpEarned = {};
    p.dailyProgress = {};
  }
  const wKey = getServerWeekKey();
  if (p.weeklyKey !== wKey) {
    p.weeklyKey = wKey;
    p.weeklyProgress = {};
  }

  const delta = Math.max(1, Math.round(opts?.amount ?? 1));
  if (eventType === 'playtime_tick') {
    p.stats.playtimeSec += delta;
  } else {
    const sk = STAT_BY_EVENT[eventType];
    if (sk) p.stats[sk] = (p.stats[sk] || 0) + (eventType === 'resource_collect' ? delta : 1);
  }

  const sk = STAT_BY_EVENT[eventType];
  if (sk) {
    for (const c of DAILY_CHALLENGES) {
      if (c.statKey === sk) {
        p.dailyProgress[c.id] = Math.min(c.target, (p.dailyProgress[c.id] || 0) + (eventType === 'resource_collect' ? delta : 1));
      }
    }
    for (const c of WEEKLY_CHALLENGES) {
      if (c.statKey === sk) {
        p.weeklyProgress[c.id] = Math.min(c.target, (p.weeklyProgress[c.id] || 0) + (eventType === 'resource_collect' ? delta : 1));
      }
    }
  }

  if (opts?.metaId) {
    for (const item of COLLECTION_ITEMS) {
      if (p.collection[item.id]) continue;
      if (
        (eventType === 'discovery_found' &&
          (item.sourceDiscoveryId === opts.metaId || item.sourceClueId === opts.metaId)) ||
        (eventType === 'wildlife_found' && item.sourceWildlifeId === opts.metaId)
      ) {
        p.collection[item.id] = { foundAt: Date.now() };
      }
    }
  }

  let xp = DEFAULT_XP_REWARDS[eventType] ?? 0;
  const cap = DAILY_XP_CAPS[eventType];
  if (typeof cap === 'number') {
    const earned = p.dailyXpEarned[eventType] || 0;
    const rem = Math.max(0, cap - earned);
    xp = Math.min(xp, rem);
    p.dailyXpEarned[eventType] = earned + xp;
  }

  const prevLvl = p.level;
  p.totalXp += xp;
  const info = getLevelForTotalXp(p.totalXp);
  p.level = info.level;
  p.currentXp = info.xpIntoLevel;

  const unlocked: string[] = [];
  for (const def of ACHIEVEMENTS) {
    if (p.achievements[def.id]) continue;
    const val =
      def.statKey === 'collectionCount'
        ? Object.keys(p.collection).length
        : def.statKey === 'achievementsCount'
          ? Object.keys(p.achievements).length
          : p.stats[def.statKey] || 0;
    if (val >= def.target) {
      p.achievements[def.id] = { id: def.id, unlockedAt: Date.now() };
      unlocked.push(def.id);
    }
  }

  store.setState(p, false);
  if (xp > 0 && eventType !== 'playtime_tick') {
    store.pushXpPopup(EVENT_LABELS_UZ[eventType], xp, 0);
  }
  if (unlocked.length) store.pushAchievements(unlocked);
  if (p.level > prevLvl) {
    store.setLevelUpBanner({ level: p.level, coins: getLevelRewardCoins(p.level) });
  }
}

class ProgressionClient {
  private lastPlaytimeSent = 0;

  public async syncMe(): Promise<boolean> {
    const store = useProgressionStore.getState();
    store.setLoading(true);
    store.setError(null);
    try {
      const ok = await mpClient.ensureSession();
      if (!ok) {
        store.setActiveEvent(getLocalFallbackEvent());
        store.setLoading(false);
        return false;
      }
      const res = await fetch('/api/prog/me', { headers: authHeaders() });
      const data = await res.json();
      if (!res.ok) {
        store.setError(data.error || 'Server error');
        store.setLoading(false);
        return false;
      }
      store.setState(data.progression, true);
      store.setActiveEvent(data.activeEvent);
      store.setServerConfig(data.config);
      store.setLoading(false);
      return true;
    } catch {
      store.setActiveEvent(getLocalFallbackEvent());
      store.setError('Server bilan aloqa yo‘q (oflayn rejim)');
      store.setLoading(false);
      return false;
    }
  }

  public async recordEvent(
    eventType: ProgressionEventType,
    opts?: { eventKey?: string; amount?: number; metaId?: string }
  ): Promise<void> {
    if (eventType === 'playtime_tick') {
      const now = Date.now();
      if (now - this.lastPlaytimeSent < 55000) return;
      this.lastPlaytimeSent = now;
    }

    const token = useMpStore.getState().token;
    if (!token) {
      applyLocalOfflineEvent(eventType, opts);
      return;
    }

    try {
      const res = await fetch('/api/prog/event', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ eventType, ...opts }),
      });
      if (!res.ok) {
        applyLocalOfflineEvent(eventType, opts);
        return;
      }
      const data = await res.json();
      const store = useProgressionStore.getState();
      if (data.progression) store.setState(data.progression, true);
      if (!data.duplicate && (data.xpGained > 0 || data.coinsGained > 0) && eventType !== 'playtime_tick') {
        store.pushXpPopup(EVENT_LABELS_UZ[eventType], data.xpGained || 0, data.coinsGained || 0);
      }
      if (Array.isArray(data.unlockedAchievements) && data.unlockedAchievements.length > 0) {
        store.pushAchievements(data.unlockedAchievements);
      }
      if (data.leveledUpTo) {
        store.setLevelUpBanner({
          level: data.leveledUpTo,
          coins: getLevelRewardCoins(data.leveledUpTo),
        });
      }
    } catch {
      applyLocalOfflineEvent(eventType, opts);
    }
  }

  public async buyCosmetic(itemId: string): Promise<{ ok: boolean; error?: string }> {
    const store = useProgressionStore.getState();
    try {
      if (!useMpStore.getState().token) {
        const ok = await mpClient.ensureSession();
        if (!ok) return { ok: false, error: 'Xarid qilish uchun server bilan aloqa kerak' };
      }
      const res = await fetch('/api/prog/shop/buy', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ itemId }),
      });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error || 'Xarid amalga oshmadi' };
      store.setState(data.progression, true);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Tarmoq xatosi — oflaynda xarid tasdiqlanmaydi' };
    }
  }

  public async updateEquip(payload: {
    equipped?: EquippedCosmetics;
    favoriteAchievementId?: string | null;
    privacy?: Partial<PrivacySettings>;
  }): Promise<boolean> {
    const store = useProgressionStore.getState();
    try {
      if (!useMpStore.getState().token) await mpClient.ensureSession();
      const res = await fetch('/api/prog/equip', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      if (!res.ok) return false;
      const data = await res.json();
      store.setState(data.progression, true);
      return true;
    } catch {
      return false;
    }
  }

  public async claimChallenge(
    period: 'daily' | 'weekly' | 'event',
    challengeId: string
  ): Promise<{ ok: boolean; error?: string }> {
    const store = useProgressionStore.getState();
    try {
      if (!useMpStore.getState().token) {
        const ok = await mpClient.ensureSession();
        if (!ok) return { ok: false, error: 'Mukofot olish uchun server ulanishi kerak' };
      }
      const res = await fetch('/api/prog/challenge/claim', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ period, challengeId }),
      });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error || 'Mukofot olinmadi' };
      store.setState(data.progression, true);
      store.pushXpPopup('Mukofot olindi!', data.xpGained || 0, data.coinsGained || 0);
      if (data.unlockedAchievements?.length) store.pushAchievements(data.unlockedAchievements);
      if (data.leveledUpTo) {
        store.setLevelUpBanner({ level: data.leveledUpTo, coins: getLevelRewardCoins(data.leveledUpTo) });
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Tarmoq xatosi' };
    }
  }

  public async fetchLeaderboard(category: LeaderboardCategory, scope: LeaderboardScope): Promise<void> {
    const store = useProgressionStore.getState();
    const viewerId = useMpStore.getState().profile?.playerId || '';
    try {
      const res = await fetch(
        `/api/prog/leaderboard?category=${encodeURIComponent(category)}&scope=${encodeURIComponent(scope)}&viewerId=${encodeURIComponent(viewerId)}`
      );
      if (!res.ok) return;
      const data = await res.json();
      store.setLeaderboard(data.entries || [], data.myRank ?? null, data.totalPlayers ?? 0);
    } catch {
      // keep previous state
    }
  }

  public async fetchPublicProfile(playerId: string): Promise<void> {
    try {
      const res = await fetch(`/api/prog/profile/${encodeURIComponent(playerId)}`);
      if (!res.ok) return;
      const data = await res.json();
      useProgressionStore.getState().setInspectedProfile(data.profile || null);
    } catch {
      // ignore
    }
  }

  public async fetchAdminConfig(): Promise<boolean> {
    try {
      const res = await fetch('/api/prog/admin/config', { headers: authHeaders() });
      if (!res.ok) return false;
      const data = await res.json();
      useProgressionStore.getState().setServerConfig(data.config);
      useProgressionStore.getState().setAdminLogs(data.logs || []);
      return true;
    } catch {
      return false;
    }
  }

  public async saveAdminConfig(patch: Partial<AdminConfig> & { resetWeeklyLeaderboard?: boolean }): Promise<{ ok: boolean; error?: string }> {
    try {
      const res = await fetch('/api/prog/admin/config', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error || 'Rad etildi' };
      useProgressionStore.getState().setServerConfig(data.config);
      useProgressionStore.getState().setAdminLogs(data.logs || []);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Server xatosi' };
    }
  }
}

export const progressionClient = new ProgressionClient();
