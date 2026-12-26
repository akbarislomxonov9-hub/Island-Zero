import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import {
  recordServerProgressionEvent,
  registerProgressionRoutes,
  type ProgHostDB,
} from './server/progressionServer';
import {
  registerExpansionRoutes,
  type WorldExpansionState,
} from './server/expansionServer';
import type { AdminConfig, AdminLogEntry, ProgressionState } from './src/game/progression/progressionTypes';

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'multiplayer_db.json');
const SHARED_STORAGE_CAP = 24;
const MAX_CHAT_LEN = 240;

interface Appearance {
  name: string;
  hairStyle: string;
  hairColor: string;
  outfitColor: string;
  backpackStyle: string;
  skinTone: string;
}

interface StoredProfile {
  playerId: string;
  username: string;
  avatarColor: string;
  level: number;
  totalPlaytimeSec: number;
  achievements: string[];
  appearance: Appearance;
  allowInvites: boolean;
  allowInteractions: boolean;
  blockedIds: string[];
  friends: string[];
  progression?: ProgressionState;
}

interface FriendRequestRec {
  id: string;
  fromId: string;
  fromName: string;
  toId: string;
  createdAt: number;
}

interface WorldPermissions {
  canBuild: boolean;
  canEdit: boolean;
  canRemove: boolean;
  canAccessStorage: boolean;
  canInvite: boolean;
}

interface StoredBuilding {
  id: string;
  type: string;
  x: number;
  y: number;
  z: number;
  rotationY: number;
  scale?: number;
  customization?: Record<string, unknown>;
  state?: Record<string, unknown>;
  ownerId?: string;
}

interface InventorySlot {
  itemId: string;
  quantity: number;
}

interface CoopQuest {
  id: string;
  kind: 'shared' | 'team';
  titleUz: string;
  titleEn: string;
  progress: number;
  target: number;
  completed: boolean;
}

interface StoredWorld {
  worldId: string;
  name: string;
  description: string;
  ownerId: string;
  isPublic: boolean;
  passwordHash?: string;
  passwordSalt?: string;
  allowFriends: boolean;
  maxPlayers: number;
  inviteCode: string;
  inviteActive: boolean;
  permissions: WorldPermissions;
  moderators: string[];
  buildings: StoredBuilding[];
  sharedStorage: (InventorySlot | null)[];
  depletedResources: Record<string, number>;
  coopQuests: CoopQuest[];
  discoveredRegions: string[];
  expansion?: WorldExpansionState;
  createdAt: number;
}

interface ChatRec {
  id: string;
  channel: 'global' | 'world' | 'nearby' | 'private';
  senderId: string;
  senderName: string;
  targetId?: string;
  worldId?: string | null;
  text: string;
  createdAt: number;
}

interface ReportRec {
  id: string;
  reporterId: string;
  messageId: string;
  reason: string;
  createdAt: number;
}

interface ActivityLogRec {
  id: string;
  worldId: string;
  actorId: string;
  action: string;
  detail: string;
  createdAt: number;
}

interface PersistedDB extends ProgHostDB {
  profiles: Record<string, StoredProfile>;
  friendRequests: FriendRequestRec[];
  worlds: Record<string, StoredWorld>;
  reports: ReportRec[];
  activityLogs: ActivityLogRec[];
  adminConfig?: AdminConfig;
  adminLogs?: AdminLogEntry[];
}

interface LivePlayer {
  playerId: string;
  username: string;
  role: 'owner' | 'moderator' | 'member';
  appearance: Appearance;
  x: number;
  y: number;
  z: number;
  yaw: number;
  animState: string;
  emote?: string | null;
  emoteAt?: number;
  updatedAt: number;
}

