import type {
  AchievementDef,
  ChallengeDef,
  CollectionItemDef,
  CosmeticItemDef,
  ProgressionEventType,
  ProgressionState,
  SeasonalEventDef,
} from './progressionTypes';

export const MAX_LEVEL = 30;

// Centralized XP curve: L1=0, L2=100, L3=250, L4=450, L5=700, scaling smoothly
export const LEVEL_THRESHOLDS: number[] = (() => {
  const arr = [0];
  let total = 0;
  for (let lvl = 2; lvl <= MAX_LEVEL; lvl++) {
    const step = 100 + (lvl - 2) * 50 + Math.max(0, lvl - 6) * 25;
    total += step;
    arr.push(total);
  }
  return arr;
})();

export function getLevelForTotalXp(totalXp: number): {
  level: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  totalXpForCurrent: number;
} {
  let level = 1;
  for (let i = 0; i < LEVEL_THRESHOLDS.length; i++) {
    if (totalXp >= LEVEL_THRESHOLDS[i]) level = i + 1;
    else break;
  }
  const totalXpForCurrent = LEVEL_THRESHOLDS[level - 1] ?? 0;
  const totalXpForNext = LEVEL_THRESHOLDS[level] ?? totalXpForCurrent + 500;
  return {
    level,
    xpIntoLevel: Math.max(0, totalXp - totalXpForCurrent),
    xpForNextLevel: Math.max(1, totalXpForNext - totalXpForCurrent),
    totalXpForCurrent,
  };
}

export function getLevelRewardCoins(level: number): number {
  return 40 + level * 15;
}

export const DEFAULT_XP_REWARDS: Record<ProgressionEventType, number> = {
  region_discover: 50,
  quest_complete: 100,
  discovery_found: 25,
  puzzle_solved: 75,
  item_craft: 10,
  building_placed: 20,
  resource_collect: 5,
  coop_quest: 80,
  mp_session: 40,
  friend_added: 30,
  wildlife_found: 20,
  playtime_tick: 5,
};

// Daily XP caps per repeatable activity (prevents infinite grinding)
export const DAILY_XP_CAPS: Partial<Record<ProgressionEventType, number>> = {
  resource_collect: 150,
  item_craft: 150,
  building_placed: 200,
  playtime_tick: 120,
  mp_session: 120,
};

export const RARITY_COLORS = {
  common: '#94a3b8',
  uncommon: '#34d399',
  rare: '#38bdf8',
  epic: '#c084fc',
  legendary: '#f4b942',
} as const;

export const RARITY_LABELS = {
  common: { uz: 'Oddiy', en: 'Common' },
  uncommon: { uz: 'Noodatiy', en: 'Uncommon' },
  rare: { uz: 'Noyob', en: 'Rare' },
  epic: { uz: 'Epik', en: 'Epic' },
  legendary: { uz: 'Afsonaviy', en: 'Legendary' },
} as const;

