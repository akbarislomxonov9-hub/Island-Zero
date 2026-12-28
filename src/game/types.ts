export type Language = 'uz' | 'en';

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export type GameMode = 'menu' | 'intro' | 'playing' | 'paused';

export type ActivePanel =
  | 'none'
  | 'inventory'
  | 'crafting'
  | 'map'
  | 'quests'
  | 'settings'
  | 'controls'
  | 'about'
  | 'saves'
  | 'character'
  | 'building'
  | 'storage'
  | 'customize'
  | 'journal'
  | 'puzzle'
  | 'multiplayer'
  | 'progression';

export type WeatherType = 'sunny' | 'cloudy' | 'rainy' | 'foggy' | 'post_rain';

export type DensityLevel = 'low' | 'medium' | 'high';

export type AnimalState =
  | 'idle'
  | 'walking'
  | 'running'
  | 'flying'
  | 'resting'
  | 'eating'
  | 'exploring'
  | 'avoiding'
  | 'returning';

export type WorldEventType =
  | 'bird_flock'
  | 'butterflies'
  | 'rainbow'
  | 'shooting_star'
  | 'turtle_group'
  | 'sunset_glow';

export type TimePhase = 'morning' | 'afternoon' | 'evening' | 'night';

export type RegionId =
  | 'sunny_beach'
  | 'green_forest'
  | 'crystal_lake'
  | 'dark_jungle'
  | 'mountain_peak'
  | 'lost_base';

export type ItemCategory = 'resources' | 'food' | 'materials' | 'tools' | 'special';

export type ItemId =
  | 'wood'
  | 'stone'
  | 'fiber'
  | 'leaves'
  | 'coconut'
  | 'apple'
  | 'fruit'
  | 'mushroom'
  | 'fresh_water'
  | 'flower'
  | 'crystal'
  | 'scrap_metal'
  | 'signal_chip'
  | 'research_note'
  | 'stone_axe'
  | 'water_flask'
  | 'rope'
  | 'wooden_plank'
  | 'b_floor'
  | 'b_wall'
  | 'b_roof'
  | 'b_door'
  | 'b_window'
  | 'b_shelter'
  | 'b_campfire'
  | 'b_storage'
  | 'b_chair'
  | 'b_torch'
  | 'b_table'
  | 'b_small_hut'
  | 'b_medium_house'
  | 'b_large_house'
  | 'b_stone_floor'
  | 'b_elevated_platform'
  | 'b_stone_wall'
  | 'b_wooden_roof'
  | 'b_sloped_roof'
  | 'b_double_door'
  | 'b_bed'
  | 'b_shelf'
  | 'b_large_chest'
  | 'b_workbench'
  | 'b_water_container'
  | 'b_flower_pot'
  | 'b_lamp'
  | 'b_flag'
  | 'b_garden_bush';

export type BuildingCategory =
  | 'homes'
  | 'floors'
  | 'walls'
  | 'roofs'
  | 'doors_windows'
  | 'furniture'
  | 'storage'
  | 'decorations'
  | 'utilities';

export type BuildingType =
  | 'small_hut'
  | 'medium_house'
  | 'large_house'
  | 'shelter'
  | 'floor'
  | 'stone_floor'
  | 'elevated_platform'
  | 'wall'
  | 'window'
  | 'stone_wall'
  | 'roof'
  | 'wooden_roof'
  | 'sloped_roof'
  | 'door'
  | 'double_door'
  | 'table'
  | 'chair'
  | 'bed'
  | 'shelf'
  | 'storage'
  | 'large_chest'
  | 'campfire'
  | 'workbench'
  | 'water_container'
  | 'flower_pot'
  | 'lamp'
  | 'flag'
  | 'garden_bush'
  | 'torch';

export type CharacterAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'land'
  | 'swim'
  | 'collect'
  | 'carry'
  | 'build'
  | 'eat'
  | 'drink'
  | 'sit'
  | 'sleep';

export type HairStyle = 'explorer' | 'curly' | 'ponytail' | 'short';
export type BackpackStyle = 'canvas' | 'compact' | 'expedition';

export interface CharacterCustomization {
  name: string;
  hairStyle: HairStyle;
  hairColor: string;
  outfitColor: string;
  backpackStyle: BackpackStyle;
  skinTone: string;
}

