import type { BuildingCustomization, BuildingType } from '../types';
import * as THREE from 'three';

function makeMaterials(customization?: BuildingCustomization) {
  const wallCol = customization?.wallColor || '#9c683c';
  const roofCol = customization?.roofColor || '#5e9643';
  const wallStyle = customization?.wallStyle || 'wood';
  const roofStyle = customization?.roofStyle || 'leaf';

  const wallMat = new THREE.MeshStandardMaterial({
    color: wallStyle === 'stone' && !customization?.wallColor ? '#838b91' : wallCol,
    roughness: wallStyle === 'stone' ? 0.94 : wallStyle === 'plank' ? 0.78 : 0.85,
    flatShading: wallStyle === 'stone',
  });
  wallMat.userData.role = 'wall';

  const woodDarkMat = new THREE.MeshStandardMaterial({
    color: '#5f3f26',
    roughness: 0.9,
  });

  const woodTrimMat = new THREE.MeshStandardMaterial({
    color: '#b8824e',
    roughness: 0.8,
  });

  const resolvedRoofColor =
    customization?.roofColor ||
    (roofStyle === 'terracotta' ? '#b85b3f' : roofStyle === 'wood' ? '#7c4c2f' : roofCol);

  const roofMat = new THREE.MeshStandardMaterial({
    color: resolvedRoofColor,
    roughness: roofStyle === 'leaf' ? 0.86 : 0.74,
    flatShading: roofStyle === 'leaf' || roofStyle === 'terracotta',
  });
  roofMat.userData.role = 'roof';

  const stoneMat = new THREE.MeshStandardMaterial({
    color: '#838b91',
    roughness: 0.92,
    flatShading: true,
  });

  const metalMat = new THREE.MeshStandardMaterial({
    color: '#525d66',
    roughness: 0.42,
    metalness: 0.68,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#9ee6f5',
    roughness: 0.14,
    metalness: 0.05,
    transparent: true,
    opacity: 0.48,
  });

  const clothMat = new THREE.MeshStandardMaterial({
    color: '#e07a3b',
    roughness: 0.9,
  });

  const sheetMat = new THREE.MeshStandardMaterial({
    color: '#efe2c6',
    roughness: 0.95,
  });

  return { wallMat, woodDarkMat, woodTrimMat, roofMat, stoneMat, metalMat, glassMat, clothMat, sheetMat };
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  castShadow = true,
  receiveShadow = true
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  return m;
}

function addBedProp(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  mats: ReturnType<typeof makeMaterials>
) {
  addBox(parent, 1.25, 0.22, 2.05, mats.woodDarkMat, x, y + 0.18, z);
  addBox(parent, 1.12, 0.22, 1.9, mats.sheetMat, x, y + 0.36, z);
  addBox(parent, 0.88, 0.16, 0.42, mats.clothMat, x, y + 0.5, z - 0.68);
  addBox(parent, 1.14, 0.08, 0.95, mats.clothMat, x, y + 0.48, z + 0.35);
}

