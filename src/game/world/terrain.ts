import * as THREE from 'three';
import { ISLAND_RADIUS, LAKE_CENTER, LAKE_RADIUS, LAKE_WATER_LEVEL, WATER_LEVEL } from '../data';
import type { RegionId } from '../types';

function hash2(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function smoothNoise(x: number, z: number): number {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = zf * zf * (3 - 2 * zf);

  const a = hash2(xi, zi);
  const b = hash2(xi + 1, zi);
  const c = hash2(xi, zi + 1);
  const d = hash2(xi + 1, zi + 1);

  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

export function fbm(x: number, z: number): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    value += amp * (smoothNoise(x * freq, z * freq) * 2 - 1);
    freq *= 2.04;
    amp *= 0.48;
  }
  return value;
}

export const LOST_BASE_CENTER = { x: 48, z: -44 };
export const MOUNTAIN_CENTER = { x: -2, z: -48 };
export const DARK_JUNGLE_CENTER = { x: -50, z: -18 };
export const BEACH_SPAWN = { x: 0, z: 58 };

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Deterministic heightmap for the entire ISLAND ZERO world.
 * Smoothly blends 6 distinct regions so players can walk naturally everywhere.
 */
export function getTerrainHeight(x: number, z: number): number {
  // Organic island coastline distortion
  const angle = Math.atan2(z, x);
  const coastNoise =
    Math.sin(angle * 3.0 + 0.4) * 7 +
    Math.cos(angle * 5.0 - 0.8) * 5 +
    Math.sin(angle * 2.0 + 1.5) * 6;
  const dist = Math.hypot(x * 1.0, z * 1.05);
  const edgeRadius = ISLAND_RADIUS - 12 + coastNoise * 0.45;

  // Base island falloff
  const islandMask = 1 - smoothstep(edgeRadius - 32, edgeRadius + 10, dist);
  let h = -3.8 + islandMask * 7.6;

  // Gentle rolling tropical hills
  h += fbm(x * 0.024, z * 0.024) * 2.8 * islandMask;
  h += fbm(x * 0.065 + 12, z * 0.065 - 7) * 0.7 * islandMask;

  // Sunny Beach southern shelf (soft golden slope)
  const dBeach = Math.hypot(x * 0.82, z - 56);
  const beachBlend = 1 - smoothstep(10, 34, dBeach);
  const targetBeachH = 1.65 - (z - 46) * 0.068;
  h = THREE.MathUtils.lerp(h, Math.max(-1.6, targetBeachH), beachBlend * 0.75);

  // Green Forest gentle meadow terrace
  const dForest = Math.hypot(x + 12, z - 12);
  const forestBlend = 1 - smoothstep(14, 34, dForest);
  h = THREE.MathUtils.lerp(h, 4.3 + fbm(x * 0.04, z * 0.04) * 1.8, forestBlend * 0.45);

  // Dark Jungle slight valley with mossy ridges
  const dJungle = Math.hypot(x + 50, z + 18);
  const jungleBlend = 1 - smoothstep(10, 32, dJungle);
  h = THREE.MathUtils.lerp(h, 4.8 + fbm(x * 0.055 + 4, z * 0.055) * 2.4, jungleBlend * 0.55);

  // Mountain Peak rising sharply in the North with walkable ramps
  const dPeak = Math.hypot((x - MOUNTAIN_CENTER.x) * 0.95, (z - MOUNTAIN_CENTER.z) * 1.05);
  const peakMask = Math.max(0, 1 - dPeak / 38);
  const ridge = Math.pow(peakMask, 1.45) * 18.5;
  h += ridge * (0.85 + 0.15 * Math.sin(x * 0.14 + z * 0.12));

  // Waterfall cliff behind Crystal Lake feeding the lake from the north
  const dCliff = Math.hypot(x - 32, z + 18);
  const cliffMask = Math.max(0, 1 - dCliff / 16);
  h += Math.pow(cliffMask, 1.8) * 8.2;

  // Lost Base flat terraced plateau overlooking sea & lake
  const dBase = Math.hypot(x - LOST_BASE_CENTER.x, z - LOST_BASE_CENTER.z);
  const baseBlend = 1 - smoothstep(11, 21, dBase);
  h = THREE.MathUtils.lerp(h, 6.4, baseBlend * 0.96);

  // Crystal Lake basin carved cleanly below lake water level
  const dLake = Math.hypot(x - LAKE_CENTER.x, z - LAKE_CENTER.z);
  const lakeCarve = 1 - smoothstep(LAKE_RADIUS - 7.5, LAKE_RADIUS + 5.5, dLake);
  if (lakeCarve > 0.001) {
    const bed = LAKE_WATER_LEVEL - 1.9 + smoothNoise(x * 0.15, z * 0.15) * 0.5;
    h = THREE.MathUtils.lerp(h, bed, lakeCarve * 0.94);
  }

  // Smooth river channel connecting Crystal Lake out toward eastern ocean
  const rZ = 8 + Math.sin(x * 0.09) * 3.5;
  if (x > 48 && x < 92) {
    const dRiver = Math.abs(z - rZ);
    const riverMask = (1 - smoothstep(2.2, 6.8, dRiver)) * smoothstep(48, 56, x);
    h -= riverMask * 2.4;
  }

  // Keep player walkable ramp from Beach -> Crystal Lake shoreline
  const dShore = Math.hypot(x - 24, z - 22);
  const shoreBlend = 1 - smoothstep(4, 14, dShore);
  h = THREE.MathUtils.lerp(h, Math.max(h, 3.0), shoreBlend * 0.5);

  // Small scenic satellite islands outside the main coast
  const islets: [number, number, number, number][] = [
    [-76, 58, 12, 5.2],
    [84, 52, 13, 4.6],
    [102, -16, 11, 6.5],
    [-96, -54, 15, 9.0],
    [26, -104, 14, 11.5],
  ];
  for (const [ix, iz, rad, peak] of islets) {
    const di = Math.hypot(x - ix, z - iz);
    if (di < rad + 6) {
      const im = Math.max(0, 1 - di / rad);
      h = Math.max(h, -3.5 + Math.pow(im, 1.35) * peak);
    }
  }

  return h;
}