export interface PlayerStats {
  health: number;
  energy: number;
  hunger: number;
  thirst: number;
  stamina: number;
}

export interface InventorySlot {
  itemId: ItemId;
  quantity: number;
}

export interface ItemDef {
  id: ItemId;
  category: ItemCategory;
  maxStack: number;
  name: Record<Language, string>;
  description: Record<Language, string>;
  color: string;
  usable?: 'eat' | 'drink' | 'read' | 'build' | 'tool';
  restoreHunger?: number;
  restoreThirst?: number;
  restoreHealth?: number;
  restoreEnergy?: number;
  buildingType?: BuildingType;
}

export interface RecipeIngredient {
  itemId: ItemId;
  amount: number;
}

export interface CraftingRecipe {
  id: string;
  resultItemId: ItemId;
  resultQuantity: number;
  category: 'tools' | 'materials' | 'buildings' | 'furniture';
  ingredients: RecipeIngredient[];
  requiresWorkbench?: boolean;
  craftTimeSec?: number;
}

export type BuildingSnapMode = 'grid' | 'free' | 'wall' | 'roof';

export interface BuildingCustomization {
  wallColor?: string;
  roofColor?: string;
  wallStyle?: 'wood' | 'plank' | 'stone';
  roofStyle?: 'leaf' | 'wood' | 'terracotta';
}

export interface BuildingState {
  isOpen?: boolean;
  storageSlots?: (InventorySlot | null)[];
}

export interface BuildingSpec {
  type: BuildingType;
  category: BuildingCategory;
  itemId: ItemId;
  name: Record<Language, string>;
  description: Record<Language, string>;
  size: [number, number, number];
  cost: RecipeIngredient[];
  snapMode: BuildingSnapMode;
  allowOnPlatform?: boolean;
  isPlatform?: boolean;
  platformHeight?: number;
  isSolid?: boolean;
  requiresWorkbench?: boolean;
  storageCapacity?: number;
  accentColor: string;
  interactive?: 'sleep' | 'warm' | 'storage' | 'sit' | 'workbench' | 'door_toggle' | 'water_container';
}

export interface PlacedBuilding {
  id: string;
  type: BuildingType;
  x: number;
  y: number;
  z: number;
  rotationY: number;
  scale?: number;
  customization?: BuildingCustomization;
  state?: BuildingState;
}

export type ResourceKind =
  | 'wood'
  | 'stone'
  | 'fiber'
  | 'leaves'
  | 'coconut'
  | 'fruit'
  | 'mushroom'
  | 'fresh_water'
  | 'flower'
  | 'crystal'
  | 'scrap_metal'
  | 'signal_object'
  | 'clue_mountain'
  | 'clue_base_1'
  | 'clue_base_2'
  | 'door_lock';

export interface ResourceNodeData {
  id: string;
  kind: ResourceKind;
  itemId: ItemId;
  amount: number;
  x: number;
  y: number;
  z: number;
  region: RegionId;
  depleted: boolean;
  respawnAt?: number;
  maxRespawnSec?: number;
  promptLabel?: Record<Language, string>;
  scale?: number;
}

export type QuestId =
  | 'q1_wake_up'
  | 'q2_first_resources'
  | 'q3_find_water'
  | 'q4_first_shelter'
  | 'q5_explore_forest'
  | 'q6_mysterious_signal'
  | 'q7_lost_base'
  | 'q8_island_zero';

export interface QuestDef {
  id: QuestId;
  order: number;
  title: Record<Language, string>;
  description: Record<Language, string>;
  objective: Record<Language, string>;
  target: number;
  rewardText: Record<Language, string>;
  rewardItems: RecipeIngredient[];
  marker?: { x: number; z: number };
}

export interface QuestState {
  id: QuestId;
  status: 'locked' | 'active' | 'completed';
  progress: number;
  completedAt?: number;
}

export type QuestCategory = 'main' | 'exploration' | 'discovery';
export type AdventureQuestStatus = 'locked' | 'available' | 'active' | 'completed';
export type DiscoveryCategory = 'story' | 'discoveries' | 'symbols' | 'documents' | 'maps' | 'memories';
export type PuzzleId = 'symbol_puzzle' | 'energy_puzzle' | 'ancient_door_puzzle' | 'terminal_puzzle';
export type CinematicId =
  | 'island_arrival'
  | 'signal_found'
  | 'ancient_door_open'
  | 'lost_base_enter'
  | 'terminal_activated';

