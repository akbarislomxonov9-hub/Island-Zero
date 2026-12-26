import type {
  AdventureQuestState,
  CinematicId,
  DiscoveryCategory,
  Language,
  PuzzleId,
  QuestCategory,
  RecipeIngredient,
  RegionId,
} from '../types';

export interface DiscoveryDef {
  id: string;
  category: DiscoveryCategory;
  regionId: RegionId;
  x: number;
  z: number;
  meshKind: 'crate' | 'symbol' | 'boat' | 'camp' | 'diary' | 'map_frag' | 'stone' | 'orb' | 'chest' | 'temple' | 'tower' | 'terminal' | 'document';
  color: string;
  name: Record<Language, string>;
  description: Record<Language, string>;
  storyLink: Record<Language, string>;
  isSymbol?: boolean;
  isDocument?: boolean;
}

export interface AdventureQuestDef {
  id: string;
  category: QuestCategory;
  order: number;
  title: Record<Language, string>;
  description: Record<Language, string>;
  objective: Record<Language, string>;
  requirementsText?: Record<Language, string>;
  rewardText: Record<Language, string>;
  rewardItems: RecipeIngredient[];
  rewardRecipes?: string[];
  target: number;
  marker?: { x: number; z: number };
  prerequisiteId?: string;
}

export const STORY_LANDMARKS = {
  oldRadio: { x: -16, z: 22 },
  hiddenCave: { x: -34, z: -32 },
  ancientArchPuzzle: { x: -42, z: -12 },
  basePowerRelay: { x: 42.5, z: -38.5 },
  baseMainTerminal: { x: 45.8, z: -48.6 },
  baseSecretPedestal: { x: 51.0, z: -48.2 },
};