export function getSurfaceWaterLevel(x: number, z: number): number {
  const dLake = Math.hypot(x - LAKE_CENTER.x, z - LAKE_CENTER.z);
  if (dLake < LAKE_RADIUS - 0.5) return LAKE_WATER_LEVEL;
  return WATER_LEVEL;
}

export function getRegionAt(x: number, z: number): RegionId {
  const dBase = Math.hypot(x - LOST_BASE_CENTER.x, z - LOST_BASE_CENTER.z);
  if (dBase < 24) return 'lost_base';

  const dLake = Math.hypot(x - LAKE_CENTER.x, z - LAKE_CENTER.z);
  if (dLake < LAKE_RADIUS + 8) return 'crystal_lake';

  const dJungle = Math.hypot(x - DARK_JUNGLE_CENTER.x, z - DARK_JUNGLE_CENTER.z);
  if (dJungle < 28) return 'dark_jungle';

  const dPeak = Math.hypot(x - MOUNTAIN_CENTER.x, z - MOUNTAIN_CENTER.z);
  if (dPeak < 28 || getTerrainHeight(x, z) > 12.2) return 'mountain_peak';

  if (z > 31) return 'sunny_beach';
  return 'green_forest';
}

export function getSurfaceType(x: number, z: number): 'sand' | 'grass' | 'stone' | 'water' {
  const h = getTerrainHeight(x, z);
  const w = getSurfaceWaterLevel(x, z);
  if (h < w - 0.15) return 'water';
  if (h > 10.5 || getRegionAt(x, z) === 'lost_base') return 'stone';
  if (h < 2.2 && z > 24) return 'sand';
  if (Math.hypot(x - LAKE_CENTER.x, z - LAKE_CENTER.z) < LAKE_RADIUS + 3.2) return 'sand';
  return 'grass';
}