interface TradeState {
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

function defaultCoopQuests(): CoopQuest[] {
  return [
    {
      id: 'coop_build_together',
      kind: 'team',
      titleUz: 'Birgalikda boshpana quring',
      titleEn: 'Build Together',
      progress: 0,
      target: 3,
      completed: false,
    },
    {
      id: 'coop_explore_together',
      kind: 'shared',
      titleUz: '3 ta hududni birga oching',
      titleEn: 'Explore Together',
      progress: 1,
      target: 3,
      completed: false,
    },
    {
      id: 'coop_lost_base',
      kind: 'team',
      titleUz: 'Lost Base tadqiqoti',
      titleEn: 'Lost Base Research',
      progress: 0,
      target: 1,
      completed: false,
    },
  ];
}

function loadDB(): PersistedDB {
  try {
    if (fs.existsSync(DB_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) as Partial<PersistedDB>;
      return {
        profiles: parsed.profiles || {},
        friendRequests: Array.isArray(parsed.friendRequests) ? parsed.friendRequests : [],
        worlds: parsed.worlds || {},
        reports: Array.isArray(parsed.reports) ? parsed.reports : [],
        activityLogs: Array.isArray(parsed.activityLogs) ? parsed.activityLogs : [],
        adminConfig: parsed.adminConfig,
        adminLogs: Array.isArray(parsed.adminLogs) ? parsed.adminLogs : [],
      };
    }
  } catch {
    // Fall through to clean DB
  }
  return { profiles: {}, friendRequests: [], worlds: {}, reports: [], activityLogs: [], adminLogs: [] };
}

const db: PersistedDB = loadDB();
let saveScheduled = false;
function scheduleSave() {
  if (saveScheduled) return;
  saveScheduled = true;
  setTimeout(() => {
    saveScheduled = false;
    try {
      if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
      const tmp = `${DB_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
      fs.renameSync(tmp, DB_FILE);
    } catch {
      // Ignore disk persistence error in restricted environments
    }
  }, 500);
}

// Runtime session / socket registries (tokens kept strictly in memory on server)
const sessions = new Map<string, string>(); // token -> playerId
const sockets = new Map<string, WebSocket>(); // playerId -> ws
const playerWorld = new Map<string, string>(); // playerId -> worldId
const livePlayersByWorld = new Map<string, Map<string, LivePlayer>>();
const globalChatHistory: ChatRec[] = [];
const worldChatHistory = new Map<string, ChatRec[]>();
const chatRateLimit = new Map<string, number[]>();
const activeTrades = new Map<string, TradeState>();

function cleanText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const s = salt || crypto.randomBytes(16).toString('hex');
  const h = crypto.scryptSync(password, s, 32).toString('hex');
  return { hash: h, salt: s };
}

function verifyPassword(password: string, hash: string, salt: string): boolean {
  const computed = crypto.scryptSync(password, salt, 32);
  const stored = Buffer.from(hash, 'hex');
  if (computed.length !== stored.length) return false;
  return crypto.timingSafeEqual(computed, stored);
}

function genCode(len = 6): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const buf = crypto.randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) out += chars[buf[i] % chars.length];
  return out;
}

function logActivity(worldId: string, actorId: string, action: string, detail: string) {
  db.activityLogs.push({
    id: `log_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    worldId,
    actorId,
    action,
    detail: detail.slice(0, 180),
    createdAt: Date.now(),
  });
  if (db.activityLogs.length > 400) db.activityLogs.splice(0, db.activityLogs.length - 400);
  scheduleSave();
}

function getRole(world: StoredWorld, playerId: string): 'owner' | 'moderator' | 'member' {
  if (world.ownerId === playerId) return 'owner';
  if (world.moderators.includes(playerId)) return 'moderator';
  return 'member';
}

function worldSummary(w: StoredWorld) {
  const live = livePlayersByWorld.get(w.worldId);
  return {
    worldId: w.worldId,
    name: w.name,
    description: w.description,
    ownerId: w.ownerId,
    ownerName: db.profiles[w.ownerId]?.username || 'Explorer',
    isPublic: w.isPublic,
    hasPassword: Boolean(w.passwordHash),
    allowFriends: w.allowFriends,
    maxPlayers: w.maxPlayers,
    onlineCount: live ? live.size : 0,
    inviteCode: w.inviteActive ? w.inviteCode : '',
    permissions: w.permissions,
    createdAt: w.createdAt,
  };
}

function worldFullState(w: StoredWorld) {
  const live = livePlayersByWorld.get(w.worldId);
  return {
    ...worldSummary(w),
    players: live ? Array.from(live.values()) : [],
    buildings: w.buildings,
    sharedStorage: w.sharedStorage,
    depletedResources: w.depletedResources,
    coopQuests: w.coopQuests,
    moderators: w.moderators,
  };
}

function sendJson(ws: WebSocket | undefined, payload: unknown) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastWorld(worldId: string, payload: unknown, exceptPlayerId?: string) {
  const map = livePlayersByWorld.get(worldId);
  if (!map) return;
  const raw = JSON.stringify(payload);
  for (const pid of map.keys()) {
    if (pid === exceptPlayerId) continue;
    const ws = sockets.get(pid);
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(raw);
  }
}

function broadcastAll(payload: unknown) {
  const raw = JSON.stringify(payload);
  for (const ws of sockets.values()) {
    if (ws.readyState === WebSocket.OPEN) ws.send(raw);
  }
}

function removePlayerFromWorld(playerId: string) {
  const wid = playerWorld.get(playerId);
  if (!wid) return;
  playerWorld.delete(playerId);
  const map = livePlayersByWorld.get(wid);
  if (map) {
    map.delete(playerId);
    broadcastWorld(wid, { type: 'player:left', playerId });
  }
  // Cancel any open trades involving this player
  for (const [tid, trade] of activeTrades.entries()) {
    if (trade.status === 'pending' || trade.status === 'open') {
      if (trade.fromId === playerId || trade.toId === playerId) {
        trade.status = 'cancelled';
        const other = trade.fromId === playerId ? trade.toId : trade.fromId;
        sendJson(sockets.get(other), { type: 'trade:updated', trade });
        activeTrades.delete(tid);
      }
    }
  }
}

function extractToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return null;
}

function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = extractToken(req);
  const pid = token ? sessions.get(token) : undefined;
  if (!pid || !db.profiles[pid]) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  (req as Request & { playerId: string }).playerId = pid;
  next();
}

function clampCoord(v: unknown, fallback = 0): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(-108, Math.min(108, n));
}