export const DISCOVERIES: DiscoveryDef[] = [
  // 1. Sunny Beach (3)
  {
    id: 'beach_crate',
    category: 'discoveries',
    regionId: 'sunny_beach',
    x: 11.5,
    z: 61.5,
    meshKind: 'crate',
    color: '#d99843',
    name: { uz: 'Qirg‘oqdagi eski quti', en: 'Weathered Beach Crate' },
    description: {
      uz: 'Tuzli suvdan chiriy boshlagan yog‘och quti. Ichida suv o‘tkazmaydigan daftar va “Z-04” belgisi bor.',
      en: 'A salt-worn wooden supply crate bearing the stamped code “Z-04” and a dry cloth strip.',
    },
    storyLink: {
      uz: 'Bu quti kema halokatidan emas, balki eski ekspeditsiyadan qolgan.',
      en: 'This crate came from an older expedition rather than a shipwreck.',
    },
  },
  {
    id: 'beach_symbol',
    category: 'symbols',
    regionId: 'sunny_beach',
    x: -11.5,
    z: 59.5,
    meshKind: 'symbol',
    color: '#f4b942',
    isSymbol: true,
    name: { uz: 'Qum ostidagi sirli belgi', en: 'Sunken Sun Rune' },
    description: {
      uz: 'Yarim ko‘milgan toshda Quyosh va to‘lqinlar tasviri o‘yilgan. Qadimiy tartibda bu BIRINCHI belgi.',
      en: 'A half-buried stone carved with the Sun over waves. The carved tally marks it as the FIRST symbol.',
    },
    storyLink: {
      uz: 'Qadimiy jumboq uchun 1-belgi: Quyosh (1).',
      en: 'Ancient Sequence Clue #1: Sun (1).',
    },
  },
  {
    id: 'beach_boat',
    category: 'memories',
    regionId: 'sunny_beach',
    x: -6.2,
    z: 64.8,
    meshKind: 'boat',
    color: '#e07a3b',
    name: { uz: 'Tashlab ketilgan qayiq', en: 'Abandoned Raft' },
    description: {
      uz: 'Bu qayiq sizni sohilga olib kelgan bo‘lishi mumkin. Bortida bitta eski kompas qoldig‘i bor.',
      en: 'This raft may have carried you ashore. A cracked brass compass rests on its wooden deck.',
    },
    storyLink: {
      uz: 'Xotira uyg‘onmoqda: siz bo‘ron paytida orolga yaqinlashgansiz.',
      en: 'A hazy memory surfaces: you drifted here during a fierce storm.',
    },
  },

  // 2. Green Forest (3)
  {
    id: 'forest_camp',
    category: 'discoveries',
    regionId: 'green_forest',
    x: -8.5,
    z: 20.5,
    meshKind: 'camp',
    color: '#f28c4b',
    name: { uz: 'Daraxtlar orasidagi eski lager', en: 'Abandoned Forest Camp' },
    description: {
      uz: 'So‘nib qolgan gulxan va yirtilgan chodir. Kimdir shoshilib shimolga — Qorong‘u Jungli tomon ketgan.',
      en: 'Cold ashes and a torn tarp. Whoever camped here hurried north toward the Dark Jungle.',
    },
    storyLink: {
      uz: 'Oldingi tadqiqotchi shimolga yo‘l olgan va ortidan iz qoldirgan.',
      en: 'The previous explorer fled north, leaving hasty trail marks.',
    },
  },
  {
    id: 'forest_diary',
    category: 'documents',
    regionId: 'green_forest',
    x: -20.5,
    z: 13.0,
    meshKind: 'diary',
    color: '#d9c48c',
    isDocument: true,
    name: { uz: 'Yashirin kundalik', en: 'Hidden Field Diary' },
    description: {
      uz: '“14-kun: O‘rmondagi radio hali ham shimoliy tog‘dan signal tutmoqda. Agar uni tuzatsam, baza manzili chiqadi.”',
      en: '“Day 14: The forest radio still catches a pulse from the peak. Repairing it should pinpoint the base.”',
    },
    storyLink: {
      uz: 'G‘alati signal topshirig‘iga kalit ma’lumot.',
      en: 'Directly points to the Strange Signal radio station.',
    },
  },
  {
    id: 'forest_map_frag',
    category: 'maps',
    regionId: 'green_forest',
    x: -2.0,
    z: 9.0,
    meshKind: 'map_frag',
    color: '#34b5c9',
    name: { uz: 'Noma’lum xarita parchasi', en: 'Torn Map Fragment' },
    description: {
      uz: 'Qo‘lda chizilgan orol sxemasi. Unda Billur Ko‘l va Qorong‘u Jungli ortidagi yashirin g‘or qizil xoch bilan belgilangan.',
      en: 'A hand-drawn chart marking a Hidden Cave nestled northwest of the Dark Jungle.',
    },
    storyLink: {
      uz: 'Yashirin g‘or koordinatalari xaritada belgilandi.',
      en: 'Marks the approximate Hidden Cave sector on your map.',
    },
  },

  // 3. Crystal Lake (3)
  {
    id: 'lake_stones',
    category: 'symbols',
    regionId: 'crystal_lake',
    x: 24.5,
    z: 2.0,
    meshKind: 'symbol',
    color: '#38bdf8',
    isSymbol: true,
    name: { uz: 'Suv yaqinidagi qadimiy toshlar', en: 'Ancient Lake Rune' },
    description: {
      uz: 'Billur ko‘l bo‘yidagi toshda To‘lqin belgisi bor. U qadimiy tartibning IKKINCHI ramzidir.',
      en: 'A water-smoothed stone etched with a flowing Wave glyph — the SECOND symbol in the ancient order.',
    },
    storyLink: {
      uz: 'Qadimiy jumboq uchun 2-belgi: To‘lqin (2).',
      en: 'Ancient Sequence Clue #2: Wave (2).',
    },
  },
  {
    id: 'lake_underwater',
    category: 'memories',
    regionId: 'crystal_lake',
    x: 38.5,
    z: 10.5,
    meshKind: 'orb',
    color: '#46e2f5',
    name: { uz: 'Suv ostidagi sirli obyekt', en: 'Submerged Relic' },
    description: {
      uz: 'Tiniq ko‘l tubidan moviy nur taratayotgan metall kapsula. Uning ustida “ISLAND ZERO — LAB 01” yozuvi bor.',
      en: 'A faint cyan beacon pod resting in the shallows, engraved with “ISLAND ZERO — LAB 01”.',
    },
    storyLink: {
      uz: 'Oroldagi texnologiya suv ostigacha yetib borgan.',
      en: 'Confirms research hardware was deployed deep across Crystal Lake.',
    },
  },
  {
    id: 'lake_chest',
    category: 'discoveries',
    regionId: 'crystal_lake',
    x: 49.5,
    z: 16.5,
    meshKind: 'chest',
    color: '#c98a3b',
    name: { uz: 'Yashirin ko‘l sandig‘i', en: 'Hidden Lake Chest' },
    description: {
      uz: 'Qirg‘oqdagi butalar orasiga berkitilgan sandiq. Unda tadqiqotchilarga tegishli qadimiy qaydlar bor.',
      en: 'A weathered chest tucked beside the lake shore containing old survey sketches.',
    },
    storyLink: {
      uz: 'Ekspeditsiya ko‘l suvini noyob energiya manbai sifatida o‘rgangan.',
      en: 'Reveals the expedition studied Crystal Lake water for energy anomalies.',
    },
  },

  // 4. Dark Jungle (3)
  {
    id: 'jungle_temple',
    category: 'story',
    regionId: 'dark_jungle',
    x: -44.0,
    z: -14.0,
    meshKind: 'temple',
    color: '#76d99a',
    name: { uz: 'Qadimiy ibodatxona', en: 'Ancient Temple Arch' },
    description: {
      uz: 'Yosin bosgan ulkan tosh darvoza. Uning ustunlarida orolning eng qadimgi aholisi haqida hikoya bitilgan.',
      en: 'A moss-covered stone archway recounting the island’s earliest guardians and their hidden sanctuary.',
    },
    storyLink: {
      uz: 'Ibodatxona ortidagi belgilar yashirin g‘or eshigiga ishora qiladi.',
      en: 'Its glyphs directly hint at the Hidden Cave lock sequence.',
    },
  },
  {
    id: 'jungle_symbols',
    category: 'symbols',
    regionId: 'dark_jungle',
    x: -54.0,
    z: -18.5,
    meshKind: 'symbol',
    color: '#4ade80',
    isSymbol: true,
    name: { uz: 'G‘alati jungli belgilari', en: 'Forest Canopy Rune' },
    description: {
      uz: 'Zich daraxtlar orasidagi toshda Daraxt ildizi o‘yilgan. Qadimiy tartibda bu UCHINCHI belgi.',
      en: 'Deep inside the jungle stands a monolith carved with the Tree glyph — the THIRD symbol.',
    },
    storyLink: {
      uz: 'Qadimiy jumboq uchun 3-belgi: Daraxt (3). Oxirgisi — Cho‘qqi (4).',
      en: 'Ancient Sequence Clue #3: Tree (3). Followed by Peak (4).',
    },
  },
  {
    id: 'jungle_path',
    category: 'maps',
    regionId: 'dark_jungle',
    x: -41.5,
    z: -26.0,
    meshKind: 'map_frag',
    color: '#a3e635',
    name: { uz: 'Yashirin yo‘lak belgisi', en: 'Hidden Trail Marker' },
    description: {
      uz: 'Tosh yo‘lak shimoli-g‘arbdagi qoya ichiga — Yashirin G‘orga olib boradi.',
      en: 'A carved stone marker guiding travelers along a forgotten trail straight to the Hidden Cave.',
    },
    storyLink: {
      uz: 'Yashirin g‘or kirish qismiga eng qisqa yo‘lni ko‘rsatadi.',
      en: 'Reveals the direct path to the Hidden Cave entrance.',
    },
  },

  // 5. Mountain Peak (3)
  {
    id: 'peak_tower',
    category: 'discoveries',
    regionId: 'mountain_peak',
    x: -4.5,
    z: -45.5,
    meshKind: 'tower',
    color: '#f59e0b',
    name: { uz: 'Eski kuzatuv minorasi', en: 'Old Lookout Deck' },
    description: {
      uz: 'Baland cho‘qqidagi yog‘och kuzatuv maydonchasi. Bu yerdan butun Island Zero va sharqdagi baza ko‘rinib turadi.',
      en: 'A windswept wooden lookout overlooking the entire island and the rusty hangar of Lost Base.',
    },
    storyLink: {
      uz: 'Bazaning aniq yo‘nalishini balandlikdan ko‘rish mumkin.',
      en: 'Provides clear sightlines toward the Lost Base compound.',
    },
  },
  {
    id: 'peak_signal',
    category: 'documents',
    regionId: 'mountain_peak',
    x: 4.5,
    z: -50.0,
    meshKind: 'document',
    color: '#46c4f5',
    isDocument: true,
    name: { uz: 'Tog‘dagi sirli signal jurnali', en: 'Peak Signal Transcript' },
    description: {
      uz: '“Signal chastotasi: 4 — 2 — 5 — 3. Qachonki Lost Base quvvati tiklansa, ushbu kod asosiy terminalni ochadi.”',
      en: '“Carrier pattern logged: 4 – 2 – 5 – 3. Once Lost Base power returns, tune the main terminal to this code.”',
    },
    storyLink: {
      uz: 'Lost Base asosiy terminal kodi: 4–2–5–3.',
      en: 'Terminal restoration hint: 4 – 2 – 5 – 3.',
    },
  },
  {
    id: 'peak_panorama',
    category: 'memories',
    regionId: 'mountain_peak',
    x: -9.0,
    z: -52.0,
    meshKind: 'stone',
    color: '#cbd5e1',
    name: { uz: 'Orolning umumiy manzarasi', en: 'Island Panorama' },
    description: {
      uz: 'Quyosh nurlari ostida yashnab turgan orolni ko‘rishingiz bilan xotirangizga bir lahza qaytdi: siz bu yerga bejiz kelmagansiz.',
      en: 'Looking out across the sunlit canopy, a vivid memory returns: you came to Island Zero on purpose.',
    },
    storyLink: {
      uz: 'O‘tmishingiz va orol taqdiri bir-biriga bog‘langan.',
      en: 'Connects your forgotten past directly to Island Zero.',
    },
  },

  // 6. Lost Base (3)
  {
    id: 'base_lab',
    category: 'documents',
    regionId: 'lost_base',
    x: 43.8,
    z: -45.5,
    meshKind: 'document',
    color: '#34e8c9',
    isDocument: true,
    name: { uz: 'Tashlandiq laboratoriya hisoboti', en: 'Abandoned Lab Report' },
    description: {
      uz: '“ISLAND ZERO loyihasi orolning tabiiy energiyasini o‘rganish uchun qurilgan. Kutilmagan bo‘ron tizimni o‘chirib qo‘ydi.”',
      en: '“Project ISLAND ZERO studied the island’s harmonic energy. An unexpected storm forced an emergency shutdown.”',
    },
    storyLink: {
      uz: 'Bazaning nima sababdan tashlab ketilganini ochib beradi.',
      en: 'Explains why the facility was suddenly abandoned.',
    },
  },
  {
    id: 'base_terminal_doc',
    category: 'story',
    regionId: 'lost_base',
    x: 49.5,
    z: -41.2,
    meshKind: 'terminal',
    color: '#38bdf8',
    isDocument: true,
    name: { uz: 'Arxiv ma’lumoti', en: 'Server Archive Log' },
    description: {
      uz: '“Asosiy terminal faollashishi uchun avval tashqi elektr ta’minotini (Energiya jumboq) qayta ulang.”',
      en: '“Main terminal offline. Reconnect the exterior Power Relay before attempting data recovery.”',
    },
    storyLink: {
      uz: 'Elektr tizimini tiklash orqali final bosqichi ochiladi.',
      en: 'Guides you to the Lost Base Power Relay puzzle.',
    },
  },
  {
    id: 'base_secret_room',
    category: 'story',
    regionId: 'lost_base',
    x: 51.0,
    z: -47.0,
    meshKind: 'orb',
    color: '#f4b942',
    isDocument: true,
    name: { uz: 'Maxfiy tadqiqot xonasi', en: 'Secret Research Chamber' },
    description: {
      uz: 'Eng ichki xonada orolning yuragi — tiniq kristal kapsulasi va “Siz qaytdingiz” degan yozuv saqlangan.',
      en: 'Inside the sealed chamber floats a crystal core bearing a final message: “Welcome back, Explorer.”',
    },
    storyLink: {
      uz: 'Hikoyaning eng muhim sirlaridan biri ochildi.',
      en: 'Unlocks the culminating mystery of Island Zero.',
    },
  },
];

