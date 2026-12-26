import { create } from 'zustand';
import {
  BUILDING_SPECS,
  CRAFTING_RECIPES,
  createInitialQuests,
  DEFAULT_CUSTOMIZATION,
  INVENTORY_CAPACITY,
  ITEMS,
  QUESTS,
  UI_TEXT,
} from '../game/data';
import { loadPreferences, savePreferences } from '../game/save/saveSystem';
import {
  ADVENTURE_QUESTS,
  CINEMATICS,
  createInitialAdventureQuests,
  DISCOVERIES,
} from '../game/story/storyData';
import type {
  ActiveCinematic,
  ActivePanel,
  AdventureQuestState,
  BuildingCategory,
  BuildingCustomization,
  BuildingType,
  CharacterCustomization,
  CinematicId,
  DiscoveryRecord,
  DroppedItem,
  FloatingFeedbackItem,
  GameMode,
  GameSettings,
  HudSnapshot,
  InventorySlot,
  ItemId,
  PlacedBuilding,
  PuzzleId,
  QuestId,
  QuestState,
  RegionId,
  SaveData,
  SaveSlotMeta,
  ToastMessage,
  WeatherType,
} from '../game/types';

function makeStarterInventory(): (InventorySlot | null)[] {
  const slots: (InventorySlot | null)[] = Array(INVENTORY_CAPACITY).fill(null);
  slots[0] = { itemId: 'wood', quantity: 6 };
  slots[1] = { itemId: 'fiber', quantity: 4 };
  slots[2] = { itemId: 'leaves', quantity: 4 };
  slots[3] = { itemId: 'coconut', quantity: 2 };
  slots[4] = { itemId: 'fresh_water', quantity: 2 };
  slots[5] = { itemId: 'stone', quantity: 2 };
  slots[6] = { itemId: 'apple', quantity: 2 };
  return slots;
}

let toastSeq = 1;
let feedbackSeq = 1;

export interface GameStoreState {
  mode: GameMode;
  activePanel: ActivePanel;
  settings: GameSettings;
  customization: CharacterCustomization;
  currentSlotId: string;
  saveSlots: (SaveSlotMeta | null)[];
  hasAnySave: boolean;

  inventory: (InventorySlot | null)[];
  quickbarSelected: number;
  buildings: PlacedBuilding[];
  quests: QuestState[];
  discoveredRegions: RegionId[];
  discoveredWildlife: string[];
  exploredCells: number[];
  cluesFound: string[];
  vaultUnlocked: boolean;
  storyComplete: boolean;
  activeClueModal: { title: string; body: string } | null;

  // Part 5 — Adventure & Story Mode state
  discoveriesFound: DiscoveryRecord[];
  solvedPuzzles: PuzzleId[];
  seenCinematics: CinematicId[];
  radioActivated: boolean;
  caveDoorOpen: boolean;
  basePowerOn: boolean;
  terminalActivated: boolean;
  adventureQuests: AdventureQuestState[];
  trackedQuestId: string;
  storyStage: number;
  unlockedRecipes: string[];
  activePuzzleId: PuzzleId | null;
  selectedDiscoveryId: string | null;
  activeCinematic: ActiveCinematic | null;
  questHudVisible: boolean;

  buildModeType: BuildingType | null;
  buildValid: boolean;
  buildCategory: BuildingCategory;
  gridSnap: boolean;
  buildDistance: number;
  movingBuildingId: string | null;
  activeStorageId: string | null;
  activeCustomizeId: string | null;
  craftingAtWorkbench: boolean;

  hud: HudSnapshot;
  toasts: ToastMessage[];
  floatingFeedback: FloatingFeedbackItem[];
  droppedItems: DroppedItem[];
  regionBanner: RegionId | null;
  questBanner: QuestId | null;
  depletedNodeIds: Record<string, number>;
  woodCollectedTotal: number;
  beachExploredDistance: number;

  // Actions
  setMode: (mode: GameMode) => void;
  setActivePanel: (panel: ActivePanel) => void;
  updateSettings: (partial: Partial<GameSettings>) => void;
  setCustomization: (partial: Partial<CharacterCustomization>) => void;
  setSaveSlots: (slots: (SaveSlotMeta | null)[]) => void;
  setCurrentSlotId: (slotId: string) => void;

