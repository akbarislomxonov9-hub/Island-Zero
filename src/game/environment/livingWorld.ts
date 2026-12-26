import * as THREE from 'three';
import { LAKE_CENTER, LAKE_RADIUS } from '../data';
import type { DensityLevel, RegionId, WeatherType, WorldEventType } from '../types';
import { getSurfaceWaterLevel, getTerrainHeight, LOST_BASE_CENTER } from '../world/terrain';

export interface WindState {
  intensity: number; // 0.15 .. 1.0
  direction: number; // radians
  dirX: number;
  dirZ: number;
}

export interface LivingWorldSystem {
  group: THREE.Group;
  wind: WindState;
  activeEvent: WorldEventType | null;
  setParticleQuality: (q: DensityLevel) => void;
  update: (
    elapsed: number,
    dt: number,
    timeOfDay: number,
    weather: WeatherType,
    region: RegionId,
    playerX: number,
    playerZ: number,
    onWorldEvent?: (ev: WorldEventType) => void
  ) => { temperatureC: number; windIntensity: number; activeEvent: WorldEventType | null };
  dispose: () => void;
}

interface GrassBladeData {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  phase: number;
}

export function computeTemperatureC(
  timeOfDay: number,
  region: RegionId,
  weather: WeatherType
): number {
  // Tropical base curve: coolest ~04:00 (21C), warmest ~14:00 (30C)
  const diurnal = Math.sin(((timeOfDay - 8) / 24) * Math.PI * 2);
  let temp = 25.5 + diurnal * 4.5;
  if (region === 'mountain_peak') temp -= 6.0;
  else if (region === 'dark_jungle') temp -= 2.2;
  else if (region === 'crystal_lake') temp -= 1.2;
  else if (region === 'sunny_beach') temp += 1.4;
  if (weather === 'rainy') temp -= 3.8;
  else if (weather === 'cloudy') temp -= 1.6;
  else if (weather === 'foggy') temp -= 2.4;
  else if (weather === 'post_rain') temp -= 1.2;
  return Math.round(temp);
}