function checkChatRate(playerId: string): boolean {
  const now = Date.now();
  const list = (chatRateLimit.get(playerId) || []).filter((ts) => now - ts < 4000);
  if (list.length >= 5) return false;
  list.push(now);
  chatRateLimit.set(playerId, list);
  return true;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/mp/health', (_req, res) => {
    res.json({
      status: 'ok',
      onlinePlayers: sockets.size,
      activeWorlds: Object.keys(db.worlds).length,
      serverTime: Date.now(),
    });
  });

  // Create or update player identity + issue server session token
  app.post('/api/mp/profile', (req, res) => {
    const rawName = cleanText(req.body?.username, 18);
    const username = rawName.length >= 2 ? rawName : `Explorer_${genCode(3)}`;
    const reqPid = cleanText(req.body?.playerId, 48);
    let profile = reqPid && db.profiles[reqPid] ? db.profiles[reqPid] : undefined;

    // Enforce unique username across other profiles
    const conflict = Object.values(db.profiles).find(
      (p) => p.username.toLowerCase() === username.toLowerCase() && p.playerId !== profile?.playerId
    );
    if (conflict) {
      res.status(409).json({ error: 'Bu foydalanuvchi nomi band / Username already taken' });
      return;
    }

    const appearanceRaw = req.body?.appearance || {};
    const appearance: Appearance = {
      name: username,
      hairStyle: cleanText(appearanceRaw.hairStyle, 20) || 'explorer',
      hairColor: cleanText(appearanceRaw.hairColor, 16) || '#3b2416',
      outfitColor: cleanText(appearanceRaw.outfitColor, 16) || '#e07a3b',
      backpackStyle: cleanText(appearanceRaw.backpackStyle, 20) || 'expedition',
      skinTone: cleanText(appearanceRaw.skinTone, 16) || '#e8b896',
    };

    if (!profile) {
      const pid = `p_${crypto.randomBytes(6).toString('hex')}`;
      profile = {
        playerId: pid,
        username,
        avatarColor: appearance.outfitColor,
        level: 1,
        totalPlaytimeSec: 0,
        achievements: ['island_arrived'],
        appearance,
        allowInvites: true,
        allowInteractions: true,
        blockedIds: [],
        friends: [],
      };
      db.profiles[pid] = profile;
    } else {
      profile.username = username;
      profile.appearance = appearance;
      profile.avatarColor = appearance.outfitColor;
      if (typeof req.body?.allowInvites === 'boolean') profile.allowInvites = req.body.allowInvites;
      if (typeof req.body?.allowInteractions === 'boolean') profile.allowInteractions = req.body.allowInteractions;
    }

    const token = crypto.randomBytes(24).toString('hex');
    sessions.set(token, profile.playerId);
    scheduleSave();

    res.json({ token, profile: { ...profile, online: sockets.has(profile.playerId) } });
  });

  // List public worlds (+ worlds owned by player)
  app.get('/api/mp/worlds', (_req, res) => {
    const list = Object.values(db.worlds)
      .filter((w) => w.isPublic)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 40)
      .map(worldSummary);
    res.json({ worlds: list });
  });

  // Lookup world by ID or invite code (for Invite Link landing previews)
  app.get('/api/mp/worlds/lookup/:code', (req, res) => {
    const key = cleanText(req.params.code, 24).toUpperCase();
    const world = Object.values(db.worlds).find(
      (w) => w.worldId.toUpperCase() === key || (w.inviteActive && w.inviteCode.toUpperCase() === key)
    );
    if (!world) {
      res.status(404).json({ error: 'Dunyo yoki taklif havolasi topilmadi' });
      return;
    }
    res.json({ world: worldSummary(world) });
  });

  // Create new multiplayer world
  app.post('/api/mp/worlds', requireAuth, (req, res) => {
    const playerId = (req as Request & { playerId: string }).playerId;
    const name = cleanText(req.body?.name, 32) || 'Island Zero World';
    const description = cleanText(req.body?.description, 140) || 'Tropical survival co-op world';
    const isPublic = Boolean(req.body?.isPublic ?? true);
    const allowFriends = Boolean(req.body?.allowFriends ?? true);
    const maxPlayers = Math.max(2, Math.min(12, Number(req.body?.maxPlayers) || 6));
    const password = cleanText(req.body?.password, 48);

    const worldId = genCode(6);
    const inviteCode = genCode(6);
    const pw = password ? hashPassword(password) : null;

    const world: StoredWorld = {
      worldId,
      name,
      description,
      ownerId: playerId,
      isPublic,
      passwordHash: pw?.hash,
      passwordSalt: pw?.salt,
      allowFriends,
      maxPlayers,
      inviteCode,
      inviteActive: true,
      permissions: {
        canBuild: true,
        canEdit: true,
        canRemove: false,
        canAccessStorage: true,
        canInvite: true,
      },
      moderators: [],
      buildings: [],
      sharedStorage: Array(SHARED_STORAGE_CAP).fill(null),
      depletedResources: {},
      coopQuests: defaultCoopQuests(),
      discoveredRegions: ['sunny_beach'],
      createdAt: Date.now(),
    };

    db.worlds[worldId] = world;
    logActivity(worldId, playerId, 'world:created', name);
    scheduleSave();
    res.json({ world: worldSummary(world) });
  });

  // Join world validation (checks capacity, privacy, password)
  app.post('/api/mp/worlds/join', requireAuth, (req, res) => {
    const playerId = (req as Request & { playerId: string }).playerId;
    const key = cleanText(req.body?.worldIdOrCode, 24).toUpperCase();
    const password = cleanText(req.body?.password, 48);
    const world = Object.values(db.worlds).find(
      (w) => w.worldId.toUpperCase() === key || (w.inviteActive && w.inviteCode.toUpperCase() === key)
    );
    if (!world) {
      res.status(404).json({ error: 'Dunyo topilmadi / World not found' });
      return;
    }
    const live = livePlayersByWorld.get(world.worldId);
    if (live && live.size >= world.maxPlayers && !live.has(playerId)) {
      res.status(409).json({ error: 'Dunyo to‘la / World is full' });
      return;
    }
    if (world.ownerId !== playerId && world.passwordHash && world.passwordSalt) {
      if (!password || !verifyPassword(password, world.passwordHash, world.passwordSalt)) {
        res.status(403).json({ error: 'Parol noto‘g‘ri / Invalid password' });
        return;
      }
    }
    res.json({ world: worldFullState(world) });
  });

  // Friends API
  app.get('/api/mp/friends', requireAuth, (req, res) => {
    const playerId = (req as Request & { playerId: string }).playerId;
    const me = db.profiles[playerId];
    const friends = me.friends
      .map((id) => db.profiles[id])
      .filter(Boolean)
      .map((p) => ({
        playerId: p.playerId,
        username: p.username,
        avatarColor: p.avatarColor,
        level: p.level,
        online: sockets.has(p.playerId),
        currentWorldId: playerWorld.get(p.playerId) || null,
      }));
    const incoming = db.friendRequests.filter((r) => r.toId === playerId);
    const outgoing = db.friendRequests.filter((r) => r.fromId === playerId);
    res.json({ friends, incoming, outgoing });
  });

  app.get('/api/mp/players/search', requireAuth, (req, res) => {
    const playerId = (req as Request & { playerId: string }).playerId;
    const q = cleanText(req.query.q, 24).toLowerCase();
    if (!q) {
      res.json({ results: [] });
      return;
    }
    const results = Object.values(db.profiles)
      .filter((p) => p.playerId !== playerId && (p.username.toLowerCase().includes(q) || p.playerId.toLowerCase().includes(q)))
      .slice(0, 12)
      .map((p) => ({
        playerId: p.playerId,
        username: p.username,
        avatarColor: p.avatarColor,
        level: p.level,
        online: sockets.has(p.playerId),
      }));
    res.json({ results });
  });

  app.post('/api/mp/friends/request', requireAuth, (req, res) => {
    const playerId = (req as Request & { playerId: string }).playerId;
    const toId = cleanText(req.body?.toId, 48);
    const me = db.profiles[playerId];
    const target = db.profiles[toId];
    if (!target || toId === playerId) {
      res.status(404).json({ error: 'O‘yinchi topilmadi' });
      return;
    }
    if (me.friends.includes(toId)) {
      res.status(409).json({ error: 'Allaqachon do‘stsiz' });
      return;
    }
    if (!target.allowInvites || target.blockedIds.includes(playerId)) {
      res.status(403).json({ error: 'Ushbu o‘yinchi takliflarni cheklagan' });
      return;
    }
    if (db.friendRequests.some((r) => r.fromId === playerId && r.toId === toId)) {
      res.json({ ok: true });
      return;
    }
    const reqRec: FriendRequestRec = {
      id: `fr_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      fromId: playerId,
      fromName: me.username,
      toId,
      createdAt: Date.now(),
    };
    db.friendRequests.push(reqRec);
    scheduleSave();
    sendJson(sockets.get(toId), { type: 'friend:request', request: reqRec });
    res.json({ ok: true, request: reqRec });
  });

  app.post('/api/mp/friends/respond', requireAuth, (req, res) => {
    const playerId = (req as Request & { playerId: string }).playerId;
    const requestId = cleanText(req.body?.requestId, 48);
    const accept = Boolean(req.body?.accept);
    const idx = db.friendRequests.findIndex((r) => r.id === requestId && r.toId === playerId);
    if (idx < 0) {
      res.status(404).json({ error: 'So‘rov topilmadi' });
      return;
    }
    const rec = db.friendRequests[idx];
    db.friendRequests.splice(idx, 1);
    if (accept) {
      const me = db.profiles[playerId];
      const other = db.profiles[rec.fromId];
      if (me && other) {
        if (!me.friends.includes(other.playerId)) me.friends.push(other.playerId);
        if (!other.friends.includes(me.playerId)) other.friends.push(me.playerId);
        recordServerProgressionEvent(db, me.playerId, 'friend_added', {
          eventKey: other.playerId,
          scheduleSave,
        });
        recordServerProgressionEvent(db, other.playerId, 'friend_added', {
          eventKey: me.playerId,
          scheduleSave,
        });
      }
    }
    scheduleSave();
    res.json({ ok: true });
  });

  app.delete('/api/mp/friends/:friendId', requireAuth, (req, res) => {
    const playerId = (req as Request & { playerId: string }).playerId;
    const friendId = cleanText(req.params.friendId, 48);
    const me = db.profiles[playerId];
    const other = db.profiles[friendId];
    me.friends = me.friends.filter((id) => id !== friendId);
    if (other) other.friends = other.friends.filter((id) => id !== playerId);
    scheduleSave();
    res.json({ ok: true });
  });

  app.post('/api/mp/block', requireAuth, (req, res) => {
    const playerId = (req as Request & { playerId: string }).playerId;
    const targetId = cleanText(req.body?.targetId, 48);
    const me = db.profiles[playerId];
    if (targetId && targetId !== playerId && !me.blockedIds.includes(targetId)) {
      me.blockedIds.push(targetId);
      scheduleSave();
    }
    res.json({ ok: true, blockedIds: me.blockedIds });
  });

  app.post('/api/mp/report', requireAuth, (req, res) => {
    const playerId = (req as Request & { playerId: string }).playerId;
    const messageId = cleanText(req.body?.messageId, 64);
    const reason = cleanText(req.body?.reason, 180) || 'Inappropriate message';
    db.reports.push({
      id: `rep_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      reporterId: playerId,
      messageId,
      reason,
      createdAt: Date.now(),
    });
    scheduleSave();
    res.json({ ok: true });
  });

  // World Owner / Moderator controls
  app.patch('/api/mp/worlds/:worldId', requireAuth, (req, res) => {
    const playerId = (req as Request & { playerId: string }).playerId;
    const wid = cleanText(req.params.worldId, 24).toUpperCase();
    const world = db.worlds[wid];
    if (!world) {
      res.status(404).json({ error: 'World not found' });
      return;
    }
    if (world.ownerId !== playerId) {
      res.status(403).json({ error: 'Faqat dunyo egasi o‘zgartira oladi' });
      return;
    }
    if (typeof req.body?.name === 'string') {
      const n = cleanText(req.body.name, 32);
      if (n.length >= 2) world.name = n;
    }
    if (typeof req.body?.isPublic === 'boolean') world.isPublic = req.body.isPublic;
    if (req.body?.permissions && typeof req.body.permissions === 'object') {
      const p = req.body.permissions;
      world.permissions = {
        canBuild: Boolean(p.canBuild ?? world.permissions.canBuild),
        canEdit: Boolean(p.canEdit ?? world.permissions.canEdit),
        canRemove: Boolean(p.canRemove ?? world.permissions.canRemove),
        canAccessStorage: Boolean(p.canAccessStorage ?? world.permissions.canAccessStorage),
        canInvite: Boolean(p.canInvite ?? world.permissions.canInvite),
      };
    }
    if (req.body?.regenerateInvite) {
      world.inviteCode = genCode(6);
      world.inviteActive = true;
    }
    logActivity(wid, playerId, 'world:settings', 'Updated world settings');
    scheduleSave();
    broadcastWorld(wid, { type: 'world:updated', world: worldSummary(world) });
    res.json({ world: worldSummary(world) });
  });

  app.delete('/api/mp/worlds/:worldId', requireAuth, (req, res) => {
    const playerId = (req as Request & { playerId: string }).playerId;
    const wid = cleanText(req.params.worldId, 24).toUpperCase();
    const world = db.worlds[wid];
    if (!world || world.ownerId !== playerId) {
      res.status(403).json({ error: 'Unauthorized' });
      return;
    }
    broadcastWorld(wid, { type: 'world:closed', worldId: wid });
    const live = livePlayersByWorld.get(wid);
    if (live) {
      for (const pid of Array.from(live.keys())) playerWorld.delete(pid);
      livePlayersByWorld.delete(wid);
    }
    delete db.worlds[wid];
    scheduleSave();
    res.json({ ok: true });
  });

  // Part 7 — Server-Authoritative Progression, Economy, Achievements, Leaderboards & Admin
  registerProgressionRoutes(app, db, requireAuth, scheduleSave);

  // Part 8 — World Expansion (Islands, Underwater, Boats, Fast Travel rules)
  registerExpansionRoutes(app, db, requireAuth, scheduleSave, broadcastWorld);

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    const reqUrl = new URL(req.url || '/', 'http://localhost');
    const token = reqUrl.searchParams.get('token') || '';
    const playerId = sessions.get(token);
    if (!playerId || !db.profiles[playerId]) {
      ws.close(1008, 'Unauthorized');
      return;
    }

    const prevWs = sockets.get(playerId);
    if (prevWs && prevWs !== ws && prevWs.readyState === WebSocket.OPEN) {
      prevWs.close(1000, 'Replaced by new tab');
    }
    sockets.set(playerId, ws);

    // Send global recent chat history
    sendJson(ws, { type: 'chat:history', channel: 'global', messages: globalChatHistory.slice(-25) });

    ws.on('message', (rawBuf) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(rawBuf.toString());
      } catch {
        return;
      }
      const type = String(msg.type || '');
      const profile = db.profiles[playerId];
      if (!profile) return;

      if (type === 'ping') {
        sendJson(ws, { type: 'pong', ts: msg.ts });
        return;
      }

      if (type === 'world:join') {
        const wid = cleanText(msg.worldId, 24).toUpperCase();
        const world = db.worlds[wid];
        if (!world) {
          sendJson(ws, { type: 'error', message: 'Dunyo topilmadi' });
          return;
        }
        removePlayerFromWorld(playerId);
        let liveMap = livePlayersByWorld.get(wid);
        if (!liveMap) {
          liveMap = new Map();
          livePlayersByWorld.set(wid, liveMap);
        }
        if (liveMap.size >= world.maxPlayers && !liveMap.has(playerId)) {
          sendJson(ws, { type: 'error', message: 'Dunyo to‘la' });
          return;
        }
        const liveP: LivePlayer = {
          playerId,
          username: profile.username,
          role: getRole(world, playerId),
          appearance: profile.appearance,
          x: clampCoord(msg.x, 0),
          y: Math.max(-2, Math.min(60, Number(msg.y) || 2)),
          z: clampCoord(msg.z, 56),
          yaw: Number(msg.yaw) || Math.PI,
          animState: 'idle',
          updatedAt: Date.now(),
        };
        liveMap.set(playerId, liveP);
        playerWorld.set(playerId, wid);
        recordServerProgressionEvent(db, playerId, 'mp_session', {
          eventKey: `${wid}:${new Date().toISOString().slice(0, 10)}`,
          scheduleSave,
        });
        sendJson(ws, { type: 'world:state', world: worldFullState(world) });
        sendJson(ws, {
          type: 'chat:history',
          channel: 'world',
          messages: (worldChatHistory.get(wid) || []).slice(-35),
        });
        broadcastWorld(wid, { type: 'player:joined', player: liveP }, playerId);
        return;
      }

      if (type === 'world:leave') {
        removePlayerFromWorld(playerId);
        return;
      }

      const wid = playerWorld.get(playerId);
      const world = wid ? db.worlds[wid] : undefined;
      const liveMap = wid ? livePlayersByWorld.get(wid) : undefined;
      const meLive = liveMap?.get(playerId);

      if (type === 'player:move' && wid && meLive) {
        meLive.x = clampCoord(msg.x, meLive.x);
        meLive.y = Math.max(-4, Math.min(65, Number(msg.y) || meLive.y));
        meLive.z = clampCoord(msg.z, meLive.z);
        meLive.yaw = Number.isFinite(Number(msg.yaw)) ? Number(msg.yaw) : meLive.yaw;
        meLive.animState = cleanText(msg.animState, 20) || 'idle';
        meLive.updatedAt = Date.now();
        broadcastWorld(
          wid,
          {
            type: 'player:moved',
            playerId,
            x: meLive.x,
            y: meLive.y,
            z: meLive.z,
            yaw: meLive.yaw,
            animState: meLive.animState,
          },
          playerId
        );
        return;
      }

      if (type === 'player:emote' && wid && meLive) {
        const emote = cleanText(msg.emote, 16);
        if (!['wave', 'greet', 'sit', 'dance', 'point'].includes(emote)) return;
        meLive.emote = emote;
        meLive.emoteAt = Date.now();
        broadcastWorld(wid, { type: 'player:emote', playerId, emote, emoteAt: meLive.emoteAt });
        return;
      }

      // Server-authoritative resource harvest deduplication
      if (type === 'resource:harvest' && wid && world) {
        const nodeId = cleanText(msg.nodeId, 48);
        const now = Date.now();
        if (!nodeId) return;
        if (world.depletedResources[nodeId] && world.depletedResources[nodeId] > now) {
          sendJson(ws, { type: 'resource:denied', nodeId });
          return;
        }
        const respawnAt = now + 65000;
        world.depletedResources[nodeId] = respawnAt;
        scheduleSave();
        broadcastWorld(wid, { type: 'resource:depleted', nodeId, respawnAt, by: playerId });
        return;
      }

      // Shared building with owner/moderator permission checks & idempotency
      if (type === 'building:add' && wid && world) {
        const role = getRole(world, playerId);
        if (role === 'member' && !world.permissions.canBuild) {
          sendJson(ws, { type: 'error', message: 'Qurilish ruxsati yo‘q' });
          return;
        }
        const b = msg.building as Partial<StoredBuilding>;
        if (!b || !b.id || !b.type) return;
        if (world.buildings.some((it) => it.id === b.id)) return; // idempotent
        const bx = clampCoord(b.x);
        const bz = clampCoord(b.z);
        const building: StoredBuilding = {
          id: cleanText(b.id, 64),
          type: cleanText(b.type, 32),
          x: bx,
          y: Math.max(-2, Math.min(40, Number(b.y) || 0)),
          z: bz,
          rotationY: Number(b.rotationY) || 0,
          scale: Math.max(0.5, Math.min(2, Number(b.scale) || 1)),
          customization: b.customization && typeof b.customization === 'object' ? b.customization : {},
          state: b.state && typeof b.state === 'object' ? b.state : {},
          ownerId: playerId,
        };
        world.buildings.push(building);
        // Update shared Build Together co-op quest
        const bq = world.coopQuests.find((q) => q.id === 'coop_build_together');
        if (bq && !bq.completed) {
          bq.progress = Math.min(bq.target, bq.progress + 1);
          if (bq.progress >= bq.target) {
            bq.completed = true;
            const live = livePlayersByWorld.get(wid);
            if (live) {
              for (const pid of live.keys()) {
                recordServerProgressionEvent(db, pid, 'coop_quest', {
                  eventKey: `${wid}:coop_build_together`,
                  scheduleSave,
                });
              }
            }
          }
          broadcastWorld(wid, { type: 'coop:quests', coopQuests: world.coopQuests });
        }
        logActivity(wid, playerId, 'building:add', building.type);
        scheduleSave();
        broadcastWorld(wid, { type: 'building:added', building });
        return;
      }

      if (type === 'building:remove' && wid && world) {
        const role = getRole(world, playerId);
        const bid = cleanText(msg.buildingId, 64);
        const target = world.buildings.find((it) => it.id === bid);
        if (!target) return;
        if (role === 'member' && !world.permissions.canRemove && target.ownerId !== playerId) {
          sendJson(ws, { type: 'error', message: 'Olib tashlash ruxsati yo‘q' });
          return;
        }
        world.buildings = world.buildings.filter((it) => it.id !== bid);
        logActivity(wid, playerId, 'building:remove', target.type);
        scheduleSave();
        broadcastWorld(wid, { type: 'building:removed', buildingId: bid });
        return;
      }

      // Shared world storage (server-verified permissions)
      if (type === 'storage:deposit' && wid && world) {
        const role = getRole(world, playerId);
        if (role === 'member' && !world.permissions.canAccessStorage) {
          sendJson(ws, { type: 'error', message: 'Ombor ruxsati yo‘q' });
          return;
        }
        const itemId = cleanText(msg.itemId, 32);
        const qty = Math.max(1, Math.min(99, Math.floor(Number(msg.quantity) || 1)));
        if (!itemId) return;
        let rem = qty;
        for (let i = 0; i < world.sharedStorage.length && rem > 0; i++) {
          const sl = world.sharedStorage[i];
          if (sl && sl.itemId === itemId && sl.quantity < 99) {
            const add = Math.min(99 - sl.quantity, rem);
            sl.quantity += add;
            rem -= add;
          }
        }
        for (let i = 0; i < world.sharedStorage.length && rem > 0; i++) {
          if (!world.sharedStorage[i]) {
            const add = Math.min(99, rem);
            world.sharedStorage[i] = { itemId, quantity: add };
            rem -= add;
          }
        }
        scheduleSave();
        broadcastWorld(wid, { type: 'storage:updated', sharedStorage: world.sharedStorage });
        return;
      }

      if (type === 'storage:withdraw' && wid && world) {
        const role = getRole(world, playerId);
        if (role === 'member' && !world.permissions.canAccessStorage) {
          sendJson(ws, { type: 'error', message: 'Ombor ruxsati yo‘q' });
          return;
        }
        const idx = Math.floor(Number(msg.slotIndex));
        const qty = Math.max(1, Math.min(99, Math.floor(Number(msg.quantity) || 1)));
        const sl = world.sharedStorage[idx];
        if (!sl) return;
        const take = Math.min(qty, sl.quantity);
        sl.quantity -= take;
        if (sl.quantity <= 0) world.sharedStorage[idx] = null;
        scheduleSave();
        sendJson(ws, { type: 'storage:granted', itemId: sl.itemId, quantity: take });
        broadcastWorld(wid, { type: 'storage:updated', sharedStorage: world.sharedStorage });
        return;
      }

      // Co-op exploration / Lost Base progress sync
      if (type === 'coop:region' && wid && world) {
        const reg = cleanText(msg.regionId, 32);
        if (reg && !world.discoveredRegions.includes(reg)) {
          world.discoveredRegions.push(reg);
          const eq = world.coopQuests.find((q) => q.id === 'coop_explore_together');
          if (eq && !eq.completed) {
            eq.progress = Math.min(eq.target, world.discoveredRegions.length);
            if (eq.progress >= eq.target) {
              eq.completed = true;
              const live = livePlayersByWorld.get(wid);
              if (live) {
                for (const pid of live.keys()) {
                  recordServerProgressionEvent(db, pid, 'coop_quest', {
                    eventKey: `${wid}:coop_explore_together`,
                    scheduleSave,
                  });
                }
              }
            }
          }
          if (reg === 'lost_base') {
            const lb = world.coopQuests.find((q) => q.id === 'coop_lost_base');
            if (lb && !lb.completed) {
              lb.progress = 1;
              lb.completed = true;
              const live = livePlayersByWorld.get(wid);
              if (live) {
                for (const pid of live.keys()) {
                  recordServerProgressionEvent(db, pid, 'coop_quest', {
                    eventKey: `${wid}:coop_lost_base`,
                    scheduleSave,
                  });
                }
              }
            }
          }
          scheduleSave();
          broadcastWorld(wid, { type: 'coop:quests', coopQuests: world.coopQuests });
        }
        return;
      }

      // World Owner / Moderator kick & role toggle
      if (type === 'admin:kick' && wid && world) {
        const role = getRole(world, playerId);
        const targetId = cleanText(msg.targetId, 48);
        if ((role !== 'owner' && role !== 'moderator') || targetId === world.ownerId) return;
        sendJson(sockets.get(targetId), { type: 'world:kicked', worldId: wid });
        removePlayerFromWorld(targetId);
        logActivity(wid, playerId, 'admin:kick', targetId);
        return;
      }

      if (type === 'admin:moderator' && wid && world) {
        if (world.ownerId !== playerId) return;
        const targetId = cleanText(msg.targetId, 48);
        if (world.moderators.includes(targetId)) {
          world.moderators = world.moderators.filter((id) => id !== targetId);
        } else {
          world.moderators.push(targetId);
        }
        const liveTarget = liveMap?.get(targetId);
        if (liveTarget) liveTarget.role = getRole(world, targetId);
        scheduleSave();
        broadcastWorld(wid, { type: 'world:state', world: worldFullState(world) });
        return;
      }

      // Invite friend to active world
      if (type === 'invite:send' && wid && world) {
        const role = getRole(world, playerId);
        if (role === 'member' && !world.permissions.canInvite) return;
        const toId = cleanText(msg.toId, 48);
        const target = db.profiles[toId];
        if (!target || !target.allowInvites || target.blockedIds.includes(playerId)) return;
        sendJson(sockets.get(toId), {
          type: 'invite:received',
          fromName: profile.username,
          worldName: world.name,
          inviteCode: world.inviteCode,
        });
        return;
      }

      // Atomic P2P Trading
      if (type === 'trade:invite' && wid && world) {
        const toId = cleanText(msg.toId, 48);
        const toLive = liveMap?.get(toId);
        if (!toLive || toId === playerId) return;
        const tid = `tr_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
        const trade: TradeState = {
          id: tid,
          worldId: wid,
          fromId: playerId,
          fromName: profile.username,
          toId,
          toName: toLive.username,
          status: 'pending',
          fromOffer: [],
          toOffer: [],
          fromConfirmed: false,
          toConfirmed: false,
          updatedAt: Date.now(),
        };
        activeTrades.set(tid, trade);
        sendJson(ws, { type: 'trade:updated', trade });
        sendJson(sockets.get(toId), { type: 'trade:updated', trade });
        return;
      }

      if (type === 'trade:respond') {
        const trade = activeTrades.get(cleanText(msg.tradeId, 48));
        if (!trade || trade.toId !== playerId || trade.status !== 'pending') return;
        trade.status = msg.accept ? 'open' : 'cancelled';
        trade.updatedAt = Date.now();
        sendJson(sockets.get(trade.fromId), { type: 'trade:updated', trade });
        sendJson(sockets.get(trade.toId), { type: 'trade:updated', trade });
        if (!msg.accept) activeTrades.delete(trade.id);
        return;
      }

      if (type === 'trade:offer') {
        const trade = activeTrades.get(cleanText(msg.tradeId, 48));
        if (!trade || trade.status !== 'open') return;
        const rawOffer = Array.isArray(msg.offer) ? msg.offer.slice(0, 6) : [];
        const cleanOffer: InventorySlot[] = rawOffer
          .map((s: InventorySlot) => ({
            itemId: cleanText(s?.itemId, 32),
            quantity: Math.max(1, Math.min(99, Math.floor(Number(s?.quantity) || 1))),
          }))
          .filter((s: InventorySlot) => Boolean(s.itemId));
        if (playerId === trade.fromId) trade.fromOffer = cleanOffer;
        else if (playerId === trade.toId) trade.toOffer = cleanOffer;
        else return;
        trade.fromConfirmed = false;
        trade.toConfirmed = false;
        trade.updatedAt = Date.now();
        sendJson(sockets.get(trade.fromId), { type: 'trade:updated', trade });
        sendJson(sockets.get(trade.toId), { type: 'trade:updated', trade });
        return;
      }

      if (type === 'trade:confirm') {
        const trade = activeTrades.get(cleanText(msg.tradeId, 48));
        if (!trade || trade.status !== 'open') return;
        if (playerId === trade.fromId) trade.fromConfirmed = true;
        else if (playerId === trade.toId) trade.toConfirmed = true;
        else return;
        if (trade.fromConfirmed && trade.toConfirmed) {
          trade.status = 'completed';
          sendJson(sockets.get(trade.fromId), {
            type: 'trade:commit',
            tradeId: trade.id,
            give: trade.fromOffer,
            receive: trade.toOffer,
          });
          sendJson(sockets.get(trade.toId), {
            type: 'trade:commit',
            tradeId: trade.id,
            give: trade.toOffer,
            receive: trade.fromOffer,
          });
          activeTrades.delete(trade.id);
        }
        sendJson(sockets.get(trade.fromId), { type: 'trade:updated', trade });
        sendJson(sockets.get(trade.toId), { type: 'trade:updated', trade });
        return;
      }

      if (type === 'trade:cancel') {
        const trade = activeTrades.get(cleanText(msg.tradeId, 48));
        if (!trade) return;
        if (playerId !== trade.fromId && playerId !== trade.toId) return;
        trade.status = 'cancelled';
        sendJson(sockets.get(trade.fromId), { type: 'trade:updated', trade });
        sendJson(sockets.get(trade.toId), { type: 'trade:updated', trade });
        activeTrades.delete(trade.id);
        return;
      }

      // Real-time Chat (Global / World / Nearby / Private) with rate limit
      if (type === 'chat:send') {
        if (!checkChatRate(playerId)) {
          sendJson(ws, { type: 'error', message: 'Juda tez yozayapsiz / Rate limited' });
          return;
        }
        const channel = String(msg.channel || 'world') as ChatRec['channel'];
        if (!['global', 'world', 'nearby', 'private'].includes(channel)) return;
        const text = cleanText(msg.text, MAX_CHAT_LEN);
        if (!text) return;

        const chatMsg: ChatRec = {
          id: `msg_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
          channel,
          senderId: playerId,
          senderName: profile.username,
          targetId: cleanText(msg.targetId, 48) || undefined,
          worldId: wid || null,
          text,
          createdAt: Date.now(),
        };

        if (channel === 'global') {
          globalChatHistory.push(chatMsg);
          if (globalChatHistory.length > 80) globalChatHistory.shift();
          broadcastAll({ type: 'chat:message', message: chatMsg });
        } else if (channel === 'world' && wid) {
          const hist = worldChatHistory.get(wid) || [];
          hist.push(chatMsg);
          if (hist.length > 100) hist.shift();
          worldChatHistory.set(wid, hist);
          broadcastWorld(wid, { type: 'chat:message', message: chatMsg });
        } else if (channel === 'nearby' && wid && liveMap && meLive) {
          for (const [pid, other] of liveMap.entries()) {
            if (Math.hypot(other.x - meLive.x, other.z - meLive.z) <= 28) {
              sendJson(sockets.get(pid), { type: 'chat:message', message: chatMsg });
            }
          }
        } else if (channel === 'private' && chatMsg.targetId) {
          const tgtProfile = db.profiles[chatMsg.targetId];
          if (tgtProfile && !tgtProfile.blockedIds.includes(playerId)) {
            sendJson(sockets.get(chatMsg.targetId), { type: 'chat:message', message: chatMsg });
          }
          sendJson(ws, { type: 'chat:message', message: chatMsg });
        }
      }
    });

    ws.on('close', () => {
      if (sockets.get(playerId) === ws) {
        sockets.delete(playerId);
        removePlayerFromWorld(playerId);
      }
    });
  });

  // Mount Vite middleware in development, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get(/^(?!\/api|\/ws).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`ISLAND ZERO server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
