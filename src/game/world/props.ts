import * as THREE from 'three';
import { LAKE_CENTER, LAKE_RADIUS } from '../data';
import { buildBuildingMesh3D } from '../buildings/buildingMeshes';
import type { BuildingCustomization, BuildingType, ResourceNodeData } from '../types';
import {
  DARK_JUNGLE_CENTER,
  getRegionAt,
  getTerrainHeight,
  LOST_BASE_CENTER,
  MOUNTAIN_CENTER,
} from './terrain';

export interface WorldPropsResult {
  staticGroup: THREE.Group;
  swayingTrees: THREE.Object3D[];
  radarDish: THREE.Object3D | null;
  vaultDoor: THREE.Mesh | null;
  signalBeacon: THREE.Group | null;
  resourceMeshes: Map<string, THREE.Object3D>;
  resourceNodes: ResourceNodeData[];
  colliders: { x: number; z: number; radius: number }[];
  dispose: () => void;
}

function makePalmTree(scale: number): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#9c6e44', roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#45a84d', roughness: 0.72, side: THREE.DoubleSide });
  const cocoMat = new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.8 });

  const lean = (Math.random() - 0.5) * 0.25;
  let y = 0;
  let x = 0;
  for (let i = 0; i < 4; i++) {
    const rBot = (0.34 - i * 0.05) * scale;
    const rTop = (0.28 - i * 0.045) * scale;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, 1.45 * scale, 7), trunkMat);
    seg.position.set(x, y + 0.7 * scale, 0);
    seg.rotation.z = lean * (i * 0.55);
    seg.castShadow = true;
    g.add(seg);
    y += 1.32 * scale;
    x -= Math.sin(lean * (i * 0.55)) * 0.85 * scale;
  }

  const crown = new THREE.Group();
  crown.position.set(x, y, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.55 * scale, 3.1 * scale, 4), leafMat);
    frond.position.set(Math.cos(a) * 1.15 * scale, -0.15 * scale, Math.sin(a) * 1.15 * scale);
    frond.rotation.z = -Math.cos(a) * 1.2;
    frond.rotation.x = Math.sin(a) * 1.2;
    frond.scale.set(1, 1, 0.32);
    frond.castShadow = true;
    crown.add(frond);
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const coco = new THREE.Mesh(new THREE.SphereGeometry(0.22 * scale, 7, 7), cocoMat);
    coco.position.set(Math.cos(a) * 0.34 * scale, -0.35 * scale, Math.sin(a) * 0.34 * scale);
    crown.add(coco);
  }
  g.add(crown);
  return g;
}

function makeStylizedTree(scale: number, darkJungle = false, pine = false): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    color: darkJungle ? '#4d3726' : '#734a2b',
    roughness: 0.92,
  });
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24 * scale, 0.38 * scale, (pine ? 3.8 : 2.9) * scale, 7),
    trunkMat
  );
  trunk.position.y = (pine ? 1.8 : 1.4) * scale;
  trunk.castShadow = true;
  g.add(trunk);

  if (pine) {
    const pineMat = new THREE.MeshStandardMaterial({ color: '#2f6d4a', roughness: 0.85, flatShading: true });
    for (let i = 0; i < 3; i++) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry((1.95 - i * 0.45) * scale, 2.2 * scale, 7),
        pineMat
      );
      cone.position.y = (2.6 + i * 1.25) * scale;
      cone.castShadow = true;
      g.add(cone);
    }
  } else {
    const fCol = darkJungle ? '#225937' : '#4fa342';
    const fCol2 = darkJungle ? '#2e6e44' : '#65bc4c';
    const leafMat1 = new THREE.MeshStandardMaterial({ color: fCol, roughness: 0.8, flatShading: true });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: fCol2, roughness: 0.78, flatShading: true });

    const puffs: [number, number, number, number][] = [
      [0, 3.6, 0, 1.8],
      [-1.0, 3.0, 0.4, 1.25],
      [1.0, 3.1, -0.3, 1.3],
      [0.15, 4.6, 0.25, 1.15],
    ];
    puffs.forEach(([px, py, pz, r], idx) => {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r * scale, 0), idx % 2 === 0 ? leafMat1 : leafMat2);
      m.position.set(px * scale, py * scale, pz * scale);
      m.castShadow = true;
      g.add(m);
    });
  }
  return g;
}

