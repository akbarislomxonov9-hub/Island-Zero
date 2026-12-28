import * as THREE from 'three';
import type { ExpansionResourceId } from './expansionTypes';

/**
 * Builds distinct, multi-part procedural 3D models for all 16 biome resources.
 * Every group is bottom-center grounded (y = 0) so it sits flush on terrain/seabed.
 */
export function buildExpansionResourceMesh(
  resourceId: ExpansionResourceId,
  trackG: <T extends THREE.BufferGeometry>(g: T) => T,
  trackM: <T extends THREE.Material>(m: T) => T
): THREE.Group {
  const g = new THREE.Group();

  switch (resourceId) {
    case 'crystal_shard': {
      const rock = new THREE.Mesh(
        trackG(new THREE.DodecahedronGeometry(0.68, 0)),
        trackM(new THREE.MeshStandardMaterial({ color: '#455a5e', roughness: 0.9 }))
      );
      rock.scale.set(1.2, 0.52, 1.15);
      rock.position.y = 0.25;
      rock.castShadow = true;
      rock.receiveShadow = true;
      g.add(rock);

      const cMat = trackM(
        new THREE.MeshPhysicalMaterial({
          color: '#34d399',
          emissive: '#059669',
          emissiveIntensity: 0.55,
          roughness: 0.14,
          metalness: 0.15,
          clearcoat: 1.0,
        })
      );
      [
        [0, 0.95, 0, 0.26, 1.5, 0.08, -0.06],
        [-0.32, 0.65, 0.18, 0.19, 1.05, 0.36, 0.28],
        [0.34, 0.62, -0.14, 0.2, 0.95, -0.3, -0.22],
        [0.08, 0.52, 0.36, 0.15, 0.78, -0.45, 0.12],
      ].forEach(([x, y, z, r, h, rx, rz]) => {
        const s = new THREE.Mesh(trackG(new THREE.ConeGeometry(r, h, 6)), cMat);
        s.position.set(x, y, z);
        s.rotation.set(rx, 0, rz);
        s.castShadow = true;
        g.add(s);
      });
      break;
    }

    case 'ancient_wood': {
      const barkMat = trackM(new THREE.MeshStandardMaterial({ color: '#4f3827', roughness: 0.94 }));
      const coreMat = trackM(new THREE.MeshStandardMaterial({ color: '#8f6a45', roughness: 0.85 }));
      const mossMat = trackM(new THREE.MeshStandardMaterial({ color: '#2ea87e', emissive: '#0f766e', emissiveIntensity: 0.25, roughness: 0.8 }));

      const log = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.32, 0.38, 1.85, 8)), barkMat);
      log.rotation.z = Math.PI / 2;
      log.position.y = 0.34;
      log.castShadow = true;
      g.add(log);

      [-0.93, 0.93].forEach((x) => {
        const end = new THREE.Mesh(trackG(new THREE.CircleGeometry(0.28, 8)), coreMat);
        end.rotation.y = x > 0 ? Math.PI / 2 : -Math.PI / 2;
        end.position.set(x, 0.34, 0);
        g.add(end);
      });

      const branch = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.11, 0.16, 0.75, 6)), barkMat);
      branch.position.set(0.25, 0.65, 0.18);
      branch.rotation.set(0.4, 0, -0.55);
      g.add(branch);

      for (let i = 0; i < 3; i++) {
        const shelf = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.18 - i * 0.03, 0.14, 0.07, 7)), mossMat);
        shelf.position.set(-0.4 + i * 0.32, 0.56 + (i % 2) * 0.08, -0.18);
        g.add(shelf);
      }
      break;
    }

    case 'mystic_flower': {
      const leafMat = trackM(new THREE.MeshStandardMaterial({ color: '#1d7a64', roughness: 0.78 }));
      const petalMat = trackM(
        new THREE.MeshStandardMaterial({ color: '#d8b4fe', emissive: '#9333ea', emissiveIntensity: 0.48, roughness: 0.42 })
      );
      const coreMat = trackM(
        new THREE.MeshStandardMaterial({ color: '#fde047', emissive: '#f59e0b', emissiveIntensity: 0.95, roughness: 0.25 })
      );

      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const leaf = new THREE.Mesh(trackG(new THREE.ConeGeometry(0.28, 0.65, 5)), leafMat);
        leaf.rotation.x = Math.PI * 0.42;
        leaf.rotation.z = a;
        leaf.position.set(Math.cos(a) * 0.26, 0.14, Math.sin(a) * 0.26);
        g.add(leaf);
      }
      const stem = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.05, 0.08, 0.95, 6)), leafMat);
      stem.position.y = 0.48;
      g.add(stem);

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const petal = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.22, 8, 6)), petalMat);
        petal.scale.set(0.65, 0.28, 1.35);
        petal.position.set(Math.cos(a) * 0.26, 0.98, Math.sin(a) * 0.26);
        petal.rotation.y = -a + Math.PI / 2;
        petal.rotation.x = 0.35;
        g.add(petal);
      }
      const stamen = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.14, 10, 8)), coreMat);
      stamen.position.y = 1.04;
      g.add(stamen);
      break;
    }

    case 'ice_crystal': {
      const snowMat = trackM(new THREE.MeshStandardMaterial({ color: '#e6f4ff', roughness: 0.72 }));
      const mound = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.75, 10, 8)), snowMat);
      mound.scale.set(1.15, 0.36, 1.05);
      mound.position.y = 0.16;
      g.add(mound);

      const iceMat = trackM(
        new THREE.MeshPhysicalMaterial({
          color: '#7dd3fc',
          emissive: '#0284c7',
          emissiveIntensity: 0.35,
          roughness: 0.1,
          metalness: 0.1,
          clearcoat: 1.0,
          transparent: true,
          opacity: 0.92,
        })
      );
      [
        [0, 0.92, 0, 0.3, 1.65, 0.05, 0.05],
        [-0.36, 0.62, -0.1, 0.22, 1.15, -0.22, 0.35],
        [0.32, 0.56, 0.22, 0.19, 1.0, 0.32, -0.28],
      ].forEach(([x, y, z, r, h, rx, rz]) => {
        const spire = new THREE.Mesh(trackG(new THREE.ConeGeometry(r, h, 5)), iceMat);
        spire.position.set(x, y, z);
        spire.rotation.set(rx, 0.4, rz);
        spire.castShadow = true;
        g.add(spire);
      });
      break;
    }

    case 'frozen_wood': {
      const barkMat = trackM(new THREE.MeshStandardMaterial({ color: '#516270', roughness: 0.88 }));
      const frostMat = trackM(new THREE.MeshStandardMaterial({ color: '#f0f9ff', roughness: 0.6 }));
      const icicleMat = trackM(new THREE.MeshPhysicalMaterial({ color: '#bae6fd', roughness: 0.1, clearcoat: 1 }));

      const log = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.28, 0.35, 1.75, 8)), barkMat);
      log.rotation.z = Math.PI / 2;
      log.position.y = 0.32;
      log.castShadow = true;
      g.add(log);

      const snowCap = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.5, 0.12, 0.56)), frostMat);
      snowCap.position.y = 0.58;
      g.add(snowCap);

      [-0.45, 0.1, 0.55].forEach((ix) => {
        const ic = new THREE.Mesh(trackG(new THREE.ConeGeometry(0.06, 0.26, 5)), icicleMat);
        ic.rotation.x = Math.PI;
        ic.position.set(ix, 0.46, 0.3);
        g.add(ic);
      });
      break;
    }

    case 'snow_flower': {
      const stemMat = trackM(new THREE.MeshStandardMaterial({ color: '#648b9c', roughness: 0.72 }));
      const petalMat = trackM(
        new THREE.MeshStandardMaterial({ color: '#f8fafc', emissive: '#bae6fd', emissiveIntensity: 0.45, roughness: 0.32 })
      );
      const coreMat = trackM(new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.8 }));

      const stem = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.05, 0.07, 0.82, 6)), stemMat);
      stem.position.y = 0.41;
      g.add(stem);

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const p = new THREE.Mesh(trackG(new THREE.ConeGeometry(0.14, 0.46, 4)), petalMat);
        p.rotation.z = Math.PI / 2;
        p.rotation.y = a;
        p.position.set(Math.cos(a) * 0.24, 0.84, Math.sin(a) * 0.24);
        g.add(p);
      }
      const core = new THREE.Mesh(trackG(new THREE.OctahedronGeometry(0.13, 0)), coreMat);
      core.position.y = 0.88;
      g.add(core);
      break;
    }

    case 'volcanic_stone': {
      const rockMat = trackM(new THREE.MeshStandardMaterial({ color: '#2b2d36', roughness: 0.92, metalness: 0.08 }));
      const glowMat = trackM(new THREE.MeshStandardMaterial({ color: '#ff5c1a', emissive: '#ea580c', emissiveIntensity: 0.85 }));

      [
        [0, 0.45, 0, 0.58],
        [-0.4, 0.28, 0.26, 0.34],
        [0.36, 0.24, -0.22, 0.32],
      ].forEach(([x, y, z, r]) => {
        const b = new THREE.Mesh(trackG(new THREE.DodecahedronGeometry(r, 0)), rockMat);
        b.position.set(x, y, z);
        b.rotation.set(x, y, z);
        b.castShadow = true;
        g.add(b);
      });
      const seam = new THREE.Mesh(trackG(new THREE.TorusGeometry(0.4, 0.045, 6, 12)), glowMat);
      seam.rotation.x = Math.PI / 2.2;
      seam.position.y = 0.46;
      g.add(seam);
      break;
    }

    case 'obsidian': {
      const obsMat = trackM(
        new THREE.MeshPhysicalMaterial({
          color: '#18142c',
          emissive: '#312e81',
          emissiveIntensity: 0.28,
          roughness: 0.12,
          metalness: 0.45,
          clearcoat: 1.0,
        })
      );
      const base = new THREE.Mesh(
        trackG(new THREE.CylinderGeometry(0.68, 0.82, 0.28, 7)),
        trackM(new THREE.MeshStandardMaterial({ color: '#27232e', roughness: 0.9 }))
      );
      base.position.y = 0.14;
      g.add(base);

      [
        [0, 0.9, 0, 0.26, 1.55, 0.06, -0.08],
        [-0.3, 0.62, 0.2, 0.19, 1.05, 0.28, 0.34],
        [0.34, 0.68, -0.15, 0.18, 1.12, -0.26, -0.32],
      ].forEach(([x, y, z, r, h, rx, rz]) => {
        const blade = new THREE.Mesh(trackG(new THREE.ConeGeometry(r, h, 4)), obsMat);
        blade.position.set(x, y, z);
        blade.rotation.set(rx, 0.5, rz);
        blade.castShadow = true;
        g.add(blade);
      });
      break;
    }

    case 'rare_mineral': {
      const shellMat = trackM(new THREE.MeshStandardMaterial({ color: '#3b333a', roughness: 0.86 }));
      const oreMat = trackM(
        new THREE.MeshStandardMaterial({
          color: '#fb923c',
          emissive: '#f97316',
          emissiveIntensity: 1.05,
          roughness: 0.22,
          metalness: 0.65,
        })
      );
      const boulder = new THREE.Mesh(trackG(new THREE.DodecahedronGeometry(0.65, 0)), shellMat);
      boulder.scale.set(1.12, 0.85, 1.0);
      boulder.position.y = 0.5;
      boulder.castShadow = true;
      g.add(boulder);

      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const nugget = new THREE.Mesh(trackG(new THREE.OctahedronGeometry(0.24, 0)), oreMat);
        nugget.position.set(Math.cos(a) * 0.42, 0.58 + (i % 2) * 0.18, Math.sin(a) * 0.42);
        g.add(nugget);
      }
      break;
    }

    case 'sky_crystal': {
      const plinth = new THREE.Mesh(
        trackG(new THREE.CylinderGeometry(0.45, 0.62, 0.36, 8)),
        trackM(new THREE.MeshStandardMaterial({ color: '#e2d6f8', roughness: 0.65 }))
      );
      plinth.position.y = 0.18;
      g.add(plinth);

      const core = new THREE.Mesh(
        trackG(new THREE.OctahedronGeometry(0.42, 0)),
        trackM(
          new THREE.MeshPhysicalMaterial({
            color: '#c084fc',
            emissive: '#9333ea',
            emissiveIntensity: 0.72,
            roughness: 0.1,
            clearcoat: 1.0,
          })
        )
      );
      core.scale.set(0.85, 1.45, 0.85);
      core.position.y = 1.08;
      core.castShadow = true;
      g.add(core);

      const ringMat = trackM(new THREE.MeshStandardMaterial({ color: '#f4b942', metalness: 0.85, roughness: 0.2 }));
      const r1 = new THREE.Mesh(trackG(new THREE.TorusGeometry(0.58, 0.04, 6, 20)), ringMat);
      r1.position.y = 1.08;
      r1.rotation.x = Math.PI * 0.35;
      const r2 = r1.clone();
      r2.rotation.y = Math.PI * 0.45;
      g.add(r1, r2);
      break;
    }

    case 'cloud_essence': {
      const puffMat = trackM(
        new THREE.MeshStandardMaterial({
          color: '#f5f3ff',
          emissive: '#d8b4fe',
          emissiveIntensity: 0.45,
          roughness: 0.9,
          transparent: true,
          opacity: 0.88,
        })
      );
      [
        [0, 0.95, 0, 0.38],
        [-0.32, 0.88, 0.12, 0.28],
        [0.32, 0.86, -0.1, 0.3],
        [0, 1.2, 0.08, 0.26],
      ].forEach(([x, y, z, r]) => {
        const s = new THREE.Mesh(trackG(new THREE.SphereGeometry(r, 10, 8)), puffMat);
        s.position.set(x, y, z);
        g.add(s);
      });
      const orb = new THREE.Mesh(
        trackG(new THREE.SphereGeometry(0.18, 10, 8)),
        trackM(new THREE.MeshStandardMaterial({ color: '#fde047', emissive: '#e879f9', emissiveIntensity: 1.0 }))
      );
      orb.position.y = 0.98;
      g.add(orb);
      break;
    }

    case 'floating_seed': {
      const podMat = trackM(
        new THREE.MeshStandardMaterial({ color: '#fde047', emissive: '#eab308', emissiveIntensity: 0.65, roughness: 0.28 })
      );
      const wingMat = trackM(
        new THREE.MeshStandardMaterial({ color: '#fef9c3', roughness: 0.6, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
      );
      const pod = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.26, 10, 8)), podMat);
      pod.scale.set(0.85, 1.35, 0.85);
      pod.position.y = 0.95;
      g.add(pod);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const w = new THREE.Mesh(trackG(new THREE.PlaneGeometry(0.55, 0.18)), wingMat);
        w.position.set(Math.cos(a) * 0.32, 1.15, Math.sin(a) * 0.32);
        w.rotation.y = -a;
        w.rotation.z = 0.38;
        g.add(w);
      }
      break;
    }

    case 'coral': {
      const rock = new THREE.Mesh(
        trackG(new THREE.CylinderGeometry(0.58, 0.72, 0.26, 8)),
        trackM(new THREE.MeshStandardMaterial({ color: '#385d66', roughness: 0.92 }))
      );
      rock.position.y = 0.13;
      g.add(rock);

      const matA = trackM(new THREE.MeshStandardMaterial({ color: '#f472b6', roughness: 0.65 }));
      const matB = trackM(new THREE.MeshStandardMaterial({ color: '#fb7185', roughness: 0.62 }));
      [
        [0, 0.65, 0, 0.1, 1.05, 0, 0, matA],
        [-0.25, 0.52, 0.12, 0.08, 0.82, 0.22, 0.38, matB],
        [0.24, 0.56, -0.08, 0.085, 0.88, -0.18, -0.35, matA],
        [0.08, 0.78, 0.24, 0.07, 0.65, 0.45, -0.1, matB],
      ].forEach(([x, y, z, r, h, rx, rz, mat]) => {
        const branch = new THREE.Mesh(
          trackG(new THREE.CylinderGeometry(r as number * 0.6, r as number, h as number, 6)),
          mat as THREE.Material
        );
        branch.position.set(x as number, y as number, z as number);
        branch.rotation.set(rx as number, 0, rz as number);
        g.add(branch);
        const tip = new THREE.Mesh(trackG(new THREE.SphereGeometry((r as number) * 0.8, 6, 5)), mat as THREE.Material);
        tip.position.set(x as number, (y as number) + (h as number) * 0.46, z as number);
        g.add(tip);
      });
      break;
    }

    case 'seaweed': {
      const kelpMat = trackM(
        new THREE.MeshStandardMaterial({ color: '#10b981', roughness: 0.7, side: THREE.DoubleSide })
      );
      const base = new THREE.Mesh(
        trackG(new THREE.SphereGeometry(0.32, 7, 5)),
        trackM(new THREE.MeshStandardMaterial({ color: '#1c4a46', roughness: 0.92 }))
      );
      base.scale.set(1.2, 0.45, 1.2);
      base.position.y = 0.1;
      g.add(base);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const h = 1.15 + (i % 3) * 0.42;
        const blade = new THREE.Mesh(trackG(new THREE.PlaneGeometry(0.24, h, 1, 4)), kelpMat);
        blade.position.set(Math.cos(a) * 0.2, h * 0.5, Math.sin(a) * 0.2);
        blade.rotation.y = a + 0.5;
        blade.rotation.x = 0.12;
        g.add(blade);
      }
      break;
    }

    case 'ocean_pearl': {
      const shellMat = trackM(new THREE.MeshStandardMaterial({ color: '#6b7280', roughness: 0.82 }));
      const innerMat = trackM(new THREE.MeshStandardMaterial({ color: '#fce7f3', roughness: 0.35 }));
      const pearlMat = trackM(
        new THREE.MeshPhysicalMaterial({
          color: '#fef9c3',
          emissive: '#fef3c7',
          emissiveIntensity: 0.55,
          roughness: 0.08,
          metalness: 0.2,
          clearcoat: 1.0,
        })
      );
      const bottom = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.68, 12, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5)), shellMat);
      bottom.scale.set(1.15, 0.65, 1.0);
      bottom.position.y = 0.35;
      const top = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.68, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5)), shellMat);
      top.scale.set(1.15, 0.58, 1.0);
      top.position.set(0, 0.46, -0.35);
      top.rotation.x = -0.95;
      const bed = new THREE.Mesh(trackG(new THREE.CircleGeometry(0.58, 10)), innerMat);
      bed.rotation.x = -Math.PI / 2;
      bed.position.y = 0.35;
      const pearl = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.24, 14, 12)), pearlMat);
      pearl.position.y = 0.56;
      g.add(bottom, top, bed, pearl);
      break;
    }

    case 'sunken_relic': {
      const woodMat = trackM(new THREE.MeshStandardMaterial({ color: '#614126', roughness: 0.86 }));
      const brassMat = trackM(
        new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#b45309', emissiveIntensity: 0.32, metalness: 0.85, roughness: 0.24 })
      );
      const box = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.15, 0.62, 0.78)), woodMat);
      box.position.y = 0.31;
      box.castShadow = true;
      const lid = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.39, 0.39, 1.15, 10, 1, false, 0, Math.PI)), woodMat);
      lid.rotation.z = Math.PI / 2;
      lid.position.y = 0.62;
      const strapL = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.11, 0.72, 0.82)), brassMat);
      strapL.position.set(-0.36, 0.38, 0);
      const strapR = strapL.clone();
      strapR.position.x = 0.36;
      const lock = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.18, 0.22, 0.12)), brassMat);
      lock.position.set(0, 0.56, 0.42);
      g.add(box, lid, strapL, strapR, lock);
      break;
    }
  }

  return g;
}