  setQuickbarSelected: (index: number) => void;
  addItem: (itemId: ItemId, qty: number) => number;
  removeItem: (itemId: ItemId, qty: number) => boolean;
  countItem: (itemId: ItemId) => number;
  swapInventorySlots: (from: number, to: number) => void;
  splitInventorySlot: (index: number) => boolean;
  dropSlot: (index: number) => InventorySlot | null;
  addDroppedItem: (item: DroppedItem) => void;
  removeDroppedItem: (id: string) => void;
  craftRecipe: (recipeId: string) => { ok: boolean; message: string };

  setBuildMode: (type: BuildingType | null) => void;
  setBuildValid: (valid: boolean) => void;
  setBuildCategory: (cat: BuildingCategory) => void;
  toggleGridSnap: () => void;
  setBuildDistance: (d: number) => void;
  setMovingBuildingId: (id: string | null) => void;
  setActiveStorageId: (id: string | null) => void;
  setActiveCustomizeId: (id: string | null) => void;
  setCraftingAtWorkbench: (v: boolean) => void;
  addBuilding: (b: PlacedBuilding) => void;
  movePlacedBuilding: (id: string, x: number, y: number, z: number, rotationY: number) => void;
  updateBuildingCustomization: (id: string, patch: Partial<BuildingCustomization>) => void;
  toggleDoorState: (id: string) => boolean;
  removeBuilding: (id: string) => PlacedBuilding | null;
  transferToStorage: (buildingId: string, playerSlotIdx: number, qty?: number) => { ok: boolean; msg?: string };
  transferFromStorage: (buildingId: string, storageSlotIdx: number, qty?: number) => { ok: boolean; msg?: string };

  setHud: (hud: HudSnapshot) => void;
  pushToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: number) => void;
  pushFloatingFeedback: (itemId: ItemId, text: string) => void;
  showRegionBanner: (id: RegionId) => void;
  showQuestBanner: (id: QuestId) => void;
  setActiveClueModal: (clue: { title: string; body: string } | null) => void;

  markRegionDiscovered: (region: RegionId) => boolean;
  markWildlifeDiscovered: (speciesId: string) => boolean;
  markExploredCell: (cellIndex: number) => void;
  setQuestProgress: (id: QuestId, value: number, additive?: boolean) => QuestId | null;
  addClueFound: (clueId: string) => boolean;
  unlockVault: () => void;
  setDepletedNode: (id: string, respawnAt: number) => void;
  clearDepletedNode: (id: string) => void;
  addWoodTotal: (n: number) => void;
  addBeachDistance: (n: number) => void;

  // Part 5 actions
  recordDiscovery: (id: string) => boolean;
  setActivePuzzleId: (id: PuzzleId | null) => void;
  setSelectedDiscoveryId: (id: string | null) => void;
  markPuzzleSolved: (id: PuzzleId) => boolean;
  activateRadio: () => boolean;
  openCaveDoor: () => boolean;
  restoreBasePower: () => boolean;
  activateMainTerminal: () => boolean;
  setTrackedQuestId: (id: string) => void;
  activateAdventureQuest: (id: string) => void;
  advanceAdventureQuest: (id: string, value: number, additive?: boolean) => string | null;
  startCinematic: (id: CinematicId, force?: boolean) => boolean;
  updateCinematicProgress: (progress: number) => void;
  finishCinematic: () => void;
  toggleQuestHudVisible: () => void;

  resetForNewGame: (customization: CharacterCustomization, slotId: string) => void;
  applyLoadedSave: (data: SaveData) => void;
}

const defaultHud: HudSnapshot = {
  playerX: 0,
  playerY: 1.5,
  playerZ: 58,
  playerYaw: Math.PI,
  currentRegion: 'sunny_beach',
  isSwimming: false,
  isMoving: false,
  animState: 'idle',
  timeOfDay: 8.5,
  day: 1,
  timePhase: 'morning',
  weather: 'sunny' as WeatherType,
  nearCampfire: false,
  nearShelter: false,
  windIntensity: 0.35,
  temperatureC: 26,
  isUnderwater: false,
  activeWorldEvent: null,
  stats: {
    health: 100,
    energy: 100,
    hunger: 92,
    thirst: 90,
    stamina: 100,
  },
  prompt: null,
};

