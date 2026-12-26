import type {
  BuildingCategory,
  BuildingSpec,
  BuildingType,
  ItemId,
  Language,
  RecipeIngredient,
} from '../types';

export interface BuildingCategoryDef {
  id: BuildingCategory;
  name: Record<Language, string>;
  color: string;
}

export const BUILDING_CATEGORIES: BuildingCategoryDef[] = [
  { id: 'homes', name: { uz: 'Uylar', en: 'Homes' }, color: '#e08b4c' },
  { id: 'floors', name: { uz: 'Pollar', en: 'Floors' }, color: '#b57b45' },
  { id: 'walls', name: { uz: 'Devorlar', en: 'Walls' }, color: '#9c6c46' },
  { id: 'roofs', name: { uz: 'Tomlar', en: 'Roofs' }, color: '#6ca149' },
  { id: 'doors_windows', name: { uz: 'Eshik va derazalar', en: 'Doors & Windows' }, color: '#8f582c' },
  { id: 'furniture', name: { uz: 'Mebel', en: 'Furniture' }, color: '#c48f5a' },
  { id: 'storage', name: { uz: 'Saqlash', en: 'Storage' }, color: '#7d5634' },
  { id: 'decorations', name: { uz: 'Bezaklar', en: 'Decorations' }, color: '#f278a8' },
  { id: 'utilities', name: { uz: 'Foydali', en: 'Utilities' }, color: '#38bdf8' },
];

export const WALL_COLOR_SWATCHES = [
  { id: 'natural', hex: '#9c683c', label: { uz: 'Tabiiy yog‘och', en: 'Natural wood' } },
  { id: 'honey', hex: '#c89254', label: { uz: 'Asal rang', en: 'Honey oak' } },
  { id: 'dark_bark', hex: '#5f3f29', label: { uz: 'To‘q yog‘och', en: 'Dark timber' } },
  { id: 'sandstone', hex: '#cbb692', label: { uz: 'Qumtosh', en: 'Sandstone' } },
  { id: 'slate', hex: '#7b8792', label: { uz: 'Tosh kulrang', en: 'Stone slate' } },
  { id: 'coastal', hex: '#6c9cb2', label: { uz: 'Sohil moviy', en: 'Coastal blue' } },
];

export const ROOF_COLOR_SWATCHES = [
  { id: 'tropical_leaf', hex: '#5e9643', label: { uz: 'Tropik barg', en: 'Tropical leaf' } },
  { id: 'bamboo', hex: '#b69c4a', label: { uz: 'Qamish sariq', en: 'Thatch gold' } },
  { id: 'terracotta', hex: '#b85b3f', label: { uz: 'Sopol qizil', en: 'Terracotta' } },
  { id: 'cedar', hex: '#7c4c2f', label: { uz: 'Kedr jigarrang', en: 'Cedar brown' } },
  { id: 'lagoon', hex: '#2e7d82', label: { uz: 'Laguna yashil', en: 'Lagoon teal' } },
];

export const WALL_STYLE_OPTIONS: { id: 'wood' | 'plank' | 'stone'; label: Record<Language, string> }[] = [
  { id: 'wood', label: { uz: 'G‘o‘la', en: 'Timber' } },
  { id: 'plank', label: { uz: 'Taxta', en: 'Planks' } },
  { id: 'stone', label: { uz: 'Tosh', en: 'Stone' } },
];

export const ROOF_STYLE_OPTIONS: { id: 'leaf' | 'wood' | 'terracotta'; label: Record<Language, string> }[] = [
  { id: 'leaf', label: { uz: 'Bargli', en: 'Leaf' } },
  { id: 'wood', label: { uz: 'Yog‘och', en: 'Wood' } },
  { id: 'terracotta', label: { uz: 'Cherepitsa', en: 'Tile' } },
];

