import { create } from 'zustand';
import {
  BOAT_DEFS,
  DIVING_GEAR_DEFS,
  EXPANSION_QUESTS,
} from '../game/expansion/expansionData';
import type {
  BoatCustomization,
  BoatTypeId,
  DivingGearId,
  ExpansionResourceId,
  ExpansionSavePayload,
  OwnedBoat,
  TravelState,
  UnderwaterSiteId,
  WorldZoneId,
} from '../game/expansion/expansionTypes';
import { useGameStore } from './gameStore';

const EXP_SAVE_KEY = 'island_zero_expansion_v1';

function loadSavedExpansion(): Partial<ExpansionSavePayload> {
  try {
    const raw = localStorage.getItem(EXP_SAVE_KEY);
    return raw ? (JSON.parse(raw) as Partial<ExpansionSavePayload>) : {};
  } catch {
    return {};
  }
}

function persistExpansion(payload: ExpansionSavePayload): void {
  try {
    localStorage.setItem(EXP_SAVE_KEY, JSON.stringify(payload));
  } catch {
    // ignore quota error
  }
}

export interface ExpansionStoreState {
  activeZone: WorldZoneId;
  discoveredZones: WorldZoneId[];
  discoveredSites: UnderwaterSiteId[];
  ownedBoats: OwnedBoat[];
  activeBoatId: string | null;
  pilotingBoat: boolean;
  boatSpeed: number;
  divingGear: DivingGearId[];
  oxygen: number;
  maxOxygen: number;
  depthM: number;
  isUnderwater: boolean;
  resources: Partial<Record<ExpansionResourceId, number>>;
  completedQuests: string[];
  questProgress: Record<string, number>;
  fastTravelEnabled: boolean;
  travelState: TravelState | null;
  worldMapOpen: boolean;
  boatYardOpen: boolean;

  setWorldMapOpen: (v: boolean) => void;
  setBoatYardOpen: (v: boolean) => void;
  setFastTravelEnabled: (v: boolean) => void;
  setTravelState: (t: TravelState | null) => void;
  setActiveZone: (zone: WorldZoneId) => void;
  markSiteDiscovered: (site: UnderwaterSiteId) => void;
  setPilotingBoat: (piloting: boolean, speed?: number) => void;
  setActiveBoatId: (id: string | null) => void;
  updateBoatTransform: (id: string, x: number, z: number, yaw: number, zone: WorldZoneId) => void;
  customizeBoat: (id: string, patch: Partial<BoatCustomization>) => void;
  transferBoatStorage: (boatId: string, itemId: string, delta: number) => void;
  setUnderwaterState: (isUnderwater: boolean, depthM: number, oxygen: number) => void;
  addExpansionResource: (id: ExpansionResourceId, amount: number) => { completedQuestIds: string[] };
  canAffordCost: (cost: { itemId: string; amount: number; isExpansion?: boolean }[]) => boolean;
  craftBoat: (type: BoatTypeId) => { ok: boolean; error?: string; boat?: OwnedBoat };
  craftDivingGear: (id: DivingGearId) => { ok: boolean; error?: string };
  saveNow: () => void;
}

const initial = loadSavedExpansion();
const initialBoats: OwnedBoat[] =
  Array.isArray(initial.ownedBoats) && initial.ownedBoats.length > 0
    ? initial.ownedBoats
    : [
        {
          id: 'starter_wooden_boat',
          type: 'small_wooden_boat',
          customization: {
            name: 'Birinchi Qayiq',
            hullColor: '#a16236',
            sailColor: '#f8fafc',
            flagColor: '#f4b942',
            decor: 'lantern',
          },
          zone: 'main_island',
          x: 10,
          z: 75,
          yaw: 0,
          storage: {},
          createdAt: Date.now(),
        },
      ];

function calcMaxOxygen(gear: DivingGearId[]): number {
  let max = 100;
  for (const g of gear) {
    const def = DIVING_GEAR_DEFS.find((d) => d.id === g);
    if (def) max += def.oxygenBonus;
  }
  return max;
}

