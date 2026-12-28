import * as THREE from 'three';

export interface BiomeTextureSet {
  terrainMap: THREE.CanvasTexture;
  terrainBump: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  stoneMap: THREE.CanvasTexture;
  lavaMap?: THREE.CanvasTexture;
  causticMap?: THREE.CanvasTexture;
  dispose: () => void;
}

function makeNoiseCanvas(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  repeatX = 6,
  repeatY = 6,
  isColor = true
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createWoodPlankTexture(baseHex = '#7c5333', darkHex = '#4a2e19', repeat = 2): THREE.CanvasTexture {
  return makeNoiseCanvas(
    256,
    (ctx, s) => {
      const rand = makeRng(4242);
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, s, s);
      const planks = 6;
      const ph = s / planks;
      for (let p = 0; p < planks; p++) {
        const y0 = p * ph;
        ctx.fillStyle = p % 2 === 0 ? baseHex : darkHex;
        ctx.globalAlpha = 0.22;
        ctx.fillRect(0, y0, s, ph);
        ctx.globalAlpha = 1;
        // Wood grain streaks
        for (let i = 0; i < 36; i++) {
          ctx.fillStyle = rand() > 0.5 ? '#000000' : '#ffffff';
          ctx.globalAlpha = 0.04 + rand() * 0.06;
          ctx.fillRect(0, y0 + rand() * ph, s, 1 + rand() * 2);
        }
        // Plank seam
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = '#1a1008';
        ctx.fillRect(0, y0, s, 2);
        // Nail rivets
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = '#2d1c10';
        const offset = (p % 2) * 64 + 16;
        ctx.fillRect(offset, y0 + ph * 0.25, 3, 3);
        ctx.fillRect(offset, y0 + ph * 0.72, 3, 3);
        ctx.fillRect((offset + 128) % s, y0 + ph * 0.25, 3, 3);
        ctx.fillRect((offset + 128) % s, y0 + ph * 0.72, 3, 3);
      }
      ctx.globalAlpha = 1;
    },
    repeat,
    repeat,
    true
  );
}

export function createStoneBlockTexture(baseHex = '#6d8287', repeat = 3): THREE.CanvasTexture {
  return makeNoiseCanvas(
    256,
    (ctx, s) => {
      const rand = makeRng(9012);
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, s, s);
      const rows = 4;
      const rh = s / rows;
      for (let r = 0; r < rows; r++) {
        const cols = 4;
        const cw = s / cols;
        const shift = (r % 2) * (cw * 0.5);
        for (let c = -1; c <= cols; c++) {
          const x = c * cw + shift;
          const y = r * rh;
          ctx.fillStyle = rand() > 0.5 ? '#ffffff' : '#000000';
          ctx.globalAlpha = 0.03 + rand() * 0.08;
          ctx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
          ctx.strokeStyle = 'rgba(15,23,42,0.45)';
          ctx.lineWidth = 3;
          ctx.globalAlpha = 0.7;
          ctx.strokeRect(x, y, cw, rh);
        }
      }
      // Subtle speckle weathering
      for (let i = 0; i < 420; i++) {
        ctx.fillStyle = rand() > 0.4 ? '#0f172a' : '#e2e8f0';
        ctx.globalAlpha = 0.06 + rand() * 0.08;
        ctx.fillRect(rand() * s, rand() * s, 2 + rand() * 3, 2 + rand() * 3);
      }
      ctx.globalAlpha = 1;
    },
    repeat,
    repeat,
    true
  );
}

