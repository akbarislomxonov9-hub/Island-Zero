import type {
  CharacterAnimState,
  CharacterCustomization,
  InventorySlot,
  PlacedBuilding,
} from '../types';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';
export type PlayerRole = 'owner' | 'moderator' | 'member';
export type ChatChannel = 'global' | 'world' | 'nearby' | 'private';
export type EmoteType = 'wave' | 'greet' | 'sit' | 'dance' | 'point';

export interface WorldPermissions {
  canBuild: boolean;
  canEdit: boolean;
  canRemove: boolean;
  canAccessStorage: boolean;
  canInvite: boolean;
}

export interface PlayerProfile {
  playerId: string;
  username: string;
  avatarColor: string;
  level: number;
  totalPlaytimeSec: number;
  achievements: string[];
  appearance: CharacterCustomization;
  online?: boolean;
  currentWorldId?: string | null;
  allowInvites: boolean;
  allowInteractions: boolean;
  blockedIds: string[];
}

export interface FriendRequest {
  id: string;
  fromId: string;
  fromName: string;
  toId: string;
  createdAt: number;
}

export interface RemotePlayerState {
  playerId: string;
  username: string;
  role: PlayerRole;
  appearance: CharacterCustomization;
  x: number;
  y: number;
  z: number;
  yaw: number;
  animState: CharacterAnimState | EmoteType;
  emote?: EmoteType | null;
  emoteAt?: number;
  updatedAt: number;
}

export interface CoopQuestState {
  id: string;
  kind: 'shared' | 'team';
  titleUz: string;
  titleEn: string;
  progress: number;
  target: number;
  completed: boolean;
}

export interface WorldSummary {
  worldId: string;
  name: string;
  description: string;
  ownerId: string;
  ownerName: string;
  isPublic: boolean;
  hasPassword: boolean;
  allowFriends: boolean;
  maxPlayers: number;
  onlineCount: number;
  inviteCode: string;
  permissions: WorldPermissions;
  createdAt: number;
}

export interface WorldFullState extends WorldSummary {
  players: RemotePlayerState[];
  buildings: PlacedBuilding[];
  sharedStorage: (InventorySlot | null)[];
  depletedResources: Record<string, number>;
  coopQuests: CoopQuestState[];
  moderators: string[];
}

export interface ChatMessage {
  id: string;
  channel: ChatChannel;
  senderId: string;
  senderName: string;
  targetId?: string;
  worldId?: string | null;
  text: string;
  createdAt: number;
}

export interface TradeSession {
  id: string;
  worldId: string;
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  status: 'pending' | 'open' | 'completed' | 'cancelled';
  fromOffer: InventorySlot[];
  toOffer: InventorySlot[];
  fromConfirmed: boolean;
  toConfirmed: boolean;
  updatedAt: number;
}