export const ACHIEVEMENTS: AchievementDef[] = [
  // Explorer
  {
    id: 'exp_first_discovery',
    category: 'explorer',
    rarity: 'common',
    icon: 'Compass',
    name: { uz: 'Birinchi kashfiyot', en: 'First Discovery' },
    description: { uz: 'Orolning birinchi yashirin obyektini toping.', en: 'Find your first island discovery.' },
    statKey: 'discoveriesFound',
    target: 1,
    xpReward: 50,
    coinReward: 30,
  },
  {
    id: 'exp_island_explorer',
    category: 'explorer',
    rarity: 'uncommon',
    icon: 'Map',
    name: { uz: 'Orol kashfiyotchisi', en: 'Island Explorer' },
    description: { uz: '3 ta turli hududni kashf qiling.', en: 'Explore 3 different island regions.' },
    statKey: 'regionsExplored',
    target: 3,
    xpReward: 100,
    coinReward: 60,
  },
  {
    id: 'exp_deep_jungle',
    category: 'explorer',
    rarity: 'rare',
    icon: 'Trees',
    name: { uz: 'Chuqur jungli', en: 'Deep Jungle' },
    description: { uz: '5 ta hududni kashf qilib chiqing.', en: 'Explore 5 island regions.' },
    statKey: 'regionsExplored',
    target: 5,
    xpReward: 150,
    coinReward: 90,
  },
  {
    id: 'exp_mountain_climber',
    category: 'explorer',
    rarity: 'epic',
    icon: 'Mountain',
    name: { uz: 'Tog‘ zabtkori', en: 'Mountain Climber' },
    description: { uz: 'Orolning barcha 6 hududiga qadam qo‘ying.', en: 'Discover all 6 island regions.' },
    statKey: 'regionsExplored',
    target: 6,
    xpReward: 200,
    coinReward: 140,
  },
  {
    id: 'exp_secret_finder',
    category: 'explorer',
    rarity: 'legendary',
    icon: 'Eye',
    name: { uz: 'Sirlar izlovchisi', en: 'Secret Finder' },
    description: { uz: '12 ta yashirin kashfiyotni toping.', en: 'Find 12 hidden island discoveries.' },
    statKey: 'discoveriesFound',
    target: 12,
    xpReward: 300,
    coinReward: 220,
  },

  // Survivor
  {
    id: 'surv_first_shelter',
    category: 'survivor',
    rarity: 'common',
    icon: 'Home',
    name: { uz: 'Birinchi boshpana', en: 'First Shelter' },
    description: { uz: 'Birinchi inshootni quring.', en: 'Build your first structure.' },
    statKey: 'buildingsCreated',
    target: 1,
    xpReward: 60,
    coinReward: 35,
  },
  {
    id: 'surv_prepared',
    category: 'survivor',
    rarity: 'uncommon',
    icon: 'Backpack',
    name: { uz: 'Tayyor omon qoluvchi', en: 'Prepared Survivor' },
    description: { uz: '25 ta resurs yig‘ing.', en: 'Collect 25 resources.' },
    statKey: 'resourcesCollected',
    target: 25,
    xpReward: 90,
    coinReward: 55,
  },
  {
    id: 'surv_master_builder',
    category: 'survivor',
    rarity: 'rare',
    icon: 'Hammer',
    name: { uz: 'Mohir quruvchi', en: 'Master Builder' },
    description: { uz: '10 ta inshoot va bezak quring.', en: 'Place 10 buildings or decorations.' },
    statKey: 'buildingsCreated',
    target: 10,
    xpReward: 160,
    coinReward: 110,
  },
  {
    id: 'surv_veteran',
    category: 'survivor',
    rarity: 'epic',
    icon: 'Shield',
    name: { uz: 'Orol faxriysi', en: 'Island Veteran' },
    description: { uz: 'Orolga 60 daqiqa vaqt ajrating.', en: 'Survive for 60 minutes of playtime.' },
    statKey: 'playtimeSec',
    target: 3600,
    xpReward: 250,
    coinReward: 180,
  },

  // Crafter
  {
    id: 'craft_first',
    category: 'crafter',
    rarity: 'common',
    icon: 'Wrench',
    name: { uz: 'Birinchi buyum', en: 'First Craft' },
    description: { uz: 'Birinchi buyumni yarating.', en: 'Craft your first item.' },
    statKey: 'itemsCrafted',
    target: 1,
    xpReward: 50,
    coinReward: 30,
  },
  {
    id: 'craft_skilled',
    category: 'crafter',
    rarity: 'uncommon',
    icon: 'Cog',
    name: { uz: 'Tajribali usta', en: 'Skilled Creator' },
    description: { uz: '10 ta buyum yarating.', en: 'Craft 10 items.' },
    statKey: 'itemsCrafted',
    target: 10,
    xpReward: 120,
    coinReward: 75,
  },
  {
    id: 'craft_expert',
    category: 'crafter',
    rarity: 'rare',
    icon: 'Sparkles',
    name: { uz: 'Ustaxona eksperti', en: 'Crafting Expert' },
    description: { uz: '30 ta buyum yarating.', en: 'Craft 30 items.' },
    statKey: 'itemsCrafted',
    target: 30,
    xpReward: 200,
    coinReward: 150,
  },

  // Adventurer
  {
    id: 'adv_first_quest',
    category: 'adventurer',
    rarity: 'common',
    icon: 'ScrollText',
    name: { uz: 'Birinchi topshiriq', en: 'First Quest' },
    description: { uz: 'Birinchi topshiriqni yakunlang.', en: 'Complete your first quest.' },
    statKey: 'questsCompleted',
    target: 1,
    xpReward: 80,
    coinReward: 50,
  },
  {
    id: 'adv_mystery_solver',
    category: 'adventurer',
    rarity: 'rare',
    icon: 'KeyRound',
    name: { uz: 'Jumboq yechuvchi', en: 'Mystery Solver' },
    description: { uz: '2 ta qadimiy jumboqni yeching.', en: 'Solve 2 ancient puzzles.' },
    statKey: 'puzzlesSolved',
    target: 2,
    xpReward: 160,
    coinReward: 100,
  },
  {
    id: 'adv_lost_base',
    category: 'adventurer',
    rarity: 'epic',
    icon: 'Radar',
    name: { uz: 'Yo‘qolgan baza', en: 'Lost Base Explorer' },
    description: { uz: '5 ta topshiriqni yakunlang.', en: 'Complete 5 island quests.' },
    statKey: 'questsCompleted',
    target: 5,
    xpReward: 220,
    coinReward: 160,
  },
  {
    id: 'adv_ancient_secrets',
    category: 'adventurer',
    rarity: 'legendary',
    icon: 'Crown',
    name: { uz: 'Qadimiy sirlar', en: 'Ancient Secrets' },
    description: { uz: 'Barcha 4 ta jumboqni yeching.', en: 'Solve all 4 island puzzles.' },
    statKey: 'puzzlesSolved',
    target: 4,
    xpReward: 320,
    coinReward: 260,
  },

  // Social
  {
    id: 'soc_first_friend',
    category: 'social',
    rarity: 'common',
    icon: 'UserPlus',
    name: { uz: 'Birinchi do‘st', en: 'First Friend' },
    description: { uz: 'Multiplayerda do‘st qo‘shing.', en: 'Add your first friend.' },
    statKey: 'friendsCount',
    target: 1,
    xpReward: 80,
    coinReward: 50,
  },
  {
    id: 'soc_team_player',
    category: 'social',
    rarity: 'uncommon',
    icon: 'Users',
    name: { uz: 'Jamoa o‘yinchisi', en: 'Team Player' },
    description: { uz: 'Multiplayer sessiyasiga kiring.', en: 'Join a multiplayer world session.' },
    statKey: 'mpSessions',
    target: 1,
    xpReward: 90,
    coinReward: 60,
  },
  {
    id: 'soc_helpful_builder',
    category: 'social',
    rarity: 'rare',
    icon: 'Building2',
    name: { uz: 'Yordamchi quruvchi', en: 'Helpful Builder' },
    description: { uz: '3 ta multiplayer sessiyasida qatnashing.', en: 'Play 3 multiplayer sessions.' },
    statKey: 'mpSessions',
    target: 3,
    xpReward: 150,
    coinReward: 100,
  },
  {
    id: 'soc_adventure_together',
    category: 'social',
    rarity: 'epic',
    icon: 'Handshake',
    name: { uz: 'Birga sarguzasht', en: 'Adventure Together' },
    description: { uz: '2 ta hamkorlik topshirig‘ini bajaring.', en: 'Complete 2 co-op quests.' },
    statKey: 'coopQuestsCompleted',
    target: 2,
    xpReward: 220,
    coinReward: 160,
  },

  // Collector
  {
    id: 'col_first',
    category: 'collector',
    rarity: 'common',
    icon: 'Gem',
    name: { uz: 'Birinchi kolleksiya', en: 'First Collection' },
    description: { uz: 'Kolleksiya kitobiga birinchi buyumni qo‘shing.', en: 'Add your first item to the Collection Book.' },
    statKey: 'collectionCount',
    target: 1,
    xpReward: 60,
    coinReward: 40,
  },
  {
    id: 'col_rare',
    category: 'collector',
    rarity: 'rare',
    icon: 'Flower2',
    name: { uz: 'Noyob kashfiyot', en: 'Rare Discovery' },
    description: { uz: '3 ta yovvoyi tabiat turini uchrating.', en: 'Discover 3 wildlife species.' },
    statKey: 'wildlifeFound',
    target: 3,
    xpReward: 130,
    coinReward: 90,
  },
  {
    id: 'col_complete_journal',
    category: 'collector',
    rarity: 'legendary',
    icon: 'BookOpen',
    name: { uz: 'To‘liq jurnal', en: 'Complete Journal' },
    description: { uz: 'Kolleksiyaning 10 ta elementini yig‘ing.', en: 'Collect 10 items in the Collection Book.' },
    statKey: 'collectionCount',
    target: 10,
    xpReward: 350,
    coinReward: 300,
  },
];