function makeRockCluster(scale: number, color = '#858d94'): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0.05, flatShading: true });
  const main = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1 * scale, 0), mat);
  main.scale.set(1.2, 0.75, 1.0);
  main.position.y = 0.5 * scale;
  main.castShadow = true;
  main.receiveShadow = true;
  const side = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65 * scale, 0), mat);
  side.position.set(0.8 * scale, 0.35 * scale, 0.35 * scale);
  side.castShadow = true;
  g.add(main, side);
  return g;
}

export function buildBuildingMesh(
  type: BuildingType,
  isPreview = false,
  customization?: BuildingCustomization
): THREE.Group {
  return buildBuildingMesh3D(type, isPreview, customization);
}


function makeResourceMesh(node: ResourceNodeData): THREE.Object3D {
  const g = new THREE.Group();
  const s = node.scale ?? 1;

  if (node.kind === 'wood') {
    const mat = new THREE.MeshStandardMaterial({ color: '#8f5932', roughness: 0.9 });
    const l1 = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.17 * s, 1.5 * s, 7), mat);
    l1.rotation.z = Math.PI / 2;
    l1.rotation.y = 0.4;
    l1.position.y = 0.16 * s;
    const l2 = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * s, 0.13 * s, 1.2 * s, 7), mat);
    l2.rotation.z = Math.PI / 2;
    l2.rotation.y = -0.6;
    l2.position.set(0.2 * s, 0.22 * s, 0.18 * s);
    l1.castShadow = true;
    g.add(l1, l2);
  } else if (node.kind === 'stone') {
    g.add(makeRockCluster(0.65 * s, '#858f99'));
  } else if (node.kind === 'fiber') {
    const mat = new THREE.MeshStandardMaterial({ color: '#c4b156', roughness: 0.85, side: THREE.DoubleSide });
    for (let i = 0; i < 6; i++) {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.12 * s, 1.05 * s, 4), mat);
      const a = (i / 6) * Math.PI * 2;
      blade.position.set(Math.cos(a) * 0.2 * s, 0.42 * s, Math.sin(a) * 0.2 * s);
      blade.rotation.z = (Math.random() - 0.5) * 0.45;
      blade.rotation.x = (Math.random() - 0.5) * 0.45;
      g.add(blade);
    }
  } else if (node.kind === 'leaves') {
    const mat = new THREE.MeshStandardMaterial({ color: '#45a84d', roughness: 0.78 });
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68 * s, 0), mat);
    bush.position.y = 0.45 * s;
    bush.scale.set(1.15, 0.72, 1.15);
    bush.castShadow = true;
    g.add(bush);
  } else if (node.kind === 'coconut') {
    const mat = new THREE.MeshStandardMaterial({ color: '#6e4526', roughness: 0.82 });
    for (let i = 0; i < 2; i++) {
      const c = new THREE.Mesh(new THREE.SphereGeometry(0.24 * s, 8, 8), mat);
      c.position.set(i * 0.36 - 0.16, 0.22 * s, i * 0.15);
      c.castShadow = true;
      g.add(c);
    }
  } else if (node.kind === 'fruit') {
    const bush = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.66 * s, 0),
      new THREE.MeshStandardMaterial({ color: '#3b8f42', roughness: 0.8 })
    );
    bush.position.y = 0.46 * s;
    bush.castShadow = true;
    g.add(bush);
    const berryMat = new THREE.MeshStandardMaterial({ color: '#e04255', roughness: 0.35 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.11 * s, 6, 6), berryMat);
      b.position.set(Math.cos(a) * 0.46 * s, 0.56 * s + (i % 2) * 0.18, Math.sin(a) * 0.46 * s);
      g.add(b);
    }
  } else if (node.kind === 'mushroom') {
    const stemMat = new THREE.MeshStandardMaterial({ color: '#ebe4d8', roughness: 0.8 });
    const capMat = new THREE.MeshStandardMaterial({
      color: node.region === 'dark_jungle' ? '#a56eff' : '#d64e5f',
      emissive: node.region === 'dark_jungle' ? '#4a1c8a' : '#000000',
      roughness: 0.55,
    });
    for (let i = 0; i < 2; i++) {
      const ms = i === 0 ? 1 : 0.72;
      const ox = i === 0 ? 0 : 0.38;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * ms, 0.11 * ms, 0.36 * ms, 6), stemMat);
      stem.position.set(ox, 0.18 * ms, 0);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.28 * ms, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), capMat);
      cap.position.set(ox, 0.34 * ms, 0);
      g.add(stem, cap);
    }
  } else if (node.kind === 'flower') {
    const stemMat = new THREE.MeshStandardMaterial({ color: '#45a84d', roughness: 0.8 });
    const colors = ['#f278a8', '#ffd24d', '#ff7b4a'];
    for (let i = 0; i < 3; i++) {
      const ox = (i - 1) * 0.28;
      const oz = (i % 2) * 0.18;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.45, 5), stemMat);
      stem.position.set(ox, 0.22, oz);
      const petal = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.14, 0),
        new THREE.MeshStandardMaterial({ color: colors[i % 3], roughness: 0.5 })
      );
      petal.position.set(ox, 0.48, oz);
      g.add(stem, petal);
    }
  } else if (node.kind === 'crystal') {
    const cMat = new THREE.MeshStandardMaterial({
      color: '#46c4f5',
      emissive: '#166e9c',
      emissiveIntensity: 0.55,
      roughness: 0.18,
      metalness: 0.2,
    });
    for (let i = 0; i < 3; i++) {
      const h = (i === 0 ? 1.5 : 0.95) * s;
      const cr = new THREE.Mesh(new THREE.ConeGeometry(0.28 * s, h, 5), cMat);
      cr.position.set((i - 1) * 0.32, h * 0.46, (i === 2 ? 0.22 : -0.1));
      cr.rotation.z = (i - 1) * 0.22;
      g.add(cr);
    }
  } else if (node.kind === 'scrap_metal') {
    const mMat = new THREE.MeshStandardMaterial({ color: '#788896', roughness: 0.42, metalness: 0.72 });
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 0.65), mMat);
    p1.position.y = 0.08;
    p1.rotation.y = 0.3;
    const p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.8, 8), mMat);
    p2.rotation.z = Math.PI / 2;
    p2.position.set(0.15, 0.22, -0.1);
    g.add(p1, p2);
  } else if (node.kind === 'fresh_water') {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.08, 8, 24),
      new THREE.MeshBasicMaterial({ color: '#a8f6ff', transparent: true, opacity: 0.8 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.15;
    const drop = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshStandardMaterial({ color: '#47d9f0', emissive: '#1e8aa3', emissiveIntensity: 0.5 })
    );
    drop.position.y = 0.9;
    drop.name = 'bob';
    g.add(ring, drop);
  } else if (node.kind === 'signal_object') {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 1.15, 0.45, 8),
      new THREE.MeshStandardMaterial({ color: '#4b5563', roughness: 0.5, metalness: 0.7 })
    );
    base.position.y = 0.22;
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.45, 0),
      new THREE.MeshStandardMaterial({ color: '#f5b841', emissive: '#e08b14', emissiveIntensity: 0.85, roughness: 0.2 })
    );
    core.position.y = 1.15;
    core.name = 'bob';
    const pl = new THREE.PointLight('#f5b841', 11, 14, 1.6);
    pl.position.y = 1.4;
    g.add(base, core, pl);
  } else if (node.kind === 'clue_mountain' || node.kind === 'clue_base_1' || node.kind === 'clue_base_2') {
    const ped = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 1.1, 0.6),
      new THREE.MeshStandardMaterial({ color: '#5b6670', roughness: 0.6, metalness: 0.45 })
    );
    ped.position.y = 0.55;
    const tablet = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.62, 0.08),
      new THREE.MeshStandardMaterial({ color: '#48e0e4', emissive: '#14a3ad', emissiveIntensity: 0.75 })
    );
    tablet.position.y = 1.48;
    tablet.name = 'bob';
    g.add(ped, tablet);
  } else if (node.kind === 'door_lock') {
    const term = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 1.25, 0.35),
      new THREE.MeshStandardMaterial({ color: '#3b424c', metalness: 0.6, roughness: 0.4 })
    );
    term.position.y = 0.62;
    const btn = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.28, 0.08),
      new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#b91c1c', emissiveIntensity: 0.9 })
    );
    btn.position.set(0, 0.92, 0.18);
    g.add(term, btn);
  }

  return g;
}

