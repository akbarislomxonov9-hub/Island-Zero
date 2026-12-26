import * as THREE from 'three';
import type { CharacterAnimState, CharacterCustomization } from '../types';

export interface RiggedCharacter {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
  mouth: THREE.Mesh;
  carryProp: THREE.Mesh;
  toolAxe: THREE.Group;
  updateAppearance: (c: CharacterCustomization) => void;
  updateAnimation: (state: CharacterAnimState, dt: number, speed: number, time: number) => void;
  dispose: () => void;
}

export function createCharacter(initial: CharacterCustomization): RiggedCharacter {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({ color: initial.skinTone, roughness: 0.65, metalness: 0.02 });
  const outfitMat = new THREE.MeshStandardMaterial({ color: initial.outfitColor, roughness: 0.72, metalness: 0.04 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: '#394652', roughness: 0.85, metalness: 0.02 });
  const bootMat = new THREE.MeshStandardMaterial({ color: '#4a3121', roughness: 0.8, metalness: 0.05 });
  const hairMat = new THREE.MeshStandardMaterial({ color: initial.hairColor, roughness: 0.82, metalness: 0.02 });
  const packMat = new THREE.MeshStandardMaterial({ color: '#7a5230', roughness: 0.75, metalness: 0.05 });
  const packAccentMat = new THREE.MeshStandardMaterial({ color: '#d8a24a', roughness: 0.45, metalness: 0.25 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#1b1d24', roughness: 0.2 });
  const mouthMat = new THREE.MeshStandardMaterial({ color: '#a84a48', roughness: 0.5 });

  // Torso (layered explorer tunic + belt + scarf)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.38, 6, 12), outfitMat);
  torso.position.y = 1.04;
  torso.scale.set(1.05, 1.0, 0.82);
  torso.castShadow = true;
  bodyPivot.add(torso);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.295, 0.1, 12), bootMat);
  belt.position.y = 0.83;
  belt.scale.set(1.05, 1, 0.82);
  bodyPivot.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.05), packAccentMat);
  buckle.position.set(0, 0.83, 0.245);
  bodyPivot.add(buckle);

  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.055, 6, 14), packAccentMat);
  scarf.position.set(0, 1.32, 0);
  scarf.rotation.x = Math.PI / 2;
  bodyPivot.add(scarf);

  // Backpack group (supports 3 styles)
  const backpackGroup = new THREE.Group();
  backpackGroup.position.set(0, 1.06, -0.26);
  bodyPivot.add(backpackGroup);

  const buildBackpack = (style: CharacterCustomization['backpackStyle']) => {
    while (backpackGroup.children.length > 0) backpackGroup.remove(backpackGroup.children[0]);
    if (style === 'compact') {
      packMat.color.set('#3d6a78');
      const main = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.16), packMat);
      main.castShadow = true;
      backpackGroup.add(main);
    } else if (style === 'canvas') {
      packMat.color.set('#8f6f47');
      const main = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 0.2), packMat);
      main.castShadow = true;
      backpackGroup.add(main);
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.4, 10), packAccentMat);
      roll.rotation.z = Math.PI / 2;
      roll.position.set(0, 0.25, -0.01);
      backpackGroup.add(roll);
    } else {
      packMat.color.set('#6e482b');
      const main = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.24), packMat);
      main.castShadow = true;
      backpackGroup.add(main);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.44, 10), packAccentMat);
      top.rotation.z = Math.PI / 2;
      top.position.set(0, 0.28, -0.02);
      backpackGroup.add(top);
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.08), packAccentMat);
      pocket.position.set(0, -0.08, -0.14);
      backpackGroup.add(pocket);
    }
  };
  buildBackpack(initial.backpackStyle);

  // Head group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.38, 0);
  bodyPivot.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.275, 16, 14), skinMat);
  head.position.y = 0.26;
  head.castShadow = true;
  headGroup.add(head);

  // Cute stylized ears
  const earGeo = new THREE.SphereGeometry(0.06, 8, 8);
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.position.set(-0.27, 0.25, 0);
  const earR = new THREE.Mesh(earGeo, skinMat);
  earR.position.set(0.27, 0.25, 0);
  headGroup.add(earL, earR);

  // Eyes (sclera + animated blinking pupil)
  const scleraGeo = new THREE.SphereGeometry(0.055, 10, 10);
  const scleraL = new THREE.Mesh(scleraGeo, whiteMat);
  scleraL.position.set(-0.095, 0.28, 0.235);
  scleraL.scale.set(1, 1.15, 0.6);
  const scleraR = scleraL.clone();
  scleraR.position.x = 0.095;
  headGroup.add(scleraL, scleraR);

  const pupilGeo = new THREE.SphereGeometry(0.032, 8, 8);
  const leftEye = new THREE.Mesh(pupilGeo, eyeMat);
  leftEye.position.set(-0.095, 0.28, 0.262);
  const rightEye = new THREE.Mesh(pupilGeo, eyeMat);
  rightEye.position.set(0.095, 0.28, 0.262);
  headGroup.add(leftEye, rightEye);

  // Nose & mouth
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), skinMat);
  nose.position.set(0, 0.22, 0.275);
  headGroup.add(nose);

  const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.08, 4, 8), mouthMat);
  mouth.rotation.z = Math.PI / 2;
  mouth.position.set(0, 0.145, 0.242);
  headGroup.add(mouth);

  // Hair group
  const hairGroup = new THREE.Group();
  headGroup.add(hairGroup);

  const buildHair = (style: CharacterCustomization['hairStyle']) => {
    while (hairGroup.children.length > 0) hairGroup.remove(hairGroup.children[0]);
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.288, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat
    );
    cap.position.y = 0.275;
    cap.castShadow = true;
    hairGroup.add(cap);

    if (style === 'explorer') {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.04, 16), packMat);
      brim.position.y = 0.44;
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.18, 14), packMat);
      crown.position.y = 0.52;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.282, 0.282, 0.05, 14), packAccentMat);
      band.position.y = 0.47;
      brim.castShadow = true;
      crown.castShadow = true;
      hairGroup.add(brim, crown, band);
    } else if (style === 'curly') {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), hairMat);
        puff.position.set(Math.cos(a) * 0.18, 0.44 + (i % 2) * 0.04, Math.sin(a) * 0.16);
        puff.castShadow = true;
        hairGroup.add(puff);
      }
    } else if (style === 'ponytail') {
      const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.22, 6, 8), hairMat);
      tail.position.set(0, 0.25, -0.32);
      tail.rotation.x = 0.5;
      tail.castShadow = true;
      hairGroup.add(tail);
    } else {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.18, 8), hairMat);
      tuft.position.set(0.06, 0.56, 0.12);
      tuft.rotation.x = 0.3;
      hairGroup.add(tuft);
    }
  };
  buildHair(initial.hairStyle);

  // Arms
  const makeArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.36, 1.24, 0);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.3, 6, 10), outfitMat);
    upper.position.y = -0.18;
    upper.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), skinMat);
    hand.position.y = -0.39;
    pivot.add(upper, hand);
    bodyPivot.add(pivot);
    return pivot;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Carry resource prop attached in front of arms
  const carryProp = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, 0.55, 8),
    new THREE.MeshStandardMaterial({ color: '#9c6239', roughness: 0.85 })
  );
  carryProp.rotation.z = Math.PI / 2;
  carryProp.position.set(0, 1.04, 0.44);
  carryProp.visible = false;
  bodyPivot.add(carryProp);

  // Stone Axe attached to right hand for collecting/building
  const toolAxe = new THREE.Group();
  toolAxe.position.set(0, -0.4, 0.12);
  toolAxe.rotation.x = Math.PI / 2.2;
  const axeHandle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.03, 0.58, 6),
    new THREE.MeshStandardMaterial({ color: '#7a4d2c', roughness: 0.85 })
  );
  axeHandle.position.y = 0.22;
  const axeHead = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.14, 0.06),
    new THREE.MeshStandardMaterial({ color: '#8f98a6', roughness: 0.45, metalness: 0.4 })
  );
  axeHead.position.set(0, 0.46, 0.06);
  toolAxe.add(axeHandle, axeHead);
  toolAxe.visible = false;
  rightArm.add(toolAxe);

  // Legs
  const makeLeg = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.14, 0.72, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.34, 6, 10), pantsMat);
    leg.position.y = -0.26;
    leg.castShadow = true;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.3), bootMat);
    boot.position.set(0, -0.58, 0.05);
    boot.castShadow = true;
    pivot.add(leg, boot);
    bodyPivot.add(pivot);
    return pivot;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Ground contact shadow plane
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 64;
  shadowCanvas.height = 64;
  const sctx = shadowCanvas.getContext('2d')!;
  const grad = sctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(0,0,0,0.42)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 64, 64);
  const shadowTex = new THREE.CanvasTexture(shadowCanvas);
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.04;
  root.add(contactShadow);

  // Smooth animation state
  let animPhase = 0;
  let nextBlink = 2.5;
  let blinkAmount = 0;

  const updateAppearance = (c: CharacterCustomization) => {
    skinMat.color.set(c.skinTone);
    outfitMat.color.set(c.outfitColor);
    hairMat.color.set(c.hairColor);
    buildHair(c.hairStyle);
    buildBackpack(c.backpackStyle);
  };

  const damp = THREE.MathUtils.damp;

  const updateAnimation = (state: CharacterAnimState, dt: number, speed: number, time: number) => {
    animPhase += dt * (state === 'run' ? 12.5 : state === 'walk' ? 8.2 : state === 'swim' ? 6.0 : 2.6);

    // Natural eye blinking
    nextBlink -= dt;
    if (nextBlink <= 0) {
      blinkAmount = 1;
      nextBlink = 2.6 + Math.random() * 2.8;
    }
    blinkAmount = Math.max(0, blinkAmount - dt * 8);
    const eyeScaleY = 1 - Math.sin(blinkAmount * Math.PI) * 0.88;
    leftEye.scale.y = eyeScaleY;
    rightEye.scale.y = eyeScaleY;

    // Default targets
    let lLegX = 0, rLegX = 0, lArmX = 0, rArmX = 0, lArmZ = 0.08, rArmZ = -0.08;
    let bodyY = 0, bodyRotX = 0, bodyRotZ = 0, headRotX = 0;
    let showAxe = false;
    let showCarry = false;
    mouth.scale.set(1, 1, 1);

    if (state === 'idle') {
      bodyY = Math.sin(time * 2.1) * 0.025;
      lArmX = Math.sin(time * 1.4) * 0.04;
      rArmX = -Math.sin(time * 1.4) * 0.04;
    } else if (state === 'walk') {
      const s = Math.sin(animPhase);
      const amp = Math.min(1, speed / 4.5) * 0.62;
      lLegX = s * amp;
      rLegX = -s * amp;
      lArmX = -s * amp * 0.8;
      rArmX = s * amp * 0.8;
      bodyY = Math.abs(Math.cos(animPhase)) * 0.06;
      bodyRotX = 0.05;
    } else if (state === 'run') {
      const s = Math.sin(animPhase);
      lLegX = s * 0.95;
      rLegX = -s * 0.95;
      lArmX = -s * 1.05;
      rArmX = s * 1.05;
      bodyY = Math.abs(Math.cos(animPhase)) * 0.11;
      bodyRotX = 0.16;
      mouth.scale.set(1.2, 1.5, 1);
    } else if (state === 'jump') {
      lLegX = -0.45;
      rLegX = 0.35;
      lArmX = -0.9;
      rArmX = -0.7;
      lArmZ = 0.32;
      rArmZ = -0.32;
      bodyY = 0.05;
    } else if (state === 'land') {
      bodyY = -0.14;
      bodyRotX = 0.18;
      lLegX = -0.3;
      rLegX = -0.3;
    } else if (state === 'swim') {
      bodyRotX = 0.95;
      bodyY = -0.32 + Math.sin(time * 3) * 0.05;
      const s = Math.sin(animPhase);
      lArmX = -1.6 + s * 0.55;
      rArmX = -1.6 - s * 0.55;
      lArmZ = 0.45 + Math.cos(animPhase) * 0.3;
      rArmZ = -0.45 - Math.cos(animPhase) * 0.3;
      lLegX = s * 0.45;
      rLegX = -s * 0.45;
      headRotX = -0.68;
    } else if (state === 'collect' || state === 'build') {
      showAxe = true;
      const swing = Math.sin(time * 13);
      rArmX = -1.1 + swing * 0.9;
      lArmX = -0.45;
      bodyRotX = 0.18 + Math.max(0, swing) * 0.12;
      headRotX = 0.15;
    } else if (state === 'carry') {
      showCarry = true;
      const s = Math.sin(animPhase * 0.7);
      lLegX = s * 0.45;
      rLegX = -s * 0.45;
      lArmX = -1.25;
      rArmX = -1.25;
      lArmZ = -0.18;
      rArmZ = 0.18;
    } else if (state === 'eat' || state === 'drink') {
      rArmX = -1.55 + Math.sin(time * 9) * 0.18;
      rArmZ = 0.25;
      headRotX = -0.12 + Math.sin(time * 9) * 0.06;
      mouth.scale.set(0.9, 1.8, 1);
    } else if (state === 'sit') {
      bodyY = -0.34;
      lLegX = -1.45;
      rLegX = -1.45;
      lArmX = -0.4;
      rArmX = -0.4;
    } else if (state === 'sleep') {
      bodyY = -0.48;
      bodyRotX = -1.48;
      lArmZ = 0.35;
      rArmZ = -0.35;
      leftEye.scale.y = 0.1;
      rightEye.scale.y = 0.1;
    }

    toolAxe.visible = showAxe;
    carryProp.visible = showCarry;

    leftLeg.rotation.x = damp(leftLeg.rotation.x, lLegX, 12, dt);
    rightLeg.rotation.x = damp(rightLeg.rotation.x, rLegX, 12, dt);
    leftArm.rotation.x = damp(leftArm.rotation.x, lArmX, 12, dt);
    rightArm.rotation.x = damp(rightArm.rotation.x, rArmX, 12, dt);
    leftArm.rotation.z = damp(leftArm.rotation.z, lArmZ, 12, dt);
    rightArm.rotation.z = damp(rightArm.rotation.z, rArmZ, 12, dt);
    bodyPivot.position.y = damp(bodyPivot.position.y, bodyY, 10, dt);
    bodyPivot.rotation.x = damp(bodyPivot.rotation.x, bodyRotX, 10, dt);
    bodyPivot.rotation.z = damp(bodyPivot.rotation.z, bodyRotZ, 10, dt);
    headGroup.rotation.x = damp(headGroup.rotation.x, headRotX, 10, dt);
  };

  const dispose = () => {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
        else m.material?.dispose();
      }
    });
    shadowTex.dispose();
  };

  return {
    root,
    bodyPivot,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    leftEye,
    rightEye,
    mouth,
    carryProp,
    toolAxe,
    updateAppearance,
    updateAnimation,
    dispose,
  };
}
