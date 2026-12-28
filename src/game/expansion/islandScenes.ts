import * as THREE from 'three';
import { createBiomeTextures } from './biomeTextures';
import { EXPANSION_RESOURCES } from './expansionData';
import type { ExpansionResourceId, WorldZoneId } from './expansionTypes';
import { buildExpansionResourceMesh } from './resourceMeshes';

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

  const textures = createBiomeTextures(zone);
  disposables.push(textures);

  const rand = seededRandom(zone.length * 9173 + zone.charCodeAt(0) * 131);
  const animatedParticles: {
    points: THREE.Points;
    mode: 'snow' | 'ash' | 'bubbles' | 'firefly' | 'smoke';
    baseMinY: number;
    baseMaxY: number;
  }[] = [];
  const fishEntries: {
    group: THREE.Group;
    tail: THREE.Object3D;
    angle: number;
    radius: number;
    y: number;
    speed: number;
    phase: number;
  }[] = [];
  const floatingIslets: { mesh: THREE.Object3D; baseY: number; phase: number }[] = [];
  const spinners: { obj: THREE.Object3D; rx: number; ry: number; rz: number }[] = [];
  const flickers: { light: THREE.PointLight; base: number; phase: number }[] = [];
  const scrollingTextures: { tex: THREE.CanvasTexture; vx: number; vy: number }[] = [];
  const bobNodes: { obj: THREE.Object3D; baseY: number; phase: number; amp: number }[] = [];
  const auroraMeshes: THREE.Mesh[] = [];

  // Per-zone mathematical heightmap so terrain, landmarks, resources & player sit flush
  const getHeightAt = (x: number, z: number): number => {
    const r = Math.hypot(x, z);
    if (zone === 'underwater') {
      return -10.5 + Math.sin(x * 0.08) * 1.15 + Math.cos(z * 0.09) * 0.95;
    }
    if (zone === 'sky_island') {
      if (r < 22) return 14.0 + Math.cos(r * 0.08) * 0.85;
      if (Math.abs(z) < 3.6 && r < 46) return 14.0;
      if (Math.hypot(x - 42, z) < 15) return 15.2 + Math.sin(x * 0.1) * 0.45;
      if (Math.hypot(x + 42, z) < 14) return 14.6 + Math.cos(z * 0.1) * 0.45;
      return 12.0;
    }
    if (zone === 'volcanic_island') {
      const cone = Math.max(0, 1 - r / 68);
      const peak = Math.pow(cone, 1.52) * 24.5;
      const crater = r < 11.5 ? (11.5 - r) * 1.25 : 0;
      return -2.5 + peak - crater + Math.sin(x * 0.12) * 0.78 + Math.cos(z * 0.11) * 0.65;
    }
    if (zone === 'frozen_island') {
      const ridge = Math.max(0, 1 - r / 72);
      const lakeDip = Math.hypot(x - 16, z - 8) < 14 ? -2.0 : 0;
      return -2.2 + Math.pow(ridge, 1.25) * 16 + lakeDip + Math.sin(x * 0.1) * 1.05 + Math.cos(z * 0.09) * 0.95;
    }
    // mystic_island
    const base = Math.max(0, 1 - r / 70);
    return -2.2 + Math.pow(base, 1.28) * 14.5 + Math.sin(x * 0.09) * 1.15 + Math.cos(z * 0.1) * 1.05;
  };

  // Sculpted textured terrain mesh
  if (zone !== 'sky_island') {
    const seg = 64;
    const size = 156;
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
        tmpCol.set(y < 0.75 ? '#c9bd93' : y < 5.5 ? '#267d6a' : '#356674');
      } else if (zone === 'frozen_island') {
        tmpCol.set(y < 0.5 ? '#8aa9c4' : y < 7.2 ? '#edf6ff' : '#c7e3f7');
      } else if (zone === 'volcanic_island') {
        const dist = Math.hypot(x, z);
        tmpCol.set(dist < 9.5 ? '#e04f16' : y < 1.3 ? '#23262f' : '#38343d');
      } else {
        tmpCol.set(y < -10.8 ? '#0c4d5e' : '#3b8d99');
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
        map: zone === 'underwater' && textures.causticMap ? textures.causticMap : textures.terrainMap,
        bumpMap: textures.terrainBump,
        bumpScale: zone === 'volcanic_island' ? 0.38 : 0.22,
        roughness: zone === 'frozen_island' ? 0.52 : zone === 'volcanic_island' ? 0.92 : 0.86,
        metalness: zone === 'volcanic_island' ? 0.08 : 0.02,
      })
    );
    if (zone === 'underwater' && textures.causticMap) {
      scrollingTextures.push({ tex: textures.causticMap, vx: 0.04, vy: 0.028 });
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Distinct multi-part procedural resource node spawner
  const addNode = (resourceId: ExpansionResourceId, x: number, z: number, overrideY?: number) => {
    const def = EXPANSION_RESOURCES[resourceId];
    const y = overrideY ?? getHeightAt(x, z);
    const holder = buildExpansionResourceMesh(resourceId, trackG, trackM);
    holder.position.set(x, y, z);
    holder.rotation.y = rand() * Math.PI * 2;
    group.add(holder);

    // Subtle ground glow marker ring so harvestable items read clearly against terrain
    const ring = new THREE.Mesh(
      trackG(new THREE.RingGeometry(0.68, 0.82, 18)),
      trackM(
        new THREE.MeshBasicMaterial({
          color: def.color,
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    holder.add(ring);

    if (resourceId === 'cloud_essence' || resourceId === 'floating_seed' || resourceId === 'sky_crystal') {
      bobNodes.push({ obj: holder, baseY: y, phase: rand() * Math.PI * 2, amp: 0.16 });
    }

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

  // Particle emitter helper
  const addParticles = (
    count: number,
    color: string,
    size: number,
    radius: number,
    minY: number,
    maxY: number,
    mode: 'snow' | 'ash' | 'bubbles' | 'firefly' | 'smoke'
  ) => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = mode === 'smoke' ? rand() * radius : radius;
      arr[i * 3] = mode === 'smoke' ? (rand() - 0.5) * r * 2 : (rand() - 0.5) * radius * 2;
      arr[i * 3 + 1] = minY + rand() * (maxY - minY);
      arr[i * 3 + 2] = mode === 'smoke' ? (rand() - 0.5) * r * 2 : (rand() - 0.5) * radius * 2;
    }
    const g = trackG(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const m = trackM(
      new THREE.PointsMaterial({
        color,
        size,
        transparent: true,
        opacity: mode === 'firefly' ? 0.88 : mode === 'smoke' ? 0.35 : 0.68,
        depthWrite: false,
      })
    );
    const pts = new THREE.Points(g, m);
    group.add(pts);
    animatedParticles.push({ points: pts, mode, baseMinY: minY, baseMaxY: maxY });
  };

  const stoneMat = trackM(new THREE.MeshStandardMaterial({ map: textures.stoneMap, roughness: 0.82 }));
  const woodMat = trackM(new THREE.MeshStandardMaterial({ map: textures.woodMap, roughness: 0.86 }));

  // =========================================================================
  // ZONE 2: MYSTIC ISLAND (Sirli Orol)
  // =========================================================================
  let spawnPoint: [number, number, number] = [0, 3, 36];

  if (zone === 'mystic_island') {
    spawnPoint = [0, getHeightAt(0, 36) + 0.5, 36];
    const glowMat = trackM(
      new THREE.MeshStandardMaterial({
        color: '#34d399',
        emissive: '#10b981',
        emissiveIntensity: 1.0,
        roughness: 0.2,
      })
    );
    const goldMat = trackM(new THREE.MeshStandardMaterial({ color: '#f4b942', metalness: 0.82, roughness: 0.25 }));

    // Ancient Temple (tiered pyramid + carved steps + columns + braziers + glowing portal)
    const ty = getHeightAt(0, -10);
    for (let step = 0; step < 3; step++) {
      const s = 17 - step * 3.8;
      const tier = new THREE.Mesh(trackG(new THREE.BoxGeometry(s, 1.4, s)), stoneMat);
      tier.position.set(0, ty + step * 1.4 + 0.5, -10);
      tier.castShadow = true;
      tier.receiveShadow = true;
      group.add(tier);
    }
    // Front stairs
    for (let st = 0; st < 6; st++) {
      const stair = new THREE.Mesh(trackG(new THREE.BoxGeometry(4.4, 0.72, 1.2)), stoneMat);
      stair.position.set(0, ty + st * 0.72, -1.2 - st * 0.85);
      stair.receiveShadow = true;
      group.add(stair);
    }
    // Columns + entablature roof
    [-3.1, 3.1].forEach((px) => {
      const p = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.62, 0.76, 5.8, 10)), stoneMat);
      p.position.set(px, ty + 6.6, -6.5);
      p.castShadow = true;
      const cap = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.7, 0.45, 1.7)), goldMat);
      cap.position.set(px, ty + 9.6, -6.5);
      group.add(p, cap);
      // Glowing brazier torches
      const brazier = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.45, 0.25, 0.9, 7)), stoneMat);
      brazier.position.set(px * 1.35, ty + 1.0, 0.5);
      const flame = new THREE.Mesh(trackG(new THREE.OctahedronGeometry(0.32, 0)), glowMat);
      flame.position.set(px * 1.35, ty + 1.85, 0.5);
      group.add(brazier, flame);
    });
    const roofBeam = new THREE.Mesh(trackG(new THREE.BoxGeometry(8.8, 0.85, 2.2)), stoneMat);
    roofBeam.position.set(0, ty + 10.1, -6.5);
    roofBeam.castShadow = true;
    const portal = new THREE.Mesh(trackG(new THREE.BoxGeometry(3.8, 4.6, 0.45)), glowMat);
    portal.position.set(0, ty + 6.2, -7.2);
    const portalLight = new THREE.PointLight('#34d399', 16, 22);
    portalLight.position.set(0, ty + 6.4, -5.0);
    group.add(roofBeam, portal, portalLight);
    flickers.push({ light: portalLight, base: 16, phase: 0.4 });

    // Multi-part instanced mystic forest (flared trunks + layered canopies)
    const treeCount = 52;
    const trunkGeo = trackG(new THREE.CylinderGeometry(0.24, 0.44, 4.4, 7));
    const trunkMat = trackM(new THREE.MeshStandardMaterial({ color: '#4d3a34', roughness: 0.92 }));
    const canopyGeo = trackG(new THREE.IcosahedronGeometry(2.15, 1));
    const canopyMat = trackM(new THREE.MeshStandardMaterial({ color: '#2ea89a', roughness: 0.72 }));
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount);
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    for (let i = 0; i < treeCount; i++) {
      const a = rand() * Math.PI * 2;
      const r = 18 + rand() * 34;
      const tx = Math.cos(a) * r;
      const tz = Math.sin(a) * r;
      const gy = getHeightAt(tx, tz);
      const sc = 0.78 + rand() * 0.48;
      dummy.position.set(tx, gy + 2.0 * sc, tz);
      dummy.scale.setScalar(sc);
      dummy.rotation.y = rand() * Math.PI * 2;
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      dummy.position.set(tx, gy + 4.4 * sc, tz);
      dummy.scale.set(sc * (1 + rand() * 0.25), sc * 0.85, sc);
      dummy.updateMatrix();
      canopies.setMatrixAt(i, dummy.matrix);
      tint.setHSL(0.45 + rand() * 0.08, 0.52, 0.4 + rand() * 0.14);
      canopies.setColorAt(i, tint);
    }
    trunks.computeBoundingSphere();
    canopies.computeBoundingSphere();
    trunks.castShadow = true;
    canopies.castShadow = true;
    group.add(trunks, canopies);

    // Forgotten Village huts with warm glowing doorways & thatched roofs
    const winMat = trackM(new THREE.MeshStandardMaterial({ color: '#fde047', emissive: '#f59e0b', emissiveIntensity: 0.85 }));
    [[-22, 16], [-15, 23], [-28, 22]].forEach(([hx, hz]) => {
      const hy = getHeightAt(hx, hz);
      const hut = new THREE.Group();
      const wall = new THREE.Mesh(trackG(new THREE.CylinderGeometry(2.1, 2.25, 2.3, 8)), stoneMat);
      wall.position.y = 1.15;
      wall.castShadow = true;
      const roof = new THREE.Mesh(
        trackG(new THREE.ConeGeometry(2.95, 2.2, 8)),
        trackM(new THREE.MeshStandardMaterial({ color: '#275c52', roughness: 0.92 }))
      );
      roof.position.y = 3.25;
      roof.castShadow = true;
      const door = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.95, 1.45, 0.2)), woodMat);
      door.position.set(0, 0.72, 2.12);
      const windowGlow = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.65, 0.55, 0.18)), winMat);
      windowGlow.position.set(1.45, 1.35, 1.48);
      windowGlow.rotation.y = 0.75;
      hut.add(wall, roof, door, windowGlow);
      hut.position.set(hx, hy, hz);
      hut.rotation.y = rand() * 0.6;
      group.add(hut);
    });

    // Hidden Waterfall with animated scrolling foam sheet + splash pool
    const wfTex = createBiomeTextures('underwater').terrainMap;
    wfTex.repeat.set(1, 2.5);
    disposables.push(wfTex);
    scrollingTextures.push({ tex: wfTex, vx: 0, vy: -0.75 });
    const wfy = getHeightAt(24, -14);
    const wf = new THREE.Mesh(
      trackG(new THREE.PlaneGeometry(5.8, 12)),
      trackM(
        new THREE.MeshBasicMaterial({
          map: wfTex,
          color: '#67e8f9',
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
        })
      )
    );
    wf.position.set(24, wfy + 3.2, -14);
    wf.rotation.y = -0.58;
    const pool = new THREE.Mesh(
      trackG(new THREE.CircleGeometry(4.6, 18)),
      trackM(new THREE.MeshPhysicalMaterial({ color: '#2dd4bf', roughness: 0.12, clearcoat: 1.0, transparent: true, opacity: 0.85 }))
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(22.5, wfy - 1.6, -12);
    group.add(wf, pool);

    // Distinct Biome Resources
    for (let i = 0; i < 6; i++) addNode('crystal_shard', -14 + rand() * 34, -22 + rand() * 44);
    for (let i = 0; i < 5; i++) addNode('ancient_wood', -28 + rand() * 52, 6 + rand() * 28);
    for (let i = 0; i < 5; i++) addNode('mystic_flower', -22 + rand() * 44, -10 + rand() * 34);
    addParticles(90, '#6ee7b7', 0.45, 48, 2, 16, 'firefly');
  } else if (zone === 'frozen_island') {
    // =========================================================================
    // ZONE 3: FROZEN ISLAND (Muzli Orol)
    // =========================================================================
    spawnPoint = [0, getHeightAt(0, 36) + 0.5, 36];
    const iceMat = trackM(
      new THREE.MeshPhysicalMaterial({
        color: '#8cd3f7',
        roughness: 0.12,
        metalness: 0.08,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.84,
      })
    );
    const metalMat = trackM(new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.3, metalness: 0.68 }));
    const darkMetal = trackM(new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.42, metalness: 0.72 }));
    const snowMat = trackM(new THREE.MeshStandardMaterial({ color: '#f0f9ff', roughness: 0.85 }));

    // Frozen Lake disc + floating ice floes
    const lakeY = getHeightAt(16, 8) + 1.45;
    const lake = new THREE.Mesh(trackG(new THREE.CircleGeometry(13.8, 32)), iceMat);
    lake.rotation.x = -Math.PI / 2;
    lake.position.set(16, lakeY, 8);
    lake.receiveShadow = true;
    group.add(lake);

    // Jagged Ice Mountain Spires
    [[0, -28, 20], [-22, -22, 15], [24, -20, 16.5], [-8, -32, 14]].forEach(([mx, mz, mh]) => {
      const m = new THREE.Mesh(trackG(new THREE.ConeGeometry(10.5, mh, 6)), iceMat);
      m.position.set(mx, getHeightAt(mx, mz) + mh * 0.34, mz);
      m.castShadow = true;
      const cap = new THREE.Mesh(trackG(new THREE.ConeGeometry(4.2, mh * 0.32, 6)), snowMat);
      cap.position.set(mx, getHeightAt(mx, mz) + mh * 0.7, mz);
      group.add(m, cap);
    });

    // Detailed Arctic Research Station (base, warm windows, roof antenna, rotating dish, solar panel, fuel drums)
    const sy = getHeightAt(-18, 12);
    const stGroup = new THREE.Group();
    const foundation = new THREE.Mesh(trackG(new THREE.BoxGeometry(9.6, 0.8, 6.8)), darkMetal);
    foundation.position.y = 0.4;
    const lab = new THREE.Mesh(trackG(new THREE.BoxGeometry(8.4, 3.6, 5.6)), metalMat);
    lab.position.y = 2.6;
    lab.castShadow = true;
    const roof = new THREE.Mesh(trackG(new THREE.BoxGeometry(8.8, 0.36, 6.0)), snowMat);
    roof.position.y = 4.55;
    const winMat = trackM(new THREE.MeshStandardMaterial({ color: '#fde047', emissive: '#f59e0b', emissiveIntensity: 0.9 }));
    [-2.4, 0, 2.4].forEach((wx) => {
      const w = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.4, 1.0, 0.14)), winMat);
      w.position.set(wx, 2.8, 2.82);
      stGroup.add(w);
    });
    const mast = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.1, 0.14, 3.4, 6)), darkMetal);
    mast.position.set(2.4, 6.3, 0);
    const dish = new THREE.Mesh(trackG(new THREE.CylinderGeometry(1.4, 0.2, 0.5, 12)), metalMat);
    dish.position.set(2.4, 7.8, 0);
    dish.rotation.x = 0.65;
    spinners.push({ obj: dish, rx: 0, ry: 0.65, rz: 0 });
    const beacon = new THREE.Mesh(
      trackG(new THREE.SphereGeometry(0.32, 10, 10)),
      trackM(new THREE.MeshStandardMaterial({ color: '#fb923c', emissive: '#f97316', emissiveIntensity: 1.6 }))
    );
    beacon.position.set(-2.6, 5.2, 0);
    const labLight = new THREE.PointLight('#fb923c', 12, 18);
    labLight.position.set(0, 3.2, 4.4);
    flickers.push({ light: labLight, base: 12, phase: 1.2 });
    // Fuel barrels
    const drumMat = trackM(new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45, metalness: 0.35 }));
    [[5.2, 0.55, 1.5], [5.8, 0.55, 0.4]].forEach(([dx, dy, dz]) => {
      const d = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.42, 0.42, 1.1, 10)), drumMat);
      d.position.set(dx, dy, dz);
      d.castShadow = true;
      stGroup.add(d);
    });
    stGroup.add(foundation, lab, roof, mast, dish, beacon, labLight);
    stGroup.position.set(-18, sy, 12);
    group.add(stGroup);

    // Snow-dusted pine forest (dark trunks + emerald/snow dual cones!)
    const treeCount = 46;
    const pineTrunkGeo = trackG(new THREE.CylinderGeometry(0.24, 0.34, 2.2, 6));
    const pineTrunkMat = trackM(new THREE.MeshStandardMaterial({ color: '#4a3c32', roughness: 0.92 }));
    const pineGreenGeo = trackG(new THREE.ConeGeometry(2.0, 4.4, 7));
    const pineGreenMat = trackM(new THREE.MeshStandardMaterial({ color: '#1e544d', roughness: 0.85 }));
    const pineCapGeo = trackG(new THREE.ConeGeometry(1.45, 2.4, 7));
    const pTrunks = new THREE.InstancedMesh(pineTrunkGeo, pineTrunkMat, treeCount);
    const pGreens = new THREE.InstancedMesh(pineGreenGeo, pineGreenMat, treeCount);
    const pCaps = new THREE.InstancedMesh(pineCapGeo, snowMat, treeCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < treeCount; i++) {
      const a = rand() * Math.PI * 2;
      const r = 15 + rand() * 32;
      const tx = Math.cos(a) * r;
      const tz = Math.sin(a) * r;
      if (Math.hypot(tx - 16, tz - 8) < 14.5) continue;
      const gy = getHeightAt(tx, tz);
      const sc = 0.78 + rand() * 0.55;
      dummy.position.set(tx, gy + 1.0 * sc, tz);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      pTrunks.setMatrixAt(i, dummy.matrix);
      dummy.position.set(tx, gy + 3.2 * sc, tz);
      dummy.updateMatrix();
      pGreens.setMatrixAt(i, dummy.matrix);
      dummy.position.set(tx, gy + 4.8 * sc, tz);
      dummy.updateMatrix();
      pCaps.setMatrixAt(i, dummy.matrix);
    }
    pTrunks.computeBoundingSphere();
    pGreens.computeBoundingSphere();
    pCaps.computeBoundingSphere();
    group.add(pTrunks, pGreens, pCaps);

    // Subtle Aurora Borealis ribbons overhead
    const auColors = ['#34d399', '#38bdf8'];
    auColors.forEach((col, idx) => {
      const au = new THREE.Mesh(
        trackG(new THREE.PlaneGeometry(90, 12, 16, 1)),
        trackM(
          new THREE.MeshBasicMaterial({
            color: col,
            transparent: true,
            opacity: 0.22,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        )
      );
      au.position.set((idx - 0.5) * 18, 38 + idx * 4, -26);
      au.rotation.x = 0.3;
      group.add(au);
      auroraMeshes.push(au);
    });

    for (let i = 0; i < 6; i++) addNode('ice_crystal', -28 + rand() * 54, -22 + rand() * 44);
    for (let i = 0; i < 5; i++) addNode('frozen_wood', -26 + rand() * 52, 4 + rand() * 30);
    for (let i = 0; i < 5; i++) addNode('snow_flower', -20 + rand() * 40, -10 + rand() * 36);
    addParticles(240, '#ffffff', 0.36, 58, 0, 28, 'snow');
  } else if (zone === 'volcanic_island') {
    // =========================================================================
    // ZONE 4: VOLCANIC ISLAND (Vulqon Oroli)
    // =========================================================================
    spawnPoint = [0, getHeightAt(0, 42) + 0.5, 42];
    const lavaTex = textures.lavaMap!;
    scrollingTextures.push({ tex: lavaTex, vx: 0.05, vy: 0.035 });

    const lavaMat = trackM(
      new THREE.MeshStandardMaterial({
        map: lavaTex,
        emissiveMap: lavaTex,
        color: '#ff6b1a',
        emissive: '#ff4500',
        emissiveIntensity: 1.65,
        roughness: 0.28,
      })
    );
    const lava = new THREE.Mesh(trackG(new THREE.CircleGeometry(10.8, 28)), lavaMat);
    lava.rotation.x = -Math.PI / 2;
    lava.position.set(0, 12.2, 0);
    group.add(lava);

    const craterLight = new THREE.PointLight('#ff5500', 48, 52);
    craterLight.position.set(0, 16.5, 0);
    group.add(craterLight);
    flickers.push({ light: craterLight, base: 48, phase: 0.9 });

    // Glowing Lava Rivers streaming down the slope
    [0.5, 2.7, -1.9].forEach((angle) => {
      const river = new THREE.Mesh(trackG(new THREE.PlaneGeometry(2.8, 26, 1, 8)), lavaMat);
      const rx = Math.sin(angle) * 20;
      const rz = Math.cos(angle) * 20;
      river.position.set(rx, getHeightAt(rx, rz) + 0.35, rz);
      river.rotation.y = angle;
      river.rotation.x = -Math.PI / 2 + 0.36;
      group.add(river);
    });

    // Basalt obsidian spires & cracked volcanic arch
    const rockMat = trackM(new THREE.MeshStandardMaterial({ color: '#1b1824', roughness: 0.3, metalness: 0.48 }));
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const r = 18 + rand() * 28;
      const rx = Math.cos(a) * r;
      const rz = Math.sin(a) * r;
      const h = 3.8 + rand() * 7.2;
      const spire = new THREE.Mesh(trackG(new THREE.ConeGeometry(1.5, h, 5)), rockMat);
      spire.position.set(rx, getHeightAt(rx, rz) + h * 0.42, rz);
      spire.castShadow = true;
      group.add(spire);
    }

    for (let i = 0; i < 6; i++) addNode('obsidian', -26 + rand() * 52, 16 + rand() * 24);
    for (let i = 0; i < 6; i++) addNode('volcanic_stone', -32 + rand() * 64, -22 + rand() * 44);
    for (let i = 0; i < 5; i++) addNode('rare_mineral', -24 + rand() * 48, -18 + rand() * 38);
    addParticles(170, '#fb923c', 0.34, 46, 2, 36, 'ash');
    addParticles(65, '#475569', 1.25, 11, 13, 38, 'smoke');
  } else if (zone === 'sky_island') {
    // =========================================================================
    // ZONE 5: SKY ISLAND (Osmon Oroli)
    // =========================================================================
    spawnPoint = [0, 15.8, 12];
    const cloudMat = trackM(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.96 }));
    const islandTopMat = trackM(new THREE.MeshStandardMaterial({ map: textures.terrainMap, color: '#7dd3a2', roughness: 0.78 }));
    const islandRockMat = trackM(new THREE.MeshStandardMaterial({ map: textures.stoneMap, color: '#9486b3', roughness: 0.85 }));
    const towerMat = trackM(
      new THREE.MeshPhysicalMaterial({
        color: '#c084fc',
        emissive: '#9333ea',
        emissiveIntensity: 0.65,
        roughness: 0.12,
        clearcoat: 1,
      })
    );
    const goldMat = trackM(new THREE.MeshStandardMaterial({ color: '#f4b942', metalness: 0.85, roughness: 0.22 }));

    const makeFloatingIsland = (x: number, y: number, z: number, radius: number) => {
      const f = new THREE.Group();
      const top = new THREE.Mesh(trackG(new THREE.CylinderGeometry(radius, radius * 0.92, 2.0, 18)), islandTopMat);
      top.receiveShadow = true;
      const rim = new THREE.Mesh(trackG(new THREE.TorusGeometry(radius * 0.96, 0.38, 6, 24)), stoneMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.7;
      const under = new THREE.Mesh(trackG(new THREE.ConeGeometry(radius * 0.9, radius * 0.95, 10)), islandRockMat);
      under.rotation.x = Math.PI;
      under.position.y = -radius * 0.52;
      f.add(top, rim, under);
      f.position.set(x, y, z);
      group.add(f);
      floatingIslets.push({ mesh: f, baseY: y, phase: rand() * Math.PI * 2 });
    };

    makeFloatingIsland(0, 13.0, 0, 22);
    makeFloatingIsland(42, 14.2, 0, 14.5);
    makeFloatingIsland(-42, 13.6, 0, 13.5);

    // Suspension Cloud Bridge planks + rope handrails
    const ropeMat = trackM(new THREE.MeshStandardMaterial({ color: '#c4b5fd', roughness: 0.8 }));
    for (let x = -30; x <= 30; x += 2.6) {
      if (Math.abs(x) < 18) continue;
      const plank = new THREE.Mesh(trackG(new THREE.BoxGeometry(2.1, 0.35, 5.2)), woodMat);
      plank.position.set(x, 14.0, 0);
      plank.receiveShadow = true;
      group.add(plank);
      [-2.4, 2.4].forEach((rz) => {
        const post = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.1, 0.1, 1.35, 6)), stoneMat);
        post.position.set(x, 14.75, rz);
        group.add(post);
      });
    }
    [-2.4, 2.4].forEach((rz) => {
      [-24, 24].forEach((cx) => {
        const rope = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.06, 0.06, 12.6, 6)), ropeMat);
        rope.rotation.z = Math.PI / 2;
        rope.position.set(cx, 15.25, rz);
        group.add(rope);
      });
    });

    // Grand Sky Temple with orbiting golden ring & rotating crystal core
    const templeBase = new THREE.Mesh(trackG(new THREE.CylinderGeometry(7.8, 8.8, 1.2, 8)), stoneMat);
    templeBase.position.set(0, 14.6, -4);
    templeBase.receiveShadow = true;
    group.add(templeBase);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const col = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.46, 0.56, 6.4, 10)), stoneMat);
      col.position.set(Math.cos(a) * 6, 18.0, -4 + Math.sin(a) * 6);
      col.castShadow = true;
      group.add(col);
    }
    const domeRing = new THREE.Mesh(trackG(new THREE.TorusGeometry(6.1, 0.42, 8, 24)), goldMat);
    domeRing.rotation.x = Math.PI / 2;
    domeRing.position.set(0, 21.3, -4);
    const crystalCore = new THREE.Mesh(trackG(new THREE.OctahedronGeometry(2.1, 0)), towerMat);
    crystalCore.position.set(0, 19.6, -4);
    const orbitRing = new THREE.Mesh(trackG(new THREE.TorusGeometry(3.2, 0.14, 8, 28)), goldMat);
    orbitRing.position.set(0, 19.6, -4);
    orbitRing.rotation.x = 0.65;
    const skyLight = new THREE.PointLight('#c084fc', 24, 30);
    skyLight.position.set(0, 19.6, -4);
    group.add(domeRing, crystalCore, orbitRing, skyLight);
    spinners.push({ obj: crystalCore, rx: 0, ry: 0.75, rz: 0.15 });
    spinners.push({ obj: orbitRing, rx: 0.4, ry: -0.9, rz: 0 });

    // Cloud sea below
    for (let i = 0; i < 42; i++) {
      const cl = new THREE.Mesh(trackG(new THREE.SphereGeometry(5 + rand() * 5.5, 10, 8)), cloudMat);
      cl.scale.set(1.85, 0.42, 1.45);
      cl.position.set((rand() - 0.5) * 150, 1.5 + rand() * 4.5, (rand() - 0.5) * 150);
      group.add(cl);
    }

    for (let i = 0; i < 5; i++) addNode('sky_crystal', -14 + rand() * 28, -14 + rand() * 24, 14.0);
    for (let i = 0; i < 4; i++) addNode('cloud_essence', 36 + rand() * 12, -8 + rand() * 16, 15.2);
    for (let i = 0; i < 4; i++) addNode('floating_seed', -48 + rand() * 12, -8 + rand() * 16, 14.6);
    addParticles(95, '#e9d5ff', 0.42, 54, 10, 26, 'firefly');
  } else if (zone === 'underwater') {
    // =========================================================================
    // ZONE 6: UNDERWATER WORLD (Suv Osti Dunyosi — 4 Detailed Sites)
    // =========================================================================
    spawnPoint = [0, -4.5, 4];

    // God-ray sunlight shafts streaming from surface
    const rayMat = trackM(
      new THREE.MeshBasicMaterial({
        color: '#67e8f9',
        transparent: true,
        opacity: 0.08,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    for (let i = 0; i < 6; i++) {
      const ray = new THREE.Mesh(trackG(new THREE.ConeGeometry(4.2, 20, 8, 1, true)), rayMat);
      ray.position.set(-18 + i * 8, -1, -8 + (i % 2) * 14);
      ray.rotation.z = 0.22;
      group.add(ray);
    }

    // 1. Sunken Ship composite wreck (-20, -14)
    const shipWood = trackM(new THREE.MeshStandardMaterial({ map: textures.woodMap, color: '#6b4c32', roughness: 0.9 }));
    const brassMat = trackM(new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.78, roughness: 0.28 }));
    const ship = new THREE.Group();
    const hull = new THREE.Mesh(trackG(new THREE.BoxGeometry(5.6, 3.0, 14.5)), shipWood);
    const bow = new THREE.Mesh(trackG(new THREE.ConeGeometry(3.9, 5.2, 4)), shipWood);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.scale.set(1, 1, 0.56);
    bow.position.set(0, 0, 9.6);
    const bowsprit = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.12, 0.22, 6.2, 7)), shipWood);
    bowsprit.rotation.x = Math.PI * 0.4;
    bowsprit.position.set(0, 1.5, 11.4);
    const mast1 = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.24, 0.36, 9.8, 8)), shipWood);
    mast1.position.set(0, 5.2, -1.2);
    mast1.rotation.z = 0.24;
    const yard = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.12, 0.12, 6.2, 6)), shipWood);
    yard.rotation.z = Math.PI / 2;
    yard.position.set(0, 6.8, -1.2);
    // Stern deck rail & treasure chest
    const stern = new THREE.Mesh(trackG(new THREE.BoxGeometry(5.6, 1.6, 3.6)), shipWood);
    stern.position.set(0, 2.2, -5.4);
    const chest = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.5, 0.95, 0.95)), brassMat);
    chest.position.set(0, 2.0, 2.4);
    ship.add(hull, bow, bowsprit, mast1, yard, stern, chest);
    ship.position.set(-20, getHeightAt(-20, -14) + 1.4, -14);
    ship.rotation.z = 0.24;
    ship.rotation.y = 0.65;
    group.add(ship);

    // 2. Coral Kingdom multi-branching reef towers (16, 12)
    const coralCols = ['#f472b6', '#fb7185', '#fb923c', '#34d399', '#a78bfa'];
    for (let i = 0; i < 28; i++) {
      const cx = 16 + (rand() - 0.5) * 24;
      const cz = 12 + (rand() - 0.5) * 24;
      const ch = 1.6 + rand() * 3.8;
      const cMat = trackM(new THREE.MeshStandardMaterial({ color: coralCols[i % coralCols.length], roughness: 0.68 }));
      const spire = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.32, 0.92, ch, 7)), cMat);
      spire.position.set(cx, getHeightAt(cx, cz) + ch * 0.45, cz);
      const top = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.42 + rand() * 0.3, 7, 6)), cMat);
      top.position.set(cx, getHeightAt(cx, cz) + ch * 0.88, cz);
      group.add(spire, top);
    }

    // 3. Deep Blue Cave archway + luminous crystals (22, -22)
    const blueGlow = trackM(
      new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#0284c7',
        emissiveIntensity: 1.35,
        roughness: 0.16,
      })
    );
    const caveLight = new THREE.PointLight('#38bdf8', 22, 26);
    caveLight.position.set(22, getHeightAt(22, -22) + 4.5, -22);
    group.add(caveLight);
    for (let i = 0; i < 12; i++) {
      const gx = 22 + (rand() - 0.5) * 14;
      const gz = -22 + (rand() - 0.5) * 14;
      const cr = new THREE.Mesh(trackG(new THREE.OctahedronGeometry(1.4 + rand() * 1.4, 0)), blueGlow);
      cr.position.set(gx, getHeightAt(gx, gz) + 2.2, gz);
      group.add(cr);
    }

    // 4. Forgotten Ruins submerged stone arches & glowing altar (-18, 20)
    for (let i = 0; i < 4; i++) {
      const arch = new THREE.Group();
      const p1 = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.25, 6.2, 1.25)), stoneMat);
      p1.position.x = -2.4;
      const p2 = p1.clone();
      p2.position.x = 2.4;
      const lintel = new THREE.Mesh(trackG(new THREE.BoxGeometry(6.8, 1.15, 1.5)), stoneMat);
      lintel.position.y = 3.2;
      arch.add(p1, p2, lintel);
      arch.position.set(-18 + i * 4.5, getHeightAt(-18 + i * 4.5, 20) + 2.8, 20 + (i % 2) * 3);
      group.add(arch);
    }

    // Articulated tropical fish school (body + wagging tail!)
    const fishPalette = ['#fbbf24', '#38bdf8', '#fb7185', '#a78bfa', '#34d399'];
    for (let i = 0; i < 24; i++) {
      const fg = new THREE.Group();
      const fm = trackM(
        new THREE.MeshStandardMaterial({
          color: fishPalette[i % fishPalette.length],
          roughness: 0.3,
          metalness: 0.25,
        })
      );
      const body = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.32, 8, 6)), fm);
      body.scale.set(0.7, 0.9, 1.7);
      const tail = new THREE.Mesh(trackG(new THREE.ConeGeometry(0.28, 0.55, 4)), fm);
      tail.rotation.x = Math.PI / 2;
      tail.position.z = -0.62;
      fg.add(body, tail);
      const radius = 8 + rand() * 26;
      const angle = rand() * Math.PI * 2;
      const y = -5.2 - rand() * 4.2;
      fg.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      group.add(fg);
      fishEntries.push({ group: fg, tail, angle, radius, y, speed: 0.24 + rand() * 0.34, phase: rand() * 6 });
    }

    // Underwater collectible resources (using realistic multi-part models!)
    addNode('sunken_relic', -20, -10);
    addNode('sunken_relic', -16, 18);
    addNode('coral', 14, 10);
    addNode('coral', 20, 14);
    addNode('coral', 12, 16);
    addNode('seaweed', 8, 8);
    addNode('seaweed', -6, 12);
    addNode('ocean_pearl', 22, -20);
    addNode('ocean_pearl', -19, 22);
    addParticles(170, '#bae6fd', 0.28, 44, -11, -1.2, 'bubbles');
  }

  const update = (elapsed: number, dt: number) => {
    for (const s of scrollingTextures) {
      s.tex.offset.x += s.vx * dt;
      s.tex.offset.y += s.vy * dt;
    }

    for (const p of animatedParticles) {
      const attr = p.points.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        let y = attr.getY(i);
        if (p.mode === 'snow') {
          y -= dt * 3.2;
          if (y < p.baseMinY) y = p.baseMaxY;
        } else if (p.mode === 'ash' || p.mode === 'bubbles' || p.mode === 'smoke') {
          y += dt * (p.mode === 'bubbles' ? 1.85 : p.mode === 'smoke' ? 2.4 : 1.5);
          if (y > p.baseMaxY) y = p.baseMinY;
        } else {
          y += Math.sin(elapsed * 2 + i) * dt * 0.55;
        }
        attr.setY(i, y);
      }
      attr.needsUpdate = true;
    }

    for (const f of fishEntries) {
      f.angle += dt * f.speed;
      f.group.position.set(
        Math.cos(f.angle) * f.radius,
        f.y + Math.sin(elapsed * 2 + f.phase) * 0.24,
        Math.sin(f.angle) * f.radius
      );
      f.group.rotation.y = -f.angle;
      f.tail.rotation.y = Math.sin(elapsed * 9.5 + f.phase) * 0.42;
    }

    for (const isl of floatingIslets) {
      isl.mesh.position.y = isl.baseY + Math.sin(elapsed * 0.65 + isl.phase) * 0.32;
    }

    for (const sp of spinners) {
      sp.obj.rotation.x += sp.rx * dt;
      sp.obj.rotation.y += sp.ry * dt;
      sp.obj.rotation.z += sp.rz * dt;
    }

    for (const fl of flickers) {
      fl.light.intensity = fl.base + Math.sin(elapsed * 6.5 + fl.phase) * (fl.base * 0.14);
    }

    for (const b of bobNodes) {
      b.obj.position.y = b.baseY + Math.sin(elapsed * 2.1 + b.phase) * b.amp;
      b.obj.rotation.y += dt * 0.45;
    }

    for (let i = 0; i < auroraMeshes.length; i++) {
      auroraMeshes[i].position.x += Math.sin(elapsed * 0.35 + i) * dt * 0.8;
      (auroraMeshes[i].material as THREE.MeshBasicMaterial).opacity =
        0.18 + Math.sin(elapsed * 0.9 + i * 2) * 0.08;
    }
  };

  const dispose = () => {
    for (const d of disposables) d.dispose();
  };

  return { zone, group, nodes, spawnPoint, getHeightAt, update, dispose };
}