export function buildWorldProps(): WorldPropsResult {
  const staticGroup = new THREE.Group();
  const swayingTrees: THREE.Object3D[] = [];
  const colliders: { x: number; z: number; radius: number }[] = [];
  const resourceMeshes = new Map<string, THREE.Object3D>();
  const resourceNodes: ResourceNodeData[] = [];

  const canPlaceAt = (x: number, z: number, minHeight = 0.75, avoidBase = true): boolean => {
    const h = getTerrainHeight(x, z);
    if (h < minHeight) return false;
    if (Math.hypot(x - LAKE_CENTER.x, z - LAKE_CENTER.z) < LAKE_RADIUS + 2.8) return false;
    if (avoidBase && Math.hypot(x - LOST_BASE_CENTER.x, z - LOST_BASE_CENTER.z) < 16.5) return false;
    if (Math.hypot(x, z - 58) < 5.5) return false; // clear spawn area
    return true;
  };

  // Seeded pseudo-random generator for reproducible lush island
  let seed = 42069;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // 1. Trees per region
  // Palm trees along Sunny Beach
  for (let i = 0; i < 28; i++) {
    const x = (rand() - 0.5) * 90;
    const z = 37 + rand() * 28;
    const h = getTerrainHeight(x, z);
    if (!canPlaceAt(x, z, 0.45)) continue;
    const palm = makePalmTree(0.95 + rand() * 0.45);
    palm.position.set(x, h, z);
    palm.rotation.y = rand() * Math.PI * 2;
    staticGroup.add(palm);
    swayingTrees.push(palm);
    colliders.push({ x, z, radius: 0.55 });
  }

  // Green Forest canopy trees
  for (let i = 0; i < 56; i++) {
    const x = -42 + rand() * 68;
    const z = -18 + rand() * 54;
    if (!canPlaceAt(x, z, 1.5)) continue;
    if (getRegionAt(x, z) !== 'green_forest' && getRegionAt(x, z) !== 'crystal_lake') continue;
    const tree = makeStylizedTree(0.9 + rand() * 0.55, false, false);
    tree.position.set(x, getTerrainHeight(x, z), z);
    tree.rotation.y = rand() * Math.PI * 2;
    staticGroup.add(tree);
    swayingTrees.push(tree);
    colliders.push({ x, z, radius: 0.55 });
  }

  // Dark Jungle towering moody trees
  for (let i = 0; i < 42; i++) {
    const a = rand() * Math.PI * 2;
    const r = 6 + rand() * 24;
    const x = DARK_JUNGLE_CENTER.x + Math.cos(a) * r;
    const z = DARK_JUNGLE_CENTER.z + Math.sin(a) * r;
    if (!canPlaceAt(x, z, 1.2)) continue;
    const tree = makeStylizedTree(1.25 + rand() * 0.65, true, false);
    tree.position.set(x, getTerrainHeight(x, z), z);
    tree.rotation.y = rand() * Math.PI * 2;
    staticGroup.add(tree);
    swayingTrees.push(tree);
    colliders.push({ x, z, radius: 0.68 });
  }

  // Mountain pines around lower slopes
  for (let i = 0; i < 24; i++) {
    const a = rand() * Math.PI * 2;
    const r = 13 + rand() * 19;
    const x = MOUNTAIN_CENTER.x + Math.cos(a) * r;
    const z = MOUNTAIN_CENTER.z + Math.sin(a) * r;
    const h = getTerrainHeight(x, z);
    if (!canPlaceAt(x, z, 4.0) || h > 16.5) continue;
    const pine = makeStylizedTree(0.95 + rand() * 0.45, false, true);
    pine.position.set(x, h, z);
    pine.rotation.y = rand() * Math.PI * 2;
    staticGroup.add(pine);
    swayingTrees.push(pine);
    colliders.push({ x, z, radius: 0.5 });
  }

  // Scenic boulders
  for (let i = 0; i < 34; i++) {
    const x = (rand() - 0.5) * 145;
    const z = (rand() - 0.5) * 145;
    if (!canPlaceAt(x, z, 0.5)) continue;
    const h = getTerrainHeight(x, z);
    const rock = makeRockCluster(0.8 + rand() * 1.4, h > 10 ? '#747d87' : '#8d9498');
    rock.position.set(x, h, z);
    rock.rotation.y = rand() * Math.PI * 2;
    staticGroup.add(rock);
    colliders.push({ x, z, radius: 1.0 });
  }

  // 2. Starting beach raft & wooden signpost near spawn
  const raft = new THREE.Group();
  const raftMat = new THREE.MeshStandardMaterial({ color: '#9c6638', roughness: 0.9 });
  for (let i = -2; i <= 2; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.19, 3.2, 7), raftMat);
    log.rotation.x = Math.PI / 2;
    log.position.set(i * 0.36, 0.16, 0);
    log.castShadow = true;
    raft.add(log);
  }
  const crate = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.65, 0.8),
    new THREE.MeshStandardMaterial({ color: '#b58453', roughness: 0.88 })
  );
  crate.position.set(0.35, 0.55, -0.4);
  raft.add(crate);
  const rx = -5.5, rz = 63.5;
  raft.position.set(rx, Math.max(0.15, getTerrainHeight(rx, rz)), rz);
  raft.rotation.y = 0.42;
  staticGroup.add(raft);

  // Dark Jungle ancient stone arch
  const arch = new THREE.Group();
  const archMat = new THREE.MeshStandardMaterial({ color: '#5c6662', roughness: 0.94, flatShading: true });
  const pilL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.2, 1.4), archMat);
  pilL.position.set(-2.6, 2.5, 0);
  const pilR = pilL.clone();
  pilR.position.x = 2.6;
  const topB = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.2, 1.6), archMat);
  topB.position.y = 5.4;
  arch.add(pilL, pilR, topB);
  const ax = -42, az = -12;
  arch.position.set(ax, getTerrainHeight(ax, az) - 0.1, az);
  arch.rotation.y = 0.7;
  staticGroup.add(arch);

  // Mountain Peak wooden lookout deck
  const peakY = getTerrainHeight(MOUNTAIN_CENTER.x, MOUNTAIN_CENTER.z);
  const lookout = new THREE.Group();
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 0.35, 4.8),
    new THREE.MeshStandardMaterial({ color: '#8f5f35', roughness: 0.88 })
  );
  deck.position.y = 0.15;
  lookout.add(deck);
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.12, 3.2, 6),
    new THREE.MeshStandardMaterial({ color: '#6b4729', roughness: 0.9 })
  );
  pole.position.set(1.8, 1.6, -1.8);
  const flag = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.6, 0.06),
    new THREE.MeshStandardMaterial({ color: '#e07a3b', roughness: 0.75 })
  );
  flag.position.set(2.35, 2.8, -1.8);
  lookout.add(pole, flag);
  lookout.position.set(MOUNTAIN_CENTER.x, peakY - 0.05, MOUNTAIN_CENTER.z);
  staticGroup.add(lookout);

  // 3. REGION 06 — LOST BASE (abandoned research facility)
  const baseGroup = new THREE.Group();
  const bx = LOST_BASE_CENTER.x;
  const bz = LOST_BASE_CENTER.z;
  const by = getTerrainHeight(bx, bz);
  baseGroup.position.set(bx, by, bz);

  const concreteMat = new THREE.MeshStandardMaterial({ color: '#9aa0a1', roughness: 0.88 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#4c5963', roughness: 0.45, metalness: 0.6 });
  const rustMat = new THREE.MeshStandardMaterial({ color: '#b5633c', roughness: 0.75, metalness: 0.2 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#6ec9de',
    roughness: 0.15,
    metalness: 0.1,
    transparent: true,
    opacity: 0.48,
  });
  const screenMat = new THREE.MeshStandardMaterial({
    color: '#34e8c9',
    emissive: '#14a68f',
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });

  // Main compound slab
  const slab = new THREE.Mesh(new THREE.BoxGeometry(20, 0.6, 18), concreteMat);
  slab.position.y = -0.1;
  slab.receiveShadow = true;
  baseGroup.add(slab);

  // Hangar walls
  const backW = new THREE.Mesh(new THREE.BoxGeometry(12, 5.2, 0.6), steelMat);
  backW.position.set(0, 2.6, -6.5);
  backW.castShadow = true;
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.2, 9.2), steelMat);
  sideL.position.set(-6, 2.6, -2);
  sideL.castShadow = true;
  const sideR = sideL.clone();
  sideR.position.x = 6;
  const roofB = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.65, 10.6), rustMat);
  roofB.position.set(0, 5.4, -2);
  roofB.castShadow = true;
  const frontGlassL = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.2, 0.25), glassMat);
  frontGlassL.position.set(-4.1, 2.0, 2.4);
  const frontGlassR = frontGlassL.clone();
  frontGlassR.position.x = 4.1;
  baseGroup.add(backW, sideL, sideR, roofB, frontGlassL, frontGlassR);

  // Vault sliding door (opens with Signal Key)
  const vaultDoor = new THREE.Mesh(new THREE.BoxGeometry(4.0, 4.2, 0.4), rustMat);
  vaultDoor.position.set(0, 2.1, 2.4);
  vaultDoor.castShadow = true;
  baseGroup.add(vaultDoor);

  // Old research computer console inside
  const desk = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.0, 1.2), steelMat);
  desk.position.set(-2.5, 0.6, -4.6);
  const screen1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 0.12), screenMat);
  screen1.position.set(-3.1, 1.55, -4.6);
  const screen2 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.85, 0.12), screenMat);
  screen2.position.set(-1.5, 1.55, -4.6);
  baseGroup.add(desk, screen1, screen2);

  // Rotating satellite radar dish on roof
  const radarDish = new THREE.Group();
  radarDish.position.set(3.2, 6.2, -3.5);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 1.8, 8), steelMat);
  mast.position.y = 0.2;
  const dish = new THREE.Mesh(
    new THREE.ConeGeometry(2.2, 0.9, 14, 1, true),
    new THREE.MeshStandardMaterial({ color: '#d8e0e6', side: THREE.DoubleSide, roughness: 0.4, metalness: 0.5 })
  );
  dish.position.set(0, 1.5, 0.4);
  dish.rotation.x = Math.PI * 0.7;
  radarDish.add(mast, dish);
  baseGroup.add(radarDish);

  // Perimeter fence posts
  for (let i = -2; i <= 2; i++) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.0, 6), steelMat);
    post.position.set(i * 4.2, 1.0, 8.2);
    if (i !== 0) baseGroup.add(post);
  }

  staticGroup.add(baseGroup);

  // Colliders for Lost Base outer walls
  colliders.push(
    { x: bx - 6, z: bz - 2, radius: 1.4 },
    { x: bx + 6, z: bz - 2, radius: 1.4 },
    { x: bx, z: bz - 6.5, radius: 2.6 }
  );

  // 4. Collectible Resources & Story Objects
  const addNode = (node: Omit<ResourceNodeData, 'y' | 'depleted' | 'region'>) => {
    const y = Math.max(0.12, getTerrainHeight(node.x, node.z));
    const full: ResourceNodeData = {
      ...node,
      y,
      region: getRegionAt(node.x, node.z),
      depleted: false,
    };
    const mesh = makeResourceMesh(full);
    mesh.position.set(node.x, y, node.z);
    staticGroup.add(mesh);
    resourceMeshes.set(node.id, mesh);
    resourceNodes.push(full);
    return mesh;
  };

  // Guaranteed starter wood & supplies right on Sunny Beach!
  addNode({ id: 'w_start_1', kind: 'wood', itemId: 'wood', amount: 3, x: 4, z: 54, maxRespawnSec: 60 });
  addNode({ id: 'w_start_2', kind: 'wood', itemId: 'wood', amount: 3, x: -5, z: 51, maxRespawnSec: 60 });
  addNode({ id: 'w_start_3', kind: 'wood', itemId: 'wood', amount: 3, x: 8, z: 48, maxRespawnSec: 60 });
  addNode({ id: 'f_start_1', kind: 'fiber', itemId: 'fiber', amount: 4, x: -2, z: 49, maxRespawnSec: 50 });
  addNode({ id: 'f_start_2', kind: 'fiber', itemId: 'fiber', amount: 4, x: 6, z: 51, maxRespawnSec: 50 });
  addNode({ id: 'l_start_1', kind: 'leaves', itemId: 'leaves', amount: 5, x: -8, z: 54, maxRespawnSec: 50 });
  addNode({ id: 'l_start_2', kind: 'leaves', itemId: 'leaves', amount: 5, x: 10, z: 55, maxRespawnSec: 50 });
  addNode({ id: 'c_start_1', kind: 'coconut', itemId: 'coconut', amount: 2, x: 2, z: 60, maxRespawnSec: 55 });
  addNode({ id: 'c_start_2', kind: 'coconut', itemId: 'coconut', amount: 2, x: -7, z: 58, maxRespawnSec: 55 });
  addNode({ id: 's_start_1', kind: 'stone', itemId: 'stone', amount: 3, x: 12, z: 50, maxRespawnSec: 70 });

  // Scattered island resources across regions
  for (let i = 0; i < 18; i++) {
    const x = -38 + rand() * 82;
    const z = -12 + rand() * 68;
    if (!canPlaceAt(x, z, 0.5)) continue;
    addNode({ id: `wood_${i}`, kind: 'wood', itemId: 'wood', amount: 3, x, z, maxRespawnSec: 80 });
  }
  for (let i = 0; i < 14; i++) {
    const x = -45 + rand() * 90;
    const z = -48 + rand() * 92;
    if (!canPlaceAt(x, z, 0.9)) continue;
    addNode({ id: `stone_${i}`, kind: 'stone', itemId: 'stone', amount: 3, x, z, maxRespawnSec: 90 });
  }
  for (let i = 0; i < 14; i++) {
    const x = -36 + rand() * 64;
    const z = -10 + rand() * 56;
    if (!canPlaceAt(x, z, 0.8)) continue;
    addNode({ id: `fiber_${i}`, kind: 'fiber', itemId: 'fiber', amount: 3, x, z, maxRespawnSec: 65 });
  }
  for (let i = 0; i < 12; i++) {
    const x = -36 + rand() * 62;
    const z = -10 + rand() * 54;
    if (!canPlaceAt(x, z, 1.0)) continue;
    addNode({ id: `leaves_${i}`, kind: 'leaves', itemId: 'leaves', amount: 4, x, z, maxRespawnSec: 65 });
  }
  for (let i = 0; i < 10; i++) {
    const x = -30 + rand() * 48;
    const z = -6 + rand() * 36;
    if (!canPlaceAt(x, z, 1.5)) continue;
    addNode({ id: `fruit_${i}`, kind: 'fruit', itemId: 'fruit', amount: 2, x, z, maxRespawnSec: 70 });
  }
  for (let i = 0; i < 10; i++) {
    const x = -60 + rand() * 56;
    const z = -30 + rand() * 48;
    if (!canPlaceAt(x, z, 1.5)) continue;
    addNode({ id: `mush_${i}`, kind: 'mushroom', itemId: 'mushroom', amount: 2, x, z, maxRespawnSec: 75 });
  }
  for (let i = 0; i < 10; i++) {
    const x = -34 + rand() * 60;
    const z = 0 + rand() * 44;
    if (!canPlaceAt(x, z, 1.2)) continue;
    addNode({ id: `flower_${i}`, kind: 'flower', itemId: 'flower', amount: 2, x, z, maxRespawnSec: 70 });
  }
  // Mountain crystals
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const x = MOUNTAIN_CENTER.x + Math.cos(a) * (6 + rand() * 6);
    const z = MOUNTAIN_CENTER.z + Math.sin(a) * (6 + rand() * 6);
    addNode({ id: `crystal_${i}`, kind: 'crystal', itemId: 'crystal', amount: 2, x, z, maxRespawnSec: 120 });
  }
  // Lost Base scrap metal
  for (let i = 0; i < 4; i++) {
    addNode({
      id: `scrap_${i}`,
      kind: 'scrap_metal',
      itemId: 'scrap_metal',
      amount: 2,
      x: bx - 8 + i * 5.2,
      z: bz + 6.5,
      maxRespawnSec: 140,
    });
  }

  // Freshwater collection spots around Crystal Lake
  addNode({
    id: 'water_spot_1',
    kind: 'fresh_water',
    itemId: 'fresh_water',
    amount: 2,
    x: 24.5,
    z: 11.5,
    maxRespawnSec: 12,
    promptLabel: { uz: 'Toza suv olish', en: 'Collect fresh water' },
  });
  addNode({
    id: 'water_spot_2',
    kind: 'fresh_water',
    itemId: 'fresh_water',
    amount: 2,
    x: 34.5,
    z: -7.5,
    maxRespawnSec: 12,
    promptLabel: { uz: 'Sharsharadan suv olish', en: 'Collect waterfall water' },
  });

  // Mysterious Signal beacon in Dark Jungle (Quest 06)
  const signalBeacon = addNode({
    id: 'signal_obj_1',
    kind: 'signal_object',
    itemId: 'signal_chip',
    amount: 1,
    x: DARK_JUNGLE_CENTER.x,
    z: DARK_JUNGLE_CENTER.z,
    promptLabel: { uz: 'Sirli signal qurilmasi', en: 'Mysterious signal object' },
  }) as THREE.Group;

  // Story clues (Quest 08)
  addNode({
    id: 'clue_mountain',
    kind: 'clue_mountain',
    itemId: 'research_note',
    amount: 1,
    x: MOUNTAIN_CENTER.x + 1.4,
    z: MOUNTAIN_CENTER.z + 1.2,
    promptLabel: { uz: 'Dalil #1 — Tog‘ yozuvi', en: 'Clue #1 — Peak Log' },
  });
  addNode({
    id: 'clue_base_1',
    kind: 'clue_base_1',
    itemId: 'research_note',
    amount: 1,
    x: bx - 4.5,
    z: bz + 4.8,
    promptLabel: { uz: 'Dalil #2 — Tashqi terminal', en: 'Clue #2 — Outer Terminal' },
  });
  addNode({
    id: 'clue_base_2',
    kind: 'clue_base_2',
    itemId: 'research_note',
    amount: 1,
    x: bx + 2.2,
    z: bz - 3.6,
    promptLabel: { uz: 'Dalil #3 — Bosh arxiv', en: 'Clue #3 — Main Archive' },
  });

  // Vault door lock terminal
  addNode({
    id: 'vault_terminal',
    kind: 'door_lock',
    itemId: 'signal_chip',
    amount: 0,
    x: bx + 2.8,
    z: bz + 3.0,
    promptLabel: { uz: 'Qulflangan baza eshigi', en: 'Locked vault terminal' },
  });

  const dispose = () => {
    staticGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
        else m.material?.dispose();
      }
    });
  };

  return {
    staticGroup,
    swayingTrees,
    radarDish,
    vaultDoor,
    signalBeacon,
    resourceMeshes,
    resourceNodes,
    colliders,
    dispose,
  };
}