export const BUILDING_CATALOG: Record<BuildingType, BuildingSpec> = {
  // 1. HOMES
  shelter: {
    type: 'shelter',
    category: 'homes',
    itemId: 'b_shelter',
    name: { uz: 'Ochiq boshpana', en: 'Open Shelter' },
    description: {
      uz: 'Tez quriladigan ochiq soyabon va dam olish joyi.',
      en: 'Quick open shelter for resting and sleeping.',
    },
    size: [3.6, 2.8, 3.6],
    cost: [
      { itemId: 'wood', amount: 15 },
      { itemId: 'fiber', amount: 8 },
      { itemId: 'leaves', amount: 10 },
    ],
    snapMode: 'grid',
    isSolid: false,
    accentColor: '#b8763e',
    interactive: 'sleep',
  },
  small_hut: {
    type: 'small_hut',
    category: 'homes',
    itemId: 'b_small_hut',
    name: { uz: 'Kichik yog‘och kulba', en: 'Small Wooden Hut' },
    description: {
      uz: 'Qulay eshikli va bargli tomli ixcham uy. Ichida uxlash mumkin.',
      en: 'Cozy timber cabin with leafy roof and sleeping mat.',
    },
    size: [4.4, 3.4, 4.4],
    cost: [
      { itemId: 'wood', amount: 25 },
      { itemId: 'fiber', amount: 12 },
      { itemId: 'leaves', amount: 15 },
    ],
    snapMode: 'grid',
    isSolid: false,
    accentColor: '#a86b3a',
    interactive: 'sleep',
  },
  medium_house: {
    type: 'medium_house',
    category: 'homes',
    itemId: 'b_medium_house',
    name: { uz: 'O‘rtacha yog‘och uy', en: 'Medium Wooden House' },
    description: {
      uz: 'Derazali, ayvonli va mustahkam tomli keng uy.',
      en: 'Spacious cabin with porch, windows, and pitched roof.',
    },
    size: [6.0, 4.0, 5.4],
    cost: [
      { itemId: 'wood', amount: 42 },
      { itemId: 'stone', amount: 12 },
      { itemId: 'fiber', amount: 18 },
      { itemId: 'leaves', amount: 20 },
    ],
    snapMode: 'grid',
    isSolid: false,
    requiresWorkbench: true,
    accentColor: '#9c6239',
    interactive: 'sleep',
  },
  large_house: {
    type: 'large_house',
    category: 'homes',
    itemId: 'b_large_house',
    name: { uz: 'Katta tropik uy', en: 'Large Tropical House' },
    description: {
      uz: 'Keng veranda va baland tomli hashamatli orol uyi.',
      en: 'Grand tropical villa with wide deck and twin gables.',
    },
    size: [7.8, 4.8, 6.8],
    cost: [
      { itemId: 'wood', amount: 65 },
      { itemId: 'stone', amount: 24 },
      { itemId: 'fiber', amount: 28 },
      { itemId: 'leaves', amount: 30 },
    ],
    snapMode: 'grid',
    isSolid: false,
    requiresWorkbench: true,
    accentColor: '#c98842',
    interactive: 'sleep',
  },

  // 2. FLOORS
  floor: {
    type: 'floor',
    category: 'floors',
    itemId: 'b_floor',
    name: { uz: 'Yog‘och pol', en: 'Wooden Floor' },
    description: {
      uz: 'Uy va ayvon uchun mustahkam taxta poydevor.',
      en: 'Sturdy timber foundation deck.',
    },
    size: [3.2, 0.24, 3.2],
    cost: [
      { itemId: 'wood', amount: 5 },
      { itemId: 'fiber', amount: 2 },
    ],
    snapMode: 'grid',
    isPlatform: true,
    platformHeight: 0.24,
    accentColor: '#b57b45',
  },
  stone_floor: {
    type: 'stone_floor',
    category: 'floors',
    itemId: 'b_stone_floor',
    name: { uz: 'Tosh pol', en: 'Stone Floor' },
    description: {
      uz: 'Og‘ir va uzoq xizmat qiluvchi tosh plita pol.',
      en: 'Durable stone slab foundation.',
    },
    size: [3.2, 0.28, 3.2],
    cost: [
      { itemId: 'stone', amount: 8 },
      { itemId: 'wood', amount: 2 },
    ],
    snapMode: 'grid',
    isPlatform: true,
    platformHeight: 0.28,
    accentColor: '#88929b',
  },
  elevated_platform: {
    type: 'elevated_platform',
    category: 'floors',
    itemId: 'b_elevated_platform',
    name: { uz: 'Baland yog‘och platforma', en: 'Elevated Platform' },
    description: {
      uz: 'Ustunli baland sahna — ustiga devor va mebel qo‘yish mumkin.',
      en: 'Stilted wooden deck for building above uneven ground.',
    },
    size: [3.6, 1.4, 3.6],
    cost: [
      { itemId: 'wood', amount: 12 },
      { itemId: 'fiber', amount: 4 },
    ],
    snapMode: 'grid',
    isPlatform: true,
    platformHeight: 1.4,
    accentColor: '#9c6638',
  },

  // 3. WALLS
  wall: {
    type: 'wall',
    category: 'walls',
    itemId: 'b_wall',
    name: { uz: 'Yog‘och devor', en: 'Wooden Wall' },
    description: {
      uz: 'Shamol va yomg‘irdan himoya qiluvchi devor.',
      en: 'Solid timber wall panel.',
    },
    size: [3.2, 2.5, 0.3],
    cost: [
      { itemId: 'wood', amount: 8 },
      { itemId: 'fiber', amount: 3 },
    ],
    snapMode: 'wall',
    allowOnPlatform: true,
    isSolid: true,
    accentColor: '#a36b3b',
  },
  window: {
    type: 'window',
    category: 'walls',
    itemId: 'b_window',
    name: { uz: 'Derazali devor', en: 'Window Wall' },
    description: {
      uz: 'Yorug‘lik va havo kirituvchi romli devor.',
      en: 'Timber wall with framed window opening.',
    },
    size: [3.2, 2.5, 0.32],
    cost: [
      { itemId: 'wood', amount: 7 },
      { itemId: 'fiber', amount: 3 },
    ],
    snapMode: 'wall',
    allowOnPlatform: true,
    isSolid: true,
    accentColor: '#9c7852',
  },
  stone_wall: {
    type: 'stone_wall',
    category: 'walls',
    itemId: 'b_stone_wall',
    name: { uz: 'Tosh devor', en: 'Stone Wall' },
    description: {
      uz: 'Pishiq va mustahkam himoya tosh devori.',
      en: 'Heavy masonry wall for lasting bases.',
    },
    size: [3.2, 2.5, 0.38],
    cost: [
      { itemId: 'stone', amount: 10 },
      { itemId: 'fiber', amount: 2 },
    ],
    snapMode: 'wall',
    allowOnPlatform: true,
    isSolid: true,
    accentColor: '#7c858e',
  },

  // 4. ROOFS
  roof: {
    type: 'roof',
    category: 'roofs',
    itemId: 'b_roof',
    name: { uz: 'Tropik barg tom', en: 'Tropical Leaf Roof' },
    description: {
      uz: 'Palma barglaridan yasalgan yengil soyabon tom.',
      en: 'Thatched tropical palm leaf roof.',
    },
    size: [3.5, 1.0, 3.5],
    cost: [
      { itemId: 'wood', amount: 4 },
      { itemId: 'leaves', amount: 8 },
    ],
    snapMode: 'roof',
    allowOnPlatform: true,
    accentColor: '#6ca149',
  },
  wooden_roof: {
    type: 'wooden_roof',
    category: 'roofs',
    itemId: 'b_wooden_roof',
    name: { uz: 'Yog‘och tom', en: 'Wooden Roof' },
    description: {
      uz: 'Tekis va mustahkam taxta tom.',
      en: 'Flat timber plank roof deck.',
    },
    size: [3.5, 0.35, 3.5],
    cost: [
      { itemId: 'wood', amount: 8 },
      { itemId: 'fiber', amount: 3 },
    ],
    snapMode: 'roof',
    allowOnPlatform: true,
    accentColor: '#9b6b3e',
  },
  sloped_roof: {
    type: 'sloped_roof',
    category: 'roofs',
    itemId: 'b_sloped_roof',
    name: { uz: 'Qiyalik tom', en: 'Sloped Roof' },
    description: {
      uz: 'Yomg‘ir suvini tushirib yuboruvchi qiyalik tom.',
      en: 'Angled gable roof panel.',
    },
    size: [3.6, 1.4, 3.6],
    cost: [
      { itemId: 'wood', amount: 7 },
      { itemId: 'leaves', amount: 6 },
    ],
    snapMode: 'roof',
    allowOnPlatform: true,
    accentColor: '#b85b3f',
  },

  // 5. DOORS & WINDOWS
  door: {
    type: 'door',
    category: 'doors_windows',
    itemId: 'b_door',
    name: { uz: 'Yog‘och eshik', en: 'Wooden Door' },
    description: {
      uz: 'E tugmasi bilan ochilib-yopiladigan ilmoqli eshik.',
      en: 'Hinged wooden doorway you can open and close.',
    },
    size: [3.2, 2.5, 0.35],
    cost: [
      { itemId: 'wood', amount: 10 },
      { itemId: 'fiber', amount: 2 },
    ],
    snapMode: 'wall',
    allowOnPlatform: true,
    isSolid: false,
    accentColor: '#8f582c',
    interactive: 'door_toggle',
  },
  double_door: {
    type: 'double_door',
    category: 'doors_windows',
    itemId: 'b_double_door',
    name: { uz: 'Qo‘sh eshik', en: 'Double Door' },
    description: {
      uz: 'Ikkala tomonlama ochiladigan keng kirish eshigi.',
      en: 'Wide double-leaf cabin entrance.',
    },
    size: [3.6, 2.6, 0.35],
    cost: [
      { itemId: 'wood', amount: 16 },
      { itemId: 'fiber', amount: 4 },
      { itemId: 'stone', amount: 2 },
    ],
    snapMode: 'wall',
    allowOnPlatform: true,
    isSolid: false,
    accentColor: '#7a4923',
    interactive: 'door_toggle',
  },

  // 6. FURNITURE
  table: {
    type: 'table',
    category: 'furniture',
    itemId: 'b_table',
    name: { uz: 'Yog‘och stol', en: 'Wooden Table' },
    description: {
      uz: 'Uy va lager uchun keng yog‘och stol.',
      en: 'Sturdy timber dining or work table.',
    },
    size: [1.8, 0.9, 1.1],
    cost: [
      { itemId: 'wood', amount: 7 },
      { itemId: 'stone', amount: 2 },
    ],
    snapMode: 'free',
    allowOnPlatform: true,
    isSolid: true,
    accentColor: '#9b6b3e',
  },
  chair: {
    type: 'chair',
    category: 'furniture',
    itemId: 'b_chair',
    name: { uz: 'Stul', en: 'Chair' },
    description: {
      uz: 'O‘tirib dam olish va chidamlilikni tiklash uchun.',
      en: 'Sit to rest and recover stamina.',
    },
    size: [0.85, 0.95, 0.85],
    cost: [
      { itemId: 'wood', amount: 4 },
      { itemId: 'fiber', amount: 2 },
    ],
    snapMode: 'free',
    allowOnPlatform: true,
    isSolid: false,
    accentColor: '#b07b4a',
    interactive: 'sit',
  },
  bed: {
    type: 'bed',
    category: 'furniture',
    itemId: 'b_bed',
    name: { uz: 'Karavot', en: 'Bed' },
    description: {
      uz: 'Yaxshi uxlab energiya va salomatlikni to‘liq tiklang.',
      en: 'Comfortable bed to sleep through the night.',
    },
    size: [1.4, 0.85, 2.2],
    cost: [
      { itemId: 'wood', amount: 12 },
      { itemId: 'fiber', amount: 8 },
      { itemId: 'leaves', amount: 6 },
    ],
    snapMode: 'free',
    allowOnPlatform: true,
    isSolid: true,
    accentColor: '#e07a3b',
    interactive: 'sleep',
  },
  shelf: {
    type: 'shelf',
    category: 'furniture',
    itemId: 'b_shelf',
    name: { uz: 'Javon', en: 'Shelf' },
    description: {
      uz: 'Buyumlar va bezaklar uchun baland yog‘och javon.',
      en: 'Tall wooden display and supply shelf.',
    },
    size: [1.8, 2.0, 0.55],
    cost: [
      { itemId: 'wood', amount: 10 },
      { itemId: 'fiber', amount: 3 },
    ],
    snapMode: 'free',
    allowOnPlatform: true,
    isSolid: true,
    accentColor: '#8c5d36',
  },

  // 7. STORAGE
  storage: {
    type: 'storage',
    category: 'storage',
    itemId: 'b_storage',
    name: { uz: 'Kichik saqlash qutisi', en: 'Small Storage Box' },
    description: {
      uz: '12 katakli alohida saqlash qutisi (saqlanib qoladi).',
      en: 'Persistent 12-slot supply box.',
    },
    size: [1.4, 0.9, 1.0],
    cost: [{ itemId: 'wood', amount: 12 }],
    snapMode: 'free',
    allowOnPlatform: true,
    isSolid: true,
    storageCapacity: 12,
    accentColor: '#7d5634',
    interactive: 'storage',
  },
  large_chest: {
    type: 'large_chest',
    category: 'storage',
    itemId: 'b_large_chest',
    name: { uz: 'Katta saqlash sandig‘i', en: 'Large Storage Chest' },
    description: {
      uz: '24 katakli keng va metall burchakli mustahkam sandiq.',
      en: 'Reinforced 24-slot expedition chest.',
    },
    size: [2.0, 1.1, 1.2],
    cost: [
      { itemId: 'wood', amount: 22 },
      { itemId: 'stone', amount: 6 },
      { itemId: 'fiber', amount: 8 },
    ],
    snapMode: 'free',
    allowOnPlatform: true,
    isSolid: true,
    requiresWorkbench: true,
    storageCapacity: 24,
    accentColor: '#5c3c22',
    interactive: 'storage',
  },

  // 8. DECORATIONS
  flower_pot: {
    type: 'flower_pot',
    category: 'decorations',
    itemId: 'b_flower_pot',
    name: { uz: 'Gul tuvagi', en: 'Flower Pot' },
    description: {
      uz: 'Hovli va xonani bezaydigan tropik gul tuvagi.',
      en: 'Clay planter with bright tropical blooms.',
    },
    size: [0.7, 0.9, 0.7],
    cost: [
      { itemId: 'stone', amount: 3 },
      { itemId: 'flower', amount: 2 },
    ],
    snapMode: 'free',
    allowOnPlatform: true,
    accentColor: '#f278a8',
  },
  lamp: {
    type: 'lamp',
    category: 'decorations',
    itemId: 'b_lamp',
    name: { uz: 'Lager chirog‘i', en: 'Camp Lamp' },
    description: {
      uz: 'Kechasi avtomatik yonadigan iliq yorug‘lik chirog‘i.',
      en: 'Warm lantern post that glows brightly at night.',
    },
    size: [0.6, 2.2, 0.6],
    cost: [
      { itemId: 'wood', amount: 5 },
      { itemId: 'crystal', amount: 1 },
      { itemId: 'fiber', amount: 2 },
    ],
    snapMode: 'free',
    allowOnPlatform: true,
    accentColor: '#facc15',
  },
  flag: {
    type: 'flag',
    category: 'decorations',
    itemId: 'b_flag',
    name: { uz: 'Orol bayrog‘i', en: 'Camp Flag' },
    description: {
      uz: 'Lageringizni uzoqdan ajratib turuvchi shamolda hilpiraydigan bayroq.',
      en: 'Tall banner marking your base camp.',
    },
    size: [0.5, 3.0, 0.5],
    cost: [
      { itemId: 'wood', amount: 4 },
      { itemId: 'fiber', amount: 4 },
    ],
    snapMode: 'free',
    allowOnPlatform: true,
    accentColor: '#e07a3b',
  },
  garden_bush: {
    type: 'garden_bush',
    category: 'decorations',
    itemId: 'b_garden_bush',
    name: { uz: 'Bog‘ bezagi', en: 'Garden Shrub' },
    description: {
      uz: 'Yo‘lak va hovli uchun gulli dekorativ buta.',
      en: 'Ornamental flowering hedge cluster.',
    },
    size: [1.4, 0.9, 1.4],
    cost: [
      { itemId: 'leaves', amount: 6 },
      { itemId: 'flower', amount: 2 },
    ],
    snapMode: 'free',
    allowOnPlatform: true,
    accentColor: '#4ea854',
  },
  torch: {
    type: 'torch',
    category: 'decorations',
    itemId: 'b_torch',
    name: { uz: 'Mash’ala', en: 'Camp Torch' },
    description: {
      uz: 'Yo‘l va lagerni yorituvchi bezakli mash’ala.',
      en: 'Standing torch for night paths.',
    },
    size: [0.5, 2.0, 0.5],
    cost: [
      { itemId: 'wood', amount: 3 },
      { itemId: 'fiber', amount: 2 },
      { itemId: 'flower', amount: 1 },
    ],
    snapMode: 'free',
    allowOnPlatform: true,
    accentColor: '#f5b841',
  },

  // 9. UTILITIES
  campfire: {
    type: 'campfire',
    category: 'utilities',
    itemId: 'b_campfire',
    name: { uz: 'Gulxan', en: 'Campfire' },
    description: {
      uz: 'Kechasi iliqlik, yorug‘lik va energiya beruvchi gulxan.',
      en: 'Warm fire providing light and gradual recovery.',
    },
    size: [1.5, 0.9, 1.5],
    cost: [
      { itemId: 'wood', amount: 5 },
      { itemId: 'stone', amount: 8 },
    ],
    snapMode: 'free',
    allowOnPlatform: false,
    accentColor: '#f28b30',
    interactive: 'warm',
  },
  workbench: {
    type: 'workbench',
    category: 'utilities',
    itemId: 'b_workbench',
    name: { uz: 'Hunarmandchilik dastgohi', en: 'Crafting Workbench' },
    description: {
      uz: 'Murakkab asboblar, uylar va katta sandiq yasash uchun zarur!',
      en: 'Required to craft advanced gear, houses, and large chests.',
    },
    size: [2.2, 1.2, 1.1],
    cost: [
      { itemId: 'wood', amount: 15 },
      { itemId: 'stone', amount: 5 },
    ],
    snapMode: 'free',
    allowOnPlatform: true,
    isSolid: true,
    accentColor: '#c2834e',
    interactive: 'workbench',
  },
  water_container: {
    type: 'water_container',
    category: 'utilities',
    itemId: 'b_water_container',
    name: { uz: 'Suv idishi (bochka)', en: 'Water Container' },
    description: {
      uz: 'Toza ichimlik suvi zaxirasi — chanqoqni bosish va suv olish.',
      en: 'Fresh water barrel for drinking and refilling.',
    },
    size: [1.1, 1.3, 1.1],
    cost: [
      { itemId: 'wood', amount: 10 },
      { itemId: 'fiber', amount: 6 },
      { itemId: 'leaves', amount: 4 },
    ],
    snapMode: 'free',
    allowOnPlatform: true,
    isSolid: true,
    accentColor: '#34b5c9',
    interactive: 'water_container',
  },
};

export const BUILDING_LIST: BuildingSpec[] = Object.values(BUILDING_CATALOG);

export function getBuildingsByCategory(category: BuildingCategory): BuildingSpec[] {
  return BUILDING_LIST.filter((b) => b.category === category);
}

export function canAffordBuilding(
  type: BuildingType,
  countFn: (itemId: ItemId) => number
): boolean {
  const spec = BUILDING_CATALOG[type];
  if (countFn(spec.itemId) > 0) return true;
  return spec.cost.every((c) => countFn(c.itemId) >= c.amount);
}

export function getMissingMaterials(
  type: BuildingType,
  countFn: (itemId: ItemId) => number
): (RecipeIngredient & { have: number; missing: number })[] {
  const spec = BUILDING_CATALOG[type];
  return spec.cost.map((c) => {
    const have = countFn(c.itemId);
    return {
      ...c,
      have,
      missing: Math.max(0, c.amount - have),
    };
  });
}