export const COSMETIC_SHOP: CosmeticItemDef[] = [
  // Character
  {
    id: 'cos_outfit_coral',
    category: 'character',
    name: { uz: 'Marjon tadqiqotchi', en: 'Coral Explorer' },
    description: { uz: 'Yorqin marjon rangli tropik ekspeditsiya libosi.', en: 'Vibrant coral expedition outfit.' },
    price: 120,
    rarity: 'uncommon',
    previewColor: '#e06c4d',
    secondaryColor: '#f4b942',
  },
  {
    id: 'cos_outfit_gold',
    category: 'character',
    name: { uz: 'Oltin kompas', en: 'Golden Compass' },
    description: { uz: 'Maxsus sayohatchi kiyimi va oltin bezaklar.', en: 'Special traveler outfit with gold trim.' },
    price: 260,
    rarity: 'rare',
    previewColor: '#f4b942',
    secondaryColor: '#13384d',
    minLevel: 3,
  },
  {
    id: 'cos_outfit_jade',
    category: 'character',
    name: { uz: 'Zumrad jungli', en: 'Jade Jungle' },
    description: { uz: 'Yashil o‘rmon uchun engil sayohat kiyimi.', en: 'Emerald green jungle attire.' },
    price: 180,
    rarity: 'rare',
    previewColor: '#2ea87e',
    secondaryColor: '#d9f99d',
  },
  {
    id: 'cos_pack_voyager',
    category: 'character',
    name: { uz: 'Qanotli ryukzak', en: 'Voyager Pack' },
    description: { uz: 'Yengil zamonaviy sayohatchi ryukzak ko‘rinishi.', en: 'Sleek cosmetic voyager backpack.' },
    price: 150,
    rarity: 'uncommon',
    previewColor: '#34b5c9',
    secondaryColor: '#0e2838',
  },
  // Emotes
  {
    id: 'cos_emote_celebrate',
    category: 'emotes',
    name: { uz: 'Bayram emotsiyasi', en: 'Celebrate Emote' },
    description: { uz: 'G‘alabani do‘stlar bilan nishonlash harakati.', en: 'Victory celebration emote.' },
    price: 90,
    rarity: 'common',
    previewColor: '#f4b942',
    effect: 'confetti',
  },
  {
    id: 'cos_emote_dance',
    category: 'emotes',
    name: { uz: 'Tropik raqs', en: 'Island Dance' },
    description: { uz: 'Orol bayramlari uchun quvnoq raqs.', en: 'Festive tropical dance emote.' },
    price: 140,
    rarity: 'uncommon',
    previewColor: '#e86f99',
  },
  {
    id: 'cos_emote_point',
    category: 'emotes',
    name: { uz: 'Yo‘nalish ishorasi', en: 'Compass Point' },
    description: { uz: 'Jamoaga yo‘lni ko‘rsatish uchun maxsus ishora.', en: 'Point toward landmarks.' },
    price: 75,
    rarity: 'common',
    previewColor: '#38bdf8',
  },
  // Building Decorations
  {
    id: 'cos_dec_lanterns',
    category: 'decorations',
    name: { uz: 'Oltin chiroqlar', en: 'Golden Lanterns' },
    description: { uz: 'Baza uchun iliq yorug‘lik beruvchi dekor chiroqlar.', en: 'Warm decorative camp lanterns.' },
    price: 160,
    rarity: 'uncommon',
    previewColor: '#fbbf24',
  },
  {
    id: 'cos_dec_banner',
    category: 'decorations',
    name: { uz: 'Orol bayrog‘i', en: 'Island Banner' },
    description: { uz: 'Kengash va lager uchun bezakli banner.', en: 'Decorative expedition banner.' },
    price: 130,
    rarity: 'common',
    previewColor: '#34b5c9',
  },
  {
    id: 'cos_dec_flowers',
    category: 'decorations',
    name: { uz: 'Tropik gul arkasi', en: 'Floral Arch' },
    description: { uz: 'Rang-barang orol gullari bezagi.', en: 'Colorful tropical flower decor.' },
    price: 200,
    rarity: 'rare',
    previewColor: '#f472b6',
    minLevel: 2,
  },
  // Profile Customization
  {
    id: 'cos_frame_ocean',
    category: 'profile',
    name: { uz: 'Okean ramkasi', en: 'Ocean Frame' },
    description: { uz: 'Profil avatari uchun moviy okean ramkasi.', en: 'Glowing turquoise avatar frame.' },
    price: 100,
    rarity: 'common',
    previewColor: '#34b5c9',
  },
  {
    id: 'cos_frame_gold',
    category: 'profile',
    name: { uz: 'Afsonaviy ramka', en: 'Legendary Frame' },
    description: { uz: 'Oltin naqshli yuqori darajali avatar ramkasi.', en: 'Ornate gold avatar frame.' },
    price: 320,
    rarity: 'legendary',
    previewColor: '#f4b942',
    minLevel: 5,
  },
  {
    id: 'cos_theme_sunset',
    category: 'profile',
    name: { uz: 'Shafaq foni', en: 'Sunset Theme' },
    description: { uz: 'Profil uchun iliq tropik shafaq mavzusi.', en: 'Warm sunset profile theme.' },
    price: 140,
    rarity: 'uncommon',
    previewColor: '#fb7185',
    secondaryColor: '#f59e0b',
  },
  {
    id: 'cos_badge_pioneer',
    category: 'profile',
    name: { uz: 'Kashfiyotchi nishoni', en: 'Pioneer Badge' },
    description: { uz: 'Reyting va profilda ko‘rinadigan maxsus nishon.', en: 'Special badge shown in leaderboards.' },
    price: 210,
    rarity: 'epic',
    previewColor: '#c084fc',
    minLevel: 4,
  },
];