export function createLavaTexture(): THREE.CanvasTexture {
  return makeNoiseCanvas(
    256,
    (ctx, s) => {
      const rand = makeRng(6661);
      ctx.fillStyle = '#c2290a';
      ctx.fillRect(0, 0, s, s);
      // Molten bright blobs
      for (let i = 0; i < 48; i++) {
        const x = rand() * s;
        const y = rand() * s;
        const rad = 14 + rand() * 34;
        const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
        g.addColorStop(0, '#fde047');
        g.addColorStop(0.42, '#f97316');
        g.addColorStop(1, 'rgba(124,24,8,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      // Dark cooled crust plates
      for (let i = 0; i < 26; i++) {
        const x = rand() * s;
        const y = rand() * s;
        const rad = 8 + rand() * 20;
        ctx.fillStyle = 'rgba(30,18,18,0.68)';
        ctx.beginPath();
        ctx.ellipse(x, y, rad, rad * (0.5 + rand() * 0.5), rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    2,
    2,
    true
  );
}

export function createCausticTexture(): THREE.CanvasTexture {
  return makeNoiseCanvas(
    256,
    (ctx, s) => {
      const rand = makeRng(1337);
      ctx.fillStyle = '#083a4d';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 3;
      for (let i = 0; i < 42; i++) {
        ctx.globalAlpha = 0.16 + rand() * 0.25;
        ctx.beginPath();
        const cx = rand() * s;
        const cy = rand() * s;
        const rx = 16 + rand() * 28;
        const ry = 12 + rand() * 24;
        ctx.ellipse(cx, cy, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    },
    6,
    6,
    true
  );
}

export function createBiomeTextures(zone: string): BiomeTextureSet {
  const rand = makeRng(zone.length * 733 + 11);
  const disposables: THREE.Texture[] = [];

  // Terrain subtle grain albedo (multiplied with vertexColors)
  const terrainMap = makeNoiseCanvas(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#e5e5e5';
      ctx.fillRect(0, 0, s, s);
      if (zone === 'underwater') {
        // Sand wave ripples
        for (let y = 0; y < s; y += 8) {
          ctx.fillStyle = y % 16 === 0 ? '#ffffff' : '#c6d6da';
          ctx.globalAlpha = 0.35;
          ctx.fillRect(0, y, s, 4);
        }
      }
      for (let i = 0; i < 900; i++) {
        const v = Math.floor(195 + rand() * 58);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.globalAlpha = 0.22 + rand() * 0.2;
        const sz = zone === 'frozen_island' ? 2 + rand() * 4 : 2 + rand() * 6;
        ctx.fillRect(rand() * s, rand() * s, sz, sz);
      }
      ctx.globalAlpha = 1;
    },
    9,
    9,
    true
  );

  // Linear bump map for surface relief
  const terrainBump = makeNoiseCanvas(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 1200; i++) {
        const shade = Math.floor(60 + rand() * 140);
        ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
        ctx.globalAlpha = 0.35;
        const w = 2 + rand() * 8;
        ctx.fillRect(rand() * s, rand() * s, w, w);
      }
      ctx.globalAlpha = 1;
    },
    10,
    10,
    false
  );

  const woodMap =
    zone === 'frozen_island'
      ? createWoodPlankTexture('#6e7f8c', '#455460', 2)
      : zone === 'mystic_island'
        ? createWoodPlankTexture('#5c4636', '#3a2b20', 2)
        : createWoodPlankTexture('#7c5333', '#4a2e19', 2);

  const stoneMap =
    zone === 'volcanic_island'
      ? createStoneBlockTexture('#35323b', 3)
      : zone === 'sky_island'
        ? createStoneBlockTexture('#d8ccf0', 3)
        : zone === 'frozen_island'
          ? createStoneBlockTexture('#9cb8cf', 3)
          : createStoneBlockTexture('#5c7c80', 3);

  disposables.push(terrainMap, terrainBump, woodMap, stoneMap);

  let lavaMap: THREE.CanvasTexture | undefined;
  if (zone === 'volcanic_island') {
    lavaMap = createLavaTexture();
    disposables.push(lavaMap);
  }
  let causticMap: THREE.CanvasTexture | undefined;
  if (zone === 'underwater') {
    causticMap = createCausticTexture();
    disposables.push(causticMap);
  }

  return {
    terrainMap,
    terrainBump,
    woodMap,
    stoneMap,
    lavaMap,
    causticMap,
    dispose: () => {
      for (const t of disposables) t.dispose();
    },
  };
}