export function buildBuildingMesh3D(
  type: BuildingType,
  isPreview = false,
  customization?: BuildingCustomization
): THREE.Group {
  const g = new THREE.Group();
  const mats = makeMaterials(customization);
  const { wallMat, woodDarkMat, woodTrimMat, roofMat, stoneMat, metalMat, glassMat, clothMat } = mats;

  switch (type) {
    // --- 1. HOMES ---
    case 'shelter': {
      addBox(g, 3.6, 0.2, 3.6, woodDarkMat, 0, 0.1, 0, false, true);
      const postGeo = new THREE.CylinderGeometry(0.11, 0.13, 2.2, 6);
      [[-1.55, -1.55], [1.55, -1.55], [-1.55, 1.55], [1.55, 1.55]].forEach(([px, pz]) => {
        const p = new THREE.Mesh(postGeo, woodDarkMat);
        p.position.set(px, 1.2, pz);
        p.castShadow = true;
        g.add(p);
      });
      addBox(g, 3.3, 2.0, 0.16, wallMat, 0, 1.15, -1.55);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(3.05, 1.55, 4), roofMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 2.85;
      roof.castShadow = true;
      g.add(roof);
      addBedProp(g, -0.7, 0.2, -0.2, mats);
      break;
    }

    case 'small_hut': {
      addBox(g, 4.4, 0.26, 4.4, woodDarkMat, 0, 0.13, 0, false, true);
      // Walls with open front doorway
      addBox(g, 4.2, 2.3, 0.22, wallMat, 0, 1.38, -2.0); // back
      addBox(g, 0.22, 2.3, 4.0, wallMat, -2.0, 1.38, 0); // left
      addBox(g, 0.22, 2.3, 4.0, wallMat, 2.0, 1.38, 0); // right
      addBox(g, 1.35, 2.3, 0.22, wallMat, -1.42, 1.38, 2.0); // front L
      addBox(g, 1.35, 2.3, 0.22, wallMat, 1.42, 1.38, 2.0); // front R
      addBox(g, 1.55, 0.45, 0.22, wallMat, 0, 2.3, 2.0); // lintel
      // Window glass on right wall
      addBox(g, 0.28, 0.72, 0.95, glassMat, 2.0, 1.48, 0, false, false);
      // Pitched leaf/tile roof
      const roof = new THREE.Mesh(new THREE.ConeGeometry(3.7, 1.75, 4), roofMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 3.35;
      roof.castShadow = true;
      g.add(roof);
      // Corner beams
      [[-2.05, -2.05], [2.05, -2.05], [-2.05, 2.05], [2.05, 2.05]].forEach(([px, pz]) => {
        addBox(g, 0.22, 2.4, 0.22, woodDarkMat, px, 1.4, pz);
      });
      addBedProp(g, -0.95, 0.26, -0.55, mats);
      break;
    }

    case 'medium_house': {
      // Stone plinth + wooden deck + front porch
      addBox(g, 6.0, 0.36, 5.4, stoneMat, 0, 0.18, 0, false, true);
      addBox(g, 5.6, 0.16, 4.4, woodTrimMat, 0, 0.42, -0.35, false, true);
      addBox(g, 5.6, 0.16, 1.6, woodTrimMat, 0, 0.42, 2.1, false, true);
      // Porch columns
      [[-2.5, 2.65], [-0.95, 2.65], [0.95, 2.65], [2.5, 2.65]].forEach(([px, pz]) => {
        addBox(g, 0.18, 2.4, 0.18, woodDarkMat, px, 1.6, pz);
      });
      // Main cabin walls
      addBox(g, 5.4, 2.55, 0.24, wallMat, 0, 1.75, -2.2);
      addBox(g, 0.24, 2.55, 3.6, wallMat, -2.6, 1.75, -0.45);
      addBox(g, 0.24, 2.55, 3.6, wallMat, 2.6, 1.75, -0.45);
      addBox(g, 1.9, 2.55, 0.24, wallMat, -1.75, 1.75, 1.32);
      addBox(g, 1.9, 2.55, 0.24, wallMat, 1.75, 1.75, 1.32);
      addBox(g, 1.7, 0.52, 0.24, wallMat, 0, 2.75, 1.32);
      // Windows
      addBox(g, 1.0, 0.85, 0.3, glassMat, -1.75, 1.85, 1.32, false, false);
      addBox(g, 1.0, 0.85, 0.3, glassMat, 1.75, 1.85, 1.32, false, false);
      addBox(g, 0.3, 0.85, 1.2, glassMat, -2.6, 1.85, -0.4, false, false);
      addBox(g, 0.3, 0.85, 1.2, glassMat, 2.6, 1.85, -0.4, false, false);
      // Gabled pitched roof (two slopes)
      const slopeL = addBox(g, 3.65, 0.24, 6.0, roofMat, -1.52, 3.72, 0.15);
      slopeL.rotation.z = 0.44;
      const slopeR = addBox(g, 3.65, 0.24, 6.0, roofMat, 1.52, 3.72, 0.15);
      slopeR.rotation.z = -0.44;
      addBox(g, 0.36, 0.34, 6.1, woodDarkMat, 0, 4.46, 0.15);
      // Interior bed & small lamp accent
      addBedProp(g, -1.35, 0.5, -0.9, mats);
      addBox(g, 1.1, 0.72, 0.72, woodTrimMat, 1.45, 0.86, -1.2);
      break;
    }

    case 'large_house': {
      // Wide stone foundation + wrap-around veranda
      addBox(g, 7.8, 0.42, 6.8, stoneMat, 0, 0.21, 0, false, true);
      addBox(g, 7.5, 0.18, 6.4, woodTrimMat, 0, 0.5, 0, false, true);
      // Veranda pillars
      [-3.45, -1.2, 1.2, 3.45].forEach((px) => {
        addBox(g, 0.22, 2.8, 0.22, woodDarkMat, px, 1.9, 3.0);
      });
      // Main villa walls
      addBox(g, 6.8, 2.95, 0.28, wallMat, 0, 2.02, -2.55);
      addBox(g, 0.28, 2.95, 4.2, wallMat, -3.28, 2.02, -0.5);
      addBox(g, 0.28, 2.95, 4.2, wallMat, 3.28, 2.02, -0.5);
      addBox(g, 2.2, 2.95, 0.28, wallMat, -2.25, 2.02, 1.55);
      addBox(g, 2.2, 2.95, 0.28, wallMat, 2.25, 2.02, 1.55);
      addBox(g, 2.35, 0.65, 0.28, wallMat, 0, 3.16, 1.55);
      // Windows
      addBox(g, 1.3, 1.05, 0.34, glassMat, -2.25, 2.1, 1.55, false, false);
      addBox(g, 1.3, 1.05, 0.34, glassMat, 2.25, 2.1, 1.55, false, false);
      addBox(g, 0.34, 1.05, 1.5, glassMat, -3.28, 2.1, -0.5, false, false);
      addBox(g, 0.34, 1.05, 1.5, glassMat, 3.28, 2.1, -0.5, false, false);
      // Grand double-tiered tropical roof
      const sL = addBox(g, 4.6, 0.28, 7.2, roofMat, -1.95, 4.2, 0.15);
      sL.rotation.z = 0.4;
      const sR = addBox(g, 4.6, 0.28, 7.2, roofMat, 1.95, 4.2, 0.15);
      sR.rotation.z = -0.4;
      addBox(g, 0.44, 0.38, 7.3, woodDarkMat, 0, 5.05, 0.15);
      // Veranda railing
      addBox(g, 2.1, 0.1, 0.12, woodDarkMat, -2.35, 1.15, 3.0);
      addBox(g, 2.1, 0.1, 0.12, woodDarkMat, 2.35, 1.15, 3.0);
      // Interior furnishings
      addBedProp(g, -2.0, 0.59, -1.1, mats);
      addBox(g, 1.6, 0.78, 0.9, woodTrimMat, 1.75, 0.98, -1.0);
      break;
    }

    // --- 2. FLOORS ---
    case 'floor': {
      addBox(g, 3.2, 0.24, 3.2, wallMat, 0, 0.12, 0, true, true);
      for (let i = -1; i <= 1; i++) {
        addBox(g, 3.18, 0.04, 0.06, woodDarkMat, 0, 0.24, i * 0.92, false, true);
      }
      break;
    }

    case 'stone_floor': {
      addBox(g, 3.2, 0.28, 3.2, stoneMat, 0, 0.14, 0, true, true);
      addBox(g, 1.48, 0.04, 1.48, wallMat, -0.78, 0.29, -0.78, false, true);
      addBox(g, 1.48, 0.04, 1.48, stoneMat, 0.78, 0.29, 0.78, false, true);
      break;
    }

    case 'elevated_platform': {
      const deckH = 1.4;
      addBox(g, 3.6, 0.24, 3.6, wallMat, 0, deckH - 0.12, 0, true, true);
      [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]].forEach(([px, pz]) => {
        addBox(g, 0.26, deckH, 0.26, woodDarkMat, px, deckH / 2 - 0.05, pz);
      });
      // Cross braces for authentic cartoon stilt construction
      const brace = addBox(g, 3.1, 0.14, 0.12, woodDarkMat, 0, 0.65, -1.5);
      brace.rotation.z = 0.25;
      const brace2 = addBox(g, 3.1, 0.14, 0.12, woodDarkMat, 0, 0.65, 1.5);
      brace2.rotation.z = -0.25;
      // Front step ladder
      for (let i = 0; i < 3; i++) {
        addBox(g, 1.2, 0.1, 0.36, woodTrimMat, 0, 0.32 + i * 0.36, 1.9 + (2 - i) * 0.22);
      }
      break;
    }

    // --- 3. WALLS ---
    case 'wall': {
      addBox(g, 3.2, 2.5, 0.28, wallMat, 0, 1.25, 0);
      addBox(g, 0.16, 2.54, 0.34, woodDarkMat, -1.52, 1.25, 0);
      addBox(g, 0.16, 2.54, 0.34, woodDarkMat, 1.52, 1.25, 0);
      addBox(g, 3.2, 0.14, 0.34, woodDarkMat, 0, 2.45, 0);
      break;
    }

    case 'window': {
      addBox(g, 3.2, 0.9, 0.28, wallMat, 0, 0.45, 0);
      addBox(g, 3.2, 0.62, 0.28, wallMat, 0, 2.19, 0);
      addBox(g, 0.85, 1.0, 0.28, wallMat, -1.17, 1.4, 0);
      addBox(g, 0.85, 1.0, 0.28, wallMat, 1.17, 1.4, 0);
      addBox(g, 1.52, 1.0, 0.08, glassMat, 0, 1.4, 0, false, false);
      addBox(g, 1.58, 0.08, 0.34, woodDarkMat, 0, 0.92, 0);
      addBox(g, 1.58, 0.08, 0.34, woodDarkMat, 0, 1.88, 0);
      break;
    }

    case 'stone_wall': {
      const m = new THREE.MeshStandardMaterial({
        color: customization?.wallColor || '#838b91',
        roughness: 0.94,
        flatShading: true,
      });
      m.userData.role = 'wall';
      addBox(g, 3.2, 2.5, 0.38, m, 0, 1.25, 0);
      addBox(g, 3.26, 0.2, 0.44, stoneMat, 0, 0.1, 0);
      addBox(g, 3.26, 0.18, 0.44, stoneMat, 0, 2.45, 0);
      break;
    }

    // --- 4. ROOFS ---
    case 'roof': {
      const r = new THREE.Mesh(new THREE.ConeGeometry(2.65, 1.15, 4), roofMat);
      r.rotation.y = Math.PI / 4;
      r.position.y = 0.58;
      r.castShadow = true;
      g.add(r);
      break;
    }

    case 'wooden_roof': {
      addBox(g, 3.55, 0.26, 3.55, roofMat, 0, 0.13, 0);
      addBox(g, 3.62, 0.12, 0.12, woodDarkMat, 0, 0.26, -1.72);
      addBox(g, 3.62, 0.12, 0.12, woodDarkMat, 0, 0.26, 1.72);
      break;
    }

    case 'sloped_roof': {
      const slope = addBox(g, 3.6, 0.24, 3.9, roofMat, 0, 0.72, 0);
      slope.rotation.x = 0.36;
      addBox(g, 0.22, 1.1, 0.22, woodDarkMat, -1.65, 0.55, -1.55);
      addBox(g, 0.22, 1.1, 0.22, woodDarkMat, 1.65, 0.55, -1.55);
      break;
    }

    // --- 5. DOORS ---
    case 'door': {
      // Frame
      addBox(g, 0.95, 2.5, 0.28, wallMat, -1.12, 1.25, 0);
      addBox(g, 0.95, 2.5, 0.28, wallMat, 1.12, 1.25, 0);
      addBox(g, 1.35, 0.45, 0.28, wallMat, 0, 2.28, 0);
      // Hinged door pivot on left edge
      const pivot = new THREE.Group();
      pivot.name = 'door_pivot';
      pivot.position.set(-0.62, 0, 0);
      addBox(pivot, 1.22, 2.02, 0.14, woodDarkMat, 0.61, 1.02, 0);
      addBox(pivot, 0.96, 0.12, 0.18, woodTrimMat, 0.61, 1.55, 0);
      addBox(pivot, 0.96, 0.12, 0.18, woodTrimMat, 0.61, 0.52, 0);
      const handle = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), metalMat);
      handle.position.set(1.04, 1.0, 0.12);
      pivot.add(handle);
      g.add(pivot);
      break;
    }

    case 'double_door': {
      addBox(g, 0.72, 2.6, 0.3, wallMat, -1.44, 1.3, 0);
      addBox(g, 0.72, 2.6, 0.3, wallMat, 1.44, 1.3, 0);
      addBox(g, 2.18, 0.5, 0.3, wallMat, 0, 2.35, 0);

      const pivotL = new THREE.Group();
      pivotL.name = 'door_pivot_l';
      pivotL.position.set(-1.08, 0, 0);
      addBox(pivotL, 1.04, 2.08, 0.14, woodDarkMat, 0.52, 1.04, 0);
      const hL = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), metalMat);
      hL.position.set(0.88, 1.0, 0.11);
      pivotL.add(hL);

      const pivotR = new THREE.Group();
      pivotR.name = 'door_pivot_r';
      pivotR.position.set(1.08, 0, 0);
      addBox(pivotR, 1.04, 2.08, 0.14, woodDarkMat, -0.52, 1.04, 0);
      const hR = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), metalMat);
      hR.position.set(-0.88, 1.0, 0.11);
      pivotR.add(hR);

      g.add(pivotL, pivotR);
      break;
    }

    // --- 6. FURNITURE ---
    case 'table': {
      addBox(g, 1.85, 0.14, 1.12, wallMat, 0, 0.84, 0);
      [[-0.75, -0.42], [0.75, -0.42], [-0.75, 0.42], [0.75, 0.42]].forEach(([px, pz]) => {
        addBox(g, 0.12, 0.82, 0.12, woodDarkMat, px, 0.41, pz);
      });
      break;
    }

    case 'chair': {
      addBox(g, 0.72, 0.1, 0.72, wallMat, 0, 0.48, 0);
      addBox(g, 0.72, 0.65, 0.1, woodDarkMat, 0, 0.82, -0.32);
      [[-0.28, -0.28], [0.28, -0.28], [-0.28, 0.28], [0.28, 0.28]].forEach(([px, pz]) => {
        addBox(g, 0.1, 0.48, 0.1, woodDarkMat, px, 0.24, pz);
      });
      break;
    }

    case 'bed': {
      addBedProp(g, 0, 0, 0, mats);
      addBox(g, 1.32, 0.9, 0.12, woodDarkMat, 0, 0.48, -1.04); // headboard
      break;
    }

    case 'shelf': {
      addBox(g, 0.14, 2.0, 0.52, woodDarkMat, -0.84, 1.0, 0);
      addBox(g, 0.14, 2.0, 0.52, woodDarkMat, 0.84, 1.0, 0);
      addBox(g, 1.76, 2.0, 0.08, woodDarkMat, 0, 1.0, -0.22);
      [0.32, 0.9, 1.48, 1.98].forEach((sy) => {
        addBox(g, 1.76, 0.08, 0.5, wallMat, 0, sy, 0);
      });
      // Decorative jars/books on shelves
      addBox(g, 0.24, 0.3, 0.24, clothMat, -0.45, 1.1, 0.02);
      addBox(g, 0.2, 0.26, 0.2, new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.4 }), 0.38, 1.66, 0.02);
      addBox(g, 0.28, 0.22, 0.28, stoneMat, 0.12, 0.48, 0.02);
      break;
    }

    // --- 7. STORAGE ---
    case 'storage': {
      addBox(g, 1.35, 0.72, 0.92, wallMat, 0, 0.36, 0);
      addBox(g, 1.4, 0.16, 0.96, woodDarkMat, 0, 0.78, 0);
      addBox(g, 0.18, 0.22, 0.08, metalMat, 0, 0.66, 0.49);
      break;
    }

    case 'large_chest': {
      addBox(g, 1.96, 0.92, 1.16, wallMat, 0, 0.46, 0);
      addBox(g, 2.02, 0.22, 1.22, woodDarkMat, 0, 0.98, 0);
      // Metal bands & clasp
      [-0.75, 0, 0.75].forEach((bx) => {
        addBox(g, 0.12, 1.12, 1.26, metalMat, bx, 0.55, 0);
      });
      addBox(g, 0.24, 0.28, 0.1, new THREE.MeshStandardMaterial({ color: '#f4b942', metalness: 0.75, roughness: 0.3 }), 0, 0.78, 0.64);
      break;
    }

    // --- 8. DECORATIONS ---
    case 'flower_pot': {
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.22, 0.46, 8),
        new THREE.MeshStandardMaterial({ color: '#b85b3f', roughness: 0.88 })
      );
      pot.position.y = 0.23;
      pot.castShadow = true;
      g.add(pot);
      const soil = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 0.06, 8),
        new THREE.MeshStandardMaterial({ color: '#4a3220', roughness: 0.96 })
      );
      soil.position.y = 0.44;
      g.add(soil);
      const leafMat = new THREE.MeshStandardMaterial({ color: '#4ea854', roughness: 0.78 });
      const flowerColors = ['#f278a8', '#facc15', '#fb7185'];
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.34, 5), leafMat);
        stem.position.set(Math.cos(a) * 0.12, 0.6, Math.sin(a) * 0.12);
        const bloom = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.11, 0),
          new THREE.MeshStandardMaterial({ color: flowerColors[i], roughness: 0.55 })
        );
        bloom.position.set(Math.cos(a) * 0.12, 0.78, Math.sin(a) * 0.12);
        g.add(stem, bloom);
      }
      break;
    }

    case 'lamp': {
      addBox(g, 0.46, 0.16, 0.46, stoneMat, 0, 0.08, 0);
      addBox(g, 0.14, 2.0, 0.14, woodDarkMat, 0, 1.1, 0);
      addBox(g, 0.42, 0.08, 0.42, metalMat, 0, 2.05, 0);
      const bulb = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.34, 0.28),
        new THREE.MeshBasicMaterial({ color: '#fef08a' })
      );
      bulb.position.y = 2.24;
      bulb.name = 'lamp_bulb';
      g.add(bulb);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.22, 4), metalMat);
      cap.rotation.y = Math.PI / 4;
      cap.position.y = 2.52;
      g.add(cap);
      if (!isPreview) {
        const light = new THREE.PointLight('#ffd87a', 6, 15, 1.5);
        light.position.y = 2.25;
        light.name = 'lamp_light';
        g.add(light);
      }
      break;
    }

    case 'flag': {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.1, 7), woodDarkMat);
      pole.position.y = 1.55;
      pole.castShadow = true;
      g.add(pole);
      addBox(g, 0.48, 0.18, 0.48, stoneMat, 0, 0.09, 0);
      const banner = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.66, 0.06),
        new THREE.MeshStandardMaterial({ color: customization?.wallColor || '#e07a3b', roughness: 0.72 })
      );
      banner.position.set(0.58, 2.68, 0);
      banner.name = 'flag_cloth';
      g.add(banner);
      break;
    }

    case 'garden_bush': {
      const bushMat = new THREE.MeshStandardMaterial({ color: '#45a049', roughness: 0.85, flatShading: true });
      const b1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.58, 0), bushMat);
      b1.position.set(0, 0.42, 0);
      b1.castShadow = true;
      const b2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.4, 0), bushMat);
      b2.position.set(0.45, 0.3, 0.2);
      const b3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), bushMat);
      b3.position.set(-0.42, 0.28, -0.15);
      g.add(b1, b2, b3);
      [[0.15, 0.78, 0.25], [-0.28, 0.55, 0.28], [0.42, 0.5, 0.12]].forEach(([fx, fy, fz]) => {
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(0.09, 6, 6),
          new THREE.MeshStandardMaterial({ color: '#f472b6', roughness: 0.5 })
        );
        dot.position.set(fx, fy, fz);
        g.add(dot);
      });
      break;
    }

    case 'torch': {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 1.8, 6), woodDarkMat);
      pole.position.y = 0.9;
      pole.castShadow = true;
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.1, 0.22, 6), metalMat);
      cup.position.y = 1.82;
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 0.42, 6),
        new THREE.MeshBasicMaterial({ color: '#ff922b' })
      );
      flame.position.y = 2.08;
      flame.name = 'flame';
      g.add(pole, cup, flame);
      if (!isPreview) {
        const pl = new THREE.PointLight('#ffa94d', 9, 13, 1.7);
        pl.position.y = 2.15;
        pl.name = 'fire_light';
        g.add(pl);
      }
      break;
    }

    // --- 9. UTILITIES ---
    case 'campfire': {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), stoneMat);
        st.position.set(Math.cos(a) * 0.72, 0.16, Math.sin(a) * 0.72);
        g.add(st);
      }
      for (let i = 0; i < 3; i++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.1, 6), woodDarkMat);
        log.position.y = 0.16;
        log.rotation.z = Math.PI / 2;
        log.rotation.y = (i / 3) * Math.PI;
        g.add(log);
      }
      const flameOuter = new THREE.Mesh(
        new THREE.ConeGeometry(0.38, 0.85, 7),
        new THREE.MeshBasicMaterial({ color: '#ff7d26' })
      );
      flameOuter.position.y = 0.56;
      flameOuter.name = 'flame';
      const flameInner = new THREE.Mesh(
        new THREE.ConeGeometry(0.2, 0.55, 6),
        new THREE.MeshBasicMaterial({ color: '#ffe566' })
      );
      flameInner.position.y = 0.46;
      flameInner.name = 'flame_inner';
      g.add(flameOuter, flameInner);
      if (!isPreview) {
        const light = new THREE.PointLight('#ff9b42', 12, 16, 1.7);
        light.position.set(0, 1.2, 0);
        light.name = 'fire_light';
        g.add(light);
      }
      break;
    }

    case 'workbench': {
      // Heavy sturdy tabletop
      addBox(g, 2.2, 0.18, 1.1, woodTrimMat, 0, 0.96, 0);
      [[-0.95, -0.42], [0.95, -0.42], [-0.95, 0.42], [0.95, 0.42]].forEach(([px, pz]) => {
        addBox(g, 0.16, 0.94, 0.16, woodDarkMat, px, 0.47, pz);
      });
      // Lower supply shelf
      addBox(g, 1.9, 0.08, 0.86, wallMat, 0, 0.34, 0);
      // Small tool props on top (hammer & stone anvil)
      addBox(g, 0.46, 0.24, 0.32, metalMat, 0.62, 1.16, 0);
      addBox(g, 0.55, 0.08, 0.08, woodDarkMat, -0.42, 1.08, 0.12);
      addBox(g, 0.16, 0.16, 0.24, stoneMat, -0.68, 1.12, 0.12);
      // Pegboard backing
      addBox(g, 2.1, 0.62, 0.1, wallMat, 0, 1.32, -0.5);
      break;
    }

    case 'water_container': {
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.5, 0.46, 1.16, 12),
        wallMat
      );
      barrel.position.y = 0.58;
      barrel.castShadow = true;
      g.add(barrel);
      [0.24, 0.9].forEach((hy) => {
        const hoop = new THREE.Mesh(
          new THREE.TorusGeometry(0.49, 0.035, 6, 16),
          metalMat
        );
        hoop.rotation.x = Math.PI / 2;
        hoop.position.y = hy;
        g.add(hoop);
      });
      const waterSurface = new THREE.Mesh(
        new THREE.CircleGeometry(0.45, 12),
        new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.12, metalness: 0.2 })
      );
      waterSurface.rotation.x = -Math.PI / 2;
      waterSurface.position.y = 1.14;
      g.add(waterSurface);
      // Tap spout
      addBox(g, 0.12, 0.12, 0.26, metalMat, 0, 0.36, 0.52);
      break;
    }
  }

  return g;
}

export function applyBuildingCustomization(
  group: THREE.Group,
  customization?: BuildingCustomization
): void {
  if (!customization) return;
  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (!(m instanceof THREE.MeshStandardMaterial)) continue;
        if (m.userData.role === 'wall' && customization.wallColor) {
          m.color.set(customization.wallColor);
          if (customization.wallStyle === 'stone') {
            m.roughness = 0.94;
            m.flatShading = true;
          } else {
            m.roughness = customization.wallStyle === 'plank' ? 0.78 : 0.85;
            m.flatShading = false;
          }
          m.needsUpdate = true;
        }
        if (m.userData.role === 'roof' && customization.roofColor) {
          m.color.set(customization.roofColor);
          m.flatShading = customization.roofStyle !== 'wood';
          m.needsUpdate = true;
        }
      }
    }
  });
}

export function disposeObject3D(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      m.geometry?.dispose();
      if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
      else m.material?.dispose();
    }
  });
}