export interface AdventureQuestState {
  id: string;
  status: AdventureQuestStatus;
  progress: number;
  completedAt?: number;
}

export interface DiscoveryRecord {
  id: string;
  discoveredAt: number;
}

export interface ActiveCinematic {
  id: CinematicId;
  progress: number;
  duration: number;
  title: Record<Language, string>;
  subtitle: Record<Language, string>;
}

export interface RegionDef {
  id: RegionId;
  number: string;
  name: Record<Language, string>;
  subtitle: Record<Language, string>;
  center: [number, number];
  radius: number;
  color: string;
}

export interface GameSettings {
  graphicsQuality: GraphicsQuality;
  resolutionScale: number;
  shadowsEnabled: boolean;
  masterVolume?: number;
  musicVolume: number;
  sfxVolume: number;
  envVolume: number;
  mouseSensitivity: number;
  cameraSensitivity: number;
  weatherQuality?: DensityLevel;
  particleQuality?: DensityLevel;
  animalDensity?: DensityLevel;
  dayNightSpeed?: number;
  language: Language;
}

export interface SaveSlotMeta {
  slotId: string;
  characterName: string;
  day: number;
  timeOfDay: number;
  regionId: RegionId;
  completedQuests: number;
  buildingsCount: number;
  savedAt: number;
}

export interface SaveData {
  version: number;
  slotId: string;
  savedAt: number;
  customization: CharacterCustomization;
  playerPos: [number, number, number];
  playerYaw: number;
  stats: PlayerStats;
  inventory: (InventorySlot | null)[];
  quickbarSelected: number;
  depletedNodeIds: Record<string, number>;
  droppedItems?: DroppedItem[];
  buildings: PlacedBuilding[];
  quests: QuestState[];
  discoveredRegions: RegionId[];
  exploredCells: number[];
  cluesFound: string[];
  vaultUnlocked: boolean;
  day: number;
  timeOfDay: number;
  weather: WeatherType;
  weatherTransition?: { from: WeatherType; to: WeatherType; progress: number };
  discoveredWildlife?: string[];
  // Part 5 — Adventure & Story Mode persistence
  discoveriesFound?: DiscoveryRecord[];
  solvedPuzzles?: PuzzleId[];
  seenCinematics?: CinematicId[];
  radioActivated?: boolean;
  caveDoorOpen?: boolean;
  basePowerOn?: boolean;
  terminalActivated?: boolean;
  adventureQuests?: AdventureQuestState[];
  trackedQuestId?: string;
  storyStage?: number;
  unlockedRecipes?: string[];
  woodCollectedTotal: number;
  beachExploredDistance: number;
  storyComplete: boolean;
  // Part 7 — Progression, Economy & Achievements persistence (optional for v1-v5 migration)
  progression?: import('./progression/progressionTypes').ProgressionState;
}

export interface InteractPrompt {
  id: string;
  title: string;
  subtitle: string;
  key: string;
  type:
    | 'resource'
    | 'building'
    | 'clue'
    | 'door'
    | 'water'
    | 'dropped'
    | 'workbench'
    | 'storage'
    | 'door_toggle'
    | 'water_container'
    | 'bed'
    | 'discovery'
    | 'radio'
    | 'puzzle'
    | 'expansion_node'
    | 'board_boat';
  canCustomize?: boolean;
}

export interface DroppedItem {
  id: string;
  itemId: ItemId;
  quantity: number;
  x: number;
  y: number;
  z: number;
}

export interface FloatingFeedbackItem {
  id: number;
  itemId: ItemId;
  text: string;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'warning' | 'quest';
}

export interface HudSnapshot {
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  currentRegion: RegionId;
  isSwimming: boolean;
  isMoving: boolean;
  animState: CharacterAnimState;
  timeOfDay: number;
  day: number;
  timePhase: TimePhase;
  weather: WeatherType;
  nearCampfire: boolean;
  nearShelter: boolean;
  windIntensity?: number;
  temperatureC?: number;
  isUnderwater?: boolean;
  activeWorldEvent?: WorldEventType | null;
  stats: PlayerStats;
  prompt: InteractPrompt | null;
}

export interface MapMarker {
  x: number;
  z: number;
  label: string;
  type: 'player' | 'quest' | 'region' | 'building' | 'clue';
  color?: string;
}