const initGear: DivingGearId[] = Array.isArray(initial.divingGear) ? initial.divingGear : [];

export const useExpansionStore = create<ExpansionStoreState>((set, get) => ({
  activeZone: initial.activeZone || 'main_island',
  discoveredZones:
    Array.isArray(initial.discoveredZones) && initial.discoveredZones.length > 0
      ? Array.from(new Set(['main_island', ...initial.discoveredZones]))
      : ['main_island'],
  discoveredSites: Array.isArray(initial.discoveredSites) ? initial.discoveredSites : [],
  ownedBoats: initialBoats,
  activeBoatId: initial.activeBoatId || initialBoats[0]?.id || null,
  pilotingBoat: false,
  boatSpeed: 0,
  divingGear: initGear,
  oxygen: calcMaxOxygen(initGear),
  maxOxygen: calcMaxOxygen(initGear),
  depthM: 0,
  isUnderwater: false,
  resources: initial.resources || {},
  completedQuests: Array.isArray(initial.completedQuests) ? initial.completedQuests : [],
  questProgress: initial.questProgress || {},
  fastTravelEnabled: true,
  travelState: null,
  worldMapOpen: false,
  boatYardOpen: false,

  setWorldMapOpen: (worldMapOpen) => set({ worldMapOpen, ...(worldMapOpen ? { boatYardOpen: false } : {}) }),
  setBoatYardOpen: (boatYardOpen) => set({ boatYardOpen, ...(boatYardOpen ? { worldMapOpen: false } : {}) }),
  setFastTravelEnabled: (fastTravelEnabled) => set({ fastTravelEnabled }),
  setTravelState: (travelState) => set({ travelState }),

  setActiveZone: (zone) => {
    set((s) => ({
      activeZone: zone,
      discoveredZones: s.discoveredZones.includes(zone)
        ? s.discoveredZones
        : [...s.discoveredZones, zone],
    }));
    get().saveNow();
  },

  markSiteDiscovered: (site) => {
    set((s) => ({
      discoveredSites: s.discoveredSites.includes(site)
        ? s.discoveredSites
        : [...s.discoveredSites, site],
    }));
    get().saveNow();
  },

  setPilotingBoat: (pilotingBoat, speed = 0) => set({ pilotingBoat, boatSpeed: speed }),
  setActiveBoatId: (activeBoatId) => {
    set({ activeBoatId });
    get().saveNow();
  },

  updateBoatTransform: (id, x, z, yaw, zone) =>
    set((s) => ({
      ownedBoats: s.ownedBoats.map((b) => (b.id === id ? { ...b, x, z, yaw, zone } : b)),
    })),

  customizeBoat: (id, patch) => {
    set((s) => ({
      ownedBoats: s.ownedBoats.map((b) =>
        b.id === id ? { ...b, customization: { ...b.customization, ...patch } } : b
      ),
    }));
    get().saveNow();
  },

  transferBoatStorage: (boatId, itemId, delta) => {
    set((s) => ({
      ownedBoats: s.ownedBoats.map((b) => {
        if (b.id !== boatId) return b;
        const nextVal = Math.max(0, (b.storage[itemId] || 0) + delta);
        const nextStorage = { ...b.storage };
        if (nextVal <= 0) delete nextStorage[itemId];
        else nextStorage[itemId] = nextVal;
        return { ...b, storage: nextStorage };
      }),
    }));
    get().saveNow();
  },

  setUnderwaterState: (isUnderwater, depthM, oxygen) =>
    set({ isUnderwater, depthM, oxygen }),

  addExpansionResource: (id, amount) => {
    const completedQuestIds: string[] = [];
    set((s) => {
      const nextRes = { ...s.resources, [id]: (s.resources[id] || 0) + amount };
      const nextProg = { ...s.questProgress };
      const nextDone = [...s.completedQuests];
      for (const q of EXPANSION_QUESTS) {
        if (q.targetResource === id && !nextDone.includes(q.id)) {
          nextProg[q.id] = Math.min(q.targetCount, (nextProg[q.id] || 0) + amount);
          if (nextProg[q.id] >= q.targetCount) {
            nextDone.push(q.id);
            completedQuestIds.push(q.id);
          }
        }
      }
      return { resources: nextRes, questProgress: nextProg, completedQuests: nextDone };
    });
    get().saveNow();
    return { completedQuestIds };
  },

  canAffordCost: (cost) => {
    const gs = useGameStore.getState();
    const res = get().resources;
    return cost.every((c) => {
      if (c.isExpansion) return (res[c.itemId as ExpansionResourceId] || 0) >= c.amount;
      return gs.countItem(c.itemId as Parameters<typeof gs.countItem>[0]) >= c.amount;
    });
  },

  craftBoat: (type) => {
    const def = BOAT_DEFS.find((b) => b.id === type);
    if (!def) return { ok: false, error: 'Qayiq topilmadi' };
    if (!get().canAffordCost(def.cost)) {
      return { ok: false, error: 'Resurslar yetarli emas' };
    }
    const gs = useGameStore.getState();
    set((s) => {
      const nextRes = { ...s.resources };
      for (const c of def.cost) {
        if (c.isExpansion) {
          const rid = c.itemId as ExpansionResourceId;
          nextRes[rid] = Math.max(0, (nextRes[rid] || 0) - c.amount);
        } else {
          gs.removeItem(c.itemId as Parameters<typeof gs.removeItem>[0], c.amount);
        }
      }
      const newBoat: OwnedBoat = {
        id: `boat_${Date.now()}_${Math.floor(Math.random() * 999)}`,
        type,
        customization: {
          name: def.name.uz,
          hullColor: def.defaultColor,
          sailColor: '#f8fafc',
          flagColor: '#f4b942',
          decor: 'lantern',
        },
        zone: s.activeZone === 'underwater' ? 'main_island' : s.activeZone,
        x: 10,
        z: 75,
        yaw: 0,
        storage: {},
        createdAt: Date.now(),
      };
      return {
        resources: nextRes,
        ownedBoats: [...s.ownedBoats, newBoat],
        activeBoatId: newBoat.id,
      };
    });
    get().saveNow();
    const created = get().ownedBoats[get().ownedBoats.length - 1];
    return { ok: true, boat: created };
  },

  craftDivingGear: (id) => {
    const def = DIVING_GEAR_DEFS.find((d) => d.id === id);
    if (!def) return { ok: false, error: 'Buyum topilmadi' };
    if (get().divingGear.includes(id)) return { ok: false, error: 'Allaqachon mavjud' };
    if (!get().canAffordCost(def.cost)) return { ok: false, error: 'Resurslar yetarli emas' };
    const gs = useGameStore.getState();
    set((s) => {
      const nextRes = { ...s.resources };
      for (const c of def.cost) {
        if (c.isExpansion) {
          const rid = c.itemId as ExpansionResourceId;
          nextRes[rid] = Math.max(0, (nextRes[rid] || 0) - c.amount);
        } else {
          gs.removeItem(c.itemId as Parameters<typeof gs.removeItem>[0], c.amount);
        }
      }
      const nextGear = [...s.divingGear, id];
      const maxOx = calcMaxOxygen(nextGear);
      return {
        resources: nextRes,
        divingGear: nextGear,
        maxOxygen: maxOx,
        oxygen: maxOx,
      };
    });
    get().saveNow();
    return { ok: true };
  },

  saveNow: () => {
    const s = get();
    persistExpansion({
      activeZone: s.activeZone,
      discoveredZones: s.discoveredZones,
      discoveredSites: s.discoveredSites,
      ownedBoats: s.ownedBoats,
      activeBoatId: s.activeBoatId,
      divingGear: s.divingGear,
      resources: s.resources,
      completedQuests: s.completedQuests,
      questProgress: s.questProgress,
    });
  },
}));