export const DAILY_CHALLENGES: ChallengeDef[] = [
  {
    id: 'daily_gather_10',
    period: 'daily',
    title: { uz: '10 ta resurs yig‘ish', en: 'Gather 10 resources' },
    description: { uz: 'Orol bo‘ylab yog‘och, tosh yoki mevalarni yig‘ing.', en: 'Collect wood, stone, or fruits.' },
    statKey: 'resourcesCollected',
    target: 10,
    xpReward: 60,
    coinReward: 40,
  },
  {
    id: 'daily_craft_1',
    period: 'daily',
    title: { uz: '1 ta buyum yaratish', en: 'Craft 1 item' },
    description: { uz: 'Crafting menyusi orqali kamida 1 ta buyum tayyorlang.', en: 'Craft at least 1 item.' },
    statKey: 'itemsCrafted',
    target: 1,
    xpReward: 45,
    coinReward: 30,
  },
  {
    id: 'daily_discover_1',
    period: 'daily',
    title: { uz: '1 ta kashfiyot topish', en: 'Find 1 discovery' },
    description: { uz: 'Yangi sirli belgi, hujjat yoki yovvoyi turni toping.', en: 'Find a discovery object.' },
    statKey: 'discoveriesFound',
    target: 1,
    xpReward: 70,
    coinReward: 45,
  },
  {
    id: 'daily_build_1',
    period: 'daily',
    title: { uz: '1 ta qurilish qilish', en: 'Place 1 structure' },
    description: { uz: 'Bazangizni yangi obyekt bilan boyiting.', en: 'Build or decorate your camp.' },
    statKey: 'buildingsCreated',
    target: 1,
    xpReward: 50,
    coinReward: 35,
  },
];