function createTerrainAlbedoNoise(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 6000; i++) {
    const px = Math.random() * size;
    const py = Math.random() * size;
    const r = 1 + Math.random() * 2.8;
    const v = 225 + Math.floor(Math.random() * 30);
    ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.fillRect(px, py, r, r);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildTerrainMesh(maxAnisotropy = 4): THREE.Mesh {
  const size = 256;
  const segments = 128;
  const geo = new THREE.PlaneGeometry(size, size, segments, segments);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  const sandDeep = new THREE.Color('#c8a15a');
  const sandLight = new THREE.Color('#efd089');
  const grassBright = new THREE.Color('#66b84f');
  const grassMid = new THREE.Color('#479448');
  const jungleDark = new THREE.Color('#27593a');
  const rockMid = new THREE.Color('#7b838c');
  const rockSnow = new THREE.Color('#d2dae0');
  const lakeSand = new THREE.Color('#9ad3cb');
  const baseConcrete = new THREE.Color('#8e9291');

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getTerrainHeight(x, z);
    pos.setY(i, y);

    const dLake = Math.hypot(x - LAKE_CENTER.x, z - LAKE_CENTER.z);
    const dJungle = Math.hypot(x - DARK_JUNGLE_CENTER.x, z - DARK_JUNGLE_CENTER.z);
    const dBase = Math.hypot(x - LOST_BASE_CENTER.x, z - LOST_BASE_CENTER.z);
    const n = fbm(x * 0.08, z * 0.08) * 0.5 + 0.5;

    if (y < 0.25) {
      c.copy(sandDeep).lerp(sandLight, smoothstep(-1.8, 0.3, y));
    } else if (y < 2.25 && z > 20) {
      c.copy(sandLight).lerp(grassBright, smoothstep(1.3, 2.5, y) * 0.6);
    } else if (dLake < LAKE_RADIUS + 2.5) {
      c.copy(lakeSand).lerp(grassBright, smoothstep(LAKE_RADIUS - 2, LAKE_RADIUS + 3.5, dLake));
    } else if (dBase < 16.5) {
      c.copy(baseConcrete).lerp(rockMid, n * 0.3);
    } else if (y > 11.2) {
      c.copy(rockMid).lerp(rockSnow, smoothstep(16.5, 22.0, y));
    } else {
      c.copy(grassBright).lerp(grassMid, n);
      if (dJungle < 32) {
        const jBlend = 1 - smoothstep(10, 32, dJungle);
        c.lerp(jungleDark, jBlend * 0.85);
      }
      if (y > 8.2) {
        c.lerp(rockMid, smoothstep(8.2, 11.5, y));
      }
      if (y < 2.4) {
        c.lerp(sandLight, 1 - smoothstep(0.6, 2.4, y));
      }
    }

    // Subtle trail tint leading from beach -> forest -> peak/base
    const trailToForest = Math.abs(x + Math.sin(z * 0.09) * 5) < 2.4 && z > 12 && z < 54;
    if (trailToForest && y > 1.8) {
      c.lerp(sandDeep, 0.32);
    }

    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const albedoNoise = createTerrainAlbedoNoise();
  albedoNoise.anisotropy = maxAnisotropy;

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: albedoNoise,
    roughness: 0.92,
    metalness: 0.02,
    flatShading: true,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.name = 'island_terrain';
  return mesh;
}

/**
 * Adds distant horizon silhouettes so the ocean feels vast and natural.
 */
export function buildDistantMountains(): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: '#5f8699',
    roughness: 0.95,
    metalness: 0.0,
    flatShading: true,
  });
  const peakCount = 12;
  for (let i = 0; i < peakCount; i++) {
    const a = (i / peakCount) * Math.PI * 2 + 0.2;
    const dist = 235 + (i % 3) * 45;
    const h = 30 + (i % 4) * 14;
    const r = 34 + (i % 3) * 12;
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), mat);
    m.position.set(Math.cos(a) * dist, h * 0.38 - 6, Math.sin(a) * dist);
    m.rotation.y = i * 1.1;
    m.scale.set(1.3, 1, 0.9);
    group.add(m);
  }
  return group;
}
