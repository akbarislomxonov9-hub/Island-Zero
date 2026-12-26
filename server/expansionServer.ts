import type { Express, NextFunction, Request, Response } from 'express';

export interface WorldExpansionState {
  fastTravelEnabled: boolean;
  discoveredZones: string[];
  boats: {
    id: string;
    ownerId: string;
    type: string;
    name: string;
    zone: string;
    x: number;
    z: number;
    yaw: number;
    hullColor: string;
    sailColor: string;
    flagColor: string;
    passengers: string[];
  }[];
  playerZones: Record<string, { zone: string; isUnderwater: boolean; boatId: string | null }>;
}

export interface ExpHostWorld {
  worldId: string;
  ownerId: string;
  expansion?: WorldExpansionState;
}

export interface ExpHostDB {
  worlds: Record<string, ExpHostWorld>;
}

const VALID_ZONES = new Set([
  'main_island',
  'mystic_island',
  'frozen_island',
  'volcanic_island',
  'sky_island',
  'underwater',
]);

function ensureWorldExpansion(w: ExpHostWorld): WorldExpansionState {
  if (!w.expansion) {
    w.expansion = {
      fastTravelEnabled: true,
      discoveredZones: ['main_island'],
      boats: [],
      playerZones: {},
    };
  }
  return w.expansion;
}

export function registerExpansionRoutes(
  app: Express,
  db: ExpHostDB,
  requireAuth: (req: Request, res: Response, next: NextFunction) => void,
  scheduleSave: () => void,
  broadcastWorld: (worldId: string, payload: unknown) => void
): void {
  const getPid = (req: Request) => (req as Request & { playerId: string }).playerId;

  app.get('/api/exp/world/:worldId', (req, res) => {
    const wid = String(req.params.worldId || '').toUpperCase().slice(0, 24);
    const w = db.worlds[wid];
    if (!w) {
      res.status(404).json({ error: 'World not found' });
      return;
    }
    res.json({ expansion: ensureWorldExpansion(w) });
  });

  app.post('/api/exp/travel', requireAuth, (req, res) => {
    const pid = getPid(req);
    const wid = String(req.body?.worldId || '').toUpperCase().slice(0, 24);
    const zone = String(req.body?.zone || '');
    const fastTravel = Boolean(req.body?.fastTravel);
    const w = db.worlds[wid];
    if (!w || !VALID_ZONES.has(zone)) {
      res.status(400).json({ error: 'Invalid world or zone' });
      return;
    }
    const exp = ensureWorldExpansion(w);
    if (fastTravel && !exp.fastTravelEnabled) {
      res.status(403).json({ error: 'Dunyo egasi Fast Travel ni o‘chirib qo‘ygan' });
      return;
    }
    if (fastTravel && !exp.discoveredZones.includes(zone)) {
      res.status(403).json({ error: 'Avval bu orolga qayiq bilan borib kashf qiling' });
      return;
    }
    if (!exp.discoveredZones.includes(zone)) exp.discoveredZones.push(zone);
    exp.playerZones[pid] = {
      zone,
      isUnderwater: zone === 'underwater',
      boatId: typeof req.body?.boatId === 'string' ? req.body.boatId.slice(0, 48) : null,
    };
    scheduleSave();
    broadcastWorld(wid, {
      type: 'exp:player_zone',
      playerId: pid,
      zone,
      isUnderwater: zone === 'underwater',
    });
    res.json({ ok: true, expansion: exp });
  });

  app.post('/api/exp/boat', requireAuth, (req, res) => {
    const pid = getPid(req);
    const wid = String(req.body?.worldId || '').toUpperCase().slice(0, 24);
    const w = db.worlds[wid];
    if (!w) {
      res.status(404).json({ error: 'World not found' });
      return;
    }
    const exp = ensureWorldExpansion(w);
    const b = req.body?.boat;
    if (!b || typeof b.id !== 'string') {
      res.status(400).json({ error: 'Invalid boat payload' });
      return;
    }
    const cleanZone = VALID_ZONES.has(String(b.zone)) ? String(b.zone) : 'main_island';
    const existing = exp.boats.find((it) => it.id === b.id);
    if (existing) {
      if (existing.ownerId !== pid && !existing.passengers.includes(pid)) {
        res.status(403).json({ error: 'Ruxsat yo‘q' });
        return;
      }
      existing.x = Math.max(-140, Math.min(140, Number(b.x) || 0));
      existing.z = Math.max(-140, Math.min(140, Number(b.z) || 0));
      existing.yaw = Number(b.yaw) || 0;
      existing.zone = cleanZone;
    } else {
      exp.boats.push({
        id: b.id.slice(0, 48),
        ownerId: pid,
        type: String(b.type || 'small_wooden_boat').slice(0, 32),
        name: String(b.name || 'Qayiq').slice(0, 32),
        zone: cleanZone,
        x: Math.max(-140, Math.min(140, Number(b.x) || 0)),
        z: Math.max(-140, Math.min(140, Number(b.z) || 0)),
        yaw: Number(b.yaw) || 0,
        hullColor: String(b.hullColor || '#a16236').slice(0, 16),
        sailColor: String(b.sailColor || '#f8fafc').slice(0, 16),
        flagColor: String(b.flagColor || '#f4b942').slice(0, 16),
        passengers: [pid],
      });
    }
    scheduleSave();
    broadcastWorld(wid, { type: 'exp:boats', boats: exp.boats });
    res.json({ ok: true, boats: exp.boats });
  });

  app.post('/api/exp/fast-travel-rule', requireAuth, (req, res) => {
    const pid = getPid(req);
    const wid = String(req.body?.worldId || '').toUpperCase().slice(0, 24);
    const w = db.worlds[wid];
    if (!w || w.ownerId !== pid) {
      res.status(403).json({ error: 'Faqat dunyo egasi o‘zgartira oladi' });
      return;
    }
    const exp = ensureWorldExpansion(w);
    exp.fastTravelEnabled = Boolean(req.body?.enabled);
    scheduleSave();
    broadcastWorld(wid, { type: 'exp:fast_travel_rule', enabled: exp.fastTravelEnabled });
    res.json({ ok: true, fastTravelEnabled: exp.fastTravelEnabled });
  });
}
