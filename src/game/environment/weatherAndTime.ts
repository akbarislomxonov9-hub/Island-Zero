import * as THREE from 'three';
import type { DensityLevel, RegionId, TimePhase, WeatherType } from '../types';
import { DARK_JUNGLE_CENTER } from '../world/terrain';

export interface BiomeAtmosphereOverride {
  top: string;
  horizon: string;
  fogColor: string;
  fogDensity: number;
  hideClouds?: boolean;
  hideRain?: boolean;
  hideFireflies?: boolean;
}

export interface EnvironmentSystem {
  group: THREE.Group;
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  fillLight: THREE.DirectionalLight;
  setQuality: (weatherQ: DensityLevel, particleQ: DensityLevel) => void;
  setBiomeOverride: (override: BiomeAtmosphereOverride | null) => void;
  update: (
    timeOfDay: number,
    weather: WeatherType,
    elapsed: number,
    dt: number,
    playerPos: THREE.Vector3,
    region?: RegionId,
    windDirX?: number,
    windDirZ?: number,
    shootingStarActive?: boolean
  ) => { phase: TimePhase; skyBrightness: number };
  dispose: () => void;
}

export function getTimePhase(timeOfDay: number): TimePhase {
  if (timeOfDay >= 5 && timeOfDay < 11) return 'morning';
  if (timeOfDay >= 11 && timeOfDay < 17) return 'afternoon';
  if (timeOfDay >= 17 && timeOfDay < 20.5) return 'evening';
  return 'night';
}