export const WEEKLY_CHALLENGES: ChallengeDef[] = [
  {
    id: 'weekly_quests_5',
    period: 'weekly',
    title: { uz: '5 ta topshiriq bajarish', en: 'Complete 5 quests' },
    description: { uz: 'Hafta davomida 5 ta asosiy yoki qo‘shimcha topshiriqni tugating.', en: 'Finish 5 quests this week.' },
    statKey: 'questsCompleted',
    target: 5,
    xpReward: 250,
    coinReward: 160,
  },
  {
    id: 'weekly_regions_3',
    period: 'weekly',
    title: { uz: '3 ta hududni o‘rganish', en: 'Explore 3 regions' },
    description: { uz: 'Orolning 3 xil hududiga tashrif buyuring.', en: 'Visit 3 different regions.' },
    statKey: 'regionsExplored',
    target: 3,
    xpReward: 200,
    coinReward: 130,
  },
  {
    id: 'weekly_craft_10',
    period: 'weekly',
    title: { uz: '10 ta buyum yaratish', en: 'Craft 10 items' },
    description: { uz: 'Ustaxonada 10 ta foydali buyum tayyorlang.', en: 'Craft 10 items.' },
    statKey: 'itemsCrafted',
    target: 10,
    xpReward: 180,
    coinReward: 120,
  },
  {
    id: 'weekly_coop_1',
    period: 'weekly',
    title: { uz: 'Hamkorlik topshirig‘i', en: 'Co-op teamwork' },
    description: { uz: 'Do‘stlar bilan birgalikda 1 ta hamkorlik topshirig‘ini yakunlang.', en: 'Complete 1 co-op quest.' },
    statKey: 'coopQuestsCompleted',
    target: 1,
    xpReward: 220,
    coinReward: 150,
  },
];