export const useGameStore = create<GameStoreState>((set, get) => ({
  mode: 'menu',
  activePanel: 'none',
  settings: loadPreferences(),
  customization: { ...DEFAULT_CUSTOMIZATION },
  currentSlotId: 'slot_1',
  saveSlots: [null, null, null],
  hasAnySave: false,

  inventory: makeStarterInventory(),
  quickbarSelected: 0,
  buildings: [],
  quests: createInitialQuests(),
  discoveredRegions: ['sunny_beach'],
  discoveredWildlife: [],
  exploredCells: [],
  cluesFound: [],
  vaultUnlocked: false,
  storyComplete: false,
  activeClueModal: null,

  discoveriesFound: [],
  solvedPuzzles: [],
  seenCinematics: [],
  radioActivated: false,
  caveDoorOpen: false,
  basePowerOn: false,
  terminalActivated: false,
  adventureQuests: createInitialAdventureQuests(),
  trackedQuestId: 'mq1_first_steps',
  storyStage: 1,
  unlockedRecipes: [],
  activePuzzleId: null,
  selectedDiscoveryId: null,
  activeCinematic: null,
  questHudVisible: true,

  buildModeType: null,
  buildValid: true,
  buildCategory: 'homes',
  gridSnap: true,
  buildDistance: 4.5,
  movingBuildingId: null,
  activeStorageId: null,
  activeCustomizeId: null,
  craftingAtWorkbench: false,

  hud: defaultHud,
  toasts: [],
  floatingFeedback: [],
  droppedItems: [],
  regionBanner: null,
  questBanner: null,
  depletedNodeIds: {},
  woodCollectedTotal: 0,
  beachExploredDistance: 0,

  setMode: (mode) => set({ mode }),
  setActivePanel: (activePanel) => set({ activePanel }),

  updateSettings: (partial) =>
    set((state) => {
      const next = { ...state.settings, ...partial };
      savePreferences(next);
      return { settings: next };
    }),

  setCustomization: (partial) =>
    set((state) => ({ customization: { ...state.customization, ...partial } })),

  setSaveSlots: (saveSlots) =>
    set({ saveSlots, hasAnySave: saveSlots.some((s) => s !== null) }),

  setCurrentSlotId: (currentSlotId) => set({ currentSlotId }),

  setQuickbarSelected: (quickbarSelected) => set({ quickbarSelected }),

  countItem: (itemId) => {
    const inv = get().inventory;
    let total = 0;
    for (const s of inv) {
      if (s && s.itemId === itemId) total += s.quantity;
    }
    return total;
  },

  addItem: (itemId, qty) => {
    if (qty <= 0) return 0;
    const def = ITEMS[itemId];
    const inv = get().inventory.map((s) => (s ? { ...s } : null));
    let remaining = qty;

    // Stack onto existing slots first
    for (let i = 0; i < inv.length && remaining > 0; i++) {
      const slot = inv[i];
      if (slot && slot.itemId === itemId && slot.quantity < def.maxStack) {
        const space = def.maxStack - slot.quantity;
        const add = Math.min(space, remaining);
        slot.quantity += add;
        remaining -= add;
      }
    }

    // Fill empty slots
    for (let i = 0; i < inv.length && remaining > 0; i++) {
      if (!inv[i]) {
        const add = Math.min(def.maxStack, remaining);
        inv[i] = { itemId, quantity: add };
        remaining -= add;
      }
    }

    set({ inventory: inv });
    return qty - remaining;
  },

  removeItem: (itemId, qty) => {
    if (get().countItem(itemId) < qty) return false;
    const inv = get().inventory.map((s) => (s ? { ...s } : null));
    let rem = qty;
    for (let i = 0; i < inv.length && rem > 0; i++) {
      const slot = inv[i];
      if (slot && slot.itemId === itemId) {
        const take = Math.min(slot.quantity, rem);
        slot.quantity -= take;
        rem -= take;
        if (slot.quantity <= 0) inv[i] = null;
      }
    }
    set({ inventory: inv });
    return true;
  },

  swapInventorySlots: (from, to) => {
    if (from === to) return;
    const inv = get().inventory.map((s) => (s ? { ...s } : null));
    const a = inv[from];
    const b = inv[to];
    if (a && b && a.itemId === b.itemId) {
      const max = ITEMS[a.itemId].maxStack;
      const move = Math.min(a.quantity, max - b.quantity);
      if (move > 0) {
        b.quantity += move;
        a.quantity -= move;
        if (a.quantity <= 0) inv[from] = null;
        set({ inventory: inv });
        return;
      }
    }
    inv[from] = b;
    inv[to] = a;
    set({ inventory: inv });
  },

  splitInventorySlot: (index) => {
    const inv = get().inventory.map((s) => (s ? { ...s } : null));
    const slot = inv[index];
    if (!slot || slot.quantity < 2) return false;
    const freeIdx = inv.findIndex((s) => s === null);
    if (freeIdx === -1) return false;
    const half = Math.floor(slot.quantity / 2);
    slot.quantity -= half;
    inv[freeIdx] = { itemId: slot.itemId, quantity: half };
    set({ inventory: inv });
    return true;
  },

  dropSlot: (index) => {
    const inv = get().inventory.map((s) => (s ? { ...s } : null));
    const removed = inv[index];
    if (!removed) return null;
    inv[index] = null;
    set({ inventory: inv });
    return removed;
  },

  addDroppedItem: (item) =>
    set((state) => ({ droppedItems: [...state.droppedItems, item] })),

  removeDroppedItem: (id) =>
    set((state) => ({ droppedItems: state.droppedItems.filter((d) => d.id !== id) })),

  craftRecipe: (recipeId) => {
    const state = get();
    const lang = state.settings.language;
    const recipe = CRAFTING_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return { ok: false, message: 'Error' };

    if (recipe.requiresWorkbench && !state.craftingAtWorkbench) {
      return { ok: false, message: UI_TEXT[lang].workbenchRequired };
    }

    for (const ing of recipe.ingredients) {
      if (state.countItem(ing.itemId) < ing.amount) {
        return { ok: false, message: UI_TEXT[lang].notEnough };
      }
    }
    for (const ing of recipe.ingredients) {
      state.removeItem(ing.itemId, ing.amount);
    }
    state.addItem(recipe.resultItemId, recipe.resultQuantity);
    const name = ITEMS[recipe.resultItemId].name[lang];
    return { ok: true, message: `${name} ×${recipe.resultQuantity}` };
  },

  setBuildMode: (buildModeType) => set({ buildModeType }),
  setBuildValid: (buildValid) => set({ buildValid }),
  setBuildCategory: (buildCategory) => set({ buildCategory }),
  toggleGridSnap: () => set((state) => ({ gridSnap: !state.gridSnap })),
  setBuildDistance: (d) => set({ buildDistance: Math.max(2.6, Math.min(10.5, d)) }),
  setMovingBuildingId: (movingBuildingId) => set({ movingBuildingId }),
  setActiveStorageId: (activeStorageId) => set({ activeStorageId }),
  setActiveCustomizeId: (activeCustomizeId) => set({ activeCustomizeId }),
  setCraftingAtWorkbench: (craftingAtWorkbench) => set({ craftingAtWorkbench }),

  addBuilding: (b) =>
    set((state) => {
      const spec = BUILDING_SPECS[b.type];
      if (state.countItem(spec.itemId) > 0) {
        state.removeItem(spec.itemId, 1);
      } else {
        for (const c of spec.cost) {
          state.removeItem(c.itemId, c.amount);
        }
      }
      const cap = spec.storageCapacity;
      const normalized: PlacedBuilding = {
        ...b,
        scale: b.scale ?? 1,
        customization: b.customization ? { ...b.customization } : {},
        state: {
          isOpen: Boolean(b.state?.isOpen),
          ...(cap ? { storageSlots: Array(cap).fill(null) } : {}),
        },
      };
      return { buildings: [...state.buildings, normalized] };
    }),

  movePlacedBuilding: (id, x, y, z, rotationY) =>
    set((state) => ({
      buildings: state.buildings.map((b) =>
        b.id === id ? { ...b, x, y, z, rotationY } : b
      ),
    })),

  updateBuildingCustomization: (id, patch) =>
    set((state) => ({
      buildings: state.buildings.map((b) =>
        b.id === id
          ? { ...b, customization: { ...(b.customization || {}), ...patch } }
          : b
      ),
    })),

  toggleDoorState: (id) => {
    let nextOpen = false;
    set((state) => ({
      buildings: state.buildings.map((b) => {
        if (b.id !== id) return b;
        nextOpen = !Boolean(b.state?.isOpen);
        return { ...b, state: { ...(b.state || {}), isOpen: nextOpen } };
      }),
    }));
    return nextOpen;
  },

  removeBuilding: (id) => {
    const state = get();
    const target = state.buildings.find((b) => b.id === id);
    if (!target) return null;
    // Partial material refund (~50%)
    const spec = BUILDING_SPECS[target.type];
    if (spec) {
      for (const c of spec.cost) {
        const refund = Math.max(1, Math.floor(c.amount * 0.5));
        state.addItem(c.itemId, refund);
      }
    }
    // Return stored items from chest to player inventory if any
    const stored = target.state?.storageSlots || [];
    for (const sl of stored) {
      if (sl) state.addItem(sl.itemId, sl.quantity);
    }
    set((prev) => ({
      buildings: prev.buildings.filter((b) => b.id !== id),
      activeCustomizeId: prev.activeCustomizeId === id ? null : prev.activeCustomizeId,
      activeStorageId: prev.activeStorageId === id ? null : prev.activeStorageId,
    }));
    return target;
  },

  transferToStorage: (buildingId, playerSlotIdx, qty) => {
    const state = get();
    const lang = state.settings.language;
    const pInv = state.inventory.map((s) => (s ? { ...s } : null));
    const pSlot = pInv[playerSlotIdx];
    if (!pSlot) return { ok: false };

    const bIdx = state.buildings.findIndex((b) => b.id === buildingId);
    if (bIdx < 0) return { ok: false };
    const b = state.buildings[bIdx];
    const cap = BUILDING_SPECS[b.type].storageCapacity || 12;
    const sSlots = Array.from({ length: cap }, (_, i) => {
      const sl = b.state?.storageSlots?.[i];
      return sl ? { ...sl } : null;
    });

    const moveQty = qty ? Math.min(qty, pSlot.quantity) : pSlot.quantity;
    let remaining = moveQty;
    const maxStack = ITEMS[pSlot.itemId].maxStack;

    // Stack onto existing storage slots
    for (let i = 0; i < sSlots.length && remaining > 0; i++) {
      const sl = sSlots[i];
      if (sl && sl.itemId === pSlot.itemId && sl.quantity < maxStack) {
        const add = Math.min(maxStack - sl.quantity, remaining);
        sl.quantity += add;
        remaining -= add;
      }
    }
    // Place in empty storage slots
    for (let i = 0; i < sSlots.length && remaining > 0; i++) {
      if (!sSlots[i]) {
        const add = Math.min(maxStack, remaining);
        sSlots[i] = { itemId: pSlot.itemId, quantity: add };
        remaining -= add;
      }
    }

    const moved = moveQty - remaining;
    if (moved <= 0) return { ok: false, msg: UI_TEXT[lang].storageFull };

    pSlot.quantity -= moved;
    if (pSlot.quantity <= 0) pInv[playerSlotIdx] = null;

    const nextBuildings = state.buildings.map((it, idx) =>
      idx === bIdx ? { ...it, state: { ...(it.state || {}), storageSlots: sSlots } } : it
    );
    set({ inventory: pInv, buildings: nextBuildings });
    return { ok: true };
  },

  transferFromStorage: (buildingId, storageSlotIdx, qty) => {
    const state = get();
    const lang = state.settings.language;
    const bIdx = state.buildings.findIndex((b) => b.id === buildingId);
    if (bIdx < 0) return { ok: false };
    const b = state.buildings[bIdx];
    const cap = BUILDING_SPECS[b.type].storageCapacity || 12;
    const sSlots = Array.from({ length: cap }, (_, i) => {
      const sl = b.state?.storageSlots?.[i];
      return sl ? { ...sl } : null;
    });
    const sSlot = sSlots[storageSlotIdx];
    if (!sSlot) return { ok: false };

    const take = qty ? Math.min(qty, sSlot.quantity) : sSlot.quantity;
    const added = state.addItem(sSlot.itemId, take);
    if (added <= 0) return { ok: false, msg: UI_TEXT[lang].inventoryFull };

    sSlot.quantity -= added;
    if (sSlot.quantity <= 0) sSlots[storageSlotIdx] = null;

    const nextBuildings = state.buildings.map((it, idx) =>
      idx === bIdx ? { ...it, state: { ...(it.state || {}), storageSlots: sSlots } } : it
    );
    set({ buildings: nextBuildings });
    return { ok: true };
  },

  setHud: (hud) => set({ hud }),

  pushToast: (text, tone = 'info') => {
    const id = toastSeq++;
    set((state) => ({ toasts: [...state.toasts.slice(-3), { id, text, tone }] }));
    window.setTimeout(() => {
      get().dismissToast(id);
    }, 3200);
  },

  dismissToast: (id) =>
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),

  pushFloatingFeedback: (itemId, text) => {
    const id = feedbackSeq++;
    set((state) => ({ floatingFeedback: [...state.floatingFeedback.slice(-4), { id, itemId, text }] }));
    window.setTimeout(() => {
      set((state) => ({ floatingFeedback: state.floatingFeedback.filter((f) => f.id !== id) }));
    }, 1500);
  },

  showRegionBanner: (regionBanner) => {
    set({ regionBanner });
    window.setTimeout(() => {
      if (get().regionBanner === regionBanner) set({ regionBanner: null });
    }, 3100);
  },

  showQuestBanner: (questBanner) => {
    set({ questBanner });
    window.setTimeout(() => {
      if (get().questBanner === questBanner) set({ questBanner: null });
    }, 3600);
  },

  setActiveClueModal: (activeClueModal) => set({ activeClueModal }),

  markRegionDiscovered: (region) => {
    const current = get().discoveredRegions;
    if (current.includes(region)) return false;
    set({ discoveredRegions: [...current, region] });
    return true;
  },

  markWildlifeDiscovered: (speciesId) => {
    const current = get().discoveredWildlife;
    if (current.includes(speciesId)) return false;
    set({ discoveredWildlife: [...current, speciesId] });
    return true;
  },

  markExploredCell: (cellIndex) => {
    const cells = get().exploredCells;
    if (!cells.includes(cellIndex)) {
      set({ exploredCells: [...cells, cellIndex] });
    }
  },

  setQuestProgress: (id, value, additive = false) => {
    const quests = get().quests.map((q) => ({ ...q }));
    const idx = quests.findIndex((q) => q.id === id);
    if (idx < 0) return null;
    const qs = quests[idx];
    if (qs.status === 'completed') return null;
    const def = QUESTS.find((q) => q.id === id)!;
    qs.progress = Math.min(def.target, additive ? qs.progress + value : Math.max(qs.progress, value));

    let completedId: QuestId | null = null;
    if (qs.status === 'active' && qs.progress >= def.target) {
      qs.status = 'completed';
      qs.completedAt = Date.now();
      completedId = id;
      // Grant rewards
      for (const rw of def.rewardItems) {
        get().addItem(rw.itemId, rw.amount);
      }
      // Unlock next quest progressively
      const next = quests[idx + 1];
      if (next && next.status === 'locked') {
        next.status = 'active';
      }
      if (id === 'q8_island_zero') {
        set({ storyComplete: true });
      }
    }
    set({ quests });
    return completedId;
  },

  addClueFound: (clueId) => {
    const list = get().cluesFound;
    if (list.includes(clueId)) return false;
    set({ cluesFound: [...list, clueId] });
    return true;
  },

  unlockVault: () => set({ vaultUnlocked: true }),

  setDepletedNode: (id, respawnAt) =>
    set((state) => ({ depletedNodeIds: { ...state.depletedNodeIds, [id]: respawnAt } })),

  clearDepletedNode: (id) =>
    set((state) => {
      const next = { ...state.depletedNodeIds };
      delete next[id];
      return { depletedNodeIds: next };
    }),

  addWoodTotal: (n) => set((state) => ({ woodCollectedTotal: state.woodCollectedTotal + n })),
  addBeachDistance: (n) => set((state) => ({ beachExploredDistance: state.beachExploredDistance + n })),

  recordDiscovery: (id) => {
    const state = get();
    if (state.discoveriesFound.some((d) => d.id === id)) return false;
    const def = DISCOVERIES.find((d) => d.id === id);
    const nextFound = [...state.discoveriesFound, { id, discoveredAt: Date.now() }];
    set({ discoveriesFound: nextFound, selectedDiscoveryId: id });
    if (def) {
      if (def.isSymbol) {
        const symCount = nextFound.filter((f) => DISCOVERIES.find((d) => d.id === f.id)?.isSymbol).length;
        state.advanceAdventureQuest('dq_symbols', symCount, false);
        state.advanceAdventureQuest('mq3_forgotten_symbols', Math.min(2, symCount), false);
      }
      if (def.isDocument) {
        const docCount = nextFound.filter((f) => DISCOVERIES.find((d) => d.id === f.id)?.isDocument).length;
        state.advanceAdventureQuest('dq_archives', docCount, false);
      }
      if (def.regionId === 'crystal_lake') {
        const lakeCount = nextFound.filter((f) => DISCOVERIES.find((d) => d.id === f.id)?.regionId === 'crystal_lake').length;
        state.advanceAdventureQuest('eq_lake_mystery', lakeCount, false);
      }
      if (def.regionId === 'mountain_peak') {
        const peakCount = nextFound.filter((f) => DISCOVERIES.find((d) => d.id === f.id)?.regionId === 'mountain_peak').length;
        state.advanceAdventureQuest('eq_mountain_view', peakCount, false);
      }
    }
    return true;
  },

  setActivePuzzleId: (activePuzzleId) => set({ activePuzzleId }),
  setSelectedDiscoveryId: (selectedDiscoveryId) => set({ selectedDiscoveryId }),

  markPuzzleSolved: (id) => {
    const state = get();
    if (state.solvedPuzzles.includes(id)) return false;
    set({ solvedPuzzles: [...state.solvedPuzzles, id] });
    if (id === 'symbol_puzzle') {
      state.advanceAdventureQuest('mq3_forgotten_symbols', 3, false);
    } else if (id === 'ancient_door_puzzle') {
      state.openCaveDoor();
    } else if (id === 'energy_puzzle') {
      state.restoreBasePower();
    } else if (id === 'terminal_puzzle') {
      state.activateMainTerminal();
    }
    return true;
  },

  activateRadio: () => {
    if (get().radioActivated) return false;
    set({ radioActivated: true, storyStage: Math.max(get().storyStage, 2) });
    get().advanceAdventureQuest('mq2_strange_signal', 1, false);
    get().startCinematic('signal_found');
    return true;
  },

  openCaveDoor: () => {
    if (get().caveDoorOpen) return false;
    set({ caveDoorOpen: true, storyStage: Math.max(get().storyStage, 4) });
    get().advanceAdventureQuest('mq4_hidden_cave', 1, false);
    get().startCinematic('ancient_door_open');
    return true;
  },

  restoreBasePower: () => {
    if (get().basePowerOn) return false;
    set({ basePowerOn: true, storyStage: Math.max(get().storyStage, 5) });
    get().advanceAdventureQuest('mq5_lost_base', 1, false);
    return true;
  },

  activateMainTerminal: () => {
    if (get().terminalActivated) return false;
    set({
      terminalActivated: true,
      vaultUnlocked: true,
      storyComplete: true,
      storyStage: 6,
    });
    get().advanceAdventureQuest('mq5_lost_base', 2, false);
    get().startCinematic('terminal_activated');
    return true;
  },

  setTrackedQuestId: (trackedQuestId) => set({ trackedQuestId }),

  activateAdventureQuest: (id) => {
    set((state) => ({
      trackedQuestId: id,
      adventureQuests: state.adventureQuests.map((q) => {
        if (q.id === id && q.status === 'available') return { ...q, status: 'active' };
        return q;
      }),
    }));
  },

  advanceAdventureQuest: (id, value, additive = false) => {
    const state = get();
    const def = ADVENTURE_QUESTS.find((q) => q.id === id);
    if (!def) return null;
    const list = state.adventureQuests.map((q) => ({ ...q }));
    const idx = list.findIndex((q) => q.id === id);
    if (idx < 0) return null;
    const qs = list[idx];
    if (qs.status === 'completed') return null;
    if (qs.status === 'locked' && def.category === 'main') return null;

    const nextProg = Math.min(def.target, additive ? qs.progress + value : Math.max(qs.progress, value));
    qs.progress = nextProg;
    if (qs.status === 'available') qs.status = 'active';

    let completedId: string | null = null;
    let nextTracked = state.trackedQuestId;
    let nextRecipes = state.unlockedRecipes;

    if (qs.progress >= def.target) {
      qs.status = 'completed';
      qs.completedAt = Date.now();
      completedId = id;
      for (const rw of def.rewardItems) {
        get().addItem(rw.itemId, rw.amount);
      }
      if (def.rewardRecipes?.length) {
        const merged = new Set([...nextRecipes, ...def.rewardRecipes]);
        nextRecipes = Array.from(merged);
      }
      // Unlock next sequential main quest
      const nextMain = ADVENTURE_QUESTS.find((q) => q.prerequisiteId === id);
      if (nextMain) {
        const nq = list.find((it) => it.id === nextMain.id);
        if (nq && nq.status === 'locked') {
          nq.status = 'active';
          nextTracked = nq.id;
        }
      }
      if (def.category === 'main') {
        const stage = Math.max(state.storyStage, def.order + 1);
        set({ storyStage: stage });
      }
    }

    set({ adventureQuests: list, trackedQuestId: nextTracked, unlockedRecipes: nextRecipes });
    return completedId;
  },

  startCinematic: (id, force = false) => {
    const state = get();
    if (!force && state.seenCinematics.includes(id)) return false;
    const def = CINEMATICS[id];
    set({
      seenCinematics: state.seenCinematics.includes(id) ? state.seenCinematics : [...state.seenCinematics, id],
      activeCinematic: {
        id,
        progress: 0,
        duration: def.duration,
        title: def.title,
        subtitle: def.subtitle,
      },
    });
    return true;
  },

  updateCinematicProgress: (progress) =>
    set((state) =>
      state.activeCinematic ? { activeCinematic: { ...state.activeCinematic, progress } } : {}
    ),

  finishCinematic: () => set({ activeCinematic: null }),

  toggleQuestHudVisible: () => set((state) => ({ questHudVisible: !state.questHudVisible })),

  resetForNewGame: (customization, slotId) =>
    set({
      customization: { ...customization },
      currentSlotId: slotId,
      inventory: makeStarterInventory(),
      quickbarSelected: 0,
      buildings: [],
      quests: createInitialQuests(),
      discoveredRegions: ['sunny_beach'],
      discoveredWildlife: [],
      exploredCells: [],
      cluesFound: [],
      vaultUnlocked: false,
      storyComplete: false,
      activeClueModal: null,
      discoveriesFound: [],
      solvedPuzzles: [],
      seenCinematics: [],
      radioActivated: false,
      caveDoorOpen: false,
      basePowerOn: false,
      terminalActivated: false,
      adventureQuests: createInitialAdventureQuests(),
      trackedQuestId: 'mq1_first_steps',
      storyStage: 1,
      unlockedRecipes: [],
      activePuzzleId: null,
      selectedDiscoveryId: null,
      activeCinematic: null,
      buildModeType: null,
      movingBuildingId: null,
      activeStorageId: null,
      activeCustomizeId: null,
      craftingAtWorkbench: false,
      depletedNodeIds: {},
      droppedItems: [],
      floatingFeedback: [],
      woodCollectedTotal: 0,
      beachExploredDistance: 0,
      hud: { ...defaultHud },
      activePanel: 'none',
    }),

  applyLoadedSave: (data) =>
    set({
      currentSlotId: data.slotId,
      customization: { ...DEFAULT_CUSTOMIZATION, ...data.customization },
      inventory: data.inventory.length === INVENTORY_CAPACITY ? data.inventory : makeStarterInventory(),
      quickbarSelected: data.quickbarSelected ?? 0,
      buildings: data.buildings || [],
      quests: data.quests?.length ? data.quests : createInitialQuests(),
      discoveredRegions: data.discoveredRegions?.length ? data.discoveredRegions : ['sunny_beach'],
      discoveredWildlife: Array.isArray(data.discoveredWildlife) ? data.discoveredWildlife : [],
      exploredCells: data.exploredCells || [],
      cluesFound: data.cluesFound || [],
      vaultUnlocked: Boolean(data.vaultUnlocked),
      storyComplete: Boolean(data.storyComplete),
      discoveriesFound: Array.isArray(data.discoveriesFound) ? data.discoveriesFound : [],
      solvedPuzzles: Array.isArray(data.solvedPuzzles) ? data.solvedPuzzles : [],
      seenCinematics: Array.isArray(data.seenCinematics) ? data.seenCinematics : [],
      radioActivated: Boolean(data.radioActivated),
      caveDoorOpen: Boolean(data.caveDoorOpen),
      basePowerOn: Boolean(data.basePowerOn),
      terminalActivated: Boolean(data.terminalActivated),
      adventureQuests:
        Array.isArray(data.adventureQuests) && data.adventureQuests.length > 0
          ? data.adventureQuests
          : createInitialAdventureQuests(),
      trackedQuestId: data.trackedQuestId || 'mq1_first_steps',
      storyStage: data.storyStage ?? 1,
      unlockedRecipes: Array.isArray(data.unlockedRecipes) ? data.unlockedRecipes : [],
      activePuzzleId: null,
      selectedDiscoveryId: null,
      activeCinematic: null,
      depletedNodeIds: data.depletedNodeIds || {},
      droppedItems: Array.isArray(data.droppedItems) ? data.droppedItems : [],
      floatingFeedback: [],
      woodCollectedTotal: data.woodCollectedTotal || 0,
      beachExploredDistance: data.beachExploredDistance || 0,
      buildModeType: null,
      movingBuildingId: null,
      activeStorageId: null,
      activeCustomizeId: null,
      craftingAtWorkbench: false,
      activePanel: 'none',
      hud: {
        ...defaultHud,
        playerX: data.playerPos[0],
        playerY: data.playerPos[1],
        playerZ: data.playerPos[2],
        playerYaw: data.playerYaw || 0,
        timeOfDay: data.timeOfDay ?? 8.5,
        day: data.day ?? 1,
        weather: data.weather ?? 'sunny',
        stats: { ...data.stats },
      },
    }),
}));
