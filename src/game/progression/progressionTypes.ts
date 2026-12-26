export type AchievementCategory =
  | 'explorer'
  | 'survivor'
  | 'crafter'
  | 'adventurer'
  | 'social'
  | 'collector';

export type AchievementRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type CosmeticCategory = 'character' | 'emotes' | 'decorations' | 'profile';

export type CollectionCategory =
  | 'artifacts'
  | 'rare_plants'
  | 'island_memories'
  | 'hidden_documents'
  | 'special_discoveries';

export type ProgressionEventType =
  | 'region_discover'
  | 'quest_complete'
  | 'discovery_found'
  | 'puzzle_solved'
  | 'item_craft'
  | 'building_placed'
  | 'resource_collect'
  | 'coop_quest'
  | 'mp_session'
  | 'friend_added'
  | 'wildlife_found'
  | 'playtime_tick';

export type LeaderboardCategory =
  | 'level'
  | 'xp'
  | 'discoveries'
  | 'quests'
  | 'achievements'
  | 'playtime';

export type LeaderboardScope = 'global' | 'friends' | 'weekly' | 'monthly';

export type StatKey =
  | 'questsCompleted'
  | 'discoveriesFound'
  | 'regionsExplored'
  | 'itemsCrafted'
  | 'buildingsCreated'
  | 'resourcesCollected'
  | 'puzzlesSolved'
  | 'mpSessions'
  | 'friendsCount'
  | 'coopQuestsCompleted'
  | 'playtimeSec'
  | 'wildlifeFound';

export interface AchievementDef {
  id: string;
  category: AchievementCategory;
  rarity: AchievementRarity;
  icon: string;
  name: { uz: string; en: string };
  description: { uz: string; en: string };
  statKey: StatKey | 'collectionCount' | 'achievementsCount';
  target: number;
  xpReward: number;
  coinReward: number;
}

export interface CosmeticItemDef {
  id: string;
  category: CosmeticCategory;
  name: { uz: string; en: string };
  description: { uz: string; en: string };
  price: number;
  rarity: AchievementRarity;
  previewColor: string;
  secondaryColor?: string;
  minLevel?: number;
  effect?: string;
}

export interface ChallengeDef {
  id: string;
  period: 'daily' | 'weekly';
  title: { uz: string; en: string };
  description: { uz: string; en: string };
  statKey: StatKey;
  target: number;
  xpReward: number;
  coinReward: number;
}

export interface CollectionItemDef {
  id: string;
  category: CollectionCategory;
  name: { uz: string; en: string };
  description: { uz: string; en: string };
  region: string;
  color: string;
  sourceDiscoveryId?: string;
  sourceWildlifeId?: string;
  sourceClueId?: string;
}

export interface SeasonalEventDef {
  id: string;
  name: { uz: string; en: string };
  description: { uz: string; en: string };
  startIso: string;
  endIso: string;
  accentColor: string;
  tasks: {
    id: string;
    title: { uz: string; en: string };
    statKey: StatKey;
    target: number;
    xpReward: number;
    coinReward: number;
    cosmeticRewardId?: string;
  }[];
}

export interface RewardHistoryEntry {
  id: string;
  kind: 'xp' | 'coin' | 'achievement' | 'level' | 'daily' | 'weekly' | 'event' | 'shop';
  title: string;
  xp: number;
  coins: number;
  createdAt: number;
}

export interface PlayerStatsCounters {
  questsCompleted: number;
  discoveriesFound: number;
  regionsExplored: number;
  itemsCrafted: number;
  buildingsCreated: number;
  resourcesCollected: number;
  puzzlesSolved: number;
  mpSessions: number;
  friendsCount: number;
  coopQuestsCompleted: number;
  playtimeSec: number;
  wildlifeFound: number;
}

export interface UnlockedAchievement {
  id: string;
  unlockedAt: number;
}

export interface EquippedCosmetics {
  character?: string;
  frame?: string;
  theme?: string;
  badge?: string;
  decoration?: string;
  emote?: string;
}

export interface PrivacySettings {
  showStats: boolean;
  showAchievements: boolean;
  showPlaytime: boolean;
  showCoins: boolean;
}

export interface ProgressionState {
  level: number;
  currentXp: number;
  totalXp: number;
  coins: number;
  joinedAt: number;
  stats: PlayerStatsCounters;
  achievements: Record<string, UnlockedAchievement>;
  ownedCosmetics: string[];
  equipped: EquippedCosmetics;
  favoriteAchievementId: string | null;
  privacy: PrivacySettings;
  collection: Record<string, { foundAt: number }>;
  seenEventKeys: string[]; // idempotency keys for XP events
  dailyKey: string;
  dailyXpEarned: Record<string, number>;
  dailyProgress: Record<string, number>;
  weeklyKey: string;
  weeklyProgress: Record<string, number>;
  eventProgress: Record<string, Record<string, number>>;
  claimedRewards: string[];
  rewardHistory: RewardHistoryEntry[];
  weeklyXp: number;
  monthlyXp: number;
  monthKey: string;
  isAdmin?: boolean;
}

export interface LeaderboardEntry {
  rank: number;
  playerId: string;
  username: string;
  avatarColor: string;
  level: number;
  score: number;
  frame?: string;
  badge?: string;
}

export interface PublicProfileView {
  playerId: string;
  username: string;
  avatarColor: string;
  level: number;
  currentXp: number;
  totalXp: number;
  coins?: number;
  joinedAt: number;
  favoriteAchievementId: string | null;
  equipped: EquippedCosmetics;
  privacy: PrivacySettings;
  stats?: PlayerStatsCounters;
  achievements?: Record<string, UnlockedAchievement>;
  collectionCount: number;
  playtimeSec?: number;
}

export interface AdminConfig {
  xpRewards: Record<ProgressionEventType, number>;
  achievementBonusCoins: number;
  activeEventId: string;
  eventOverrides: Record<string, { startIso: string; endIso: string }>;
  priceMultiplier: number;
  leaderboardResetVersion: number;
}

export interface AdminLogEntry {
  id: string;
  adminId: string;
  adminName: string;
  summary: string;
  createdAt: number;
}