export const COLLECTION_ITEMS: CollectionItemDef[] = [
  {
    id: 'col_ancient_compass',
    category: 'artifacts',
    name: { uz: 'Qadimiy kompas', en: 'Ancient Compass' },
    description: { uz: 'Birinchi tadqiqotchilardan qolgan mis kompas.', en: 'Brass compass from the first explorers.' },
    region: 'sunny_beach',
    color: '#f4b942',
    sourceDiscoveryId: 'd_beach_bottle',
  },
  {
    id: 'col_signal_key',
    category: 'artifacts',
    name: { uz: 'Signal kaliti', en: 'Signal Key' },
    description: { uz: 'Yo‘qolgan bazaning qadimiy kirish chipi.', en: 'Access chip for the Lost Base.' },
    region: 'green_forest',
    color: '#34b5c9',
    sourceDiscoveryId: 'd_forest_glyph',
  },
  {
    id: 'col_morpho',
    category: 'rare_plants',
    name: { uz: 'Moviy kapalak izi', en: 'Blue Morpho Specimen' },
    description: { uz: 'Faqat jungli chuqurligida uchraydigan noyob tur.', en: 'Rare jungle species observation.' },
    region: 'green_forest',
    color: '#38bdf8',
    sourceWildlifeId: 'rare_butterfly',
  },
  {
    id: 'col_rare_bird',
    category: 'rare_plants',
    name: { uz: 'Zumrad pat', en: 'Emerald Feather' },
    description: { uz: 'Noyob jungli qushining yaltiroq pati.', en: 'Iridescent feather of a rare jungle bird.' },
    region: 'green_forest',
    color: '#34d399',
    sourceWildlifeId: 'rare_bird',
  },
  {
    id: 'col_lake_memory',
    category: 'island_memories',
    name: { uz: 'Ko‘l xotirasi', en: 'Lake Memory' },
    description: { uz: 'Kristal ko‘l sohilida yozilgan qisqa xotira.', en: 'Memory etched by Crystal Lake.' },
    region: 'crystal_lake',
    color: '#7dd3fc',
    sourceDiscoveryId: 'd_lake_pillar',
  },
  {
    id: 'col_base_memory',
    category: 'island_memories',
    name: { uz: 'Tadqiqotchilar xotirasi', en: 'Researchers Memory' },
    description: { uz: 'Baza tashlab ketilishidan oldingi so‘nggi yozuv.', en: 'Final log before evacuation.' },
    region: 'lost_base',
    color: '#c084fc',
    sourceDiscoveryId: 'd_base_log',
  },
  {
    id: 'col_doc_mountain',
    category: 'hidden_documents',
    name: { uz: 'Tog‘ kundaligi', en: 'Mountain Journal' },
    description: { uz: 'Baland tog‘ cho‘qqisidagi sirli qaydlar.', en: 'Secret notes found on the ridge.' },
    region: 'mysterious_mountain',
    color: '#fb923c',
    sourceClueId: 'clue_mountain',
  },
  {
    id: 'col_doc_base1',
    category: 'hidden_documents',
    name: { uz: 'Laboratoriya protokoli', en: 'Lab Protocol' },
    description: { uz: 'ISLAND ZERO loyihasining maxfiy rejasi.', en: 'Classified Island Zero protocol.' },
    region: 'lost_base',
    color: '#e2e8f0',
    sourceClueId: 'clue_base_1',
  },
  {
    id: 'col_doc_base2',
    category: 'hidden_documents',
    name: { uz: 'Energiya chizmasi', en: 'Energy Blueprint' },
    description: { uz: 'Qadimiy mexanizmlarni ishga tushirish chizmasi.', en: 'Schematic of ancient relays.' },
    region: 'lost_base',
    color: '#facc15',
    sourceClueId: 'clue_base_2',
  },
  {
    id: 'col_special_crystal',
    category: 'special_discoveries',
    name: { uz: 'Orol kristalli', en: 'Heart Crystal' },
    description: { uz: 'Orol qa’ridan topilgan noyob yorqin kristall.', en: 'Radiant crystal from the island core.' },
    region: 'hidden_cave',
    color: '#a78bfa',
    sourceDiscoveryId: 'd_cave_crystal',
  },
];

