import { create } from 'zustand';
import type {
  ChatMessage,
  ConnectionStatus,
  CoopQuestState,
  FriendRequest,
  PlayerProfile,
  RemotePlayerState,
  TradeSession,
  WorldFullState,
  WorldSummary,
} from '../game/multiplayer/mpTypes';
import type { InventorySlot, PlacedBuilding } from '../game/types';

export interface FriendSummary {
  playerId: string;
  username: string;
  avatarColor: string;
  level: number;
  online: boolean;
  currentWorldId?: string | null;
}

export interface IncomingInvite {
  fromName: string;
  worldName: string;
  inviteCode: string;
}

export interface MpStoreState {
  token: string | null; // Kept strictly in JS memory
  profile: PlayerProfile | null;
  status: ConnectionStatus;
  pingMs: number;
  inMultiplayerWorld: boolean;
  isLobbyOpen: boolean;

  publicWorlds: WorldSummary[];
  activeWorld: WorldFullState | null;
  remotePlayers: Record<string, RemotePlayerState>;
  coopQuests: CoopQuestState[];
  sharedStorage: (InventorySlot | null)[];

  friends: FriendSummary[];
  incomingRequests: FriendRequest[];
  outgoingRequests: FriendRequest[];
  searchResults: FriendSummary[];

  chatMessages: ChatMessage[];
  chatOpen: boolean;
  activeTrade: TradeSession | null;
  pendingInvite: IncomingInvite | null;
  lastError: string | null;

  setToken: (token: string | null) => void;
  setProfile: (profile: PlayerProfile | null) => void;
  setStatus: (status: ConnectionStatus) => void;
  setPingMs: (pingMs: number) => void;
  setInMultiplayerWorld: (v: boolean) => void;
  setIsLobbyOpen: (v: boolean) => void;

  setPublicWorlds: (worlds: WorldSummary[]) => void;
  setActiveWorld: (world: WorldFullState | null) => void;
  patchActiveWorldMeta: (meta: WorldSummary) => void;
  upsertRemotePlayer: (player: RemotePlayerState) => void;
  updateRemoteTransform: (
    playerId: string,
    x: number,
    y: number,
    z: number,
    yaw: number,
    animState: RemotePlayerState['animState']
  ) => void;
  setRemoteEmote: (playerId: string, emote: RemotePlayerState['emote'], emoteAt: number) => void;
  removeRemotePlayer: (playerId: string) => void;
  setCoopQuests: (quests: CoopQuestState[]) => void;
  setSharedStorage: (slots: (InventorySlot | null)[]) => void;
  addWorldBuilding: (b: PlacedBuilding) => void;
  removeWorldBuilding: (id: string) => void;

  setFriendsData: (f: FriendSummary[], inc: FriendRequest[], out: FriendRequest[]) => void;
  setSearchResults: (r: FriendSummary[]) => void;

  addChatMessage: (msg: ChatMessage) => void;
  mergeChatHistory: (msgs: ChatMessage[]) => void;
  setChatOpen: (open: boolean) => void;
  setActiveTrade: (trade: TradeSession | null) => void;
  setPendingInvite: (inv: IncomingInvite | null) => void;
  setLastError: (err: string | null) => void;
}

