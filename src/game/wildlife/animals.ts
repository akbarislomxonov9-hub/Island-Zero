import * as THREE from 'three';
import { LAKE_CENTER, LAKE_RADIUS, LAKE_WATER_LEVEL } from '../data';
import type { AnimalState, DensityLevel, PlacedBuilding, WeatherType } from '../types';
import { DARK_JUNGLE_CENTER, getSurfaceWaterLevel, getTerrainHeight } from '../world/terrain';

export type WildlifeKind = 'bird' | 'rare_bird' | 'butterfly' | 'rare_butterfly' | 'rabbit' | 'turtle' | 'fish' | 'crab';

interface AnimalAgent {
  group: THREE.Group;
  kind: WildlifeKind;
  state: AnimalState;
  stateTimer: number;
  homeX: number;
  homeZ: number;
  homeRadius: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  targetX: number;
  targetZ: number;
  targetY: number;
  yaw: number;
  baseSpeed: number;
  phase: number;
  wingL?: THREE.Mesh;
  wingR?: THREE.Mesh;
  head?: THREE.Mesh;
  throttleCounter: number;
  tier: 0 | 1 | 2; // 0 always visible (low), 1 medium, 2 high
}

export interface WildlifeSystem {
  group: THREE.Group;
  setDensity: (density: DensityLevel) => void;
  update: (
    time: number,
    dt: number,
    playerX: number,
    playerZ: number,
    weather: WeatherType,
    buildings: PlacedBuilding[],
    onDiscoverSpecies?: (speciesId: string) => void
  ) => void;
  dispose: () => void;
}

