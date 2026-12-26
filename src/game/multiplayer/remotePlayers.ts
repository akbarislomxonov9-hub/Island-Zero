import * as THREE from 'three';
import { createCharacter, type RiggedCharacter } from '../player/character';
import type { CharacterAnimState } from '../types';
import type { RemotePlayerState } from './mpTypes';

interface RemoteAvatarEntry {
  rig: RiggedCharacter;
  label: THREE.Sprite;
  labelTex: THREE.CanvasTexture;
  currentX: number;
  currentY: number;
  currentZ: number;
  currentYaw: number;
  spawnScale: number;
  username: string;
}

function makeNameSprite(text: string, role: RemotePlayerState['role']): {
  sprite: THREE.Sprite;
  tex: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 64);

  ctx.fillStyle = 'rgba(9, 24, 36, 0.84)';
  ctx.beginPath();
  ctx.roundRect(14, 12, 228, 40, 12);
  ctx.fill();
  ctx.strokeStyle = role === 'owner' ? '#f4b942' : role === 'moderator' ? '#34d399' : 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const badge = role === 'owner' ? '★ ' : role === 'moderator' ? '◆ ' : '';
  ctx.fillText(`${badge}${text.slice(0, 16)}`, 128, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.4, 0.6, 1);
  sprite.position.set(0, 2.55, 0);
  return { sprite, tex };
}

export class RemotePlayersSystem {
  public group = new THREE.Group();
  private avatars = new Map<string, RemoteAvatarEntry>();

  public update(
    players: Record<string, RemotePlayerState>,
    localPlayerId: string | undefined,
    localX: number,
    localZ: number,
    elapsed: number,
    dt: number
  ): void {
    const activeIds = new Set<string>();

    for (const [pid, state] of Object.entries(players)) {
      if (pid === localPlayerId) continue;
      activeIds.add(pid);

      let entry = this.avatars.get(pid);
      if (!entry) {
        const rig = createCharacter(state.appearance);
        const { sprite, tex } = makeNameSprite(state.username, state.role);
        rig.root.add(sprite);
        rig.root.position.set(state.x, state.y, state.z);
        rig.root.scale.setScalar(0.15);
        this.group.add(rig.root);
        entry = {
          rig,
          label: sprite,
          labelTex: tex,
          currentX: state.x,
          currentY: state.y,
          currentZ: state.z,
          currentYaw: state.yaw,
          spawnScale: 0.15,
          username: state.username,
        };
        this.avatars.set(pid, entry);
      }

      // Smooth spawn animation
      if (entry.spawnScale < 1) {
        entry.spawnScale = Math.min(1, entry.spawnScale + dt * 3.0);
        entry.rig.root.scale.setScalar(entry.spawnScale);
      }

      // Smooth interpolation between network snapshots
      const prevX = entry.currentX;
      const prevZ = entry.currentZ;
      entry.currentX = THREE.MathUtils.damp(entry.currentX, state.x, 12, dt);
      entry.currentY = THREE.MathUtils.damp(entry.currentY, state.y, 12, dt);
      entry.currentZ = THREE.MathUtils.damp(entry.currentZ, state.z, 12, dt);

      let diff = state.yaw - entry.currentYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      entry.currentYaw += diff * Math.min(1, dt * 12);

      entry.rig.root.position.set(entry.currentX, entry.currentY, entry.currentZ);
      entry.rig.root.rotation.y = entry.currentYaw;

      const speed = Math.hypot(entry.currentX - prevX, entry.currentZ - prevZ) / Math.max(0.001, dt);
      const validAnim: CharacterAnimState =
        state.animState === 'walk' ||
        state.animState === 'run' ||
        state.animState === 'jump' ||
        state.animState === 'swim' ||
        state.animState === 'collect' ||
        state.animState === 'build' ||
        state.animState === 'sit' ||
        state.animState === 'sleep'
          ? state.animState
          : speed > 0.5
            ? 'walk'
            : 'idle';

      entry.rig.updateAnimation(validAnim, dt, speed, elapsed);

      // Play brief social emote bounce (wave/greet/dance/point)
      if (state.emote && state.emoteAt && Date.now() - state.emoteAt < 2600) {
        if (state.emote === 'dance') {
          entry.rig.root.rotation.z = Math.sin(elapsed * 12) * 0.12;
        } else if (state.emote === 'wave' || state.emote === 'greet') {
          entry.rig.root.position.y += Math.abs(Math.sin(elapsed * 9)) * 0.18;
          entry.rig.root.rotation.z = 0;
        } else {
          entry.rig.root.rotation.z = 0;
        }
      } else {
        entry.rig.root.rotation.z = 0;
      }

      // Auto-hide distant name tags (> 38m)
      const dist = Math.hypot(entry.currentX - localX, entry.currentZ - localZ);
      entry.label.visible = dist < 38;
    }

    // Remove disconnected players cleanly
    for (const [pid, entry] of this.avatars.entries()) {
      if (!activeIds.has(pid)) {
        this.group.remove(entry.rig.root);
        entry.labelTex.dispose();
        (entry.label.material as THREE.Material).dispose();
        entry.rig.dispose();
        this.avatars.delete(pid);
      }
    }
  }

  public clear(): void {
    for (const [, entry] of this.avatars.entries()) {
      this.group.remove(entry.rig.root);
      entry.labelTex.dispose();
      (entry.label.material as THREE.Material).dispose();
      entry.rig.dispose();
    }
    this.avatars.clear();
  }

  public dispose(): void {
    this.clear();
  }
}
