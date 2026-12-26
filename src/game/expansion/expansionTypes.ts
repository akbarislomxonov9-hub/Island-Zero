export type WorldZoneId =
  | 'main_island'
  | 'mystic_island'
  | 'frozen_island'
  | 'volcanic_island'
  | 'sky_island'
  | 'underwater';

export type UnderwaterSiteId =
  | 'sunken_ship'
  | 'coral_kingdom'
  | 'deep_blue_cave'
  | 'forgotten_ruins';

export type BoatTypeId =
  | 'small_wooden_boat'
  | 'sailing_boat'
  | 'motor_boat'
  | 'explorer_boat';

export type DivingGearId =
  | 'diving_goggles'
  | 'diving_suit'
  | 'underwater_light'
  | 'diving_fins';

export type ExpansionResourceId =
  | 'crystal_shard'
  | 'ancient_wood'
  | 'mystic_flower'
  | 'ice_crystal'
  | 'frozen_wood'
  | 'snow_flower'
  | 'volcanic_stone'
  | 'obsidian'
  | 'rare_mineral'
  | 'sky_crystal'
  | 'cloud_essence'
  | 'floating_seed'
  | 'coral'
  | 'seaweed'
  | 'ocean_pearl'
  | 'sunken_relic';

export interface IslandSubRegion {
  id: string;
  name: { uz: string; en: string };
}

export interface WorldIslandDef {
  id: WorldZoneId;
  order: number;
  name: { uz: string; en: string };
  subtitle: { uz: string; en: string };
  description: { uz: string; en: string };
  mapPos: [number, number]; // percentage 0..100 for expanded World Map
  accentColor: string;
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  fogDensity: number;
  waterDeep: string;
  waterShallow: string;
  defaultWeather: 'sunny' | 'cloudy' | 'rainy' | 'stormy' | 'snowy' | 'foggy';
  travelSec: number;
  requiresBoat: boolean;
  subRegions: IslandSubRegion[];
  resources: ExpansionResourceId[];
}

export interface UnderwaterSiteDef {
  id: UnderwaterSiteId;
  name: { uz: string; en: string };
  description: { uz: string; en: string };
  pos: [number, number, number];
  mapPos: [number, number];
  depthM: number;
  color: string;
  resources: ExpansionResourceId[];
}

export interface BoatDef {
  id: BoatTypeId;
  name: { uz: string; en: string };
  description: { uz: string; en: string };
  speed: number;
  turnSpeed: number;
  passengerCapacity: number;
  storageSlots: number;
  craftTimeSec: number;
  minLevel: number;
  cost: { itemId: string; amount: number; isExpansion?: boolean }[];
  defaultColor: string;
}

export interface BoatCustomization {
  name: string;
  hullColor: string;
  sailColor: string;
  flagColor: string;
  decor: 'none' | 'lantern' | 'compass' | 'banner';
}

export interface OwnedBoat {
  id: string;
  type: BoatTypeId;
  customization: BoatCustomization;
  zone: WorldZoneId;
  x: number;
  z: number;
  yaw: number;
  storage: Record<string, number>;
  createdAt: number;
}

export interface DivingGearDef {
  id: DivingGearId;
  name: { uz: string; en: string };
  description: { uz: string; en: string };
  oxygenBonus: number;
  swimSpeedBonus: number;
  visibilityBonus: number;
  cost: { itemId: string; amount: number; isExpansion?: boolean }[];
}

export interface ExpansionResourceDef {
  id: ExpansionResourceId;
  name: { uz: string; en: string };
  zone: WorldZoneId;
  color: string;
}

export interface ExpansionQuestDef {
  id: string;
  zone: WorldZoneId | UnderwaterSiteId;
  title: { uz: string; en: string };
  description: { uz: string; en: string };
  targetResource?: ExpansionResourceId;
  targetCount: number;
  xpReward: number;
  coinReward: number;
}

export interface TravelState {
  active: boolean;
  targetZone: WorldZoneId;
  targetSite?: UnderwaterSiteId;
  label: string;
  progress: number;
  tip: string;
  viaBoat?: BoatTypeId;
}

export interface ExpansionSavePayload {
  activeZone: WorldZoneId;
  discoveredZones: WorldZoneId[];
  discoveredSites: UnderwaterSiteId[];
  ownedBoats: OwnedBoat[];
  activeBoatId: string | null;
  divingGear: DivingGearId[];
  resources: Partial<Record<ExpansionResourceId, number>>;
  completedQuests: string[];
  questProgress: Record<string, number>;
}