export function createLivingWorldSystem(): LivingWorldSystem {
  const group = new THREE.Group();
  const wind: WindState = { intensity: 0.35, direction: 0.4, dirX: Math.cos(0.4), dirZ: Math.sin(0.4) };

  // Seeded placement for reproducible lush grass across Green Forest, Beach edge & Lake shore
  let seed = 88217;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // --- Instanced Interactive Grass Field ---
  const grassCount = 240;
  const grassGeo = new THREE.ConeGeometry(0.18, 0.72, 4);
  grassGeo.translate(0, 0.34, 0);
  const grassMat = new THREE.MeshStandardMaterial({
    color: '#5eb848',
    roughness: 0.85,
    flatShading: true,
  });
  const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
  grassMesh.receiveShadow = true;

  const grassData: GrassBladeData[] = [];
  const dummy = new THREE.Object3D();
  const tempColor = new THREE.Color();

  for (let i = 0; i < grassCount; i++) {
    let x = 0;
    let z = 0;
    let y = 0;
    let tries = 0;
    while (tries < 20) {
      x = (rand() - 0.5) * 116;
      z = (rand() - 0.5) * 108;
      y = getTerrainHeight(x, z);
      const w = getSurfaceWaterLevel(x, z);
      const nearLake = Math.hypot(x - LAKE_CENTER.x, z - LAKE_CENTER.z) < LAKE_RADIUS + 1.2;
      const inBase = Math.hypot(x - LOST_BASE_CENTER.x, z - LOST_BASE_CENTER.z) < 14;
      if (y > w + 0.55 && y < 12 && !nearLake && !inBase) break;
      tries++;
    }
    const scale = 0.75 + rand() * 0.75;
    const rotY = rand() * Math.PI * 2;
    grassData.push({ x, y, z, scale, rotY, phase: rand() * Math.PI * 2 });
    tempColor.set(i % 5 === 0 ? '#74c947' : i % 7 === 0 ? '#429446' : '#5bb24a');
    grassMesh.setColorAt(i, tempColor);
    dummy.position.set(x, y - 0.04, z);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(i, dummy.matrix);
  }
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  group.add(grassMesh);

  // --- Drifting Falling Leaves (carried by wind) ---
  const leafCount = 75;
  const leafPos = new Float32Array(leafCount * 3);
  const leafPhase = new Float32Array(leafCount);
  for (let i = 0; i < leafCount; i++) {
    leafPos[i * 3] = (rand() - 0.5) * 56;
    leafPos[i * 3 + 1] = 2 + rand() * 14;
    leafPos[i * 3 + 2] = (rand() - 0.5) * 56;
    leafPhase[i] = rand() * Math.PI * 2;
  }
  const leafGeo = new THREE.BufferGeometry();
  leafGeo.setAttribute('position', new THREE.BufferAttribute(leafPos, 3));
  const leafMat = new THREE.PointsMaterial({
    color: '#9ad669',
    size: 0.28,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
  });
  const leavesPoints = new THREE.Points(leafGeo, leafMat);
  group.add(leavesPoints);

  // --- Passing Flock Event Visual (high gliding silhouettes) ---
  const flockGroup = new THREE.Group();
  flockGroup.visible = false;
  const flockMat = new THREE.MeshBasicMaterial({ color: '#263847' });
  const flockBirds: THREE.Group[] = [];
  for (let i = 0; i < 7; i++) {
    const bg = new THREE.Group();
    const wGeo = new THREE.BoxGeometry(0.95, 0.06, 0.26);
    const wL = new THREE.Mesh(wGeo, flockMat);
    wL.position.x = -0.48;
    wL.name = 'wl';
    const wR = new THREE.Mesh(wGeo, flockMat);
    wR.position.x = 0.48;
    wR.name = 'wr';
    bg.add(wL, wR);
    bg.position.set((i - 3) * 2.8, Math.abs(i - 3) * 0.45, Math.abs(i - 3) * 1.9);
    flockGroup.add(bg);
    flockBirds.push(bg);
  }
  group.add(flockGroup);

  let particleScale = 1.0;
  let grassTickTimer = 0;
  let eventTimer = 42;
  let activeEvent: WorldEventType | null = null;
  let eventDuration = 0;
  let prevWeather: WeatherType = 'sunny';
  let sunsetAnnouncedDay = false;

  const setParticleQuality = (q: DensityLevel) => {
    particleScale = q === 'low' ? 0.35 : q === 'medium' ? 0.65 : 1.0;
    leavesPoints.visible = q !== 'low';
    grassMesh.count = q === 'low' ? Math.floor(grassCount * 0.45) : q === 'medium' ? Math.floor(grassCount * 0.75) : grassCount;
  };

  const update = (
    elapsed: number,
    dt: number,
    timeOfDay: number,
    weather: WeatherType,
    region: RegionId,
    playerX: number,
    playerZ: number,
    onWorldEvent?: (ev: WorldEventType) => void
  ) => {
    // 1. Update centralized Wind simulation
    const baseWind =
      weather === 'rainy' ? 0.78 : weather === 'cloudy' ? 0.54 : weather === 'foggy' ? 0.24 : 0.36;
    const gust = (Math.sin(elapsed * 0.27) * 0.5 + 0.5) * 0.24;
    wind.intensity = THREE.MathUtils.damp(wind.intensity, Math.min(1, baseWind + gust), 1.0, dt);
    wind.direction = 0.4 + Math.sin(elapsed * 0.08) * 0.65;
    wind.dirX = Math.cos(wind.direction);
    wind.dirZ = Math.sin(wind.direction);

    // 2. Throttle grass swaying updates (~15 Hz feels silky smooth & very fast on software WebGL)
    grassTickTimer += dt;
    if (grassTickTimer >= 0.065) {
      grassTickTimer = 0;
      const count = grassMesh.count;
      for (let i = 0; i < count; i++) {
        const gd = grassData[i];
        const distSq = (gd.x - playerX) * (gd.x - playerX) + (gd.z - playerZ) * (gd.z - playerZ);
        if (distSq > 70 * 70) continue; // skip far tufts

        let bendX = Math.sin(elapsed * (1.6 + wind.intensity * 2.2) + gd.phase) * (0.14 * wind.intensity) * wind.dirX;
        let bendZ = Math.cos(elapsed * (1.4 + wind.intensity * 2.0) + gd.phase) * (0.14 * wind.intensity) * wind.dirZ;

        // Subtle interactive grass push away from nearby player
        if (distSq < 4.5 && distSq > 0.001) {
          const d = Math.sqrt(distSq);
          const push = (1 - d / 2.12) * 0.55;
          bendX += ((gd.x - playerX) / d) * push;
          bendZ += ((gd.z - playerZ) / d) * push;
        }

        dummy.position.set(gd.x, gd.y - 0.04, gd.z);
        dummy.rotation.set(bendZ, gd.rotY, -bendX);
        dummy.scale.setScalar(gd.scale);
        dummy.updateMatrix();
        grassMesh.setMatrixAt(i, dummy.matrix);
      }
      grassMesh.instanceMatrix.needsUpdate = true;
    }

    // 3. Drifting leaves particles centered around player
    if (leavesPoints.visible) {
      leavesPoints.position.set(playerX, 0, playerZ);
      const attr = leafGeo.attributes.position as THREE.BufferAttribute;
      const speed = 1.4 + wind.intensity * 3.0;
      const activeCount = Math.floor(leafCount * particleScale);
      for (let i = 0; i < activeCount; i++) {
        let lx = attr.getX(i) + wind.dirX * speed * dt;
        let ly = attr.getY(i) - (0.65 + Math.sin(elapsed * 2 + leafPhase[i]) * 0.2) * dt;
        let lz = attr.getZ(i) + wind.dirZ * speed * dt;
        if (ly < 0.8 || Math.abs(lx) > 30 || Math.abs(lz) > 30) {
          lx = (Math.random() - 0.5) * 44;
          ly = 11 + Math.random() * 8;
          lz = (Math.random() - 0.5) * 44;
        }
        attr.setXYZ(i, lx, ly, lz);
      }
      attr.needsUpdate = true;
    }

    // 4. Peaceful environmental events
    if (weather === 'post_rain' && prevWeather !== 'post_rain') {
      activeEvent = 'rainbow';
      eventDuration = 28;
      onWorldEvent?.('rainbow');
    }
    prevWeather = weather;

    if (timeOfDay >= 17.6 && timeOfDay < 18.2 && !sunsetAnnouncedDay) {
      sunsetAnnouncedDay = true;
      onWorldEvent?.('sunset_glow');
    } else if (timeOfDay < 12) {
      sunsetAnnouncedDay = false;
    }

    if (activeEvent) {
      eventDuration -= dt;
      if (activeEvent === 'bird_flock') {
        flockGroup.visible = true;
        flockGroup.position.x += dt * 11;
        flockGroup.position.z -= dt * 3;
        flockBirds.forEach((b, idx) => {
          const flap = Math.sin(elapsed * 9 + idx * 0.5) * 0.45;
          const wl = b.getObjectByName('wl');
          const wr = b.getObjectByName('wr');
          if (wl) wl.rotation.z = flap;
          if (wr) wr.rotation.z = -flap;
        });
      }
      if (eventDuration <= 0) {
        if (activeEvent === 'bird_flock') flockGroup.visible = false;
        activeEvent = null;
      }
    } else {
      eventTimer -= dt;
      if (eventTimer <= 0) {
        eventTimer = 55 + Math.random() * 45;
        if (timeOfDay > 20 || timeOfDay < 4.5) {
          activeEvent = 'shooting_star';
          eventDuration = 4.5;
          onWorldEvent?.('shooting_star');
        } else if (weather === 'sunny' || weather === 'cloudy') {
          activeEvent = 'bird_flock';
          eventDuration = 18;
          flockGroup.position.set(playerX - 95, 28, playerZ + 22);
          flockGroup.rotation.y = Math.PI * 0.58;
          flockGroup.visible = true;
          onWorldEvent?.('bird_flock');
        }
      }
    }

    return {
      temperatureC: computeTemperatureC(timeOfDay, region, weather),
      windIntensity: wind.intensity,
      activeEvent,
    };
  };

  const dispose = () => {
    grassGeo.dispose();
    grassMat.dispose();
    leafGeo.dispose();
    leafMat.dispose();
    flockMat.dispose();
    flockGroup.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry?.dispose();
    });
  };

  return { group, wind, activeEvent, setParticleQuality, update, dispose };
}