export const ADVENTURE_QUESTS: AdventureQuestDef[] = [
  // MAIN STORY QUESTS (5 sequential chapters)
  {
    id: 'mq1_first_steps',
    category: 'main',
    order: 1,
    title: { uz: 'Birinchi qadamlar', en: 'First Steps' },
    description: {
      uz: 'Noma’lum sohilda uyg‘ondingiz. Atrofni o‘rganing, birinchi resurslarni yig‘ing va vaqtinchalik boshpana quring.',
      en: 'You woke on a strange shore. Explore the beach, gather starter supplies, and build a shelter.',
    },
    objective: { uz: 'Resurs yig‘ing va boshpana/gulxan quring', en: 'Gather supplies & build a shelter' },
    requirementsText: { uz: 'Yog‘och, tola, barglar', en: 'Wood, fiber, leaves' },
    rewardText: { uz: 'Yangi crafting retseptlari + 4 Yog‘och', en: 'Bonus crafting kit + 4 Wood' },
    rewardItems: [{ itemId: 'wood', amount: 4 }, { itemId: 'apple', amount: 2 }],
    rewardRecipes: ['r_wooden_plank', 'r_workbench'],
    target: 2,
    marker: { x: 0, z: 54 },
  },
  {
    id: 'mq2_strange_signal',
    category: 'main',
    order: 2,
    title: { uz: 'G‘alati signal', en: 'Strange Signal' },
    description: {
      uz: 'Yashil O‘rmondan eski radio signali eshitilmoqda. Radioni toping va uni ishga tushiring.',
      en: 'A faint pulse echoes from Green Forest. Locate the old radio station and power it up.',
    },
    objective: { uz: 'O‘rmondagi eski radioni faollashtiring', en: 'Activate the old radio in Green Forest' },
    requirementsText: { uz: '2 Tosh yoki 1 Metall (ixtiyoriy)', en: 'Locate the radio station' },
    rewardText: { uz: 'Xaritada yangi hudud + 3 Tosh', en: 'Map reveals Lost Base + 3 Stone' },
    rewardItems: [{ itemId: 'stone', amount: 3 }, { itemId: 'fresh_water', amount: 2 }],
    target: 1,
    marker: { x: STORY_LANDMARKS.oldRadio.x, z: STORY_LANDMARKS.oldRadio.z },
    prerequisiteId: 'mq1_first_steps',
  },
  {
    id: 'mq3_forgotten_symbols',
    category: 'main',
    order: 3,
    title: { uz: 'Unutilgan belgilar', en: 'Forgotten Symbols' },
    description: {
      uz: 'Orol bo‘ylab sochilgan 3 ta qadimiy belgini toping va ularning ma’nosini jumboq orqali oching.',
      en: 'Find 3 ancient symbols across the island and solve their sequence puzzle.',
    },
    objective: { uz: 'Qadimiy belgilarni o‘rganing va tartibini toping', en: 'Find symbols & solve Ancient Symbol Puzzle' },
    rewardText: { uz: 'Yashirin g‘or siri + 2 Moviy kristal', en: 'Hidden Cave clue + 2 Crystal' },
    rewardItems: [{ itemId: 'crystal', amount: 2 }, { itemId: 'coconut', amount: 2 }],
    target: 3,
    marker: { x: 24.5, z: 2.0 },
    prerequisiteId: 'mq2_strange_signal',
  },
  {
    id: 'mq4_hidden_cave',
    category: 'main',
    order: 4,
    title: { uz: 'Yashirin g‘or', en: 'The Hidden Cave' },
    description: {
      uz: 'Qorong‘u Jungli shimolidagi yashirin g‘orni toping va qadimiy eshik jumboqini yeching.',
      en: 'Find the Hidden Cave north of Dark Jungle and unlock the Ancient Door puzzle.',
    },
    objective: { uz: 'Qadimiy g‘or eshigini oching', en: 'Unlock the Hidden Cave ancient door' },
    rewardText: { uz: 'Lost Base yo‘li + 2 Metall', en: 'Lost Base access + 2 Scrap Metal' },
    rewardItems: [{ itemId: 'scrap_metal', amount: 2 }, { itemId: 'signal_chip', amount: 1 }],
    target: 1,
    marker: { x: STORY_LANDMARKS.hiddenCave.x, z: STORY_LANDMARKS.hiddenCave.z },
    prerequisiteId: 'mq3_forgotten_symbols',
  },
  {
    id: 'mq5_lost_base',
    category: 'main',
    order: 5,
    title: { uz: 'Yo‘qolgan Baza', en: 'Lost Base' },
    description: {
      uz: 'Tashlandiq bazani toping, elektr tizimini ulang va asosiy terminalni faollashtiring.',
      en: 'Enter Lost Base, reconnect the power relay, and restore the main terminal.',
    },
    objective: { uz: 'Quvvatni tiklang va terminalni faollashtiring', en: 'Restore power & activate terminal' },
    rewardText: { uz: 'Hikoya yakuni + Maxsus kolleksiya', en: 'Story finale + Core Discovery' },
    rewardItems: [{ itemId: 'crystal', amount: 4 }, { itemId: 'research_note', amount: 2 }],
    target: 2,
    marker: { x: STORY_LANDMARKS.basePowerRelay.x, z: STORY_LANDMARKS.basePowerRelay.z },
    prerequisiteId: 'mq4_hidden_cave',
  },

  // EXPLORATION QUESTS (3)
  {
    id: 'eq_lake_mystery',
    category: 'exploration',
    order: 1,
    title: { uz: 'Billur Ko‘l siri', en: 'Crystal Lake Mystery' },
    description: {
      uz: 'Billur Ko‘l atrofidagi barcha 3 ta sirli obyektni kashf eting.',
      en: 'Inspect all 3 hidden curiosities around Crystal Lake.',
    },
    objective: { uz: 'Ko‘ldagi kashfiyotlar (3 ta)', en: 'Crystal Lake discoveries (3)' },
    rewardText: { uz: '3 Toza suv + 2 Gul', en: '3 Fresh Water + 2 Flower' },
    rewardItems: [{ itemId: 'fresh_water', amount: 3 }, { itemId: 'flower', amount: 2 }],
    target: 3,
    marker: { x: 40, z: 4 },
  },
  {
    id: 'eq_mountain_view',
    category: 'exploration',
    order: 2,
    title: { uz: 'Cho‘qqi manzarasi', en: 'Peak Overlook' },
    description: {
      uz: 'Tog‘ cho‘qqisidagi minora, signal jurnali va manzarani tekshiring.',
      en: 'Visit the lookout tower, peak signal transcript, and island panorama.',
    },
    objective: { uz: 'Cho‘qqidagi kashfiyotlar (3 ta)', en: 'Mountain Peak discoveries (3)' },
    rewardText: { uz: '3 Moviy kristal', en: '3 Blue Crystal' },
    rewardItems: [{ itemId: 'crystal', amount: 3 }],
    target: 3,
    marker: { x: -2, z: -48 },
  },
  {
    id: 'eq_full_island',
    category: 'exploration',
    order: 3,
    title: { uz: 'Orol tadqiqotchisi', en: 'Island Explorer' },
    description: {
      uz: 'Orolning barcha 6 ta asosiy hududini oching.',
      en: 'Discover all 6 major regions across Island Zero.',
    },
    objective: { uz: 'Hududlarni ochish (6 ta)', en: 'Discover regions (6)' },
    rewardText: { uz: '10 Yog‘och + 5 Tosh', en: '10 Wood + 5 Stone' },
    rewardItems: [{ itemId: 'wood', amount: 10 }, { itemId: 'stone', amount: 5 }],
    target: 6,
  },

  // DISCOVERY QUESTS (2)
  {
    id: 'dq_symbols',
    category: 'discovery',
    order: 1,
    title: { uz: 'Qadimiy belgilar', en: 'Ancient Runes' },
    description: {
      uz: 'Sohil, Ko‘l va Junglidagi barcha qadimiy belgilarni toping.',
      en: 'Locate all three ancient carved symbols around the island.',
    },
    objective: { uz: 'Belgilarni topish (3 ta)', en: 'Find symbols (3)' },
    rewardText: { uz: '2 Qo‘ziqorin + 2 Olma', en: '2 Mushroom + 2 Apple' },
    rewardItems: [{ itemId: 'mushroom', amount: 2 }, { itemId: 'apple', amount: 2 }],
    target: 3,
  },
  {
    id: 'dq_archives',
    category: 'discovery',
    order: 2,
    title: { uz: 'Yo‘qolgan hujjatlar', en: 'Lost Archives' },
    description: {
      uz: 'Orol bo‘ylab sochilgan 5 ta kundalik va hujjatni yig‘ing.',
      en: 'Recover 5 expedition diaries and documents across the island.',
    },
    objective: { uz: 'Hujjatlarni topish (5 ta)', en: 'Find documents (5)' },
    rewardText: { uz: '3 Metall bo‘lagi', en: '3 Scrap Metal' },
    rewardItems: [{ itemId: 'scrap_metal', amount: 3 }],
    target: 5,
  },
];

