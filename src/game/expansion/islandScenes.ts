import * as THREE from 'three';
import type { ExpansionResourceId, WorldZoneId } from './expansionTypes';
import { EXPANSION_RESOURCES } from './expansionData';

export interface ExpansionNode {
  id: string;
  resourceId: ExpansionResourceId;
  x: number;
  y: number;
  z: number;
  depleted: boolean;
  mesh: THREE.Object3D;
}

export interface IslandSceneHandle {
  zone: WorldZoneId;
  group: THREE.Group;
  nodes: ExpansionNode[];
  spawnPoint: [number, number, number];
  getHeightAt: (x: number, z: number) => number;
  update: (elapsed: number, dt: number) => void;
  dispose: () => void;
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildIslandScene(zone: WorldZoneId): IslandSceneHandle {
  const group = new THREE.Group();
  const nodes: ExpansionNode[] = [];
  const disposables: { dispose: () => void }[] = [];
  const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackM = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const rand = seededRandom(zone.length * 9173 + zone.charCodeAt(0) * 131);
  const animatedParticles: { points: THREE.Points; mode: 'snow' | 'ash' | 'bubbles' | 'firefly'; baseMinY: number; baseMaxY: number }[] = [];
  const fishMeshes: { mesh: THREE.Object3D; angle: number; radius: number; y: number; speed: number }[] = [];
  const floatingIslets: { mesh: THREE.Object3D; baseY: number; phase: number }[] = [];

  // Per-zone mathematical heightmap so ground & player walking are 100% flush
  const getHeightAt = (x: number, z: number): number => {
    const r = Math.hypot(x, z);
    if (zone === 'underwater') {
      return -10.0 + Math.sin(x * 0.08) * 1.1 + Math.cos(z * 0.09) * 0.9;
    }
    if (zone === 'sky_island') {
      if (r < 22) return 14 + Math.cos(r * 0.08) * 1.2;
      // Cloud Bridge East-West
      if (Math.abs(z) < 3.6 && r < 46) return 14.0;
      if (Math.hypot(x - 42, z) < 15) return 15.2 + Math.sin(x * 0.1) * 0.6;
      if (Math.hypot(x + 42, z) < 14) return 14.6 + Math.cos(z * 0.1) * 0.6;
      return 12.0;
    }
    if (zone === 'volcanic_island') {
      const cone = Math.max(0, 1 - r / 66);
      const peak = Math.pow(cone, 1.55) * 24;
      const crater = r < 11 ? (11 - r) * 1.2 : 0;
      return -2.5 + peak - crater + Math.sin(x * 0.12) * 0.8 + Math.cos(z * 0.11) * 0.7;
    }
    if (zone === 'frozen_island') {
      const ridge = Math.max(0, 1 - r / 72);
      const lakeDip = Math.hypot(x - 16, z - 8) < 14 ? -1.8 : 0;
      return -2.2 + Math.pow(ridge, 1.25) * 16 + lakeDip + Math.sin(x * 0.1) * 1.1 + Math.cos(z * 0.09) * 1.0;
    }
    // mystic_island
    const base = Math.max(0, 1 - r / 70);
    return -2.2 + Math.pow(base, 1.3) * 14.5 + Math.sin(x * 0.09) * 1.2 + Math.cos(z * 0.1) * 1.1;
  };

  // Terrain mesh
  if (zone !== 'sky_island') {
    const seg = 56;
    const size = 152;
    const geo = trackG(new THREE.PlaneGeometry(size, size, seg, seg));
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const tmpCol = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getHeightAt(x, z);
      pos.setY(i, y);
      if (zone === 'mystic_island') {
        tmpCol.set(y < 0.8 ? '#c7be98' : y < 5.5 ? '#26806c' : '#3a6b7a');
      } else if (zone === 'frozen_island') {
        tmpCol.set(y < 0.5 ? '#9bb8cf' : y < 7 ? '#e6f4ff' : '#c8e3f7');
      } else if (zone === 'volcanic_island') {
        const dist = Math.hypot(x, z);
        tmpCol.set(dist < 9 ? '#d94816' : y < 1.2 ? '#2b2d36' : '#3b373e');
      } else {
        // underwater seabed
        tmpCol.set(y < -10.5 ? '#0f4c5c' : '#2f7a85');
      }
      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const mat = trackM(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: zone === 'frozen_island' ? 0.55 : 0.88,
        metalness: zone === 'volcanic_island' ? 0.1 : 0.02,
      })
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Helper to spawn harvestable biome resource node
  const addNode = (resourceId: ExpansionResourceId, x: number, z: number, overrideY?: number) => {
    const def = EXPANSION_RESOURCES[resourceId];
    const y = overrideY ?? getHeightAt(x, z);
    const holder = new THREE.Group();
    const mat = trackM(
      new THREE.MeshStandardMaterial({
        color: def.color,
        emissive: def.color,
        emissiveIntensity: 0.35,
        roughness: 0.32,
        metalness: 0.25,
      })
    );
    const core = new THREE.Mesh(trackG(new THREE.OctahedronGeometry(0.65, 0)), mat);
    core.position.y = 0.85;
    core.castShadow = true;
    holder.add(core);
    const base = new THREE.Mesh(
      trackG(new THREE.CylinderGeometry(0.55, 0.72, 0.38, 7)),
      trackM(new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85 }))
    );
    base.position.y = 0.19;
    holder.add(base);
    holder.position.set(x, y, z);
    group.add(holder);
    nodes.push({
      id: `${zone}_${resourceId}_${nodes.length}`,
      resourceId,
      x,
      y,
      z,
      depleted: false,
      mesh: holder,
    });
  };

  // Particle helper
  const addParticles = (
    count: number,
    color: string,
    size: number,
    radius: number,
    minY: number,
    maxY: number,
    mode: 'snow' | 'ash' | 'bubbles' | 'firefly'
  ) => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (rand() - 0.5) * radius * 2;
      arr[i * 3 + 1] = minY + rand() * (maxY - minY);
      arr[i * 3 + 2] = (rand() - 0.5) * radius * 2;
    }
    const g = trackG(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const m = trackM(
      new THREE.PointsMaterial({
        color,
        size,
        transparent: true,
        opacity: mode === 'firefly' ? 0.85 : 0.65,
        depthWrite: false,
      })
    );
    const pts = new THREE.Points(g, m);
    group.add(pts);
    animatedParticles.push({ points: pts, mode, baseMinY: minY, baseMaxY: maxY });
  };

  // ZONE-SPECIFIC COMPOSITE 3D BIOME LANDMARKS
  let spawnPoint: [number, number, number] = [0, 3, 36];

  if (zone === 'mystic_island') {
    spawnPoint = [0, getHeightAt(0, 36) + 0.5, 36];
    const stoneMat = trackM(new THREE.MeshStandardMaterial({ color: '#5c7a7c', roughness: 0.78 }));
    const glowMat = trackM(new THREE.MeshStandardMaterial({ color: '#34d399', emissive: '#10b981', emissiveIntensity: 0.9, roughness: 0.25 }));

    // Ancient Temple (tiered pyramid + pillars + glowing portal)
    const ty = getHeightAt(0, -10);
    for (let step = 0; step < 3; step++) {
      const s = 16 - step * 3.8;
      const tier = new THREE.Mesh(trackG(new THREE.BoxGeometry(s, 1.4, s)), stoneMat);
      tier.position.set(0, ty + step * 1.4 + 0.5, -10);
      tier.castShadow = true;
      tier.receiveShadow = true;
      group.add(tier);
    }
    [-2.8, 2.8].forEach((px) => {
      const p = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.65, 0.75, 5.5, 8)), stoneMat);
      p.position.set(px, ty + 6.5, -6.5);
      p.castShadow = true;
      group.add(p);
    });
    const portal = new THREE.Mesh(trackG(new THREE.BoxGeometry(3.6, 4.5, 0.6)), glowMat);
    portal.position.set(0, ty + 6.1, -7.2);
    group.add(portal);

    // Instanced Mystic glowing canopy trees
    const treeCount = 48;
    const trunkGeo = trackG(new THREE.CylinderGeometry(0.28, 0.42, 4.2, 6));
    const trunkMat = trackM(new THREE.MeshStandardMaterial({ color: '#4d3a34', roughness: 0.9 }));
    const canopyGeo = trackG(new THREE.IcosahedronGeometry(2.1, 1));
    const canopyMat = trackM(new THREE.MeshStandardMaterial({ color: '#2ea89a', roughness: 0.72 }));
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < treeCount; i++) {
      const a = rand() * Math.PI * 2;
      const r = 18 + rand() * 32;
      const tx = Math.cos(a) * r;
      const tz = Math.sin(a) * r;
      const gy = getHeightAt(tx, tz);
      const sc = 0.8 + rand() * 0.45;
      dummy.position.set(tx, gy + 2.0 * sc, tz);
      dummy.scale.setScalar(sc);
      dummy.rotation.y = rand() * Math.PI * 2;
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      dummy.position.set(tx, gy + 4.4 * sc, tz);
      dummy.updateMatrix();
      canopies.setMatrixAt(i, dummy.matrix);
    }
    trunks.computeBoundingSphere();
    canopies.computeBoundingSphere();
    group.add(trunks, canopies);

    // Forgotten Village huts
    [[-22, 16], [-16, 22], [-27, 22]].forEach(([hx, hz]) => {
      const hy = getHeightAt(hx, hz);
      const wall = new THREE.Mesh(trackG(new THREE.CylinderGeometry(2.1, 2.2, 2.2, 7)), stoneMat);
      wall.position.set(hx, hy + 1.1, hz);
      const roof = new THREE.Mesh(trackG(new THREE.ConeGeometry(2.9, 2.0, 7)), trackM(new THREE.MeshStandardMaterial({ color: '#2c5e54', roughness: 0.9 })));
      roof.position.set(hx, hy + 3.1, hz);
      group.add(wall, roof);
    });

    // Hidden Waterfall
    const wf = new THREE.Mesh(
      trackG(new THREE.PlaneGeometry(5.5, 11)),
      trackM(new THREE.MeshBasicMaterial({ color: '#5eead4', transparent: true, opacity: 0.72, side: THREE.DoubleSide }))
    );
    wf.position.set(24, getHeightAt(24, -14) + 2, -14);
    wf.rotation.y = -0.6;
    group.add(wf);

    // Biome Resources
    for (let i = 0; i < 6; i++) addNode('crystal_shard', -12 + rand() * 34, -22 + rand() * 44);
    for (let i = 0; i < 5; i++) addNode('ancient_wood', -28 + rand() * 52, 6 + rand() * 28);
    for (let i = 0; i < 5; i++) addNode('mystic_flower', -22 + rand() * 44, -10 + rand() * 34);
    addParticles(70, '#6ee7b7', 0.42, 46, 2, 14, 'firefly');
  } else if (zone === 'frozen_island') {
    spawnPoint = [0, getHeightAt(0, 36) + 0.5, 36];
    const iceMat = trackM(new THREE.MeshPhysicalMaterial({ color: '#93d5f7', roughness: 0.14, metalness: 0.1, clearcoat: 1.0, transparent: true, opacity: 0.85 }));
    const metalMat = trackM(new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.35, metalness: 0.6 }));

    // Frozen Lake disc
    const lake = new THREE.Mesh(trackG(new THREE.CircleGeometry(13.5, 32)), iceMat);
    lake.rotation.x = -Math.PI / 2;
    lake.position.set(16, getHeightAt(16, 8) + 1.4, 8);
    group.add(lake);

    // Ice Mountains spires
    [[0, -28, 18], [-22, -22, 14], [24, -20, 15]].forEach(([mx, mz, mh]) => {
      const m = new THREE.Mesh(trackG(new THREE.ConeGeometry(11, mh, 6)), iceMat);
      m.position.set(mx, getHeightAt(mx, mz) + mh * 0.36, mz);
      group.add(m);
    });

    // Abandoned Research Station
    const sy = getHeightAt(-18, 12);
    const lab = new THREE.Mesh(trackG(new THREE.BoxGeometry(8, 3.8, 5.5)), metalMat);
    lab.position.set(-18, sy + 1.9, 12);
    const beacon = new THREE.Mesh(
      trackG(new THREE.SphereGeometry(0.45, 10, 10)),
      trackM(new THREE.MeshStandardMaterial({ color: '#fb923c', emissive: '#f97316', emissiveIntensity: 1.4 }))
    );
    beacon.position.set(-18, sy + 5.2, 12);
    const dish = new THREE.Mesh(trackG(new THREE.ConeGeometry(1.4, 0.7, 10)), metalMat);
    dish.position.set(-15.5, sy + 4.4, 12);
    dish.rotation.z = 0.5;
    group.add(lab, beacon, dish);

    // Snow-dusted pine forest
    const treeCount = 46;
    const pineGeo = trackG(new THREE.ConeGeometry(1.9, 5.2, 7));
    const pineMat = trackM(new THREE.MeshStandardMaterial({ color: '#dbeafe', roughness: 0.75 }));
    const pines = new THREE.InstancedMesh(pineGeo, pineMat, treeCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < treeCount; i++) {
      const a = rand() * Math.PI * 2;
      const r = 14 + rand() * 32;
      const tx = Math.cos(a) * r;
      const tz = Math.sin(a) * r;
      const sc = 0.75 + rand() * 0.6;
      dummy.position.set(tx, getHeightAt(tx, tz) + 2.4 * sc, tz);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      pines.setMatrixAt(i, dummy.matrix);
    }
    pines.computeBoundingSphere();
    group.add(pines);

    for (let i = 0; i < 6; i++) addNode('ice_crystal', -28 + rand() * 54, -22 + rand() * 44);
    for (let i = 0; i < 5; i++) addNode('frozen_wood', -26 + rand() * 52, 4 + rand() * 30);
    for (let i = 0; i < 5; i++) addNode('snow_flower', -20 + rand() * 40, -10 + rand() * 36);
    addParticles(220, '#ffffff', 0.35, 58, 0, 28, 'snow');
  } else if (zone === 'volcanic_island') {
    spawnPoint = [0, getHeightAt(0, 42) + 0.5, 42];
    const lavaMat = trackM(new THREE.MeshStandardMaterial({ color: '#ff5500', emissive: '#ff3300', emissiveIntensity: 1.5, roughness: 0.3 }));
    const lava = new THREE.Mesh(trackG(new THREE.CircleGeometry(10.5, 24)), lavaMat);
    lava.rotation.x = -Math.PI / 2;
    lava.position.set(0, 12.2, 0);
    group.add(lava);

    // Basalt obsidian spires around crater
    const rockMat = trackM(new THREE.MeshStandardMaterial({ color: '#1e1b26', roughness: 0.35, metalness: 0.45 }));
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = 18 + rand() * 26;
      const rx = Math.cos(a) * r;
      const rz = Math.sin(a) * r;
      const h = 3.5 + rand() * 6.5;
      const spire = new THREE.Mesh(trackG(new THREE.ConeGeometry(1.4, h, 5)), rockMat);
      spire.position.set(rx, getHeightAt(rx, rz) + h * 0.4, rz);
      group.add(spire);
    }

    for (let i = 0; i < 6; i++) addNode('obsidian', -26 + rand() * 52, 16 + rand() * 24);
    for (let i = 0; i < 6; i++) addNode('volcanic_stone', -32 + rand() * 64, -22 + rand() * 44);
    for (let i = 0; i < 5; i++) addNode('rare_mineral', -24 + rand() * 48, -18 + rand() * 38);
    addParticles(150, '#fb923c', 0.32, 48, 2, 34, 'ash');
  } else if (zone === 'sky_island') {
    spawnPoint = [0, 15.8, 12];
    const cloudMat = trackM(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 }));
    const islandTopMat = trackM(new THREE.MeshStandardMaterial({ color: '#7dd3a2', roughness: 0.78 }));
    const islandRockMat = trackM(new THREE.MeshStandardMaterial({ color: '#9486b3', roughness: 0.85 }));
    const towerMat = trackM(new THREE.MeshPhysicalMaterial({ color: '#c084fc', emissive: '#9333ea', emissiveIntensity: 0.55, roughness: 0.15, clearcoat: 1 }));

    const makeFloatingIsland = (x: number, y: number, z: number, radius: number) => {
      const f = new THREE.Group();
      const top = new THREE.Mesh(trackG(new THREE.CylinderGeometry(radius, radius * 0.9, 2.0, 16)), islandTopMat);
      const under = new THREE.Mesh(trackG(new THREE.ConeGeometry(radius * 0.9, radius * 0.95, 10)), islandRockMat);
      under.rotation.x = Math.PI;
      under.position.y = -radius * 0.52;
      f.add(top, under);
      f.position.set(x, y, z);
      group.add(f);
      floatingIslets.push({ mesh: f, baseY: y, phase: rand() * Math.PI * 2 });
    };

    makeFloatingIsland(0, 13.0, 0, 22);
    makeFloatingIsland(42, 14.2, 0, 14.5);
    makeFloatingIsland(-42, 13.6, 0, 13.5);

    // Cloud Bridge planks connecting main & side islands
    const bridgeMat = trackM(new THREE.MeshStandardMaterial({ color: '#e9d5ff', roughness: 0.65 }));
    for (let x = -30; x <= 30; x += 2.6) {
      if (Math.abs(x) < 18) continue;
      const plank = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.1, 0.35, 5.2)), bridgeMat);
      plank.position.set(x, 14.0, 0);
      group.add(plank);
    }

    // Sky Temple on main floating island
    const templeBase = new THREE.Mesh(trackG(new THREE.CylinderGeometry(7.5, 8.5, 1.2, 8)), bridgeMat);
    templeBase.position.set(0, 14.6, -4);
    group.add(templeBase);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const col = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.48, 0.55, 6.2, 8)), bridgeMat);
      col.position.set(Math.cos(a) * 6, 18.0, -4 + Math.sin(a) * 6);
      group.add(col);
    }
    const crystalCore = new THREE.Mesh(trackG(new THREE.OctahedronGeometry(2.2, 0)), towerMat);
    crystalCore.position.set(0, 19.5, -4);
    group.add(crystalCore);

    // Cloud floor sea below
    for (let i = 0; i < 36; i++) {
      const cl = new THREE.Mesh(trackG(new THREE.SphereGeometry(5 + rand() * 5, 10, 8)), cloudMat);
      cl.scale.set(1.8, 0.45, 1.4);
      cl.position.set((rand() - 0.5) * 140, 2 + rand() * 4, (rand() - 0.5) * 140);
      group.add(cl);
    }

    for (let i = 0; i < 5; i++) addNode('sky_crystal', -14 + rand() * 28, -14 + rand() * 24, 14.0);
    for (let i = 0; i < 4; i++) addNode('cloud_essence', 36 + rand() * 12, -8 + rand() * 16, 15.2);
    for (let i = 0; i < 4; i++) addNode('floating_seed', -48 + rand() * 12, -8 + rand() * 16, 14.6);
    addParticles(80, '#e9d5ff', 0.4, 52, 10, 26, 'firefly');
  } else if (zone === 'underwater') {
    spawnPoint = [0, -4.5, 4];

    // Sunken Ship composite wreck (-20, -14)
    const shipMat = trackM(new THREE.MeshStandardMaterial({ color: '#5c4028', roughness: 0.9 }));
    const ship = new THREE.Group();
    const hull = new THREE.Mesh(trackG(new THREE.BoxGeometry(5.5, 3.2, 14)), shipMat);
    const mast1 = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.25, 0.35, 9, 8)), shipMat);
    mast1.position.set(0, 5.2, -1.5);
    mast1.rotation.z = 0.28;
    const chest = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(1.4, 0.9, 0.9)),
      trackM(new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.65, roughness: 0.3 }))
    );
    chest.position.set(0, 2.0, 2.2);
    ship.add(hull, mast1, chest);
    ship.position.set(-20, getHeightAt(-20, -14) + 1.4, -14);
    ship.rotation.z = 0.22;
    ship.rotation.y = 0.65;
    group.add(ship);

    // Coral Kingdom spires (16, 12)
    const coralCols = ['#f472b6', '#fb7185', '#fb923c', '#34d399', '#a78bfa'];
    for (let i = 0; i < 24; i++) {
      const cx = 16 + (rand() - 0.5) * 22;
      const cz = 12 + (rand() - 0.5) * 22;
      const ch = 1.6 + rand() * 3.8;
      const cMat = trackM(new THREE.MeshStandardMaterial({ color: coralCols[i % coralCols.length], roughness: 0.72 }));
      const spire = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.35, 0.95, ch, 7)), cMat);
      spire.position.set(cx, getHeightAt(cx, cz) + ch * 0.45, cz);
      group.add(spire);
    }

    // Deep Blue Cave luminous crystals (22, -22)
    const blueGlow = trackM(new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 1.25, roughness: 0.2 }));
    for (let i = 0; i < 10; i++) {
      const gx = 22 + (rand() - 0.5) * 14;
      const gz = -22 + (rand() - 0.5) * 14;
      const cr = new THREE.Mesh(trackG(new THREE.OctahedronGeometry(1.5 + rand() * 1.4, 0)), blueGlow);
      cr.position.set(gx, getHeightAt(gx, gz) + 2.2, gz);
      group.add(cr);
    }

    // Forgotten Ruins submerged stone arches (-18, 20)
    const ruinMat = trackM(new THREE.MeshStandardMaterial({ color: '#3b6c75', roughness: 0.88 }));
    for (let i = 0; i < 4; i++) {
      const arch = new THREE.Group();
      const p1 = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.2, 6, 1.2)), ruinMat);
      p1.position.x = -2.4;
      const p2 = p1.clone();
      p2.position.x = 2.4;
      const lintel = new THREE.Mesh(trackG(new THREE.BoxGeometry(6.6, 1.1, 1.4)), ruinMat);
      lintel.position.y = 3.2;
      arch.add(p1, p2, lintel);
      arch.position.set(-18 + i * 4.5, getHeightAt(-18 + i * 4.5, 20) + 2.8, 20 + (i % 2) * 3);
      group.add(arch);
    }

    // Swimming tropical fish school
    const fishMat = trackM(new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: 0.35, metalness: 0.2 }));
    for (let i = 0; i < 18; i++) {
      const fm = new THREE.Mesh(trackG(new THREE.ConeGeometry(0.28, 0.9, 5)), fishMat);
      fm.rotation.z = Math.PI / 2;
      const radius = 8 + rand() * 24;
      const angle = rand() * Math.PI * 2;
      const y = -5.5 - rand() * 3.8;
      fm.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      group.add(fm);
      fishMeshes.push({ mesh: fm, angle, radius, y, speed: 0.25 + rand() * 0.35 });
    }

    // Underwater collectible resources
    addNode('sunken_relic', -20, -10);
    addNode('sunken_relic', -16, 18);
    addNode('coral', 14, 10);
    addNode('coral', 20, 14);
    addNode('coral', 12, 16);
    addNode('seaweed', 8, 8);
    addNode('seaweed', -6, 12);
    addNode('ocean_pearl', 22, -20);
    addNode('ocean_pearl', -19, 22);
    addParticles(140, '#bae6fd', 0.26, 42, -11, -1.2, 'bubbles');
  }

  const update = (elapsed: number, dt: number) => {
    for (const p of animatedParticles) {
      const attr = p.points.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        let y = attr.getY(i);
        if (p.mode === 'snow') {
          y -= dt * 3.2;
          if (y < p.baseMinY) y = p.baseMaxY;
        } else if (p.mode === 'ash' || p.mode === 'bubbles') {
          y += dt * (p.mode === 'bubbles' ? 1.8 : 1.4);
          if (y > p.baseMaxY) y = p.baseMinY;
        } else {
          y += Math.sin(elapsed * 2 + i) * dt * 0.6;
        }
        attr.setY(i, y);
      }
      attr.needsUpdate = true;
    }

    for (const f of fishMeshes) {
      f.angle += dt * f.speed;
      f.mesh.position.set(Math.cos(f.angle) * f.radius, f.y + Math.sin(elapsed * 2 + f.angle) * 0.25, Math.sin(f.angle) * f.radius);
      f.mesh.rotation.y = -f.angle;
    }

    for (const isl of floatingIslets) {
      isl.mesh.position.y = isl.baseY + Math.sin(elapsed * 0.65 + isl.phase) * 0.35;
    }

    for (const n of nodes) {
      if (!n.depleted) {
        n.mesh.rotation.y += dt * 0.7;
      }
    }
  };

  const dispose = () => {
    for (const d of disposables) d.dispose();
  };

  return { zone, group, nodes, spawnPoint, getHeightAt, update, dispose };
}
