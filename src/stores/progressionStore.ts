import { create } from 'zustand';
import { createDefaultProgressionState } from '../game/progression/progressionData';
import type {
  AdminConfig,
  AdminLogEntry,
  LeaderboardEntry,
  ProgressionState,
  PublicProfileView,
  SeasonalEventDef,
} from '../game/progression/progressionTypes';

export interface ActiveEventInfo extends SeasonalEventDef {
  active: boolean;
}

export interface XpPopupItem {
  id: number;
  label: string;
  xp: number;
  coins: number;
}

export interface AchievementPopupItem {
  id: number;
  achievementId: string;
}

export interface LevelUpBanner {
  level: number;
  coins: number;
}

export interface ProgressionStoreState {
  state: ProgressionState;
  syncedWithServer: boolean;
  loading: boolean;
  error: string | null;
  activeEvent: ActiveEventInfo | null;
  serverConfig: AdminConfig | null;
  adminLogs: AdminLogEntry[];
  leaderboard: LeaderboardEntry[];
  myRank: number | null;
  totalLeaderboardPlayers: number;
  inspectedProfile: PublicProfileView | null;

  xpPopups: XpPopupItem[];
  achievementQueue: AchievementPopupItem[];
  levelUpBanner: LevelUpBanner | null;

  setState: (s: ProgressionState, synced?: boolean) => void;
  setLoading: (v: boolean) => void;
  setError: (e: string | null) => void;
  setActiveEvent: (ev: ActiveEventInfo | null) => void;
  setServerConfig: (cfg: AdminConfig | null) => void;
  setAdminLogs: (logs: AdminLogEntry[]) => void;
  setLeaderboard: (entries: LeaderboardEntry[], myRank: number | null, total: number) => void;
  setInspectedProfile: (p: PublicProfileView | null) => void;

  pushXpPopup: (label: string, xp: number, coins: number) => void;
  dismissXpPopup: (id: number) => void;
  pushAchievements: (ids: string[]) => void;
  dismissAchievement: () => void;
  setLevelUpBanner: (b: LevelUpBanner | null) => void;
}

let popupSeq = 1;

export const useProgressionStore = create<ProgressionStoreState>((set) => ({
  state: createDefaultProgressionState(),
  syncedWithServer: false,
  loading: false,
  error: null,
  activeEvent: null,
  serverConfig: null,
  adminLogs: [],
  leaderboard: [],
  myRank: null,
  totalLeaderboardPlayers: 0,
  inspectedProfile: null,

  xpPopups: [],
  achievementQueue: [],
  levelUpBanner: null,

  setState: (state, synced) =>
    set((prev) => ({
      state,
      syncedWithServer: synced !== undefined ? synced : prev.syncedWithServer,
    })),
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),
  setActiveEvent: (activeEvent) => set({ activeEvent }),
  setServerConfig: (serverConfig) => set({ serverConfig }),
  setAdminLogs: (adminLogs) => set({ adminLogs }),
  setLeaderboard: (leaderboard, myRank, totalLeaderboardPlayers) =>
    set({ leaderboard, myRank, totalLeaderboardPlayers }),
  setInspectedProfile: (inspectedProfile) => set({ inspectedProfile }),

  pushXpPopup: (label, xp, coins) =>
    set((s) => {
      if (xp <= 0 && coins <= 0) return {};
      const id = popupSeq++;
      const next = [...s.xpPopups.slice(-3), { id, label, xp, coins }];
      setTimeout(() => {
        useProgressionStore.getState().dismissXpPopup(id);
      }, 2800);
      return { xpPopups: next };
    }),
  dismissXpPopup: (id) =>
    set((s) => ({ xpPopups: s.xpPopups.filter((p) => p.id !== id) })),
  pushAchievements: (ids) =>
    set((s) => {
      if (!ids.length) return {};
      const added = ids.map((achievementId) => ({ id: popupSeq++, achievementId }));
      return { achievementQueue: [...s.achievementQueue, ...added] };
    }),
  dismissAchievement: () =>
    set((s) => ({ achievementQueue: s.achievementQueue.slice(1) })),
  setLevelUpBanner: (levelUpBanner) => {
    set({ levelUpBanner });
    if (levelUpBanner) {
      setTimeout(() => {
        const cur = useProgressionStore.getState().levelUpBanner;
        if (cur?.level === levelUpBanner.level) {
          useProgressionStore.getState().setLevelUpBanner(null);
        }
      }, 4200);
    }
  },
}));