export const CINEMATICS: Record<
  CinematicId,
  { duration: number; title: Record<Language, string>; subtitle: Record<Language, string> }
> = {
  island_arrival: {
    duration: 5.5,
    title: { uz: 'ISLAND ZERO', en: 'ISLAND ZERO' },
    subtitle: {
      uz: 'Noma’lum sohil... Qanday kelib qolganingizni eslamaysiz. Ammo orol sizni kutmoqda.',
      en: 'An unknown shore... You cannot recall how you arrived, yet the island waits for you.',
    },
  },
  signal_found: {
    duration: 4.8,
    title: { uz: 'SIRLI SIGNAL', en: 'STRANGE SIGNAL' },
    subtitle: {
      uz: 'Eski radio jonlandi! Shimoli-sharqdan zaif koordinatalar eshitildi: YO‘QOLGAN BAZA.',
      en: 'The old radio hums alive! Weak coordinates pulse from the northeast: LOST BASE.',
    },
  },
  ancient_door_open: {
    duration: 5.0,
    title: { uz: 'QADIMIY ESHIK OCHILDI', en: 'ANCIENT DOOR OPENED' },
    subtitle: {
      uz: 'Og‘ir tosh eshik titrab ochildi. Ichkarida qadimiy energiya kristali porlamoqda.',
      en: 'Stone grinds against stone. Deep inside the Hidden Cave, an ancient core begins to glow.',
    },
  },
  lost_base_enter: {
    duration: 4.6,
    title: { uz: 'YO‘QOLGAN BAZA', en: 'LOST BASE' },
    subtitle: {
      uz: 'Tashlandiq laboratoriya... Hujjatlar va terminal hali ham bu yerda yashiringan.',
      en: 'An abandoned research facility... Old terminals and archives still rest inside.',
    },
  },
  terminal_activated: {
    duration: 5.6,
    title: { uz: 'OROL SIRI OCHILDI', en: 'TERMINAL ACTIVATED' },
    subtitle: {
      uz: 'Barcha tizimlar ishga tushdi! ISLAND ZERO sizning hikoyangiz — endi u sizniki.',
      en: 'All systems online! ISLAND ZERO remembers your story — the island is yours.',
    },
  },
};

export function createInitialAdventureQuests(): AdventureQuestState[] {
  return ADVENTURE_QUESTS.map((q) => ({
    id: q.id,
    status: q.order === 1 && q.category === 'main' ? 'active' : q.prerequisiteId ? 'locked' : 'available',
    progress: 0,
  }));
}

export function getDiscoveryById(id: string): DiscoveryDef | undefined {
  return DISCOVERIES.find((d) => d.id === id);
}

export function getAdventureQuestById(id: string): AdventureQuestDef | undefined {
  return ADVENTURE_QUESTS.find((q) => q.id === id);
}

export const PUZZLE_TITLES: Record<PuzzleId, Record<Language, string>> = {
  symbol_puzzle: { uz: 'Qadimiy belgilar jumboqi', en: 'Ancient Symbol Puzzle' },
  energy_puzzle: { uz: 'Energiya ulash jumboqi', en: 'Energy Relay Puzzle' },
  ancient_door_puzzle: { uz: 'Qadimiy eshik jumboqi', en: 'Ancient Door Puzzle' },
  terminal_puzzle: { uz: 'Asosiy terminal jumboqi', en: 'Lost Terminal Puzzle' },
};
