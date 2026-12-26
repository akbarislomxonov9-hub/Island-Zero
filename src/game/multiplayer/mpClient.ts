import { useGameStore } from '../../stores/gameStore';
import { useMpStore } from '../../stores/mpStore';
import type { CharacterAnimState, CharacterCustomization, InventorySlot, ItemId, PlacedBuilding } from '../types';
import type { ChatChannel, EmoteType, WorldFullState, WorldPermissions, WorldSummary } from './mpTypes';

export interface MpEventHooks {
  onBuildingAdded?: (b: PlacedBuilding) => void;
  onBuildingRemoved?: (id: string) => void;
  onResourceDepleted?: (nodeId: string, respawnAt: number) => void;
  onWorldEntered?: (world: WorldFullState) => void;
  onKicked?: () => void;
}

const PLAYER_ID_KEY = 'island_zero_mp_player_id';

class MultiplayerClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private lastMoveSentAt = 0;
  private hooks: MpEventHooks = {};
  private manualClose = false;
  private pendingWorldId: string | null = null;

  public setHooks(hooks: MpEventHooks): void {
    this.hooks = hooks;
  }

  private getSavedPlayerId(): string | undefined {
    try {
      return localStorage.getItem(PLAYER_ID_KEY) || undefined;
    } catch {
      return undefined;
    }
  }

  private savePlayerId(id: string): void {
    try {
      localStorage.setItem(PLAYER_ID_KEY, id);
    } catch {
      // ignore
    }
  }

  private authHeaders(): HeadersInit {
    const token = useMpStore.getState().token;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  }

  public async ensureSession(appearance?: CharacterCustomization, username?: string): Promise<boolean> {
    const mp = useMpStore.getState();
    const gs = useGameStore.getState();
    const app = appearance || gs.customization;
    const uname = (username || app.name || 'Sardor').trim();
    try {
      const res = await fetch('/api/mp/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: mp.profile?.playerId || this.getSavedPlayerId(),
          username: uname,
          appearance: app,
          allowInvites: mp.profile?.allowInvites ?? true,
          allowInteractions: mp.profile?.allowInteractions ?? true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        mp.setLastError(data.error || 'Profile error');
        return false;
      }
      this.savePlayerId(data.profile.playerId);
      mp.setToken(data.token);
      mp.setProfile(data.profile);
      mp.setLastError(null);
      this.connectSocket();
      return true;
    } catch {
      mp.setLastError('Server bilan bog‘lanib bo‘lmadi');
      return false;
    }
  }

  public connectSocket(): void {
    const mp = useMpStore.getState();
    if (!mp.token) return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) return;

    this.manualClose = false;
    mp.setStatus(mp.status === 'connected' ? 'reconnecting' : 'connecting');
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws?token=${encodeURIComponent(mp.token)}`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      useMpStore.getState().setStatus('connected');
      useMpStore.getState().setLastError(null);
      if (this.pingTimer) clearInterval(this.pingTimer);
      this.pingTimer = window.setInterval(() => {
        this.send({ type: 'ping', ts: Date.now() });
      }, 5000);
      this.send({ type: 'ping', ts: Date.now() });

      // Rejoin active world automatically on reconnect
      const activeId = this.pendingWorldId || useMpStore.getState().activeWorld?.worldId;
      if (activeId) {
        const hud = useGameStore.getState().hud;
        this.send({
          type: 'world:join',
          worldId: activeId,
          x: hud.playerX,
          y: hud.playerY,
          z: hud.playerZ,
          yaw: hud.playerYaw,
        });
      }
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data));
        this.handleMessage(msg);
      } catch {
        // ignore malformed packet
      }
    };

    ws.onclose = () => {
      if (this.pingTimer) clearInterval(this.pingTimer);
      this.pingTimer = null;
      this.ws = null;
      if (this.manualClose) {
        useMpStore.getState().setStatus('disconnected');
        return;
      }
      useMpStore.getState().setStatus('reconnecting');
      this.reconnectTimer = window.setTimeout(() => this.connectSocket(), 2500);
    };
  }

  public disconnect(): void {
    this.manualClose = true;
    this.pendingWorldId = null;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.ws?.close();
    this.ws = null;
    useMpStore.getState().setStatus('disconnected');
  }

  private send(payload: unknown): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  private handleMessage(msg: Record<string, unknown>): void {
    const mp = useMpStore.getState();
    const gs = useGameStore.getState();
    const type = String(msg.type || '');

    switch (type) {
      case 'pong':
        if (typeof msg.ts === 'number') mp.setPingMs(Math.max(1, Date.now() - msg.ts));
        break;
      case 'error':
        gs.pushToast(String(msg.message || 'Server error'), 'warning');
        mp.setLastError(String(msg.message || ''));
        break;
      case 'world:state': {
        const world = msg.world as WorldFullState;
        mp.setActiveWorld(world);
        if (this.hooks.onWorldEntered) this.hooks.onWorldEntered(world);
        break;
      }
      case 'world:updated':
        mp.patchActiveWorldMeta(msg.world as WorldSummary);
        break;
      case 'world:closed':
      case 'world:kicked':
        this.pendingWorldId = null;
        mp.setActiveWorld(null);
        mp.setInMultiplayerWorld(false);
        gs.pushToast(type === 'world:kicked' ? 'Siz dunyodan chiqarildingiz' : 'Dunyo yopildi', 'warning');
        this.hooks.onKicked?.();
        break;
      case 'player:joined':
        mp.upsertRemotePlayer(msg.player as WorldFullState['players'][number]);
        break;
      case 'player:moved':
        mp.updateRemoteTransform(
          String(msg.playerId),
          Number(msg.x),
          Number(msg.y),
          Number(msg.z),
          Number(msg.yaw),
          String(msg.animState) as CharacterAnimState
        );
        break;
      case 'player:emote':
        mp.setRemoteEmote(String(msg.playerId), msg.emote as EmoteType, Number(msg.emoteAt));
        break;
      case 'player:left':
        mp.removeRemotePlayer(String(msg.playerId));
        break;
      case 'building:added': {
        const b = msg.building as PlacedBuilding;
        mp.addWorldBuilding(b);
        this.hooks.onBuildingAdded?.(b);
        break;
      }
      case 'building:removed': {
        const bid = String(msg.buildingId);
        mp.removeWorldBuilding(bid);
        this.hooks.onBuildingRemoved?.(bid);
        break;
      }
      case 'resource:depleted':
        this.hooks.onResourceDepleted?.(String(msg.nodeId), Number(msg.respawnAt));
        break;
      case 'storage:updated':
        mp.setSharedStorage(msg.sharedStorage as (InventorySlot | null)[]);
        break;
      case 'storage:granted':
        gs.addItem(msg.itemId as ItemId, Number(msg.quantity));
        break;
      case 'coop:quests':
        mp.setCoopQuests(msg.coopQuests as WorldFullState['coopQuests']);
        break;
      case 'chat:history':
        mp.mergeChatHistory(msg.messages as Parameters<typeof mp.mergeChatHistory>[0]);
        break;
      case 'chat:message':
        mp.addChatMessage(msg.message as Parameters<typeof mp.addChatMessage>[0]);
        break;
      case 'friend:request':
        this.refreshFriends();
        gs.pushToast(`Do‘stlik so‘rovi: ${(msg.request as { fromName: string }).fromName}`, 'info');
        break;
      case 'invite:received':
        mp.setPendingInvite({
          fromName: String(msg.fromName),
          worldName: String(msg.worldName),
          inviteCode: String(msg.inviteCode),
        });
        break;
      case 'trade:updated': {
        const trade = msg.trade as Parameters<typeof mp.setActiveTrade>[0];
        if (trade && (trade.status === 'cancelled' || trade.status === 'completed')) {
          mp.setActiveTrade(null);
          gs.pushToast(
            trade.status === 'completed' ? 'Savdo muvaffaqiyatli yakunlandi!' : 'Savdo bekor qilindi',
            trade.status === 'completed' ? 'success' : 'info'
          );
        } else {
          mp.setActiveTrade(trade);
        }
        break;
      }
      case 'trade:commit': {
        const give = (msg.give as InventorySlot[]) || [];
        const receive = (msg.receive as InventorySlot[]) || [];
        for (const it of give) gs.removeItem(it.itemId, it.quantity);
        for (const it of receive) gs.addItem(it.itemId, it.quantity);
        break;
      }
    }
  }

  public async fetchPublicWorlds(): Promise<void> {
    try {
      const res = await fetch('/api/mp/worlds');
      const data = await res.json();
      if (res.ok) useMpStore.getState().setPublicWorlds(data.worlds || []);
    } catch {
      // ignore
    }
  }

  public async createWorld(opts: {
    name: string;
    description: string;
    isPublic: boolean;
    allowFriends: boolean;
    maxPlayers: number;
    password?: string;
  }): Promise<WorldSummary | null> {
    if (!(await this.ensureSession())) return null;
    try {
      const res = await fetch('/api/mp/worlds', {
        method: 'POST',
        headers: this.authHeaders(),
        body: JSON.stringify(opts),
      });
      const data = await res.json();
      if (!res.ok) {
        useMpStore.getState().setLastError(data.error || 'Error creating world');
        return null;
      }
      await this.fetchPublicWorlds();
      return data.world as WorldSummary;
    } catch {
      return null;
    }
  }

  public async joinWorld(worldIdOrCode: string, password?: string): Promise<boolean> {
    if (!(await this.ensureSession())) return false;
    try {
      const res = await fetch('/api/mp/worlds/join', {
        method: 'POST',
        headers: this.authHeaders(),
        body: JSON.stringify({ worldIdOrCode, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        useMpStore.getState().setLastError(data.error || 'Cannot join world');
        return false;
      }
      const world = data.world as WorldFullState;
      this.pendingWorldId = world.worldId;
      useMpStore.getState().setActiveWorld(world);
      useMpStore.getState().setIsLobbyOpen(true);
      this.send({ type: 'world:join', worldId: world.worldId, x: 0, y: 2, z: 56, yaw: Math.PI });
      return true;
    } catch {
      useMpStore.getState().setLastError('Network error');
      return false;
    }
  }

  public enterWorld(): void {
    const world = useMpStore.getState().activeWorld;
    if (!world) return;
    useMpStore.getState().setIsLobbyOpen(false);
    useMpStore.getState().setInMultiplayerWorld(true);
    this.send({ type: 'world:join', worldId: world.worldId, x: 0, y: 2, z: 56, yaw: Math.PI });
  }

  public leaveWorld(): void {
    this.pendingWorldId = null;
    this.send({ type: 'world:leave' });
    useMpStore.getState().setActiveWorld(null);
    useMpStore.getState().setInMultiplayerWorld(false);
    useMpStore.getState().setIsLobbyOpen(false);
  }

  public sendMove(x: number, y: number, z: number, yaw: number, animState: string): void {
    if (!useMpStore.getState().inMultiplayerWorld) return;
    const now = performance.now();
    if (now - this.lastMoveSentAt < 65) return; // ~15 Hz throttled updates
    this.lastMoveSentAt = now;
    this.send({ type: 'player:move', x, y, z, yaw, animState });
  }

  public sendEmote(emote: EmoteType): void {
    this.send({ type: 'player:emote', emote });
  }

  public claimResource(nodeId: string): void {
    this.send({ type: 'resource:harvest', nodeId });
  }

  public syncBuildingAdd(b: PlacedBuilding): void {
    this.send({ type: 'building:add', building: b });
  }

  public syncBuildingRemove(buildingId: string): void {
    this.send({ type: 'building:remove', buildingId });
  }

  public syncRegionDiscovered(regionId: string): void {
    this.send({ type: 'coop:region', regionId });
  }

  public depositToSharedStorage(itemId: ItemId, quantity: number): void {
    const gs = useGameStore.getState();
    if (gs.countItem(itemId) < quantity) return;
    gs.removeItem(itemId, quantity);
    this.send({ type: 'storage:deposit', itemId, quantity });
  }

  public withdrawFromSharedStorage(slotIndex: number, quantity: number): void {
    this.send({ type: 'storage:withdraw', slotIndex, quantity });
  }

  public sendChat(channel: ChatChannel, text: string, targetId?: string): void {
    this.send({ type: 'chat:send', channel, text, targetId });
  }

  public async reportMessage(messageId: string, reason: string): Promise<void> {
    await fetch('/api/mp/report', {
      method: 'POST',
      headers: this.authHeaders(),
      body: JSON.stringify({ messageId, reason }),
    });
  }

  public async blockPlayer(targetId: string): Promise<void> {
    await fetch('/api/mp/block', {
      method: 'POST',
      headers: this.authHeaders(),
      body: JSON.stringify({ targetId }),
    });
  }

  public async refreshFriends(): Promise<void> {
    if (!useMpStore.getState().token) return;
    const res = await fetch('/api/mp/friends', { headers: this.authHeaders() });
    if (res.ok) {
      const d = await res.json();
      useMpStore.getState().setFriendsData(d.friends || [], d.incoming || [], d.outgoing || []);
    }
  }

  public async searchPlayers(q: string): Promise<void> {
    if (!q.trim() || !useMpStore.getState().token) {
      useMpStore.getState().setSearchResults([]);
      return;
    }
    const res = await fetch(`/api/mp/players/search?q=${encodeURIComponent(q)}`, {
      headers: this.authHeaders(),
    });
    if (res.ok) {
      const d = await res.json();
      useMpStore.getState().setSearchResults(d.results || []);
    }
  }

  public async sendFriendRequest(toId: string): Promise<boolean> {
    const res = await fetch('/api/mp/friends/request', {
      method: 'POST',
      headers: this.authHeaders(),
      body: JSON.stringify({ toId }),
    });
    return res.ok;
  }

  public async respondFriendRequest(requestId: string, accept: boolean): Promise<void> {
    await fetch('/api/mp/friends/respond', {
      method: 'POST',
      headers: this.authHeaders(),
      body: JSON.stringify({ requestId, accept }),
    });
    await this.refreshFriends();
  }

  public async removeFriend(friendId: string): Promise<void> {
    await fetch(`/api/mp/friends/${encodeURIComponent(friendId)}`, {
      method: 'DELETE',
      headers: this.authHeaders(),
    });
    await this.refreshFriends();
  }

  public inviteFriendToWorld(toId: string): void {
    this.send({ type: 'invite:send', toId });
  }

  public kickPlayer(targetId: string): void {
    this.send({ type: 'admin:kick', targetId });
  }

  public toggleModerator(targetId: string): void {
    this.send({ type: 'admin:moderator', targetId });
  }

  public async updateWorldSettings(
    worldId: string,
    patch: { name?: string; isPublic?: boolean; permissions?: WorldPermissions; regenerateInvite?: boolean }
  ): Promise<boolean> {
    const res = await fetch(`/api/mp/worlds/${encodeURIComponent(worldId)}`, {
      method: 'PATCH',
      headers: this.authHeaders(),
      body: JSON.stringify(patch),
    });
    return res.ok;
  }

  public async closeWorld(worldId: string): Promise<void> {
    await fetch(`/api/mp/worlds/${encodeURIComponent(worldId)}`, {
      method: 'DELETE',
      headers: this.authHeaders(),
    });
    this.leaveWorld();
  }

  public inviteTrade(toId: string): void {
    this.send({ type: 'trade:invite', toId });
  }

  public respondTrade(tradeId: string, accept: boolean): void {
    this.send({ type: 'trade:respond', tradeId, accept });
  }

  public setTradeOffer(tradeId: string, offer: InventorySlot[]): void {
    this.send({ type: 'trade:offer', tradeId, offer });
  }

  public confirmTrade(tradeId: string): void {
    this.send({ type: 'trade:confirm', tradeId });
  }

  public cancelTrade(tradeId: string): void {
    this.send({ type: 'trade:cancel', tradeId });
  }
}

export const mpClient = new MultiplayerClient();