export const SEASONAL_EVENTS: SeasonalEventDef[] = [
  {
    id: 'winter_island_2026',
    name: { uz: 'Qishki Orol Mavsumi', en: 'Winter Island Event' },
    description: {
      uz: 'Yangi yil va qishki mavsumiy topshiriqlarni bajarib, maxsus Island Coins va bezaklarni qo‘lga kiriting.',
      en: 'Complete winter seasonal tasks to earn bonus Island Coins and rewards.',
    },
    startIso: '2026-12-01T00:00:00.000Z',
    endIso: '2027-01-31T23:59:59.000Z',
    accentColor: '#38bdf8',
    tasks: [
      {
        id: 'ev_w_gather',
        title: { uz: '15 ta resurs yig‘ish', en: 'Collect 15 resources' },
        statKey: 'resourcesCollected',
        target: 15,
        xpReward: 120,
        coinReward: 90,
      },
      {
        id: 'ev_w_build',
        title: { uz: '3 ta inshoot qurish', en: 'Build 3 structures' },
        statKey: 'buildingsCreated',
        target: 3,
        xpReward: 150,
        coinReward: 110,
        cosmeticRewardId: 'cos_dec_lanterns',
      },
      {
        id: 'ev_w_explore',
        title: { uz: '2 ta kashfiyot topish', en: 'Find 2 discoveries' },
        statKey: 'discoveriesFound',
        target: 2,
        xpReward: 140,
        coinReward: 100,
      },
    ],
  },
  {
    id: 'summer_island_event',
    name: { uz: 'Yozgi Orol Festivali', en: 'Summer Island Event' },
    description: {
      uz: 'Quyoshli sohil festivali va tropik bezaklar.',
      en: 'Sunny beach festival and tropical cosmetics.',
    },
    startIso: '2026-06-01T00:00:00.000Z',
    endIso: '2026-08-31T23:59:59.000Z',
    accentColor: '#f4b942',
    tasks: [
      {
        id: 'ev_s_craft',
        title: { uz: '5 ta buyum yaratish', en: 'Craft 5 items' },
        statKey: 'itemsCrafted',
        target: 5,
        xpReward: 120,
        coinReward: 80,
      },
    ],
  },
  {
    id: 'rainy_season_event',
    name: { uz: 'Yomg‘irli Mavsum', en: 'Rainy Season Event' },
    description: {
      uz: 'Yomg‘irli kunlarda omon qolish va sarguzashtlar.',
      en: 'Thrive through the monsoon season.',
    },
    startIso: '2026-09-01T00:00:00.000Z',
    endIso: '2026-11-30T23:59:59.000Z',
    accentColor: '#34b5c9',
    tasks: [
      {
        id: 'ev_r_quest',
        title: { uz: '2 ta topshiriq bajarish', en: 'Complete 2 quests' },
        statKey: 'questsCompleted',
        target: 2,
        xpReward: 140,
        coinReward: 100,
      },
    ],
  },
  {
    id: 'anniversary_event',
    name: { uz: 'ISLAND ZERO Yubileyi', en: 'Anniversary Event' },
    description: {
      uz: 'Orol sarguzashtining yubiley sovg‘alari.',
      en: 'Celebrate the island anniversary with bonus coins.',
    },
    startIso: '2027-02-01T00:00:00.000Z',
    endIso: '2027-03-01T23:59:59.000Z',
    accentColor: '#c084fc',
    tasks: [
      {
        id: 'ev_a_region',
        title: { uz: '2 ta hududni kashf etish', en: 'Explore 2 regions' },
        statKey: 'regionsExplored',
        target: 2,
        xpReward: 160,
        coinReward: 120,
      },
    ],
  },
];

