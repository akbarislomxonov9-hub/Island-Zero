import * as THREE from 'three';
import { LAKE_WATER_LEVEL } from '../data';
import { getTerrainHeight } from '../world/terrain';
import { DISCOVERIES, STORY_LANDMARKS, type DiscoveryDef } from './storyData';

export interface StoryWorldSystem {
  group: THREE.Group;
  discoveryMeshes: Map<string, { root: THREE.Group; beacon: THREE.Mesh; def: DiscoveryDef }>;
  ancientDoor: THREE.Mesh;
  caveCore: THREE.Mesh;
  radioLed: THREE.Mesh;
  powerLed: THREE.Mesh;
  terminalScreen: THREE.Mesh;
  powerLights: THREE.PointLight[];
  update: (
    elapsed: number,
    dt: number,
    state: {
      foundIds: Set<string>;
      radioActivated: boolean;
      caveDoorOpen: boolean;
      basePowerOn: boolean;
      terminalActivated: boolean;
    }
  ) => void;
  dispose: () => void;
}

function makeDiscoveryVisual(def: DiscoveryDef): { root: THREE.Group; beacon: THREE.Mesh } {
  const root = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.55, metalness: 0.15 });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#7d5230', roughness: 0.88 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#6b7573', roughness: 0.92, flatShading: true });

  if (def.meshKind === 'crate' || def.meshKind === 'chest') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 0.78), def.meshKind === 'chest' ? baseMat : woodMat);
    box.position.y = 0.36;
    box.castShadow = true;
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.14, 0.81), new THREE.MeshStandardMaterial({ color: '#3b2b1e', roughness: 0.8 }));
    strap.position.y = 0.52;
    root.add(box, strap);
  } else if (def.meshKind === 'symbol') {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.85, 0.38), stoneMat);
    slab.position.y = 0.9;
    slab.castShadow = true;
    const glyph = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      new THREE.MeshStandardMaterial({ color: def.color, emissive: def.color, emissiveIntensity: 0.8 })
    );
    glyph.position.set(0, 1.15, 0.22);
    glyph.name = 'bob';
    root.add(slab, glyph);
  } else if (def.meshKind === 'diary' || def.meshKind === 'document' || def.meshKind === 'map_frag') {
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.7, 7), stoneMat);
    ped.position.y = 0.35;
    const page = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.08, 0.42),
      new THREE.MeshStandardMaterial({ color: '#f3e5c0', emissive: def.color, emissiveIntensity: 0.28 })
    );
    page.position.y = 0.92;
    page.rotation.z = 0.15;
    page.name = 'bob';
    root.add(ped, page);
  } else if (def.meshKind === 'orb') {
    const orb = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.42, 1),
      new THREE.MeshStandardMaterial({ color: def.color, emissive: def.color, emissiveIntensity: 0.95, roughness: 0.15, metalness: 0.3 })
    );
    orb.position.y = 0.85;
    orb.name = 'bob';
    root.add(orb);
  } else if (def.meshKind === 'camp') {
    const tent = new THREE.Mesh(
      new THREE.ConeGeometry(1.15, 1.35, 4),
      new THREE.MeshStandardMaterial({ color: '#d46a3e', roughness: 0.85 })
    );
    tent.position.y = 0.65;
    tent.rotation.y = Math.PI / 4;
    tent.castShadow = true;
    root.add(tent);
  } else if (def.meshKind === 'terminal') {
    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.95, 0.6), new THREE.MeshStandardMaterial({ color: '#394652', roughness: 0.5, metalness: 0.5 }));
    desk.position.y = 0.47;
    const scr = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.52, 0.1),
      new THREE.MeshStandardMaterial({ color: def.color, emissive: def.color, emissiveIntensity: 0.7 })
    );
    scr.position.set(0, 1.15, 0);
    root.add(desk, scr);
  } else {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65, 0), stoneMat);
    rock.position.y = 0.45;
    rock.castShadow = true;
    const marker = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshStandardMaterial({ color: def.color, emissive: def.color, emissiveIntensity: 0.7 })
    );
    marker.position.y = 1.3;
    marker.name = 'bob';
    root.add(rock, marker);
  }

  // Subtle floating ground halo ring indicating undiscovered lore vs calm emerald when found
  const beacon = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 0.86, 20),
    new THREE.MeshBasicMaterial({
      color: '#f4b942',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75,
    })
  );
  beacon.rotation.x = -Math.PI / 2;
  beacon.position.y = 0.08;
  root.add(beacon);

  return { root, beacon };
}

