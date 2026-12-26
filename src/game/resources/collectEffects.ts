import * as THREE from 'three';

interface BurstParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

/**
 * Lightweight pooled particle bursts for resource collection and crafting feedback.
 */
export class CollectEffectsSystem {
  public readonly group = new THREE.Group();
  private particles: BurstParticle[] = [];
  private sharedGeo = new THREE.DodecahedronGeometry(0.11, 0);
  private poolSize = 48;

  constructor() {
    for (let i = 0; i < this.poolSize; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#f4b942',
        transparent: true,
        opacity: 0,
      });
      const mesh = new THREE.Mesh(this.sharedGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.particles.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.6 });
    }
  }

  public spawnBurst(x: number, y: number, z: number, color: string, count = 10): void {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.life > 0) continue;
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.6 + Math.random() * 2.4;
      p.vx = Math.cos(angle) * speed;
      p.vy = 2.8 + Math.random() * 2.6;
      p.vz = Math.sin(angle) * speed;
      p.maxLife = 0.45 + Math.random() * 0.25;
      p.life = p.maxLife;
      p.mesh.position.set(x, y + 0.5, z);
      p.mesh.scale.setScalar(0.8 + Math.random() * 0.6);
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.set(color);
      mat.opacity = 1;
      p.mesh.visible = true;
      spawned++;
      if (spawned >= count) break;
    }
  }

  public update(dt: number): void {
    for (const p of this.particles) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 9.5 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += dt * 4;
      p.mesh.rotation.y += dt * 5;
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, p.life / p.maxLife);
    }
  }

  public dispose(): void {
    this.sharedGeo.dispose();
    for (const p of this.particles) {
      (p.mesh.material as THREE.Material).dispose();
    }
  }
}
