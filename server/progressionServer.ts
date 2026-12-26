import crypto from 'crypto';
import type { Express, NextFunction, Request, Response } from 'express';
import {
  ACHIEVEMENTS,
  COLLECTION_ITEMS,
  COSMETIC_SHOP,
  createDefaultProgressionState,
  DAILY_CHALLENGES,
  DAILY_XP_CAPS,
  DEFAULT_XP_REWARDS,
  getLevelForTotalXp,
  getLevelRewardCoins,
  getServerDateKey,
  getServerMonthKey,
  getServerWeekKey,
  SEASONAL_EVENTS,
  WEEKLY_CHALLENGES,
} from '../src/game/progression/progressionData';
import type {
  AdminConfig,
  AdminLogEntry,
  LeaderboardCategory,
  LeaderboardEntry,
  LeaderboardScope,
  ProgressionEventType,
  ProgressionState,
  PublicProfileView,
  RewardHistoryEntry,
  StatKey,
} from '../src/game/progression/progressionTypes';

export interface ProgHostProfile {
  playerId: string;
  username: string;
  avatarColor: string;
  level: number;
  totalPlaytimeSec: number;
  achievements: string[];
  friends: string[];
  progression?: ProgressionState;
}

export interface ProgHostDB {
  profiles: Record<string, ProgHostProfile>;
  adminConfig?: AdminConfig;
  adminLogs?: AdminLogEntry[];
}

const VALID_EVENTS = new Set<ProgressionEventType>([
  'region_discover',
  'quest_complete',
  'discovery_found',
  'puzzle_solved',
  'item_craft',
  'building_placed',
  'resource_collect',
  'coop_quest',
  'mp_session',
  'friend_added',
  'wildlife_found',
  'playtime_tick',
]);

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

const MAX_DELTA_PER_EVENT: Partial<Record<ProgressionEventType, number>> = {
  resource_collect: 20,
  item_craft: 5,
  building_placed: 3,
  playtime_tick: 120,
};

function defaultAdminConfig(): AdminConfig {
  return {
    xpRewards: { ...DEFAULT_XP_REWARDS },
    achievementBonusCoins: 0,
    activeEventId: 'winter_island_2026',
    eventOverrides: {},
    priceMultiplier: 1,
    leaderboardResetVersion: 1,
  };
}

function getAdminIdsFromEnv(): Set<string> {
  const raw = process.env.ADMIN_PLAYER_IDS || '';
  return new Set(
    raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );
}

export function ensureProgression(profile: ProgHostProfile, now = Date.now()): ProgressionState {
  if (!profile.progression) {
    profile.progression = createDefaultProgressionState(now);
  }
  const p = profile.progression;
  const def = createDefaultProgressionState(now);
  p.stats = { ...def.stats, ...(p.stats || {}) };
  p.achievements = p.achievements || {};
  p.ownedCosmetics = Array.isArray(p.ownedCosmetics) ? p.ownedCosmetics : [];
  p.equipped = p.equipped || {};
  p.privacy = { ...def.privacy, ...(p.privacy || {}) };
  p.collection = p.collection || {};
  p.seenEventKeys = Array.isArray(p.seenEventKeys) ? p.seenEventKeys : [];
  p.dailyXpEarned = p.dailyXpEarned || {};
  p.dailyProgress = p.dailyProgress || {};
  p.weeklyProgress = p.weeklyProgress || {};
  p.eventProgress = p.eventProgress || {};
  p.claimedRewards = Array.isArray(p.claimedRewards) ? p.claimedRewards : [];
  p.rewardHistory = Array.isArray(p.rewardHistory) ? p.rewardHistory : [];

  // Roll server-time buckets safely
  const dKey = getServerDateKey(now);
  if (p.dailyKey !== dKey) {
    p.dailyKey = dKey;
    p.dailyXpEarned = {};
    p.dailyProgress = {};
  }
  const wKey = getServerWeekKey(now);
  if (p.weeklyKey !== wKey) {
    p.weeklyKey = wKey;
    p.weeklyProgress = {};
    p.weeklyXp = 0;
  }
  const mKey = getServerMonthKey(now);
  if (p.monthKey !== mKey) {
    p.monthKey = mKey;
    p.monthlyXp = 0;
  }

  // Keep top-level profile summary fields synchronized
  p.stats.friendsCount = Math.max(p.stats.friendsCount, profile.friends?.length || 0);
  const lvlInfo = getLevelForTotalXp(p.totalXp);
  p.level = lvlInfo.level;
  p.currentXp = lvlInfo.xpIntoLevel;
  profile.level = lvlInfo.level;
  profile.totalPlaytimeSec = p.stats.playtimeSec;
  profile.achievements = Object.keys(p.achievements);

  const envAdmins = getAdminIdsFromEnv();
  p.isAdmin = envAdmins.has(profile.playerId) || Boolean(p.isAdmin);
  return p;
}