export function createEnvironmentSystem(scene: THREE.Scene, shadowsEnabled: boolean): EnvironmentSystem {
  const group = new THREE.Group();

  // Gradient sky dome
  const skyGeo = new THREE.SphereGeometry(420, 24, 16);
  const skyUniforms = {
    uTopColor: { value: new THREE.Color('#2a8ad4') },
    uHorizonColor: { value: new THREE.Color('#bfe9ff') },
    uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.3).normalize() },
    uSunColor: { value: new THREE.Color('#ffe8a3') },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      varying vec3 vWorldPosition;
      void main() {
        vec3 dir = normalize(vWorldPosition);
        float h = pow(max(dir.y, 0.0), 0.55);
        vec3 col = mix(uHorizonColor, uTopColor, h);
        float sunAmt = max(dot(dir, uSunDir), 0.0);
        col += uSunColor * pow(sunAmt, 36.0) * 0.65;
        col += uSunColor * pow(sunAmt, 5.0) * 0.16;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyMesh);

  // Fog matched dynamically to horizon
  scene.fog = new THREE.FogExp2('#bfe9ff', 0.0042);

  // Lighting rig (warm key, cool hemisphere fill, soft rim fill)
  const sunLight = new THREE.DirectionalLight('#fff2d6', 2.0);
  sunLight.castShadow = shadowsEnabled;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 260;
  const d = 92;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.03;
  group.add(sunLight);
  group.add(sunLight.target);

  const hemiLight = new THREE.HemisphereLight('#8ad8ff', '#5e7340', 0.92);
  group.add(hemiLight);

  const fillLight = new THREE.DirectionalLight('#9bc8ff', 0.42);
  fillLight.position.set(-60, 45, -50);
  group.add(fillLight);

  // Visible Sun & Moon discs
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(9, 14, 14),
    new THREE.MeshBasicMaterial({ color: '#fff3b8' })
  );
  group.add(sunDisc);

  const moonDisc = new THREE.Mesh(
    new THREE.SphereGeometry(6.5, 14, 14),
    new THREE.MeshBasicMaterial({ color: '#d8e9ff' })
  );
  group.add(moonDisc);

  // Stylized floating clouds
  const cloudsGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.95,
    metalness: 0.0,
    transparent: true,
    opacity: 0.92,
  });
  const clouds: { mesh: THREE.Group; speed: number; angle: number; radius: number; y: number }[] = [];
  for (let i = 0; i < 16; i++) {
    const cg = new THREE.Group();
    const puffs = 3 + (i % 3);
    for (let p = 0; p < puffs; p++) {
      const r = 4.2 + Math.random() * 4.5;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 7), cloudMat);
      puff.position.set((p - 1.2) * 5.2, Math.random() * 1.8, (Math.random() - 0.5) * 3.5);
      puff.scale.set(1.3, 0.55, 0.95);
      cg.add(puff);
    }
    const angle = (i / 16) * Math.PI * 2;
    const radius = 65 + (i % 4) * 34;
    const y = 46 + (i % 3) * 9;
    cg.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    cloudsGroup.add(cg);
    clouds.push({ mesh: cg, speed: 0.008 + Math.random() * 0.01, angle, radius, y });
  }
  group.add(cloudsGroup);

  // Stars visible at night
  const starCount = 420;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(Math.random() * 0.85 + 0.1);
    const r = 340;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: '#eef6ff', size: 1.9, transparent: true, opacity: 0 });
  const stars = new THREE.Points(starGeo, starMat);
  group.add(stars);

  // Fireflies around Dark Jungle & Forest (glow at evening/night)
  const ffCount = 70;
  const ffPos = new Float32Array(ffCount * 3);
  const ffBase = new Float32Array(ffCount * 3);
  for (let i = 0; i < ffCount; i++) {
    const inJungle = i < 45;
    const cx = inJungle ? DARK_JUNGLE_CENTER.x : -10;
    const cz = inJungle ? DARK_JUNGLE_CENTER.z : 14;
    const spread = inJungle ? 24 : 26;
    const x = cx + (Math.random() - 0.5) * spread * 2;
    const z = cz + (Math.random() - 0.5) * spread * 2;
    const y = 4.6 + Math.random() * 4.5;
    ffBase[i * 3] = x;
    ffBase[i * 3 + 1] = y;
    ffBase[i * 3 + 2] = z;
    ffPos[i * 3] = x;
    ffPos[i * 3 + 1] = y;
    ffPos[i * 3 + 2] = z;
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  const ffMat = new THREE.PointsMaterial({
    color: '#ffe26a',
    size: 0.45,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const fireflies = new THREE.Points(ffGeo, ffMat);
  group.add(fireflies);

  // Rain streaks following player
  const rainCount = 520;
  const rainPos = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPos[i * 3] = (Math.random() - 0.5) * 60;
    rainPos[i * 3 + 1] = Math.random() * 34;
    rainPos[i * 3 + 2] = (Math.random() - 0.5) * 60;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.PointsMaterial({
    color: '#b8e3ff',
    size: 0.34,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const rainPoints = new THREE.Points(rainGeo, rainMat);
  group.add(rainPoints);

  // Rainbow arc appearing gently during post_rain weather
  const rainbowGeo = new THREE.TorusGeometry(185, 8.5, 8, 64, Math.PI);
  const rainbowMat = new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 0.0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float t = vUv.y;
        vec3 col = 0.5 + 0.5 * cos(6.28318 * (t * 0.8 + vec3(0.0, 0.33, 0.67)));
        float edge = smoothstep(0.0, 0.18, t) * smoothstep(1.0, 0.82, t);
        float ends = smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x);
        gl_FragColor = vec4(col, uOpacity * edge * ends * 0.48);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const rainbowMesh = new THREE.Mesh(rainbowGeo, rainbowMat);
  rainbowMesh.position.set(0, -10, -210);
  rainbowMesh.visible = false;
  group.add(rainbowMesh);

  // Shooting star streak for night events
  const starStreakGeo = new THREE.CylinderGeometry(0.18, 0.02, 22, 6);
  starStreakGeo.rotateZ(Math.PI * 0.38);
  const starStreakMat = new THREE.MeshBasicMaterial({
    color: '#fff8d6',
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const shootingStar = new THREE.Mesh(starStreakGeo, starStreakMat);
  shootingStar.visible = false;
  group.add(shootingStar);

  let weatherQuality: DensityLevel = 'high';
  let particleQuality: DensityLevel = 'high';
  let starProgress = 0;

  let biomeOverride: BiomeAtmosphereOverride | null = null;
  const _ovTop = new THREE.Color();
  const _ovHor = new THREE.Color();
  const _ovFog = new THREE.Color();

  const setBiomeOverride = (override: BiomeAtmosphereOverride | null) => {
    biomeOverride = override;
    const showClouds = !override?.hideClouds;
    for (const cl of clouds) cl.mesh.visible = showClouds;
    if (override?.hideRain) rainPoints.visible = false;
    if (override?.hideFireflies) ffMat.opacity = 0;
  };

  const setQuality = (wQ: DensityLevel, pQ: DensityLevel) => {
    weatherQuality = wQ;
    particleQuality = pQ;
    rainGeo.setDrawRange(0, pQ === 'low' ? 180 : pQ === 'medium' ? 350 : rainCount);
    ffGeo.setDrawRange(0, pQ === 'low' ? 24 : pQ === 'medium' ? 48 : ffCount);
  };

  // Preallocated colors to avoid GC in loop
  const cTop = new THREE.Color();
  const cHor = new THREE.Color();
  const cSun = new THREE.Color();
  const cDayTop = new THREE.Color('#2588d6');
  const cDayHor = new THREE.Color('#b8e6ff');
  const cDawnTop = new THREE.Color('#395694');
  const cDawnHor = new THREE.Color('#ffb980');
  const cDuskTop = new THREE.Color('#2f2f6b');
  const cDuskHor = new THREE.Color('#ff8f61');
  const cNightTop = new THREE.Color('#091326');
  const cNightHor = new THREE.Color('#192d4a');
  const cCloudy = new THREE.Color('#7a8e9c');
  const cFoggy = new THREE.Color('#b7c7cf');

  const update = (
    timeOfDay: number,
    weather: WeatherType,
    elapsed: number,
    dt: number,
    playerPos: THREE.Vector3,
    region: RegionId = 'sunny_beach',
    windDirX = 0.7,
    windDirZ = 0.3,
    shootingStarActive = false
  ) => {
    const phase = getTimePhase(timeOfDay);
    // Sun angle: 6:00 sunrise, 12:00 zenith, 18:00 sunset
    const sunAngle = ((timeOfDay - 6) / 12) * Math.PI;
    const sunY = Math.sin(sunAngle);
    const sunX = Math.cos(sunAngle);
    const sunZ = 0.32;

    const dir = new THREE.Vector3(sunX, Math.max(-0.4, sunY), sunZ).normalize();
    skyUniforms.uSunDir.value.copy(dir);

    sunLight.position.set(playerPos.x + sunX * 110, Math.max(12, sunY * 130), playerPos.z + sunZ * 90);
    sunLight.target.position.copy(playerPos);

    sunDisc.position.set(dir.x * 320, dir.y * 320, dir.z * 320);
    sunDisc.visible = sunY > -0.05 && weather !== 'rainy';

    moonDisc.position.set(-dir.x * 310, Math.max(20, -dir.y * 310), -dir.z * 310);
    moonDisc.visible = sunY < 0.08;

    // Sky palette blending
    if (timeOfDay >= 5 && timeOfDay < 8) {
      const t = (timeOfDay - 5) / 3;
      cTop.copy(cDawnTop).lerp(cDayTop, t);
      cHor.copy(cDawnHor).lerp(cDayHor, t);
      cSun.set('#ffd291');
    } else if (timeOfDay >= 8 && timeOfDay < 16.5) {
      cTop.copy(cDayTop);
      cHor.copy(cDayHor);
      cSun.set('#fff4cc');
    } else if (timeOfDay >= 16.5 && timeOfDay < 20) {
      const t = (timeOfDay - 16.5) / 3.5;
      cTop.copy(cDayTop).lerp(cDuskTop, t);
      cHor.copy(cDayHor).lerp(cDuskHor, t);
      cSun.set('#ff9e5e');
    } else {
      cTop.copy(cNightTop);
      cHor.copy(cNightHor);
      cSun.set('#b7d2ff');
    }

    // Weather modifier
    let fogDensity = 0.0038;
    let weatherDim = 1.0;
    if (weather === 'cloudy') {
      cTop.lerp(cCloudy, 0.45);
      cHor.lerp(cCloudy, 0.35);
      weatherDim = 0.82;
      fogDensity = 0.0052;
    } else if (weather === 'rainy') {
      cTop.lerp(cCloudy, 0.65);
      cHor.lerp(cCloudy, 0.55);
      weatherDim = 0.65;
      fogDensity = 0.0074;
    } else if (weather === 'foggy') {
      cTop.lerp(cFoggy, 0.55);
      cHor.lerp(cFoggy, 0.68);
      weatherDim = 0.78;
      fogDensity = weatherQuality === 'low' ? 0.0085 : 0.0122;
    } else if (weather === 'post_rain') {
      cTop.lerp(new THREE.Color('#2ba4f0'), 0.25);
      cHor.lerp(new THREE.Color('#d8f5ff'), 0.28);
      weatherDim = 1.04;
      fogDensity = 0.0034;
    }

    // Region-dependent subtle atmospheric fog (morning mist, jungle humidity, mountain haze)
    if (region === 'dark_jungle') fogDensity += 0.0024;
    else if (region === 'mountain_peak') fogDensity += 0.0018;
    else if (phase === 'morning' && weather !== 'rainy') fogDensity += 0.0012;

    if (biomeOverride) {
      _ovTop.set(biomeOverride.top);
      _ovHor.set(biomeOverride.horizon);
      _ovFog.set(biomeOverride.fogColor);
      cTop.copy(_ovTop);
      cHor.copy(_ovHor);
      fogDensity = biomeOverride.fogDensity;
      skyUniforms.uTopColor.value.copy(cTop);
      skyUniforms.uHorizonColor.value.copy(cHor);
      skyUniforms.uSunColor.value.copy(cSun);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(_ovFog);
        scene.fog.density = THREE.MathUtils.damp(scene.fog.density, fogDensity, 2.5, dt);
      }
    } else {
      skyUniforms.uTopColor.value.copy(cTop);
      skyUniforms.uHorizonColor.value.copy(cHor);
      skyUniforms.uSunColor.value.copy(cSun);

      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(cHor);
        scene.fog.density = THREE.MathUtils.damp(scene.fog.density, fogDensity, 1.0, dt);
      }
    }

    const dayFactor = biomeOverride?.hideClouds ? 0.65 : THREE.MathUtils.clamp((sunY + 0.15) / 0.55, 0, 1);
    sunLight.intensity = (0.28 + dayFactor * 1.9) * weatherDim;
    sunLight.color.copy(cSun);
    hemiLight.intensity = (0.38 + dayFactor * 0.62) * weatherDim;
    hemiLight.color.copy(cHor);

    // Clouds drift smoothly
    cloudMat.color.copy(cHor).lerp(new THREE.Color('#ffffff'), weather === 'rainy' ? 0.18 : 0.62);
    for (const cl of clouds) {
      cl.angle += cl.speed * dt;
      cl.mesh.position.set(
        Math.cos(cl.angle) * cl.radius,
        cl.y + Math.sin(elapsed * 0.3 + cl.angle) * 0.7,
        Math.sin(cl.angle) * cl.radius
      );
    }

    // Stars & fireflies
    const nightAmt = biomeOverride?.hideClouds ? 0 : 1 - dayFactor;
    starMat.opacity = biomeOverride?.hideClouds ? 0 : nightAmt * (weather === 'rainy' || weather === 'cloudy' ? 0.25 : 0.9);
    ffMat.opacity = biomeOverride?.hideFireflies ? 0 : Math.max(nightAmt * 0.85, 0.22);

    const ffAttr = ffGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < ffCount; i++) {
      ffAttr.setX(i, ffBase[i * 3] + Math.sin(elapsed * 0.9 + i) * 1.2);
      ffAttr.setY(i, ffBase[i * 3 + 1] + Math.sin(elapsed * 1.7 + i * 2) * 0.55);
      ffAttr.setZ(i, ffBase[i * 3 + 2] + Math.cos(elapsed * 0.8 + i) * 1.2);
    }
    ffAttr.needsUpdate = true;

    // Rain animation (with wind slant & particle quality)
    const targetRainOp =
      !biomeOverride?.hideRain && weather === 'rainy' && weatherQuality !== 'low'
        ? particleQuality === 'high'
          ? 0.72
          : 0.48
        : !biomeOverride?.hideRain && weather === 'rainy'
          ? 0.38
          : 0;
    rainMat.opacity = THREE.MathUtils.damp(rainMat.opacity, targetRainOp, 1.8, dt);
    rainPoints.visible = !biomeOverride?.hideRain && rainMat.opacity > 0.02;
    if (rainPoints.visible) {
      rainPoints.position.set(playerPos.x, Math.max(0, playerPos.y - 4), playerPos.z);
      const rAttr = rainGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < rainCount; i++) {
        let x = rAttr.getX(i) + windDirX * dt * 5.2;
        let y = rAttr.getY(i) - dt * 28;
        let z = rAttr.getZ(i) + windDirZ * dt * 5.2;
        if (y < 0) {
          y = 32;
          x = (Math.random() - 0.5) * 60;
          z = (Math.random() - 0.5) * 60;
        }
        rAttr.setXYZ(i, x, y, z);
      }
      rAttr.needsUpdate = true;
    }

    // Rainbow arc fade in/out during post_rain daylight
    const targetRainbow = weather === 'post_rain' && dayFactor > 0.25 ? 0.92 : 0.0;
    rainbowMat.uniforms.uOpacity.value = THREE.MathUtils.damp(
      rainbowMat.uniforms.uOpacity.value,
      targetRainbow,
      0.8,
      dt
    );
    rainbowMesh.visible = rainbowMat.uniforms.uOpacity.value > 0.02;

    // Shooting star streak animation at night
    if (shootingStarActive && nightAmt > 0.35) {
      starProgress += dt * 0.65;
      shootingStar.visible = starProgress < 1.0;
      starStreakMat.opacity = Math.sin(Math.min(1, starProgress) * Math.PI) * 0.9;
      shootingStar.position.set(
        playerPos.x - 160 + starProgress * 320,
        145 - starProgress * 55,
        playerPos.z - 220
      );
    } else {
      starProgress = 0;
      shootingStar.visible = false;
    }

    return { phase, skyBrightness: (0.45 + dayFactor * 0.55) * weatherDim };
  };

  const dispose = () => {
    skyGeo.dispose();
    skyMat.dispose();
    starGeo.dispose();
    starMat.dispose();
    ffGeo.dispose();
    ffMat.dispose();
    rainGeo.dispose();
    rainMat.dispose();
    rainbowGeo.dispose();
    rainbowMat.dispose();
    starStreakGeo.dispose();
    starStreakMat.dispose();
    cloudMat.dispose();
  };

  return { group, sunLight, hemiLight, fillLight, setQuality, setBiomeOverride, update, dispose };
}