export function createWildlifeSystem(): WildlifeSystem {
  const group = new THREE.Group();
  const agents: AnimalAgent[] = [];
  const discoveredCooldown = new Map<string, number>();

  const birdColors = ['#ff6b4a', '#ffd147', '#38b6ff', '#f76e9a'];
  const rareBirdColors = ['#9c5cff', '#2ef2c4', '#ff4d94'];
  const butterflyColors = ['#ffe054', '#ff7fb0', '#6ee7ff', '#c98aff'];

  const pickTargetInHome = (a: AnimalAgent) => {
    const ang = Math.random() * Math.PI * 2;
    const rad = Math.random() * a.homeRadius;
    a.targetX = a.homeX + Math.cos(ang) * rad;
    a.targetZ = a.homeZ + Math.sin(ang) * rad;
  };

  // --- Tropical Birds (Sunny Beach, Green Forest, Crystal Lake) ---
  for (let i = 0; i < 14; i++) {
    const g = new THREE.Group();
    const isRare = i >= 11;
    const color = isRare ? rareBirdColors[i % rareBirdColors.length] : birdColors[i % birdColors.length];
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.55 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.34, 4, 8), mat);
    body.rotation.x = Math.PI / 2;
    const beak = new THREE.Mesh(
      new THREE.ConeGeometry(0.06, 0.16, 6),
      new THREE.MeshStandardMaterial({ color: '#ffad33' })
    );
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0, 0.28);
    const wingGeo = new THREE.BoxGeometry(0.56, 0.04, 0.24);
    const wingL = new THREE.Mesh(wingGeo, mat);
    wingL.position.set(-0.28, 0.04, 0);
    const wingR = new THREE.Mesh(wingGeo, mat);
    wingR.position.set(0.28, 0.04, 0);
    g.add(body, beak, wingL, wingR);

    const homeX = isRare ? DARK_JUNGLE_CENTER.x : i < 5 ? 0 : i < 10 ? -12 : LAKE_CENTER.x;
    const homeZ = isRare ? DARK_JUNGLE_CENTER.z : i < 5 ? 52 : i < 10 ? 12 : LAKE_CENTER.z;
    const homeRadius = isRare ? 20 : 28;
    const x = homeX + (Math.random() - 0.5) * 20;
    const z = homeZ + (Math.random() - 0.5) * 20;
    const y = 12 + Math.random() * 14;
    g.position.set(x, y, z);
    group.add(g);

    const agent: AnimalAgent = {
      group: g,
      kind: isRare ? 'rare_bird' : 'bird',
      state: i % 4 === 0 ? 'resting' : 'flying',
      stateTimer: 4 + Math.random() * 6,
      homeX,
      homeZ,
      homeRadius,
      x,
      y,
      z,
      vx: 0,
      vz: 0,
      targetX: x + 8,
      targetZ: z,
      targetY: y,
      yaw: Math.random() * Math.PI * 2,
      baseSpeed: 5.5 + Math.random() * 3.0,
      phase: Math.random() * 12,
      wingL,
      wingR,
      throttleCounter: i % 3,
      tier: i < 6 ? 0 : i < 10 ? 1 : 2,
    };
    pickTargetInHome(agent);
    agents.push(agent);
  }

  // --- Butterflies (Green Forest, Crystal Lake & rare glowing Jungle butterflies) ---
  for (let i = 0; i < 18; i++) {
    const isRare = i >= 14;
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      color: isRare ? '#5ef2ff' : butterflyColors[i % butterflyColors.length],
      side: THREE.DoubleSide,
    });
    const wGeo = new THREE.PlaneGeometry(isRare ? 0.3 : 0.24, isRare ? 0.22 : 0.18);
    const wingL = new THREE.Mesh(wGeo, mat);
    wingL.position.x = -0.12;
    const wingR = new THREE.Mesh(wGeo, mat);
    wingR.position.x = 0.12;
    g.add(wingL, wingR);

    const homeX = isRare ? DARK_JUNGLE_CENTER.x : i % 3 === 0 ? LAKE_CENTER.x : -14;
    const homeZ = isRare ? DARK_JUNGLE_CENTER.z : i % 3 === 0 ? LAKE_CENTER.z : 16;
    const x = homeX + (Math.random() - 0.5) * 30;
    const z = homeZ + (Math.random() - 0.5) * 30;
    const y = Math.max(2.0, getTerrainHeight(x, z)) + 1.5;
    g.position.set(x, y, z);
    group.add(g);

    agents.push({
      group: g,
      kind: isRare ? 'rare_butterfly' : 'butterfly',
      state: 'exploring',
      stateTimer: 3 + Math.random() * 5,
      homeX,
      homeZ,
      homeRadius: isRare ? 16 : 22,
      x,
      y,
      z,
      vx: 0,
      vz: 0,
      targetX: x + 2,
      targetZ: z + 2,
      targetY: y,
      yaw: 0,
      baseSpeed: 1.8 + Math.random() * 1.1,
      phase: Math.random() * 12,
      wingL,
      wingR,
      throttleCounter: i % 3,
      tier: i < 8 ? 0 : i < 13 ? 1 : 2,
    });
  }

  // --- Rabbits (Green Forest with hopping, eating & player avoidance) ---
  const rabbitFur = new THREE.MeshStandardMaterial({ color: '#ece6da', roughness: 0.9 });
  const rabbitPink = new THREE.MeshStandardMaterial({ color: '#f0a6b3', roughness: 0.7 });
  for (let i = 0; i < 8; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), rabbitFur);
    body.position.y = 0.24;
    body.scale.set(0.95, 0.85, 1.2);
    body.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), rabbitFur);
    head.position.set(0, 0.42, 0.2);
    const earL = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.2, 4, 6), rabbitPink);
    earL.position.set(-0.08, 0.62, 0.16);
    const earR = earL.clone();
    earR.position.x = 0.08;
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), rabbitFur);
    tail.position.set(0, 0.24, -0.3);
    g.add(body, head, earL, earR, tail);

    const homeX = -14;
    const homeZ = 16;
    const x = homeX + (Math.random() - 0.5) * 32;
    const z = homeZ + (Math.random() - 0.5) * 28;
    const y = getTerrainHeight(x, z);
    g.position.set(x, y, z);
    group.add(g);

    const agent: AnimalAgent = {
      group: g,
      kind: 'rabbit',
      state: 'walking',
      stateTimer: 2 + Math.random() * 4,
      homeX,
      homeZ,
      homeRadius: 24,
      x,
      y,
      z,
      vx: 0,
      vz: 0,
      targetX: x + 4,
      targetZ: z,
      targetY: y,
      yaw: Math.random() * Math.PI * 2,
      baseSpeed: 2.3 + Math.random() * 0.8,
      phase: Math.random() * 12,
      head,
      throttleCounter: i % 3,
      tier: i < 4 ? 0 : i < 6 ? 1 : 2,
    };
    pickTargetInHome(agent);
    agents.push(agent);
  }

  // --- Turtles (Sunny Beach shoreline explorers) ---
  const shellMat = new THREE.MeshStandardMaterial({ color: '#4c7a44', roughness: 0.75 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#8ab06d', roughness: 0.8 });
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group();
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      shellMat
    );
    shell.position.y = 0.08;
    shell.scale.set(1.0, 0.68, 1.25);
    shell.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), skinMat);
    head.position.set(0, 0.14, 0.46);
    const fl1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.24), skinMat);
    fl1.position.set(-0.32, 0.05, 0.16);
    const fl2 = fl1.clone();
    fl2.position.x = 0.32;
    const fl3 = fl1.clone();
    fl3.position.set(-0.28, 0.05, -0.2);
    const fl4 = fl1.clone();
    fl4.position.set(0.28, 0.05, -0.2);
    g.add(shell, head, fl1, fl2, fl3, fl4);

    const homeX = 0;
    const homeZ = 55;
    const x = homeX + (Math.random() - 0.5) * 44;
    const z = 49 + Math.random() * 12;
    const y = Math.max(0.12, getTerrainHeight(x, z));
    g.position.set(x, y, z);
    group.add(g);

    const agent: AnimalAgent = {
      group: g,
      kind: 'turtle',
      state: 'walking',
      stateTimer: 4 + Math.random() * 5,
      homeX,
      homeZ,
      homeRadius: 22,
      x,
      y,
      z,
      vx: 0,
      vz: 0,
      targetX: x + 4,
      targetZ: z,
      targetY: y,
      yaw: Math.random() * Math.PI * 2,
      baseSpeed: 0.72 + Math.random() * 0.28,
      phase: Math.random() * 12,
      head,
      throttleCounter: i % 3,
      tier: i < 3 ? 0 : i < 5 ? 1 : 2,
    };
    pickTargetInHome(agent);
    agents.push(agent);
  }

  // --- Crabs (sideways scuttling on Sunny Beach) ---
  const crabMat = new THREE.MeshStandardMaterial({ color: '#e0583c', roughness: 0.55 });
  for (let i = 0; i < 8; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.24), crabMat);
    body.position.y = 0.1;
    const clawL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), crabMat);
    clawL.position.set(-0.22, 0.12, 0.18);
    const clawR = clawL.clone();
    clawR.position.x = 0.22;
    g.add(body, clawL, clawR);

    const x = (Math.random() - 0.5) * 48;
    const z = 56 + Math.random() * 9;
    const y = Math.max(0.15, getTerrainHeight(x, z));
    g.position.set(x, y, z);
    group.add(g);

    const agent: AnimalAgent = {
      group: g,
      kind: 'crab',
      state: 'exploring',
      stateTimer: 2 + Math.random() * 4,
      homeX: x,
      homeZ: 58,
      homeRadius: 12,
      x,
      y,
      z,
      vx: 0,
      vz: 0,
      targetX: x + 3,
      targetZ: z,
      targetY: y,
      yaw: 0,
      baseSpeed: 2.1 + Math.random() * 0.7,
      phase: Math.random() * 12,
      throttleCounter: i % 3,
      tier: i < 4 ? 0 : i < 6 ? 1 : 2,
    };
    pickTargetInHome(agent);
    agents.push(agent);
  }

  // --- Fish (swimming schools inside Crystal Lake) ---
  const fishMat = new THREE.MeshStandardMaterial({ color: '#ff944d', roughness: 0.35, metalness: 0.2 });
  const fishMat2 = new THREE.MeshStandardMaterial({ color: '#ffd166', roughness: 0.35, metalness: 0.25 });
  for (let i = 0; i < 14; i++) {
    const g = new THREE.Group();
    const mat = i % 3 === 0 ? fishMat2 : fishMat;
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.26, 4, 8), mat);
    body.rotation.x = Math.PI / 2;
    body.scale.set(0.65, 1, 1.15);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.18, 4), mat);
    tail.rotation.x = -Math.PI / 2;
    tail.position.z = -0.22;
    g.add(body, tail);

    const radius = 3.2 + Math.random() * (LAKE_RADIUS - 6.2);
    const ang = Math.random() * Math.PI * 2;
    const x = LAKE_CENTER.x + Math.cos(ang) * radius;
    const z = LAKE_CENTER.z + Math.sin(ang) * radius;
    const y = LAKE_WATER_LEVEL - 0.55 - Math.random() * 0.5;
    g.position.set(x, y, z);
    group.add(g);

    const agent: AnimalAgent = {
      group: g,
      kind: 'fish',
      state: 'exploring',
      stateTimer: 4 + Math.random() * 5,
      homeX: LAKE_CENTER.x,
      homeZ: LAKE_CENTER.z,
      homeRadius: LAKE_RADIUS - 3.0,
      x,
      y,
      z,
      vx: 0,
      vz: 0,
      targetX: LAKE_CENTER.x,
      targetZ: LAKE_CENTER.z,
      targetY: y,
      yaw: ang,
      baseSpeed: 2.0 + Math.random() * 1.0,
      phase: Math.random() * 12,
      throttleCounter: i % 3,
      tier: i < 6 ? 0 : i < 10 ? 1 : 2,
    };
    pickTargetInHome(agent);
    agents.push(agent);
  }

  let currentDensity: DensityLevel = 'high';
  const setDensity = (density: DensityLevel) => {
    currentDensity = density;
    const maxTier = density === 'low' ? 0 : density === 'medium' ? 1 : 2;
    for (const a of agents) {
      a.group.visible = a.tier <= maxTier;
    }
  };

  const avoidSolidBuildings = (x: number, z: number, buildings: PlacedBuilding[]) => {
    let pushX = 0;
    let pushZ = 0;
    for (const b of buildings) {
      const dx = x - b.x;
      const dz = z - b.z;
      const d = Math.hypot(dx, dz);
      if (d < 3.6 && d > 0.05) {
        const s = (3.6 - d) / 3.6;
        pushX += (dx / d) * s * 4.5;
        pushZ += (dz / d) * s * 4.5;
      }
    }
    return { pushX, pushZ };
  };

  const update = (
    time: number,
    dt: number,
    playerX: number,
    playerZ: number,
    weather: WeatherType,
    buildings: PlacedBuilding[],
    onDiscoverSpecies?: (speciesId: string) => void
  ) => {
    const rainSlow = weather === 'rainy' ? 0.65 : 1.0;

    for (const a of agents) {
      if (!a.group.visible) continue;

      const distToPlayer = Math.hypot(a.x - playerX, a.z - playerZ);

      // Distance-based animation & AI throttling for distant wildlife (>65m)
      a.throttleCounter = (a.throttleCounter + 1) % 3;
      if (distToPlayer > 68 && a.throttleCounter !== 0) continue;
      const effDt = distToPlayer > 68 ? dt * 3 : dt;

      // Friendly non-violent species observation discovery trigger
      if (onDiscoverSpecies && distToPlayer < 8.5) {
        const last = discoveredCooldown.get(a.kind) || 0;
        if (time - last > 4) {
          discoveredCooldown.set(a.kind, time);
          onDiscoverSpecies(a.kind);
        }
      }

      a.stateTimer -= effDt;

      // --- BIRDS ---
      if (a.kind === 'bird' || a.kind === 'rare_bird') {
        if (a.state === 'resting') {
          a.targetY = Math.max(8, getTerrainHeight(a.x, a.z) + 5.8);
          a.y = THREE.MathUtils.damp(a.y, a.targetY, 2.5, effDt);
          if (a.wingL) a.wingL.rotation.z = THREE.MathUtils.damp(a.wingL.rotation.z, -0.3, 6, effDt);
          if (a.wingR) a.wingR.rotation.z = THREE.MathUtils.damp(a.wingR.rotation.z, 0.3, 6, effDt);
          if (distToPlayer < 10 || a.stateTimer <= 0) {
            a.state = 'flying';
            a.stateTimer = 8 + Math.random() * 10;
            a.targetY = 14 + Math.random() * 12;
            pickTargetInHome(a);
          }
          a.group.position.set(a.x, a.y, a.z);
          continue;
        }

        const dx = a.targetX - a.x;
        const dz = a.targetZ - a.z;
        const d = Math.hypot(dx, dz);
        if (d < 3.5 || a.stateTimer <= 0) {
          if (Math.random() < 0.22 && weather !== 'rainy') {
            a.state = 'resting';
            a.stateTimer = 4 + Math.random() * 6;
          } else {
            a.stateTimer = 7 + Math.random() * 8;
            a.targetY = 13 + Math.random() * 13;
            pickTargetInHome(a);
          }
        }
        const spd = a.baseSpeed * (weather === 'rainy' ? 0.78 : 1.0);
        const desiredVx = d > 0.1 ? (dx / d) * spd : 0;
        const desiredVz = d > 0.1 ? (dz / d) * spd : 0;
        a.vx = THREE.MathUtils.damp(a.vx, desiredVx, 2.2, effDt);
        a.vz = THREE.MathUtils.damp(a.vz, desiredVz, 2.2, effDt);
        a.x += a.vx * effDt;
        a.z += a.vz * effDt;
        a.y = THREE.MathUtils.damp(a.y, a.targetY + Math.sin(time * 1.4 + a.phase) * 1.1, 1.8, effDt);
        if (Math.hypot(a.vx, a.vz) > 0.2) {
          a.yaw = Math.atan2(a.vx, a.vz);
        }
        a.group.position.set(a.x, a.y, a.z);
        a.group.rotation.y = a.yaw;
        const flap = Math.sin(time * 9.5 + a.phase) * 0.58;
        if (a.wingL) a.wingL.rotation.z = flap;
        if (a.wingR) a.wingR.rotation.z = -flap;
        continue;
      }

      // --- BUTTERFLIES ---
      if (a.kind === 'butterfly' || a.kind === 'rare_butterfly') {
        const dx = a.targetX - a.x;
        const dz = a.targetZ - a.z;
        const d = Math.hypot(dx, dz);
        if (d < 1.2 || a.stateTimer <= 0) {
          a.stateTimer = 2.5 + Math.random() * 3.5;
          pickTargetInHome(a);
        }
        const spd = a.baseSpeed * rainSlow;
        const curveX = Math.sin(time * 2.2 + a.phase) * 0.9;
        const curveZ = Math.cos(time * 1.9 + a.phase) * 0.9;
        a.vx = THREE.MathUtils.damp(a.vx, (d > 0.1 ? (dx / d) * spd : 0) + curveX, 3.0, effDt);
        a.vz = THREE.MathUtils.damp(a.vz, (d > 0.1 ? (dz / d) * spd : 0) + curveZ, 3.0, effDt);
        a.x += a.vx * effDt;
        a.z += a.vz * effDt;
        const ground = Math.max(1.0, getTerrainHeight(a.x, a.z));
        a.y = ground + 1.35 + Math.sin(time * 3.4 + a.phase) * 0.48;
        a.group.position.set(a.x, a.y, a.z);
        a.group.rotation.y = Math.atan2(a.vx, a.vz);
        const flap = Math.sin(time * 18 + a.phase) * 0.92;
        if (a.wingL) a.wingL.rotation.y = flap;
        if (a.wingR) a.wingR.rotation.y = -flap;
        continue;
      }

      // --- FISH ---
      if (a.kind === 'fish') {
        const dx = a.targetX - a.x;
        const dz = a.targetZ - a.z;
        const d = Math.hypot(dx, dz);
        if (d < 2.0 || a.stateTimer <= 0) {
          a.stateTimer = 3.5 + Math.random() * 4.5;
          pickTargetInHome(a);
        }
        let avoidX = 0;
        let avoidZ = 0;
        if (distToPlayer < 4.5 && distToPlayer > 0.05) {
          avoidX = ((a.x - playerX) / distToPlayer) * 2.5;
          avoidZ = ((a.z - playerZ) / distToPlayer) * 2.5;
        }
        const desiredVx = (d > 0.1 ? (dx / d) * a.baseSpeed : 0) + avoidX;
        const desiredVz = (d > 0.1 ? (dz / d) * a.baseSpeed : 0) + avoidZ;
        a.vx = THREE.MathUtils.damp(a.vx, desiredVx, 2.8, effDt);
        a.vz = THREE.MathUtils.damp(a.vz, desiredVz, 2.8, effDt);
        let nx = a.x + a.vx * effDt;
        let nz = a.z + a.vz * effDt;

        // Keep strictly inside Crystal Lake
        const dl = Math.hypot(nx - LAKE_CENTER.x, nz - LAKE_CENTER.z);
        if (dl > LAKE_RADIUS - 2.2) {
          const s = (LAKE_RADIUS - 2.2) / dl;
          nx = LAKE_CENTER.x + (nx - LAKE_CENTER.x) * s;
          nz = LAKE_CENTER.z + (nz - LAKE_CENTER.z) * s;
          pickTargetInHome(a);
        }
        a.x = nx;
        a.z = nz;
        a.y = LAKE_WATER_LEVEL - 0.52 + Math.sin(time * 2.2 + a.phase) * 0.12;
        a.group.position.set(a.x, a.y, a.z);
        if (Math.hypot(a.vx, a.vz) > 0.1) a.group.rotation.y = Math.atan2(a.vx, a.vz);
        continue;
      }

      // --- GROUND ANIMALS (Rabbit, Turtle, Crab) ---
      if (a.state !== 'avoiding' && distToPlayer < (a.kind === 'rabbit' ? 7.5 : 4.2)) {
        a.state = 'avoiding';
        a.stateTimer = a.kind === 'rabbit' ? 2.6 : 1.8;
      }

      let desiredVx = 0;
      let desiredVz = 0;

      if (a.state === 'avoiding') {
        const awayX = a.x - playerX;
        const awayZ = a.z - playerZ;
        const len = Math.max(0.05, Math.hypot(awayX, awayZ));
        const runMult = a.kind === 'rabbit' ? 1.8 : 1.25;
        desiredVx = (awayX / len) * a.baseSpeed * runMult;
        desiredVz = (awayZ / len) * a.baseSpeed * runMult;
        if (a.stateTimer <= 0 || distToPlayer > 12) {
          a.state = 'returning';
          a.stateTimer = 3.5;
          a.targetX = a.homeX + (Math.random() - 0.5) * 10;
          a.targetZ = a.homeZ + (Math.random() - 0.5) * 10;
        }
      } else if (a.state === 'idle' || a.state === 'eating' || a.state === 'resting') {
        if (a.stateTimer <= 0) {
          a.state = Math.random() < 0.7 ? 'walking' : 'exploring';
          a.stateTimer = 3.5 + Math.random() * 5.0;
          pickTargetInHome(a);
        }
      } else {
        const dx = a.targetX - a.x;
        const dz = a.targetZ - a.z;
        const d = Math.hypot(dx, dz);
        if (d < 1.2 || a.stateTimer <= 0) {
          const r = Math.random();
          a.state = r < 0.35 ? 'idle' : r < 0.6 && a.kind === 'rabbit' ? 'eating' : 'walking';
          a.stateTimer = 2.0 + Math.random() * 3.5;
          if (a.state === 'walking') pickTargetInHome(a);
        } else {
          desiredVx = (dx / d) * a.baseSpeed * rainSlow;
          desiredVz = (dz / d) * a.baseSpeed * rainSlow;
        }
      }

      // Solid building avoidance
      const bAvoid = avoidSolidBuildings(a.x, a.z, buildings);
      desiredVx += bAvoid.pushX;
      desiredVz += bAvoid.pushZ;

      a.vx = THREE.MathUtils.damp(a.vx, desiredVx, 4.5, effDt);
      a.vz = THREE.MathUtils.damp(a.vz, desiredVz, 4.5, effDt);

      const nx = a.x + a.vx * effDt;
      const nz = a.z + a.vz * effDt;
      const nextGround = getTerrainHeight(nx, nz);
      const nextWater = getSurfaceWaterLevel(nx, nz);

      // Keep ground animals on dry land & within island bounds
      if (nextGround > nextWater + 0.12 && Math.hypot(nx, nz) < 84) {
        a.x = nx;
        a.z = nz;
      } else {
        a.vx *= -0.5;
        a.vz *= -0.5;
        pickTargetInHome(a);
      }

      const ground = Math.max(0.12, getTerrainHeight(a.x, a.z));
      const speed = Math.hypot(a.vx, a.vz);

      if (a.kind === 'rabbit') {
        const hop = speed > 0.35 ? Math.abs(Math.sin(time * 7.2 + a.phase)) * 0.42 : 0;
        a.y = ground + hop;
        if (a.head) {
          a.head.position.y = a.state === 'eating' ? 0.32 + Math.sin(time * 8) * 0.04 : 0.42;
        }
      } else {
        a.y = ground;
        if (a.kind === 'turtle' && a.head) {
          a.head.position.z = a.state === 'avoiding' ? 0.32 : 0.46;
        }
      }

      a.group.position.set(a.x, a.y, a.z);
      if (speed > 0.15) {
        const targetYaw = Math.atan2(a.vx, a.vz) + (a.kind === 'crab' ? Math.PI / 2 : 0);
        let diff = targetYaw - a.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        a.yaw += diff * Math.min(1, effDt * 7);
        a.group.rotation.y = a.yaw;
      }
    }
    void currentDensity;
  };

  const dispose = () => {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
        else m.material?.dispose();
      }
    });
  };

  return { group, setDensity, update, dispose };
}
