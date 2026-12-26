import { BUILDING_CATALOG } from '../buildings/buildingDatabase';
import { DEFAULT_SETTINGS } from '../data';
import type { GameSettings, PlacedBuilding, SaveData, SaveSlotMeta } from '../types';

const DB_NAME = 'island_zero_saves_v1';
const DB_VERSION = 1;
const STORE_SAVES = 'saves';
const PREFS_KEY = 'island_zero_prefs_v1';
const LAST_SLOT_KEY = 'island_zero_last_slot';

export const SAVE_SLOT_IDS = ['slot_1', 'slot_2', 'slot_3'];

function openDB(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_SAVES)) {
          db.createObjectStore(STORE_SAVES, { keyPath: 'slotId' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function loadPreferences(): GameSettings {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function savePreferences(settings: GameSettings): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(settings));
  } catch {
    // Storage quota or unavailable
  }
}

export function getLastSlotId(): string {
  try {
    return localStorage.getItem(LAST_SLOT_KEY) || 'slot_1';
  } catch {
    return 'slot_1';
  }
}

export function setLastSlotId(slotId: string): void {
  try {
    localStorage.setItem(LAST_SLOT_KEY, slotId);
  } catch {
    // ignore
  }
}

function isValidSaveData(data: unknown): data is SaveData {
  if (!data || typeof data !== 'object') return false;
  const d = data as Partial<SaveData>;
  return (
    typeof d.slotId === 'string' &&
    Array.isArray(d.playerPos) &&
    d.playerPos.length === 3 &&
    Boolean(d.stats) &&
    Array.isArray(d.inventory) &&
    Array.isArray(d.quests) &&
    Array.isArray(d.discoveredRegions)
  );
}

function migrateBuildings(raw: PlacedBuilding[] | undefined): PlacedBuilding[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: PlacedBuilding[] = [];
  for (const b of raw) {
    if (!b || !b.id || seen.has(b.id)) continue;
    const spec = BUILDING_CATALOG[b.type];
    if (!spec) continue;
    seen.add(b.id);
    const cap = spec.storageCapacity;
    const existingSlots = Array.isArray(b.state?.storageSlots) ? b.state!.storageSlots! : [];
    const storageSlots = cap
      ? Array.from({ length: cap }, (_, i) => existingSlots[i] ?? null)
      : undefined;
    out.push({
      id: b.id,
      type: b.type,
      x: Number(b.x) || 0,
      y: Number(b.y) || 0,
      z: Number(b.z) || 0,
      rotationY: Number(b.rotationY) || 0,
      scale: b.scale ?? 1,
      customization: b.customization ? { ...b.customization } : {},
      state: {
        isOpen: Boolean(b.state?.isOpen),
        ...(storageSlots ? { storageSlots } : {}),
      },
    });
  }
  return out;
}

function migrateSaveData(data: SaveData): SaveData {
  return {
    ...data,
    version: 6,
    buildings: migrateBuildings(data.buildings),
    droppedItems: Array.isArray(data.droppedItems) ? data.droppedItems : [],
    quickbarSelected: typeof data.quickbarSelected === 'number' ? data.quickbarSelected : 0,
    discoveredWildlife: Array.isArray(data.discoveredWildlife) ? data.discoveredWildlife : [],
    weatherTransition: data.weatherTransition,
    discoveriesFound: Array.isArray(data.discoveriesFound) ? data.discoveriesFound : [],
    solvedPuzzles: Array.isArray(data.solvedPuzzles) ? data.solvedPuzzles : [],
    seenCinematics: Array.isArray(data.seenCinematics) ? data.seenCinematics : [],
    radioActivated: Boolean(data.radioActivated),
    caveDoorOpen: Boolean(data.caveDoorOpen),
    basePowerOn: Boolean(data.basePowerOn),
    terminalActivated: Boolean(data.terminalActivated),
    adventureQuests: Array.isArray(data.adventureQuests) ? data.adventureQuests : undefined,
    trackedQuestId: typeof data.trackedQuestId === 'string' ? data.trackedQuestId : 'mq1_first_steps',
    storyStage: typeof data.storyStage === 'number' ? data.storyStage : 1,
    unlockedRecipes: Array.isArray(data.unlockedRecipes) ? data.unlockedRecipes : [],
    stats: {
      health: data.stats?.health ?? 100,
      energy: data.stats?.energy ?? 100,
      hunger: data.stats?.hunger ?? 90,
      thirst: data.stats?.thirst ?? 90,
      stamina: data.stats?.stamina ?? 100,
    },
    progression: data.progression,
  };
}

export async function saveGame(data: SaveData): Promise<boolean> {
  const payload: SaveData = {
    ...data,
    version: 6,
    savedAt: Date.now(),
    buildings: migrateBuildings(data.buildings),
    droppedItems: data.droppedItems || [],
    discoveredWildlife: Array.isArray(data.discoveredWildlife) ? data.discoveredWildlife : [],
    weatherTransition: data.weatherTransition,
    discoveriesFound: Array.isArray(data.discoveriesFound) ? data.discoveriesFound : [],
    solvedPuzzles: Array.isArray(data.solvedPuzzles) ? data.solvedPuzzles : [],
    seenCinematics: Array.isArray(data.seenCinematics) ? data.seenCinematics : [],
    radioActivated: Boolean(data.radioActivated),
    caveDoorOpen: Boolean(data.caveDoorOpen),
    basePowerOn: Boolean(data.basePowerOn),
    terminalActivated: Boolean(data.terminalActivated),
    adventureQuests: Array.isArray(data.adventureQuests) ? data.adventureQuests : undefined,
    trackedQuestId: data.trackedQuestId || 'mq1_first_steps',
    storyStage: data.storyStage ?? 1,
    unlockedRecipes: Array.isArray(data.unlockedRecipes) ? data.unlockedRecipes : [],
    progression: data.progression,
  };
  setLastSlotId(payload.slotId);
  const db = await openDB();
  if (!db) {
    try {
      localStorage.setItem(`iz_fallback_${payload.slotId}`, JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_SAVES, 'readwrite');
      tx.objectStore(STORE_SAVES).put(payload);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function loadGame(slotId: string): Promise<SaveData | null> {
  const db = await openDB();
  if (!db) {
    try {
      const raw = localStorage.getItem(`iz_fallback_${slotId}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return isValidSaveData(parsed) ? migrateSaveData(parsed) : null;
    } catch {
      return null;
    }
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_SAVES, 'readonly');
      const req = tx.objectStore(STORE_SAVES).get(slotId);
      req.onsuccess = () => {
        db.close();
        const res = req.result;
        resolve(isValidSaveData(res) ? migrateSaveData(res) : null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function deleteGame(slotId: string): Promise<boolean> {
  const db = await openDB();
  if (!db) {
    try {
      localStorage.removeItem(`iz_fallback_${slotId}`);
      return true;
    } catch {
      return false;
    }
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_SAVES, 'readwrite');
      tx.objectStore(STORE_SAVES).delete(slotId);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function listSaveSlots(): Promise<(SaveSlotMeta | null)[]> {
  const results: (SaveSlotMeta | null)[] = [];
  for (const slotId of SAVE_SLOT_IDS) {
    const data = await loadGame(slotId);
    if (!data) {
      results.push(null);
      continue;
    }
    const region =
      data.discoveredRegions[data.discoveredRegions.length - 1] || 'sunny_beach';
    results.push({
      slotId: data.slotId,
      characterName: data.customization?.name || 'Sardor',
      day: data.day || 1,
      timeOfDay: data.timeOfDay ?? 8.5,
      regionId: region,
      completedQuests: data.quests.filter((q) => q.status === 'completed').length,
      buildingsCount: data.buildings?.length || 0,
      savedAt: data.savedAt || Date.now(),
    });
  }
  return results;
}
