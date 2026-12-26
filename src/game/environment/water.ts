import * as THREE from 'three';
import { LAKE_CENTER, LAKE_RADIUS, LAKE_WATER_LEVEL, WATER_LEVEL } from '../data';
import { getTerrainHeight } from './terrain_bridge';

export interface WaterSystem {
  group: THREE.Group;
  update: (time: number, dt: number, weatherDarkness: number, isRaining?: boolean) => void;
  setOceanStyle: (deepHex: string, shallowHex: string, waveScale?: number) => void;
  dispose: () => void;
}

export function createWaterSystem(): WaterSystem {
  const group = new THREE.Group();

  // Animated stylized tropical ocean
  const oceanGeo = new THREE.PlaneGeometry(780, 780, 64, 64);
  oceanGeo.rotateX(-Math.PI / 2);

  const oceanUniforms = {
    uTime: { value: 0 },
    uDeepColor: { value: new THREE.Color('#0c5c7c') },
    uShallowColor: { value: new THREE.Color('#2cb3bd') },
    uSunColor: { value: new THREE.Color('#fff2cc') },
    uDim: { value: 1.0 },
    uWaveScale: { value: 1.0 },
  };

  const oceanMat = new THREE.ShaderMaterial({
    uniforms: oceanUniforms,
    vertexShader: `
      uniform float uTime;
      uniform float uWaveScale;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vec3 p = position;
        float w1 = sin(p.x * 0.08 + uTime * 1.15) * 0.18 * uWaveScale;
        float w2 = cos(p.z * 0.095 + uTime * 0.92) * 0.15 * uWaveScale;
        float w3 = sin((p.x + p.z) * 0.14 - uTime * 1.45) * 0.08 * uWaveScale;
        p.y += w1 + w2 + w3;
        vWave = (w1 + w2 + w3);
        vec4 worldPos = modelMatrix * vec4(p, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSunColor;
      uniform float uDim;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        float dist = length(vWorldPos.xz);
        float shore = 1.0 - smoothstep(58.0, 118.0, dist);
        vec3 base = mix(uDeepColor, uShallowColor, shore * 0.85);
        float shimmer = pow(max(0.0, sin(vWorldPos.x * 0.45 + uTime * 1.8) * cos(vWorldPos.z * 0.42 - uTime * 1.5)), 6.0);
        float foam = smoothstep(0.22, 0.36, vWave) * shore * 0.38;
        float horizonFade = smoothstep(180.0, 380.0, dist);
        vec3 col = mix(base + shimmer * uSunColor * 0.18 + vec3(foam), uDeepColor * 0.95, horizonFade);
        col *= uDim;
        gl_FragColor = vec4(col, 0.90);
      }
    `,
    transparent: true,
    depthWrite: true,
  });

  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.y = WATER_LEVEL;
  oceanMesh.name = 'ocean_water';
  group.add(oceanMesh);

  // Subtle shoreline foam ring around main island
  const foamGeo = new THREE.RingGeometry(74, 83, 64);
  foamGeo.rotateX(-Math.PI / 2);
  const foamMat = new THREE.MeshBasicMaterial({
    color: '#e8fafc',
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  const foamMesh = new THREE.Mesh(foamGeo, foamMat);
  foamMesh.position.y = WATER_LEVEL + 0.08;
  group.add(foamMesh);

  // Crystal Lake water disc
  const lakeGeo = new THREE.CircleGeometry(LAKE_RADIUS + 0.8, 36);
  lakeGeo.rotateX(-Math.PI / 2);
  const lakeMat = new THREE.MeshPhysicalMaterial({
    color: '#32c7d4',
    roughness: 0.12,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.78,
  });
  const lakeMesh = new THREE.Mesh(lakeGeo, lakeMat);
  lakeMesh.position.set(LAKE_CENTER.x, LAKE_WATER_LEVEL, LAKE_CENTER.z);
  lakeMesh.name = 'crystal_lake';
  group.add(lakeMesh);

  // Waterfall cascading from cliff north of Crystal Lake into the lake
  const wfBaseY = LAKE_WATER_LEVEL;
  const wfTopY = Math.max(getTerrainHeight(33.5, -13), LAKE_WATER_LEVEL + 6.5);
  const wfHeight = wfTopY - wfBaseY + 1.2;
  const wfGeo = new THREE.PlaneGeometry(5.6, wfHeight, 8, 12);
  const wfUniforms = { uTime: { value: 0 } };
  const wfMat = new THREE.ShaderMaterial({
    uniforms: wfUniforms,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float streak1 = sin(vUv.x * 26.0) * 0.5 + 0.5;
        float flow = fract(vUv.y * 3.0 + uTime * 1.9);
        float foam = smoothstep(0.6, 1.0, flow) * 0.35 + (1.0 - vUv.y) * 0.35;
        vec3 col = mix(vec3(0.24, 0.78, 0.88), vec3(0.92, 0.99, 1.0), clamp(foam + streak1 * 0.18, 0.0, 1.0));
        float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
        gl_FragColor = vec4(col, 0.76 * edge);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const waterfall = new THREE.Mesh(wfGeo, wfMat);
  waterfall.position.set(34.5, wfBaseY + wfHeight * 0.5 - 0.2, -10.5);
  waterfall.rotation.y = 0.28;
  waterfall.rotation.x = 0.22;
  group.add(waterfall);

  // Waterfall mist particles
  const mistCount = 65;
  const mistPositions = new Float32Array(mistCount * 3);
  const mistSeeds = new Float32Array(mistCount);
  for (let i = 0; i < mistCount; i++) {
    mistPositions[i * 3] = 34.5 + (Math.random() - 0.5) * 6.5;
    mistPositions[i * 3 + 1] = wfBaseY + Math.random() * 2.8;
    mistPositions[i * 3 + 2] = -9.6 + (Math.random() - 0.5) * 3.5;
    mistSeeds[i] = Math.random();
  }
  const mistGeo = new THREE.BufferGeometry();
  mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPositions, 3));
  const mistMat = new THREE.PointsMaterial({
    color: '#e6fbff',
    size: 0.9,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const mistPoints = new THREE.Points(mistGeo, mistMat);
  group.add(mistPoints);

  // Small eastern river strip
  const riverGeo = new THREE.PlaneGeometry(34, 6.2, 8, 2);
  riverGeo.rotateX(-Math.PI / 2);
  const riverMesh = new THREE.Mesh(riverGeo, lakeMat);
  riverMesh.position.set(66, LAKE_WATER_LEVEL - 1.5, 8.2);
  riverMesh.rotation.z = -0.09;
  group.add(riverMesh);

  // Pooled rain ripple rings on Crystal Lake surface
  const ripples: { mesh: THREE.Mesh; age: number; maxAge: number }[] = [];
  const rippleGeo = new THREE.RingGeometry(0.18, 0.3, 18);
  rippleGeo.rotateX(-Math.PI / 2);
  for (let i = 0; i < 12; i++) {
    const rMat = new THREE.MeshBasicMaterial({
      color: '#e0f7ff',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const rm = new THREE.Mesh(rippleGeo, rMat);
    const a = Math.random() * Math.PI * 2;
    const rad = Math.random() * (LAKE_RADIUS - 3.5);
    rm.position.set(LAKE_CENTER.x + Math.cos(a) * rad, LAKE_WATER_LEVEL + 0.04, LAKE_CENTER.z + Math.sin(a) * rad);
    group.add(rm);
    ripples.push({ mesh: rm, age: Math.random() * 1.4, maxAge: 1.2 + Math.random() * 0.6 });
  }

  // Subtle underwater sparkling particles inside Crystal Lake
  const uwCount = 45;
  const uwPos = new Float32Array(uwCount * 3);
  for (let i = 0; i < uwCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const rad = Math.random() * (LAKE_RADIUS - 2.5);
    uwPos[i * 3] = LAKE_CENTER.x + Math.cos(a) * rad;
    uwPos[i * 3 + 1] = LAKE_WATER_LEVEL - 0.3 - Math.random() * 1.1;
    uwPos[i * 3 + 2] = LAKE_CENTER.z + Math.sin(a) * rad;
  }
  const uwGeo = new THREE.BufferGeometry();
  uwGeo.setAttribute('position', new THREE.BufferAttribute(uwPos, 3));
  const uwMat = new THREE.PointsMaterial({
    color: '#baf7ff',
    size: 0.24,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const uwPoints = new THREE.Points(uwGeo, uwMat);
  group.add(uwPoints);

  const update = (time: number, dt: number, weatherDarkness: number, isRaining = false) => {
    oceanUniforms.uTime.value = time;
    oceanUniforms.uDim.value = weatherDarkness;
    wfUniforms.uTime.value = time;

    foamMesh.scale.setScalar(1 + Math.sin(time * 0.9) * 0.025);
    foamMat.opacity = (0.16 + Math.sin(time * 1.4) * 0.08) * weatherDarkness;

    const attr = mistGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < mistCount; i++) {
      let y = attr.getY(i) + dt * (0.9 + mistSeeds[i] * 0.7);
      if (y > wfBaseY + 3.4) {
        y = wfBaseY + 0.1;
        attr.setX(i, 34.5 + (Math.random() - 0.5) * 6.5);
        attr.setZ(i, -9.6 + (Math.random() - 0.5) * 3.5);
      }
      attr.setY(i, y);
    }
    attr.needsUpdate = true;

    // Rain ripples on Crystal Lake
    for (const rp of ripples) {
      const mat = rp.mesh.material as THREE.MeshBasicMaterial;
      if (!isRaining) {
        mat.opacity = 0;
        rp.mesh.visible = false;
        continue;
      }
      rp.mesh.visible = true;
      rp.age += dt;
      if (rp.age >= rp.maxAge) {
        rp.age = 0;
        const a = Math.random() * Math.PI * 2;
        const rad = Math.random() * (LAKE_RADIUS - 3.5);
        rp.mesh.position.set(
          LAKE_CENTER.x + Math.cos(a) * rad,
          LAKE_WATER_LEVEL + 0.04,
          LAKE_CENTER.z + Math.sin(a) * rad
        );
      }
      const p = rp.age / rp.maxAge;
      rp.mesh.scale.setScalar(0.5 + p * 3.2);
      mat.opacity = (1 - p) * 0.45;
    }

    // Gentle rising underwater particles
    const uwAttr = uwGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < uwCount; i++) {
      let y = uwAttr.getY(i) + dt * 0.18;
      if (y > LAKE_WATER_LEVEL - 0.1) y = LAKE_WATER_LEVEL - 1.3;
      uwAttr.setY(i, y);
    }
    uwAttr.needsUpdate = true;
  };

  const dispose = () => {
    oceanGeo.dispose();
    oceanMat.dispose();
    foamGeo.dispose();
    foamMat.dispose();
    lakeGeo.dispose();
    lakeMat.dispose();
    wfGeo.dispose();
    wfMat.dispose();
    mistGeo.dispose();
    mistMat.dispose();
    riverGeo.dispose();
    rippleGeo.dispose();
    ripples.forEach((r) => (r.mesh.material as THREE.Material).dispose());
    uwGeo.dispose();
    uwMat.dispose();
  };

  const setOceanStyle = (deepHex: string, shallowHex: string, waveScale = 1.0) => {
    oceanUniforms.uDeepColor.value.set(deepHex);
    oceanUniforms.uShallowColor.value.set(shallowHex);
    oceanUniforms.uWaveScale.value = Math.max(0.4, Math.min(2.6, waveScale));
  };

  return { group, update, setOceanStyle, dispose };
}