export function getServerDateKey(now = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10);
}

export function getServerMonthKey(now = Date.now()): string {
  return new Date(now).toISOString().slice(0, 7);
}

export function getServerWeekKey(now = Date.now()): string {
  const d = new Date(now);
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayNum = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((target.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${target.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function createDefaultProgressionState(now = Date.now()): ProgressionState {
  return {
    level: 1,
    currentXp: 0,
    totalXp: 0,
    coins: 100, // Starter welcome coins so player can try the shop immediately
    joinedAt: now,
    stats: {
      questsCompleted: 0,
      discoveriesFound: 0,
      regionsExplored: 1,
      itemsCrafted: 0,
      buildingsCreated: 0,
      resourcesCollected: 0,
      puzzlesSolved: 0,
      mpSessions: 0,
      friendsCount: 0,
      coopQuestsCompleted: 0,
      playtimeSec: 0,
      wildlifeFound: 0,
    },
    achievements: {},
    ownedCosmetics: [],
    equipped: {},
    favoriteAchievementId: null,
    privacy: {
      showStats: true,
      showAchievements: true,
      showPlaytime: true,
      showCoins: true,
    },
    collection: {},
    seenEventKeys: [],
    dailyKey: getServerDateKey(now),
    dailyXpEarned: {},
    dailyProgress: {},
    weeklyKey: getServerWeekKey(now),
    weeklyProgress: {},
    eventProgress: {},
    claimedRewards: [],
    rewardHistory: [
      {
        id: 'welcome_coins',
        kind: 'coin',
        title: 'ISLAND ZERO Xush kelibsiz bonusi',
        xp: 0,
        coins: 100,
        createdAt: now,
      },
    ],
    weeklyXp: 0,
    monthlyXp: 0,
    monthKey: getServerMonthKey(now),
  };
}
