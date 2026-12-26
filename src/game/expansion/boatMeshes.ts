import * as THREE from 'three';
import type { BoatCustomization, BoatTypeId } from './expansionTypes';

export interface BoatMeshHandle {
  group: THREE.Group;
  dispose: () => void;
}

export function createBoatMesh(type: BoatTypeId, custom: BoatCustomization): BoatMeshHandle {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const hullMat = new THREE.MeshStandardMaterial({
    color: custom.hullColor || '#a16236',
    roughness: type === 'motor_boat' ? 0.3 : 0.78,
    metalness: type === 'motor_boat' ? 0.25 : 0.05,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#3f2a1a',
    roughness: 0.72,
    metalness: 0.08,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: '#d8e2eb',
    roughness: 0.22,
    metalness: 0.85,
  });
  const sailMat = new THREE.MeshStandardMaterial({
    color: custom.sailColor || '#f8fafc',
    roughness: 0.9,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const flagMat = new THREE.MeshStandardMaterial({
    color: custom.flagColor || '#f4b942',
    roughness: 0.82,
    side: THREE.DoubleSide,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#7dd3fc',
    roughness: 0.1,
    metalness: 0.1,
    transparent: true,
    opacity: 0.55,
    clearcoat: 1.0,
  });
  disposables.push(hullMat, trimMat, metalMat, sailMat, flagMat, glassMat);

  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  // Sculpted bow hull helper
  const makeHull = (w: number, h: number, len: number) => {
    const body = addBox(w, h, len * 0.72, 0, h * 0.4, 0, hullMat);
    const bow = new THREE.Mesh(track(new THREE.ConeGeometry(w * 0.72, len * 0.48, 4)), hullMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.scale.set(1, 1, h / (w * 0.72) * 0.82);
    bow.position.set(0, h * 0.4, len * 0.54);
    bow.castShadow = true;
    group.add(bow);
    // Floor deck inset
    addBox(w * 0.84, 0.12, len * 0.64, 0, h * 0.68, -0.05, trimMat);
    return body;
  };

  if (type === 'small_wooden_boat') {
    makeHull(1.75, 0.65, 3.8);
    // Gunwale rails
    addBox(0.14, 0.18, 2.7, -0.82, 0.74, 0, trimMat);
    addBox(0.14, 0.18, 2.7, 0.82, 0.74, 0, trimMat);
    // Two bench seats
    addBox(1.52, 0.1, 0.42, 0, 0.58, 0.55, trimMat);
    addBox(1.52, 0.1, 0.42, 0, 0.58, -0.65, trimMat);
    // Oars resting along sides
    const oarGeo = track(new THREE.CylinderGeometry(0.035, 0.035, 2.4, 6));
    [-1, 1].forEach((side) => {
      const oar = new THREE.Mesh(oarGeo, trimMat);
      oar.rotation.x = Math.PI / 2;
      oar.rotation.z = side * 0.15;
      oar.position.set(side * 0.96, 0.72, -0.15);
      group.add(oar);
    });
  } else if (type === 'sailing_boat') {
    makeHull(2.2, 0.85, 5.2);
    addBox(1.85, 0.16, 0.14, 0, 0.96, -1.85, trimMat);
    addBox(0.16, 0.16, 3.7, -1.03, 0.95, 0, trimMat);
    addBox(0.16, 0.16, 3.7, 1.03, 0.95, 0, trimMat);
    // Mast & boom
    const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09, 0.12, 4.8, 10)), trimMat);
    mast.position.set(0, 3.0, 0.35);
    mast.castShadow = true;
    group.add(mast);
    const boom = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 8)), trimMat);
    boom.rotation.x = Math.PI / 2;
    boom.position.set(0, 1.5, -0.85);
    group.add(boom);
    // Main sail
    const sailGeo = track(new THREE.PlaneGeometry(2.5, 3.4, 4, 6));
    const pos = sailGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const v = (pos.getY(i) + 1.7) / 3.4;
      pos.setZ(i, Math.sin(v * Math.PI) * 0.42);
    }
    sailGeo.computeVertexNormals();
    const sail = new THREE.Mesh(sailGeo, sailMat);
    sail.rotation.y = Math.PI / 2;
    sail.position.set(0.05, 3.25, -0.65);
    sail.castShadow = true;
    group.add(sail);
    // Small stern cabin
    addBox(1.5, 0.72, 1.15, 0, 1.05, -1.3, hullMat);
  } else if (type === 'motor_boat') {
    makeHull(2.4, 0.88, 5.4);
    // Side stripe accent
    addBox(2.46, 0.14, 3.6, 0, 0.56, 0, flagMat);
    // Helm cabin & windshield
    addBox(1.72, 0.75, 1.65, 0, 1.08, 0.35, metalMat);
    const windshield = new THREE.Mesh(track(new THREE.BoxGeometry(1.66, 0.58, 0.1)), glassMat);
    windshield.position.set(0, 1.48, 1.15);
    windshield.rotation.x = -0.35;
    group.add(windshield);
    // Radar arch
    addBox(0.12, 1.05, 0.12, -0.85, 1.65, -0.45, metalMat);
    addBox(0.12, 1.05, 0.12, 0.85, 1.65, -0.45, metalMat);
    addBox(1.85, 0.12, 0.18, 0, 2.15, -0.45, metalMat);
    // Twin outboard motors
    [-0.55, 0.55].forEach((mx) => {
      addBox(0.36, 0.72, 0.42, mx, 0.55, -2.05, trimMat);
      addBox(0.28, 0.25, 0.25, mx, 0.92, -2.05, metalMat);
    });
  } else {
    // Explorer Boat (wide multi-deck research vessel)
    makeHull(3.2, 1.15, 7.2);
    // Wheelhouse deck
    addBox(2.45, 1.35, 2.8, 0, 1.55, 0.65, metalMat);
    addBox(2.65, 0.16, 3.05, 0, 2.28, 0.65, hullMat);
    // Panoramic bridge glass
    addBox(2.5, 0.52, 0.12, 0, 1.72, 2.02, glassMat);
    // Roof radar dish
    const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.1, 1.4, 8)), metalMat);
    mast.position.set(0, 3.0, 0.65);
    group.add(mast);
    const dish = new THREE.Mesh(track(new THREE.CylinderGeometry(0.65, 0.2, 0.22, 12)), flagMat);
    dish.position.set(0, 3.55, 0.65);
    dish.rotation.x = 0.55;
    group.add(dish);
    // Cargo crates on aft deck
    addBox(0.85, 0.65, 0.85, -0.75, 1.22, -1.55, new THREE.MeshStandardMaterial({ color: '#b47a42', roughness: 0.82 }));
    addBox(0.85, 0.65, 0.85, 0.75, 1.22, -1.55, new THREE.MeshStandardMaterial({ color: '#2b7a78', roughness: 0.75 }));
    // Twin stern exhausts
    [-0.95, 0.95].forEach((ex) => {
      addBox(0.32, 0.85, 0.35, ex, 0.85, -2.7, metalMat);
    });
  }

  // Flag pole & custom flag on all boats
  const flagPole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.035, 1.65, 6)), metalMat);
  const fz = type === 'sailing_boat' ? 0.35 : -1.85;
  const fy = type === 'sailing_boat' ? 5.2 : type === 'explorer_boat' ? 3.2 : 1.75;
  flagPole.position.set(0, fy, fz);
  group.add(flagPole);

  const flag = new THREE.Mesh(track(new THREE.PlaneGeometry(0.85, 0.45)), flagMat);
  flag.position.set(0.45, fy + 0.52, fz);
  group.add(flag);

  // Bow lantern customization
  if (custom.decor === 'lantern' || custom.decor === 'compass') {
    const lanternMat = new THREE.MeshStandardMaterial({
      color: '#fde047',
      emissive: '#f59e0b',
      emissiveIntensity: 1.1,
      roughness: 0.3,
    });
    disposables.push(lanternMat);
    const lantern = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.18, 0)), lanternMat);
    lantern.position.set(0, 1.15, type === 'explorer_boat' ? 3.1 : 1.8);
    group.add(lantern);
  }

  const dispose = () => {
    for (const d of disposables) d.dispose();
  };

  return { group, dispose };
}