function pushHistory(p: ProgressionState, entry: Omit<RewardHistoryEntry, 'id' | 'createdAt'>): void {
  p.rewardHistory.unshift({
    ...entry,
    id: `rh_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    createdAt: Date.now(),
  });
  if (p.rewardHistory.length > 80) p.rewardHistory.length = 80;
}

function getEffectiveEvent(cfg: AdminConfig, now = Date.now()) {
  const byId = SEASONAL_EVENTS.find((e) => e.id === cfg.activeEventId) || SEASONAL_EVENTS[0];
  const ov = cfg.eventOverrides[byId.id];
  const startIso = ov?.startIso || byId.startIso;
  const endIso = ov?.endIso || byId.endIso;
  const active = now >= Date.parse(startIso) && now <= Date.parse(endIso);
  return { ...byId, startIso, endIso, active };
}

function grantXp(
  p: ProgressionState,
  amount: number,
  reasonLabel: string,
  kind: RewardHistoryEntry['kind'],
  coinGrant = 0
): { leveledUpTo: number | null; levelCoins: number } {
  const safeXp = Math.max(0, Math.min(2000, Math.round(amount)));
  const safeCoins = Math.max(0, Math.min(2000, Math.round(coinGrant)));
  const prevLevel = p.level;
  p.totalXp += safeXp;
  p.weeklyXp = (p.weeklyXp || 0) + safeXp;
  p.monthlyXp = (p.monthlyXp || 0) + safeXp;
  p.coins += safeCoins;

  const info = getLevelForTotalXp(p.totalXp);
  p.level = info.level;
  p.currentXp = info.xpIntoLevel;

  if (safeXp > 0 || safeCoins > 0) {
    pushHistory(p, { kind, title: reasonLabel, xp: safeXp, coins: safeCoins });
  }

  let levelCoins = 0;
  let leveledUpTo: number | null = null;
  if (p.level > prevLevel) {
    for (let lvl = prevLevel + 1; lvl <= p.level; lvl++) {
      levelCoins += getLevelRewardCoins(lvl);
    }
    p.coins += levelCoins;
    leveledUpTo = p.level;
    pushHistory(p, {
      kind: 'level',
      title: `Level ${p.level} mukofoti`,
      xp: 0,
      coins: levelCoins,
    });
  }
  return { leveledUpTo, levelCoins };
}

function checkAchievements(
  p: ProgressionState,
  cfg: AdminConfig
): { unlockedIds: string[]; bonusXp: number; bonusCoins: number } {
  const unlockedIds: string[] = [];
  let bonusXp = 0;
  let bonusCoins = 0;
  const colCount = Object.keys(p.collection).length;
  const achCount = Object.keys(p.achievements).length;

  for (const def of ACHIEVEMENTS) {
    if (p.achievements[def.id]) continue;
    const val =
      def.statKey === 'collectionCount'
        ? colCount
        : def.statKey === 'achievementsCount'
          ? achCount
          : p.stats[def.statKey] || 0;
    if (val >= def.target) {
      p.achievements[def.id] = { id: def.id, unlockedAt: Date.now() };
      const cReward = def.coinReward + (cfg.achievementBonusCoins || 0);
      grantXp(p, def.xpReward, def.name.uz, 'achievement', cReward);
      unlockedIds.push(def.id);
      bonusXp += def.xpReward;
      bonusCoins += cReward;
    }
  }
  return { unlockedIds, bonusXp, bonusCoins };
}

export function recordServerProgressionEvent(
  db: ProgHostDB,
  playerId: string,
  eventType: ProgressionEventType,
  opts: {
    eventKey?: string;
    amount?: number;
    metaId?: string;
    scheduleSave: () => void;
  }
): {
  xpGained: number;
  coinsGained: number;
  leveledUpTo: number | null;
  unlockedAchievements: string[];
  newCollectionIds: string[];
  capped?: boolean;
  duplicate?: boolean;
  progression: ProgressionState;
} | null {
  const profile = db.profiles[playerId];
  if (!profile) return null;
  if (!db.adminConfig) db.adminConfig = defaultAdminConfig();
  const cfg = db.adminConfig;
  const p = ensureProgression(profile);

  // Deduplicate unique events (regions, quests, discoveries, puzzles, wildlife)
  if (opts.eventKey) {
    const key = `${eventType}:${opts.eventKey}`.slice(0, 100);
    if (p.seenEventKeys.includes(key)) {
      return {
        xpGained: 0,
        coinsGained: 0,
        leveledUpTo: null,
        unlockedAchievements: [],
        newCollectionIds: [],
        duplicate: true,
        progression: p,
      };
    }
    p.seenEventKeys.push(key);
    if (p.seenEventKeys.length > 500) {
      p.seenEventKeys = p.seenEventKeys.slice(-500);
    }
  }

  const maxDelta = MAX_DELTA_PER_EVENT[eventType] ?? 1;
  const rawAmount = typeof opts.amount === 'number' && Number.isFinite(opts.amount) ? opts.amount : 1;
  const delta = Math.max(1, Math.min(maxDelta, Math.round(rawAmount)));

  // Update real stat counters
  if (eventType === 'playtime_tick') {
    p.stats.playtimeSec += delta;
  } else {
    const statKey = STAT_BY_EVENT[eventType];
    if (statKey) {
      p.stats[statKey] = (p.stats[statKey] || 0) + (eventType === 'resource_collect' ? delta : 1);
    }
  }

  // Update daily & weekly challenge progress
  const activeEvent = getEffectiveEvent(cfg);
  const statKey = STAT_BY_EVENT[eventType];
  if (statKey) {
    for (const c of DAILY_CHALLENGES) {
      if (c.statKey === statKey) {
        p.dailyProgress[c.id] = Math.min(c.target, (p.dailyProgress[c.id] || 0) + (eventType === 'resource_collect' ? delta : 1));
      }
    }
    for (const c of WEEKLY_CHALLENGES) {
      if (c.statKey === statKey) {
        p.weeklyProgress[c.id] = Math.min(c.target, (p.weeklyProgress[c.id] || 0) + (eventType === 'resource_collect' ? delta : 1));
      }
    }
    if (activeEvent.active) {
      if (!p.eventProgress[activeEvent.id]) p.eventProgress[activeEvent.id] = {};
      for (const t of activeEvent.tasks) {
        if (t.statKey === statKey) {
          p.eventProgress[activeEvent.id][t.id] = Math.min(
            t.target,
            (p.eventProgress[activeEvent.id][t.id] || 0) + (eventType === 'resource_collect' ? delta : 1)
          );
        }
      }
    }
  }

  // Match Collection Book entries from real in-world discoveries / clues / wildlife
  const newCollectionIds: string[] = [];
  if (opts.metaId) {
    for (const item of COLLECTION_ITEMS) {
      if (p.collection[item.id]) continue;
      if (
        (eventType === 'discovery_found' &&
          (item.sourceDiscoveryId === opts.metaId || item.sourceClueId === opts.metaId)) ||
        (eventType === 'wildlife_found' && item.sourceWildlifeId === opts.metaId)
      ) {
        p.collection[item.id] = { foundAt: Date.now() };
        newCollectionIds.push(item.id);
      }
    }
  }

  // Calculate capped XP reward (server authoritative)
  const baseXp = cfg.xpRewards[eventType] ?? DEFAULT_XP_REWARDS[eventType] ?? 0;
  let xpToAward = eventType === 'playtime_tick' ? baseXp : baseXp * (eventType === 'resource_collect' ? 1 : 1);
  let capped = false;
  const cap = DAILY_XP_CAPS[eventType];
  if (typeof cap === 'number') {
    const earnedToday = p.dailyXpEarned[eventType] || 0;
    const remaining = Math.max(0, cap - earnedToday);
    if (remaining <= 0) {
      xpToAward = 0;
      capped = true;
    } else {
      xpToAward = Math.min(xpToAward, remaining);
      p.dailyXpEarned[eventType] = earnedToday + xpToAward;
    }
  }

  const baseCoins =
    eventType === 'quest_complete'
      ? 45
      : eventType === 'puzzle_solved'
        ? 35
        : eventType === 'region_discover'
          ? 25
          : eventType === 'coop_quest'
            ? 50
            : eventType === 'discovery_found'
              ? 12
              : eventType === 'wildlife_found'
                ? 10
                : 0;

  const xpRes = grantXp(p, xpToAward, eventType.replace('_', ' '), 'xp', baseCoins);
  const achRes = checkAchievements(p, cfg);

  profile.level = p.level;
  profile.totalPlaytimeSec = p.stats.playtimeSec;
  profile.achievements = Object.keys(p.achievements);

  opts.scheduleSave();
  return {
    xpGained: xpToAward + achRes.bonusXp,
    coinsGained: baseCoins + xpRes.levelCoins + achRes.bonusCoins,
    leveledUpTo: xpRes.leveledUpTo,
    unlockedAchievements: achRes.unlockedIds,
    newCollectionIds,
    capped,
    progression: p,
  };
}

export function registerProgressionRoutes(
  app: Express,
  db: ProgHostDB,
  requireAuth: (req: Request, res: Response, next: NextFunction) => void,
  scheduleSave: () => void
): void {
  if (!db.adminConfig) db.adminConfig = defaultAdminConfig();
  if (!Array.isArray(db.adminLogs)) db.adminLogs = [];

  const getPlayerId = (req: Request) => (req as Request & { playerId: string }).playerId;

  app.get('/api/prog/config', (_req, res) => {
    const cfg = db.adminConfig!;
    const activeEvent = getEffectiveEvent(cfg);
    res.json({
      config: cfg,
      activeEvent,
      serverTime: Date.now(),
      dailyKey: getServerDateKey(),
      weeklyKey: getServerWeekKey(),
    });
  });

  app.get('/api/prog/me', requireAuth, (req, res) => {
    const pid = getPlayerId(req);
    const profile = db.profiles[pid];
    if (!profile) {
      res.status(404).json({ error: 'Profile not found' });
      return;
    }
    const progression = ensureProgression(profile);
    scheduleSave();
    res.json({
      progression,
      activeEvent: getEffectiveEvent(db.adminConfig!),
      config: db.adminConfig,
      serverTime: Date.now(),
    });
  });

  app.post('/api/prog/event', requireAuth, (req, res) => {
    const pid = getPlayerId(req);
    const eventType = String(req.body?.eventType || '') as ProgressionEventType;
    if (!VALID_EVENTS.has(eventType)) {
      res.status(400).json({ error: 'Invalid event type' });
      return;
    }
    const eventKey = typeof req.body?.eventKey === 'string' ? req.body.eventKey.slice(0, 80) : undefined;
    const metaId = typeof req.body?.metaId === 'string' ? req.body.metaId.slice(0, 64) : undefined;
    const amount = Number(req.body?.amount ?? 1);

    const result = recordServerProgressionEvent(db, pid, eventType, {
      eventKey,
      amount,
      metaId,
      scheduleSave,
    });
    if (!result) {
      res.status(404).json({ error: 'Profile not found' });
      return;
    }
    res.json(result);
  });

  app.post('/api/prog/shop/buy', requireAuth, (req, res) => {
    const pid = getPlayerId(req);
    const profile = db.profiles[pid];
    if (!profile) {
      res.status(404).json({ error: 'Profile not found' });
      return;
    }
    const itemId = String(req.body?.itemId || '').slice(0, 64);
    const def = COSMETIC_SHOP.find((i) => i.id === itemId);
    if (!def) {
      res.status(404).json({ error: 'Kosmetik buyum topilmadi' });
      return;
    }
    const p = ensureProgression(profile);
    if (p.ownedCosmetics.includes(itemId)) {
      res.status(409).json({ error: 'Bu buyum sizda allaqachon mavjud' });
      return;
    }
    if (def.minLevel && p.level < def.minLevel) {
      res.status(403).json({ error: `Bu buyum uchun Level ${def.minLevel} kerak` });
      return;
    }
    const price = Math.max(10, Math.round(def.price * (db.adminConfig?.priceMultiplier || 1)));
    if (p.coins < price) {
      res.status(400).json({ error: 'Island Coins yetarli emas' });
      return;
    }
    p.coins -= price;
    p.ownedCosmetics.push(itemId);
    pushHistory(p, {
      kind: 'shop',
      title: `Xarid: ${def.name.uz}`,
      xp: 0,
      coins: -price,
    });
    scheduleSave();
    res.json({ ok: true, progression: p, purchasedId: itemId });
  });

  app.post('/api/prog/equip', requireAuth, (req, res) => {
    const pid = getPlayerId(req);
    const profile = db.profiles[pid];
    if (!profile) {
      res.status(404).json({ error: 'Profile not found' });
      return;
    }
    const p = ensureProgression(profile);
    if (req.body?.equipped && typeof req.body.equipped === 'object') {
      const next = { ...p.equipped };
      const allowedSlots = ['character', 'frame', 'theme', 'badge', 'decoration', 'emote'] as const;
      for (const slot of allowedSlots) {
        const val = req.body.equipped[slot];
        if (val === null || val === '') {
          delete next[slot];
        } else if (typeof val === 'string' && p.ownedCosmetics.includes(val)) {
          next[slot] = val;
        }
      }
      p.equipped = next;
    }
    if (req.body?.favoriteAchievementId !== undefined) {
      const fav = req.body.favoriteAchievementId;
      p.favoriteAchievementId =
        typeof fav === 'string' && p.achievements[fav] ? fav : null;
    }
    if (req.body?.privacy && typeof req.body.privacy === 'object') {
      p.privacy = {
        showStats: Boolean(req.body.privacy.showStats ?? p.privacy.showStats),
        showAchievements: Boolean(req.body.privacy.showAchievements ?? p.privacy.showAchievements),
        showPlaytime: Boolean(req.body.privacy.showPlaytime ?? p.privacy.showPlaytime),
        showCoins: Boolean(req.body.privacy.showCoins ?? p.privacy.showCoins),
      };
    }
    scheduleSave();
    res.json({ ok: true, progression: p });
  });

  app.post('/api/prog/challenge/claim', requireAuth, (req, res) => {
    const pid = getPlayerId(req);
    const profile = db.profiles[pid];
    if (!profile) {
      res.status(404).json({ error: 'Profile not found' });
      return;
    }
    const p = ensureProgression(profile);
    const cfg = db.adminConfig!;
    const period = String(req.body?.period || '');
    const challengeId = String(req.body?.challengeId || '').slice(0, 64);

    if (period === 'daily') {
      const def = DAILY_CHALLENGES.find((c) => c.id === challengeId);
      if (!def) {
        res.status(404).json({ error: 'Vazifa topilmadi' });
        return;
      }
      const claimKey = `daily:${p.dailyKey}:${def.id}`;
      if (p.claimedRewards.includes(claimKey)) {
        res.status(409).json({ error: 'Mukofot allaqachon olingan' });
        return;
      }
      if ((p.dailyProgress[def.id] || 0) < def.target) {
        res.status(400).json({ error: 'Vazifa hali bajarilmagan' });
        return;
      }
      p.claimedRewards.push(claimKey);
      const resXp = grantXp(p, def.xpReward, def.title.uz, 'daily', def.coinReward);
      const ach = checkAchievements(p, cfg);
      scheduleSave();
      res.json({ ok: true, progression: p, xpGained: def.xpReward + ach.bonusXp, coinsGained: def.coinReward + resXp.levelCoins + ach.bonusCoins, unlockedAchievements: ach.unlockedIds, leveledUpTo: resXp.leveledUpTo });
      return;
    }

    if (period === 'weekly') {
      const def = WEEKLY_CHALLENGES.find((c) => c.id === challengeId);
      if (!def) {
        res.status(404).json({ error: 'Vazifa topilmadi' });
        return;
      }
      const claimKey = `weekly:${p.weeklyKey}:${def.id}`;
      if (p.claimedRewards.includes(claimKey)) {
        res.status(409).json({ error: 'Mukofot allaqachon olingan' });
        return;
      }
      if ((p.weeklyProgress[def.id] || 0) < def.target) {
        res.status(400).json({ error: 'Vazifa hali bajarilmagan' });
        return;
      }
      p.claimedRewards.push(claimKey);
      const resXp = grantXp(p, def.xpReward, def.title.uz, 'weekly', def.coinReward);
      const ach = checkAchievements(p, cfg);
      scheduleSave();
      res.json({ ok: true, progression: p, xpGained: def.xpReward + ach.bonusXp, coinsGained: def.coinReward + resXp.levelCoins + ach.bonusCoins, unlockedAchievements: ach.unlockedIds, leveledUpTo: resXp.leveledUpTo });
      return;
    }

    if (period === 'event') {
      const ev = getEffectiveEvent(cfg);
      if (!ev.active) {
        res.status(400).json({ error: 'Mavsumiy event hozir faol emas' });
        return;
      }
      const task = ev.tasks.find((t) => t.id === challengeId);
      if (!task) {
        res.status(404).json({ error: 'Event vazifasi topilmadi' });
        return;
      }
      const claimKey = `event:${ev.id}:${task.id}`;
      if (p.claimedRewards.includes(claimKey)) {
        res.status(409).json({ error: 'Mukofot allaqachon olingan' });
        return;
      }
      const prog = p.eventProgress[ev.id]?.[task.id] || 0;
      if (prog < task.target) {
        res.status(400).json({ error: 'Vazifa hali bajarilmagan' });
        return;
      }
      p.claimedRewards.push(claimKey);
      if (task.cosmeticRewardId && !p.ownedCosmetics.includes(task.cosmeticRewardId)) {
        p.ownedCosmetics.push(task.cosmeticRewardId);
      }
      const resXp = grantXp(p, task.xpReward, task.title.uz, 'event', task.coinReward);
      const ach = checkAchievements(p, cfg);
      scheduleSave();
      res.json({ ok: true, progression: p, xpGained: task.xpReward + ach.bonusXp, coinsGained: task.coinReward + resXp.levelCoins + ach.bonusCoins, unlockedAchievements: ach.unlockedIds, leveledUpTo: resXp.leveledUpTo });
      return;
    }

    res.status(400).json({ error: 'Noto‘g‘ri davr' });
  });

  app.get('/api/prog/leaderboard', (req, res) => {
    const category = String(req.query.category || 'xp') as LeaderboardCategory;
    const scope = String(req.query.scope || 'global') as LeaderboardScope;
    const viewerId = typeof req.query.viewerId === 'string' ? req.query.viewerId : '';
    const viewerProfile = viewerId ? db.profiles[viewerId] : undefined;
    const friendSet = new Set(viewerProfile ? [viewerProfile.playerId, ...(viewerProfile.friends || [])] : []);

    const rows: Omit<LeaderboardEntry, 'rank'>[] = [];
    for (const prof of Object.values(db.profiles)) {
      if (scope === 'friends' && viewerId && !friendSet.has(prof.playerId)) continue;
      const p = ensureProgression(prof);
      let score = p.totalXp;
      if (scope === 'weekly') score = p.weeklyXp || 0;
      else if (scope === 'monthly') score = p.monthlyXp || 0;
      else {
        switch (category) {
          case 'level':
            score = p.level;
            break;
          case 'xp':
            score = p.totalXp;
            break;
          case 'discoveries':
            score = p.stats.discoveriesFound;
            break;
          case 'quests':
            score = p.stats.questsCompleted;
            break;
          case 'achievements':
            score = Object.keys(p.achievements).length;
            break;
          case 'playtime':
            score = Math.floor(p.stats.playtimeSec / 60);
            break;
        }
      }
      rows.push({
        playerId: prof.playerId,
        username: prof.username,
        avatarColor: prof.avatarColor,
        level: p.level,
        score,
        frame: p.equipped.frame,
        badge: p.equipped.badge,
      });
    }

    rows.sort((a, b) => b.score - a.score || b.level - a.level);
    const ranked: LeaderboardEntry[] = rows.slice(0, 50).map((r, i) => ({ ...r, rank: i + 1 }));
    const myRank = viewerId ? rows.findIndex((r) => r.playerId === viewerId) + 1 : 0;

    res.json({
      category,
      scope,
      entries: ranked,
      myRank: myRank || null,
      totalPlayers: rows.length,
    });
  });

  app.get('/api/prog/profile/:playerId', (req, res) => {
    const targetId = String(req.params.playerId || '').slice(0, 64);
    const prof = db.profiles[targetId];
    if (!prof) {
      res.status(404).json({ error: 'O‘yinchi topilmadi' });
      return;
    }
    const p = ensureProgression(prof);
    const view: PublicProfileView = {
      playerId: prof.playerId,
      username: prof.username,
      avatarColor: prof.avatarColor,
      level: p.level,
      currentXp: p.currentXp,
      totalXp: p.totalXp,
      coins: p.privacy.showCoins ? p.coins : undefined,
      joinedAt: p.joinedAt,
      favoriteAchievementId: p.favoriteAchievementId,
      equipped: p.equipped,
      privacy: p.privacy,
      stats: p.privacy.showStats ? p.stats : undefined,
      achievements: p.privacy.showAchievements ? p.achievements : undefined,
      collectionCount: Object.keys(p.collection).length,
      playtimeSec: p.privacy.showPlaytime ? p.stats.playtimeSec : undefined,
    };
    res.json({ profile: view });
  });

  // Strict server-side admin configuration
  app.get('/api/prog/admin/config', requireAuth, (req, res) => {
    const pid = getPlayerId(req);
    const profile = db.profiles[pid];
    if (!profile) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    const p = ensureProgression(profile);
    if (!p.isAdmin) {
      res.status(403).json({ error: 'Admin huquqi talab qilinadi' });
      return;
    }
    res.json({ config: db.adminConfig, logs: (db.adminLogs || []).slice(0, 40) });
  });

  app.post('/api/prog/admin/config', requireAuth, (req, res) => {
    const pid = getPlayerId(req);
    const profile = db.profiles[pid];
    if (!profile) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    const p = ensureProgression(profile);
    if (!p.isAdmin) {
      res.status(403).json({ error: 'Admin huquqi talab qilinadi' });
      return;
    }
    const cfg = db.adminConfig!;
    const summaryParts: string[] = [];

    if (req.body?.xpRewards && typeof req.body.xpRewards === 'object') {
      for (const [k, v] of Object.entries(req.body.xpRewards)) {
        if (VALID_EVENTS.has(k as ProgressionEventType) && typeof v === 'number' && Number.isFinite(v)) {
          cfg.xpRewards[k as ProgressionEventType] = Math.max(0, Math.min(1000, Math.round(v)));
        }
      }
      summaryParts.push('XP rewards updated');
    }
    if (typeof req.body?.priceMultiplier === 'number' && Number.isFinite(req.body.priceMultiplier)) {
      cfg.priceMultiplier = Math.max(0.5, Math.min(3, req.body.priceMultiplier));
      summaryParts.push(`Price multiplier = ${cfg.priceMultiplier.toFixed(2)}`);
    }
    if (typeof req.body?.achievementBonusCoins === 'number' && Number.isFinite(req.body.achievementBonusCoins)) {
      cfg.achievementBonusCoins = Math.max(0, Math.min(500, Math.round(req.body.achievementBonusCoins)));
      summaryParts.push(`Achievement bonus coins = ${cfg.achievementBonusCoins}`);
    }
    if (typeof req.body?.activeEventId === 'string') {
      const exists = SEASONAL_EVENTS.some((e) => e.id === req.body.activeEventId);
      if (exists) {
        cfg.activeEventId = req.body.activeEventId;
        summaryParts.push(`Active event = ${cfg.activeEventId}`);
      }
    }
    if (req.body?.resetWeeklyLeaderboard) {
      for (const prof of Object.values(db.profiles)) {
        if (prof.progression) prof.progression.weeklyXp = 0;
      }
      cfg.leaderboardResetVersion += 1;
      summaryParts.push('Weekly leaderboard reset');
    }

    if (!db.adminLogs) db.adminLogs = [];
    db.adminLogs.unshift({
      id: `adm_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      adminId: pid,
      adminName: profile.username,
      summary: summaryParts.join(', ') || 'Config saved',
      createdAt: Date.now(),
    });
    if (db.adminLogs.length > 100) db.adminLogs.length = 100;

    scheduleSave();
    res.json({ ok: true, config: cfg, logs: db.adminLogs.slice(0, 40) });
  });
}