export function createStoryWorldSystem(): StoryWorldSystem {
  const group = new THREE.Group();
  const discoveryMeshes = new Map<string, { root: THREE.Group; beacon: THREE.Mesh; def: DiscoveryDef }>();

  // 1. Place all 18 discovery visuals across the 6 regions
  for (const def of DISCOVERIES) {
    const rawY = getTerrainHeight(def.x, def.z);
    // Keep submerged Crystal Lake orb slightly under or near water surface
    const y = def.id === 'lake_underwater' ? Math.max(rawY, LAKE_WATER_LEVEL - 0.15) : Math.max(0.16, rawY);
    const { root, beacon } = makeDiscoveryVisual(def);
    root.position.set(def.x, y, def.z);
    group.add(root);
    discoveryMeshes.set(def.id, { root, beacon, def });
  }

  // 2. Green Forest — Old Radio Station (Quest 02: Strange Signal)
  const radioGroup = new THREE.Group();
  const rx = STORY_LANDMARKS.oldRadio.x;
  const rz = STORY_LANDMARKS.oldRadio.z;
  const ry = Math.max(0.2, getTerrainHeight(rx, rz));
  radioGroup.position.set(rx, ry, rz);

  const stand = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 1.0, 0.9),
    new THREE.MeshStandardMaterial({ color: '#5c4936', roughness: 0.88 })
  );
  stand.position.y = 0.5;
  stand.castShadow = true;
  const radioBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.55, 0.52),
    new THREE.MeshStandardMaterial({ color: '#394854', roughness: 0.45, metalness: 0.55 })
  );
  radioBox.position.y = 1.28;
  radioBox.castShadow = true;
  const antenna = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.05, 3.6, 6),
    new THREE.MeshStandardMaterial({ color: '#bfc8cf', roughness: 0.35, metalness: 0.7 })
  );
  antenna.position.set(0.32, 3.1, -0.1);
  const radioLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 10, 10),
    new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#f59e0b', emissiveIntensity: 1.5 })
  );
  radioLed.position.set(0.32, 4.92, -0.1);
  radioGroup.add(stand, radioBox, antenna, radioLed);
  group.add(radioGroup);

  // 3. Hidden Cave & Ancient Carved Door (Quest 04)
  const caveGroup = new THREE.Group();
  const cx = STORY_LANDMARKS.hiddenCave.x;
  const cz = STORY_LANDMARKS.hiddenCave.z;
  const cy = Math.max(0.2, getTerrainHeight(cx, cz));
  caveGroup.position.set(cx, cy, cz);
  caveGroup.rotation.y = 0.55;

  const rockMat = new THREE.MeshStandardMaterial({ color: '#4d5753', roughness: 0.94, flatShading: true });
  const runeMat = new THREE.MeshStandardMaterial({ color: '#34e8c9', emissive: '#14b8a6', emissiveIntensity: 0.85 });

  // Cave rock mound shell
  const caveLeft = new THREE.Mesh(new THREE.DodecahedronGeometry(2.8, 0), rockMat);
  caveLeft.position.set(-3.1, 2.0, -0.8);
  caveLeft.scale.set(1, 1.35, 1.4);
  caveLeft.castShadow = true;
  const caveRight = caveLeft.clone();
  caveRight.position.x = 3.1;
  const caveTop = new THREE.Mesh(new THREE.DodecahedronGeometry(3.3, 0), rockMat);
  caveTop.position.set(0, 4.6, -1.2);
  caveTop.scale.set(1.5, 0.72, 1.2);
  caveTop.castShadow = true;
  const caveBack = new THREE.Mesh(new THREE.BoxGeometry(6.8, 5.2, 1.2), rockMat);
  caveBack.position.set(0, 2.4, -3.9);

  // Glowing rune pillars framing entrance
  const pL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 3.8, 0.65), rockMat);
  pL.position.set(-2.1, 1.9, 0.7);
  const pR = pL.clone();
  pR.position.x = 2.1;
  const runeStripL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.4, 0.14), runeMat);
  runeStripL.position.set(-2.1, 2.0, 1.05);
  const runeStripR = runeStripL.clone();
  runeStripR.position.x = 2.1;

  // Sliding Ancient Stone Door
  const ancientDoor = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 3.7, 0.45),
    new THREE.MeshStandardMaterial({ color: '#6b7068', roughness: 0.9, flatShading: true })
  );
  ancientDoor.position.set(0, 1.85, 0.55);
  ancientDoor.castShadow = true;

  // Glowing Ancient Core inside the cave
  const caveCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.75, 0),
    new THREE.MeshStandardMaterial({ color: '#46e2f5', emissive: '#06b6d4', emissiveIntensity: 1.4, roughness: 0.18 })
  );
  caveCore.position.set(0, 1.9, -1.8);
  const coreLight = new THREE.PointLight('#22d3ee', 5, 11);
  coreLight.position.set(0, 2.1, -1.5);

  caveGroup.add(caveLeft, caveRight, caveTop, caveBack, pL, pR, runeStripL, runeStripR, ancientDoor, caveCore, coreLight);
  group.add(caveGroup);

  // 4. Lost Base Interactive Stations (Power Relay, Server Terminal, Room Lights)
  const powerLights: THREE.PointLight[] = [];

  // Exterior Power Relay Box
  const relayGroup = new THREE.Group();
  const px = STORY_LANDMARKS.basePowerRelay.x;
  const pz = STORY_LANDMARKS.basePowerRelay.z;
  relayGroup.position.set(px, getTerrainHeight(px, pz), pz);
  const relayBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 1.7, 0.72),
    new THREE.MeshStandardMaterial({ color: '#4a5661', roughness: 0.48, metalness: 0.6 })
  );
  relayBody.position.y = 0.85;
  relayBody.castShadow = true;
  const powerLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.25, 0.08),
    new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#dc2626', emissiveIntensity: 1.4 })
  );
  powerLed.position.set(0, 1.38, 0.38);
  relayGroup.add(relayBody, powerLed);
  group.add(relayGroup);

  // Main Interactive Story Terminal Console inside Lost Base
  const termGroup = new THREE.Group();
  const tx = STORY_LANDMARKS.baseMainTerminal.x;
  const tz = STORY_LANDMARKS.baseMainTerminal.z;
  termGroup.position.set(tx, getTerrainHeight(tx, tz), tz);
  const termDesk = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 1.05, 0.9),
    new THREE.MeshStandardMaterial({ color: '#2f3d48', roughness: 0.45, metalness: 0.65 })
  );
  termDesk.position.y = 0.52;
  const terminalScreen = new THREE.Mesh(
    new THREE.BoxGeometry(1.25, 0.75, 0.12),
    new THREE.MeshStandardMaterial({ color: '#1e293b', emissive: '#ef4444', emissiveIntensity: 0.35 })
  );
  terminalScreen.position.set(0, 1.42, -0.05);
  termGroup.add(termDesk, terminalScreen);
  group.add(termGroup);

  // Lost Base interior room atmosphere lights (Lab, Server, Secret Chamber)
  const lightPositions: [number, number, string][] = [
    [45.5, -45.5, '#38bdf8'],
    [49.8, -42.5, '#34d399'],
    [51.0, -47.2, '#f4b942'],
  ];
  for (const [lx, lz, col] of lightPositions) {
    const pt = new THREE.PointLight(col, 0.8, 12);
    pt.position.set(lx, getTerrainHeight(lx, lz) + 3.2, lz);
    powerLights.push(pt);
    group.add(pt);
  }

  // Secret Server Rack prop inside Lost Base
  const rack = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 2.8, 0.75),
    new THREE.MeshStandardMaterial({ color: '#283440', roughness: 0.4, metalness: 0.7 })
  );
  rack.position.set(51.8, getTerrainHeight(51.8, -42.8) + 1.4, -42.8);
  group.add(rack);

  const update = (
    elapsed: number,
    dt: number,
    state: {
      foundIds: Set<string>;
      radioActivated: boolean;
      caveDoorOpen: boolean;
      basePowerOn: boolean;
      terminalActivated: boolean;
    }
  ) => {
    // Update discovery beacons & bobbing artifacts
    discoveryMeshes.forEach(({ root, beacon, def }) => {
      const found = state.foundIds.has(def.id);
      const bMat = beacon.material as THREE.MeshBasicMaterial;
      bMat.color.set(found ? '#34d399' : '#f4b942');
      bMat.opacity = found ? 0.25 : 0.58 + Math.sin(elapsed * 3.0) * 0.22;
      const bob = root.getObjectByName('bob');
      if (bob) {
        bob.rotation.y += dt * 1.1;
        bob.position.y = (def.meshKind === 'symbol' ? 1.15 : 0.92) + Math.sin(elapsed * 2.2 + def.x) * 0.09;
      }
    });

    // Old radio LED pulses amber until activated (solid bright emerald)
    const rMat = radioLed.material as THREE.MeshStandardMaterial;
    if (state.radioActivated) {
      rMat.color.set('#34d399');
      rMat.emissive.set('#10b981');
      rMat.emissiveIntensity = 1.6;
    } else {
      rMat.color.set('#f59e0b');
      rMat.emissive.set('#f59e0b');
      rMat.emissiveIntensity = 0.7 + Math.sin(elapsed * 5.0) * 0.7;
    }

    // Smoothly slide Hidden Cave Ancient Door open
    const targetDoorY = state.caveDoorOpen ? 5.15 : 1.85;
    ancientDoor.position.y = THREE.MathUtils.damp(ancientDoor.position.y, targetDoorY, 2.2, dt);

    // Rotate glowing cave core crystal
    caveCore.rotation.y += dt * (state.caveDoorOpen ? 1.6 : 0.6);
    caveCore.position.y = 1.9 + Math.sin(elapsed * 2.0) * 0.16;

    // Power Relay LED
    const pMat = powerLed.material as THREE.MeshStandardMaterial;
    pMat.color.set(state.basePowerOn ? '#34d399' : '#ef4444');
    pMat.emissive.set(state.basePowerOn ? '#10b981' : '#dc2626');
    pMat.emissiveIntensity = state.basePowerOn ? 1.5 : 0.6 + Math.sin(elapsed * 3.5) * 0.4;

    // Terminal screen color reflects offline / powered / restored
    const tMat = terminalScreen.material as THREE.MeshStandardMaterial;
    if (state.terminalActivated) {
      tMat.color.set('#34e8c9');
      tMat.emissive.set('#06b6d4');
      tMat.emissiveIntensity = 1.5;
    } else if (state.basePowerOn) {
      tMat.color.set('#facc15');
      tMat.emissive.set('#eab308');
      tMat.emissiveIntensity = 0.8 + Math.sin(elapsed * 4.0) * 0.3;
    } else {
      tMat.color.set('#1e293b');
      tMat.emissive.set('#ef4444');
      tMat.emissiveIntensity = 0.3;
    }

    // Lost Base interior room lights
    for (let i = 0; i < powerLights.length; i++) {
      const target = state.terminalActivated ? 12 : state.basePowerOn ? 8 : 0.8;
      powerLights[i].intensity = THREE.MathUtils.damp(powerLights[i].intensity, target, 3, dt);
    }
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

  return {
    group,
    discoveryMeshes,
    ancientDoor,
    caveCore,
    radioLed,
    powerLed,
    terminalScreen,
    powerLights,
    update,
    dispose,
  };
}