export const useMpStore = create<MpStoreState>((set) => ({
  token: null,
  profile: null,
  status: 'disconnected',
  pingMs: 0,
  inMultiplayerWorld: false,
  isLobbyOpen: false,

  publicWorlds: [],
  activeWorld: null,
  remotePlayers: {},
  coopQuests: [],
  sharedStorage: Array(24).fill(null),

  friends: [],
  incomingRequests: [],
  outgoingRequests: [],
  searchResults: [],

  chatMessages: [],
  chatOpen: false,
  activeTrade: null,
  pendingInvite: null,
  lastError: null,

  setToken: (token) => set({ token }),
  setProfile: (profile) => set({ profile }),
  setStatus: (status) => set({ status }),
  setPingMs: (pingMs) => set({ pingMs }),
  setInMultiplayerWorld: (inMultiplayerWorld) => set({ inMultiplayerWorld }),
  setIsLobbyOpen: (isLobbyOpen) => set({ isLobbyOpen }),

  setPublicWorlds: (publicWorlds) => set({ publicWorlds }),
  setActiveWorld: (world) =>
    set(() => {
      if (!world) {
        return {
          activeWorld: null,
          remotePlayers: {},
          coopQuests: [],
          sharedStorage: Array(24).fill(null),
          inMultiplayerWorld: false,
        };
      }
      const map: Record<string, RemotePlayerState> = {};
      for (const p of world.players) map[p.playerId] = p;
      return {
        activeWorld: world,
        remotePlayers: map,
        coopQuests: world.coopQuests || [],
        sharedStorage: world.sharedStorage || Array(24).fill(null),
      };
    }),
  patchActiveWorldMeta: (meta) =>
    set((state) => ({
      activeWorld: state.activeWorld ? { ...state.activeWorld, ...meta } : null,
    })),

  upsertRemotePlayer: (player) =>
    set((state) => ({
      remotePlayers: { ...state.remotePlayers, [player.playerId]: player },
    })),
  updateRemoteTransform: (playerId, x, y, z, yaw, animState) =>
    set((state) => {
      const existing = state.remotePlayers[playerId];
      if (!existing) return {};
      return {
        remotePlayers: {
          ...state.remotePlayers,
          [playerId]: { ...existing, x, y, z, yaw, animState, updatedAt: Date.now() },
        },
      };
    }),
  setRemoteEmote: (playerId, emote, emoteAt) =>
    set((state) => {
      const existing = state.remotePlayers[playerId];
      if (!existing) return {};
      return {
        remotePlayers: {
          ...state.remotePlayers,
          [playerId]: { ...existing, emote, emoteAt },
        },
      };
    }),
  removeRemotePlayer: (playerId) =>
    set((state) => {
      const next = { ...state.remotePlayers };
      delete next[playerId];
      return { remotePlayers: next };
    }),
  setCoopQuests: (coopQuests) => set({ coopQuests }),
  setSharedStorage: (sharedStorage) => set({ sharedStorage }),
  addWorldBuilding: (b) =>
    set((state) => {
      if (!state.activeWorld || state.activeWorld.buildings.some((it) => it.id === b.id)) return {};
      return {
        activeWorld: {
          ...state.activeWorld,
          buildings: [...state.activeWorld.buildings, b],
        },
      };
    }),
  removeWorldBuilding: (id) =>
    set((state) => {
      if (!state.activeWorld) return {};
      return {
        activeWorld: {
          ...state.activeWorld,
          buildings: state.activeWorld.buildings.filter((it) => it.id !== id),
        },
      };
    }),

  setFriendsData: (friends, incomingRequests, outgoingRequests) =>
    set({ friends, incomingRequests, outgoingRequests }),
  setSearchResults: (searchResults) => set({ searchResults }),

  addChatMessage: (msg) =>
    set((state) => {
      if (state.chatMessages.some((m) => m.id === msg.id)) return {};
      return { chatMessages: [...state.chatMessages.slice(-119), msg] };
    }),
  mergeChatHistory: (msgs) =>
    set((state) => {
      const ids = new Set(state.chatMessages.map((m) => m.id));
      const added = msgs.filter((m) => !ids.has(m.id));
      if (!added.length) return {};
      return { chatMessages: [...state.chatMessages, ...added].slice(-120) };
    }),
  setChatOpen: (chatOpen) => set({ chatOpen }),
  setActiveTrade: (activeTrade) => set({ activeTrade }),
  setPendingInvite: (pendingInvite) => set({ pendingInvite }),
  setLastError: (lastError) => set({ lastError }),
}));
