import * as THREE from 'three';
import { BossId, CharacterConfig, LloydFormId, WeaponType } from '../types/game';
import { LLOYD_FORMS } from '../data/characters';

export interface NinjaRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  headGroup: THREE.Group;
  scarf: THREE.Object3D | null;
  spinjitzuGroup: THREE.Group;
  auraRing: THREE.Mesh;
  floatingHalo: THREE.Object3D | null;
  spinWeapons: THREE.Object3D[];
  dragonWings: THREE.Object3D[];
}

export interface DragonRig {
  root: THREE.Group;
  head: THREE.Group;
  segments: THREE.Group[];
  wings: THREE.Object3D[];
}

export interface BossRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  extraLeftArm?: THREE.Group;
  extraRightArm?: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  headGroup: THREE.Group;
  weaponPivot: THREE.Group;
  auraRing: THREE.Mesh;
  hitFlashMaterials: THREE.MeshStandardMaterial[];
}

function matStandard(
  color: string | number,
  opts?: {
    roughness?: number;
    metalness?: number;
    emissive?: string | number;
    emissiveIntensity?: number;
    flatShading?: boolean;
  }
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts?.roughness ?? 0.45,
    metalness: opts?.metalness ?? 0.15,
    emissive: opts?.emissive !== undefined ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: opts?.emissiveIntensity ?? 0,
    flatShading: opts?.flatShading ?? true,
  });
}

function matGlow(color: string | number, intensity = 1.6): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: new THREE.Color(color),
    emissiveIntensity: intensity,
    roughness: 0.2,
    metalness: 0.3,
    toneMapped: false,
  });
}

function addCastShadow(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

function buildWeapon(
  type: WeaponType,
  weaponColor: string,
  secondaryColor: string
): { right: THREE.Group; left?: THREE.Group; spinParts: THREE.Object3D[] } {
  const right = new THREE.Group();
  let left: THREE.Group | undefined;
  const spinParts: THREE.Object3D[] = [];

  const handleMat = matStandard('#1e293b', { roughness: 0.6, metalness: 0.4 });
  const goldMat = matStandard('#f59e0b', { roughness: 0.25, metalness: 0.85, emissive: '#b45309', emissiveIntensity: 0.25 });
  const bladeGlow = matGlow(weaponColor, 1.5);
  const accentGlow = matGlow(secondaryColor, 1.3);

  const makeKatana = (bladeColor: string, hiltColor = '#f59e0b', length = 1.35): THREE.Group => {
    const g = new THREE.Group();
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.32, 6), handleMat);
    g.add(grip);

    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.14), matStandard(hiltColor, { metalness: 0.8, roughness: 0.25 }));
    guard.position.y = 0.16;
    g.add(guard);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, length, 0.11), matGlow(bladeColor, 1.45));
    blade.position.y = 0.16 + length * 0.5;
    g.add(blade);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.22, 4), matGlow(bladeColor, 1.7));
    tip.position.y = 0.16 + length + 0.1;
    tip.rotation.y = Math.PI / 4;
    g.add(tip);

    g.rotation.x = Math.PI / 2.25;
    return g;
  };

  switch (type) {
    case 'dual_cyber_katanas': {
      right.add(makeKatana(weaponColor, '#7c3aed', 1.38));
      left = new THREE.Group();
      left.add(makeKatana('#a855f7', '#38bdf8', 1.38));
      break;
    }
    case 'elemental_spear': {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.2, 7), matStandard('#064e3b', { metalness: 0.5 }));
      shaft.position.y = 0.35;
      right.add(shaft);

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.2, 6), goldMat);
      collar.position.y = 1.42;
      right.add(collar);

      const spearHead = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.65, 4), bladeGlow);
      spearHead.position.y = 1.82;
      right.add(spearHead);

      const sideWing1 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.06), accentGlow);
      sideWing1.position.y = 1.48;
      right.add(sideWing1);
      right.rotation.x = Math.PI / 2.3;
      break;
    }
    case 'dao_sword': {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.34, 6), handleMat);
      right.add(grip);
      const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 8), goldMat);
      guard.position.y = 0.17;
      right.add(guard);

      // Curved broad Dao blade
      const bladeLower = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.78, 0.18), bladeGlow);
      bladeLower.position.set(0, 0.56, 0);
      right.add(bladeLower);
      const bladeUpper = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 0.24), bladeGlow);
      bladeUpper.position.set(0, 1.15, 0.05);
      bladeUpper.rotation.x = 0.14;
      right.add(bladeUpper);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 4), goldMat);
      tip.position.set(0, 1.54, 0.1);
      tip.rotation.x = 0.2;
      right.add(tip);
      right.rotation.x = Math.PI / 2.25;
      break;
    }
    case 'fire_katana': {
      const k = makeKatana('#f97316', '#facc15', 1.42);
      // Flame crest along blade
      for (let i = 0; i < 3; i++) {
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 4), matGlow('#fde047', 1.8));
        flame.position.set(0, 0.55 + i * 0.32, 0.09);
        flame.rotation.x = 0.6;
        k.add(flame);
      }
      right.add(k);
      break;
    }
    case 'water_trident': {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.05, 7), matStandard('#9f1239', { metalness: 0.45 }));
      shaft.position.y = 0.3;
      right.add(shaft);
      const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.09, 0.09), goldMat);
      crossbar.position.y = 1.32;
      right.add(crossbar);
      for (const xOff of [-0.23, 0, 0.23]) {
        const prong = new THREE.Mesh(new THREE.ConeGeometry(0.065, xOff === 0 ? 0.62 : 0.48, 4), bladeGlow);
        prong.position.set(xOff, xOff === 0 ? 1.65 : 1.56, 0);
        right.add(prong);
      }
      right.rotation.x = Math.PI / 2.3;
      break;
    }
    case 'ice_shurikens': {
      const makeShuriken = (): THREE.Group => {
        const star = new THREE.Group();
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 8), goldMat);
        hub.rotation.x = Math.PI / 2;
        star.add(hub);
        for (let i = 0; i < 4; i++) {
          const spike = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.34, 4), bladeGlow);
          const angle = (i * Math.PI) / 2;
          spike.position.set(Math.cos(angle) * 0.22, Math.sin(angle) * 0.22, 0);
          spike.rotation.z = angle - Math.PI / 2;
          star.add(spike);
        }
        star.position.set(0, 0, 0.22);
        spinParts.push(star);
        return star;
      };
      right.add(makeShuriken());
      left = new THREE.Group();
      left.add(makeShuriken());
      break;
    }
    case 'earth_scythe': {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.0, 7), goldMat);
      shaft.position.y = 0.35;
      right.add(shaft);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.24), goldMat);
      head.position.y = 1.35;
      right.add(head);
      const blade1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.72), bladeGlow);
      blade1.position.set(0, 1.32, 0.38);
      blade1.rotation.x = 0.18;
      right.add(blade1);
      const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.45, 4), matGlow('#fde047', 1.8));
      bladeTip.position.set(0, 1.12, 0.76);
      bladeTip.rotation.x = Math.PI * 0.68;
      right.add(bladeTip);
      right.rotation.x = Math.PI / 2.3;
      break;
    }
    case 'lightning_nunchucks': {
      const h1 = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.56, 7), goldMat);
      right.add(h1);
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 6), bladeGlow);
      chain.position.set(0.18, 0.34, 0);
      chain.rotation.z = -0.8;
      right.add(chain);
      const h2 = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.56, 7), goldMat);
      h2.position.set(0.38, 0.16, 0);
      h2.rotation.z = -0.35;
      right.add(h2);
      const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), matGlow('#fef08a', 2.0));
      spark.position.set(0.24, 0.36, 0);
      right.add(spark);
      spinParts.push(spark);
      right.rotation.x = Math.PI / 2.2;
      break;
    }
    case 'bo_staff': {
      const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.45, 8), matStandard('#d97706', { roughness: 0.45, metalness: 0.3 }));
      staff.position.y = 0.25;
      right.add(staff);
      for (const yPos of [-0.92, 1.42]) {
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.16, 8), bladeGlow);
        cap.position.y = yPos;
        right.add(cap);
      }
      right.rotation.x = Math.PI / 2.3;
      break;
    }
    case 'tech_blade': {
      const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, 0.14), matStandard('#f8fafc', { metalness: 0.6 }));
      right.add(hilt);
      const core = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.25, 0.24), bladeGlow);
      core.position.y = 0.78;
      right.add(core);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.1, 0.08), accentGlow);
      edge.position.set(0, 0.82, 0.14);
      right.add(edge);
      right.rotation.x = Math.PI / 2.25;
      break;
    }
    case 'hook_katana': {
      right.add(makeKatana('#f97316', '#1e293b', 1.32));
      left = new THREE.Group();
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 6), handleMat);
      left.add(handle);
      const hookStem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.45, 6), goldMat);
      hookStem.position.y = 0.35;
      left.add(hookStem);
      for (const ang of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.26, 4), bladeGlow);
        claw.position.set(Math.cos(ang) * 0.14, 0.56, Math.sin(ang) * 0.14);
        claw.rotation.z = Math.cos(ang) * 0.6;
        claw.rotation.x = -Math.sin(ang) * 0.6;
        left.add(claw);
      }
      left.rotation.x = Math.PI / 2.2;
      break;
    }
    case 'flame_gauntlets': {
      const makeGauntlet = (): THREE.Group => {
        const g = new THREE.Group();
        const fist = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 0.38), matStandard('#7f1d1d', { roughness: 0.4 }));
        g.add(fist);
        const core = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.42), bladeGlow);
        core.position.y = -0.02;
        g.add(core);
        for (let i = -1; i <= 1; i++) {
          const spike = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 4), matGlow('#fde047', 1.8));
          spike.position.set(i * 0.11, -0.22, 0.12);
          spike.rotation.x = Math.PI / 2;
          g.add(spike);
        }
        return g;
      };
      right.add(makeGauntlet());
      left = new THREE.Group();
      left.add(makeGauntlet());
      break;
    }
    case 'tiger_hammer_katana': {
      // Ninja Lord Ras: Golden Tiger Hammer in right hand + Golden Katana in left hand!
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.65, 7), matStandard('#451a03'));
      handle.position.y = 0.45;
      right.add(handle);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.88), goldMat);
      head.position.y = 1.32;
      right.add(head);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.92), bladeGlow);
      stripe.position.y = 1.32;
      right.add(stripe);
      right.rotation.x = Math.PI / 2.25;

      left = new THREE.Group();
      left.add(makeKatana('#facc15', '#f59e0b', 1.35));
      break;
    }
    case 'cyber_data_blades': {
      // Yiğit: Dual holographic digital cyber-blades & glowing matrix gauntlets!
      const makeCyberBlade = () => {
        const g = new THREE.Group();
        const gauntlet = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.3), matStandard('#0f172a', { metalness: 0.7 }));
        g.add(gauntlet);
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.25, 0.22), bladeGlow);
        blade.position.y = 0.78;
        g.add(blade);
        const dataBit = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), accentGlow);
        dataBit.position.set(0, 1.48, 0);
        g.add(dataBit);
        spinParts.push(dataBit);
        g.rotation.x = Math.PI / 2.25;
        return g;
      };
      right.add(makeCyberBlade());
      left = new THREE.Group();
      left.add(makeCyberBlade());
      break;
    }
    case 'plasma_spark_daggers': {
      // Selçuk: Twin crackling plasma-spark daggers!
      const makeSparkDagger = () => {
        const g = new THREE.Group();
        const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.28, 6), goldMat);
        g.add(hilt);
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.95, 4), bladeGlow);
        blade.position.y = 0.62;
        g.add(blade);
        const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), accentGlow);
        spark.position.y = 0.2;
        g.add(spark);
        spinParts.push(spark);
        g.rotation.x = Math.PI / 2.2;
        return g;
      };
      right.add(makeSparkDagger());
      left = new THREE.Group();
      left.add(makeSparkDagger());
      break;
    }
    case 'storm_glaive': {
      // Jayou: Glowing Storm Glaive!
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.2, 7), matStandard('#1e1b4b', { metalness: 0.6 }));
      shaft.position.y = 0.35;
      right.add(shaft);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.95, 0.26), bladeGlow);
      blade.position.set(0, 1.65, 0.04);
      right.add(blade);
      right.rotation.x = Math.PI / 2.3;
      break;
    }
  }

  return { right, left, spinParts };
}

export function createNinjaRig(
  character: CharacterConfig,
  lloydForm: LloydFormId = 'normal',
  formOpts?: { dragonForm?: boolean; spiritForm?: boolean; ultimateMerged?: boolean }
): NinjaRig {
  const isUltimateMerged = Boolean(formOpts?.ultimateMerged && character.isLloyd);
  const activeLloyd = character.isLloyd ? LLOYD_FORMS[isUltimateMerged ? 'golden_oni' : lloydForm] : null;
  const colors = isUltimateMerged
    ? {
        primary: '#f59e0b',
        secondary: '#a855f7',
        skin: '#fde047',
        eyes: '#ffffff',
        aura: '#facc15',
        auraSecondary: '#c026d3',
        weapon: '#fef08a',
        dragonPrimary: '#f59e0b',
        dragonSecondary: '#a855f7',
      }
    : activeLloyd
    ? activeLloyd.colors
    : character.colors;
  const isDragonForm = Boolean((formOpts?.dragonForm && character.hasDragonForm) || isUltimateMerged);
  const isSpiritForm = Boolean(formOpts?.spiritForm && character.hasSpiritForm);

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const primaryMat = matStandard(colors.primary, {
    roughness: activeLloyd?.id === 'golden' || activeLloyd?.id === 'golden_oni' ? 0.22 : 0.42,
    metalness: activeLloyd?.id === 'golden' || activeLloyd?.id === 'golden_oni' ? 0.82 : 0.18,
    emissive: activeLloyd?.id === 'golden' || activeLloyd?.id === 'golden_oni' ? '#b45309' : colors.primary,
    emissiveIntensity: activeLloyd?.id === 'golden' || activeLloyd?.id === 'golden_oni' ? 0.38 : 0.06,
  });
  const secondaryMat = matStandard(colors.secondary, {
    roughness: 0.3,
    metalness: 0.5,
    emissive: colors.secondary,
    emissiveIntensity: 0.2,
  });
  const skinMat = matStandard(colors.skin, { roughness: 0.38, metalness: 0.05 });
  const darkMat = matStandard('#111827', { roughness: 0.55, metalness: 0.2 });
  const eyeGlowMat = matGlow(colors.eyes, 2.0);
  const auraGlowMat = matGlow(colors.aura, 1.5);

  // Legs (classic minifigure proportions)
  const makeLeg = (xOff: number): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOff, 0.72, 0);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.62, 0.34), primaryMat);
    upper.position.y = -0.32;
    legPivot.add(upper);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.42), darkMat);
    boot.position.set(0, -0.64, 0.04);
    legPivot.add(boot);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.08, 0.36), secondaryMat);
    trim.position.y = -0.45;
    legPivot.add(trim);

    return legPivot;
  };

  const leftLeg = makeLeg(-0.2);
  const rightLeg = makeLeg(0.2);
  bodyGroup.add(leftLeg, rightLeg);

  // Pelvis / Belt
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.18, 0.44), secondaryMat);
  belt.position.y = 0.78;
  bodyGroup.add(belt);

  // Wu robe skirt
  if (character.id === 'wu') {
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.52, 0.65, 8), primaryMat);
    skirt.position.y = 0.44;
    bodyGroup.add(skirt);
  }

  // Torso (minifigure trapezoid look)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.78, 0.44), primaryMat);
  torso.position.y = 1.24;
  bodyGroup.add(torso);

  // Diagonal sash & chest elemental core emblem
  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.14, 0.47), secondaryMat);
  sash.position.set(0, 1.24, 0);
  sash.rotation.z = 0.55;
  bodyGroup.add(sash);

  const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), auraGlowMat);
  chestCore.position.set(0, 1.28, 0.24);
  chestCore.scale.set(1, 1, 0.5);
  bodyGroup.add(chestCore);

  // Shoulder pauldrons
  for (const s of [-1, 1]) {
    const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.48), secondaryMat);
    pauldron.position.set(s * 0.48, 1.56, 0);
    pauldron.rotation.z = -s * 0.25;
    bodyGroup.add(pauldron);
  }

  // Flowing ninja scarf / headband ribbon behind back
  const scarfGroup = new THREE.Group();
  scarfGroup.position.set(0, 1.52, -0.24);
  const scarf1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.58, 0.05), secondaryMat);
  scarf1.position.set(-0.08, -0.26, -0.05);
  scarf1.rotation.x = 0.25;
  scarfGroup.add(scarf1);
  const scarf2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 0.05), auraGlowMat);
  scarf2.position.set(0.1, -0.22, -0.07);
  scarf2.rotation.x = 0.35;
  scarfGroup.add(scarf2);
  bodyGroup.add(scarfGroup);

  // Arms
  const makeArm = (xOff: number): { pivot: THREE.Group; handMount: THREE.Group } => {
    const pivot = new THREE.Group();
    pivot.position.set(xOff, 1.5, 0);

    const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.56, 0.26), primaryMat);
    upperArm.position.y = -0.26;
    pivot.add(upperArm);

    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.12, 0.28), secondaryMat);
    cuff.position.y = -0.46;
    pivot.add(cuff);

    const hand = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.14, 8), skinMat);
    hand.position.y = -0.58;
    pivot.add(hand);

    const handMount = new THREE.Group();
    handMount.position.set(0, -0.6, 0.08);
    pivot.add(handMount);

    return { pivot, handMount };
  };

  const leftArmObj = makeArm(-0.54);
  const rightArmObj = makeArm(0.54);
  bodyGroup.add(leftArmObj.pivot, rightArmObj.pivot);

  // Attach signature weapon(s)
  const builtWeapons = buildWeapon(character.weaponType, colors.weapon, colors.secondary);
  rightArmObj.handMount.add(builtWeapons.right);
  if (builtWeapons.left) {
    leftArmObj.handMount.add(builtWeapons.left);
  }

  // Head (iconic minifigure rounded cylinder head)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.9, 0);
  bodyGroup.add(headGroup);

  const headCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.46, 12), skinMat);
  headGroup.add(headCyl);

  // Glowing ninja eyes
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.05), eyeGlowMat);
    eye.position.set(s * 0.1, 0.04, 0.27);
    eye.rotation.z = s * -0.14;
    headGroup.add(eye);
  }

  // Headgear per character / Lloyd Form
  if (character.headgear === 'bamboo_hat') {
    // Master Wu: white beard + iconic bamboo conical hat
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.48, 6), matStandard('#f8fafc', { roughness: 0.7 }));
    beard.position.set(0, -0.26, 0.22);
    beard.rotation.x = Math.PI;
    headGroup.add(beard);

    const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 0.08), matStandard('#ffffff'));
    mustache.position.set(0, -0.07, 0.28);
    headGroup.add(mustache);

    const hat = new THREE.Mesh(
      new THREE.ConeGeometry(0.76, 0.36, 12),
      matStandard('#eab308', { roughness: 0.6, metalness: 0.15, emissive: '#a16207', emissiveIntensity: 0.15 })
    );
    hat.position.y = 0.33;
    headGroup.add(hat);

    const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.08, 12), matStandard('#fef08a'));
    hatBand.position.y = 0.22;
    headGroup.add(hatBand);
  } else if (character.headgear === 'tech_visor') {
    // Sora: cat-ear cyber helmet + glowing visor
    const helmet = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.31, 0.32, 10), matStandard('#f8fafc', { metalness: 0.4 }));
    helmet.position.y = 0.14;
    headGroup.add(helmet);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.16), matGlow('#38bdf8', 1.6));
    visor.position.set(0, 0.06, 0.24);
    headGroup.add(visor);

    for (const s of [-1, 1]) {
      const catEar = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 4), matStandard('#ec4899', { emissive: '#db2777', emissiveIntensity: 0.35 }));
      catEar.position.set(s * 0.2, 0.38, 0);
      catEar.rotation.z = -s * 0.22;
      headGroup.add(catEar);
    }
  } else if (character.headgear === 'wild_hair') {
    // Wyldfyre: fiery spiky hair + headband
    const hairBase = new THREE.Mesh(new THREE.SphereGeometry(0.31, 8, 6), matStandard('#dc2626', { emissive: '#991b1b', emissiveIntensity: 0.3 }));
    hairBase.position.y = 0.16;
    headGroup.add(hairBase);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.36, 4), i % 2 === 0 ? matGlow('#f97316', 1.1) : matStandard('#dc2626'));
      spike.position.set(Math.cos(ang) * 0.24, 0.3 + (i % 2) * 0.08, Math.sin(ang) * 0.24);
      spike.rotation.z = -Math.cos(ang) * 0.7;
      spike.rotation.x = Math.sin(ang) * 0.7;
      headGroup.add(spike);
    }
  } else if (character.headgear === 'tiger_headband') {
    // Ninja Lord Ras: Tiger snout, ears, stripes & heroic golden ninja headband!
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.24), matStandard('#fef3c7'));
    snout.position.set(0, -0.07, 0.3);
    headGroup.add(snout);
    const headband = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.11, 10), secondaryMat);
    headband.position.y = 0.17;
    headGroup.add(headband);
    const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), matGlow('#fde047', 1.8));
    emblem.position.set(0, 0.17, 0.32);
    headGroup.add(emblem);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.15, 0.1), matStandard('#1c1917'));
      ear.position.set(s * 0.22, 0.3, 0);
      headGroup.add(ear);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.3), matStandard('#09090b'));
      stripe.position.set(s * 0.2, 0.04, 0.06);
      headGroup.add(stripe);
    }
  } else {
    // Classic Ninjago Ninja Hood (including Arin hood ears & Lloyd Oni Horns!)
    const hoodTop = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.32, 0.26, 10), primaryMat);
    hoodTop.position.y = 0.18;
    headGroup.add(hoodTop);

    const mouthWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.3, 0.19, 10), primaryMat);
    mouthWrap.position.y = -0.14;
    headGroup.add(mouthWrap);

    const browBand = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.09, 0.34), secondaryMat);
    browBand.position.set(0, 0.14, 0.14);
    headGroup.add(browBand);

    // Arin's iconic horned hoodie ears
    if (character.headgear === 'arin_hood') {
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.26, 4), primaryMat);
        ear.position.set(s * 0.22, 0.38, -0.02);
        ear.rotation.z = -s * 0.35;
        headGroup.add(ear);
      }
    }

    // Kai's signature spiky hair crest peeking above hood
    if (character.id === 'kai') {
      for (let i = -1; i <= 1; i++) {
        const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 4), matStandard('#451a03'));
        tuft.position.set(i * 0.1, 0.38, 0.06);
        tuft.rotation.x = -0.2;
        headGroup.add(tuft);
      }
    }

    // Emir's cosmic star crest & Aras's storm crest
    if (character.id === 'emir' || character.id === 'aras') {
      const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), auraGlowMat);
      crest.position.set(0, 0.22, 0.31);
      headGroup.add(crest);
    }

    // Lloyd Oni Form / Altın Oni Form HORNS & Mask Crest!
    if (activeLloyd?.hasOniHorns) {
      const hornMat = activeLloyd.isGoldenOni
        ? matGlow('#facc15', 1.6)
        : matGlow('#a855f7', 1.35);

      for (const s of [-1, 1]) {
        const hornBase = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.42, 6), hornMat);
        hornBase.position.set(s * 0.24, 0.38, 0.08);
        hornBase.rotation.z = -s * 0.48;
        hornBase.rotation.x = 0.25;
        headGroup.add(hornBase);

        const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.26, 6), hornMat);
        hornTip.position.set(s * 0.36, 0.62, 0.14);
        hornTip.rotation.z = -s * 0.18;
        headGroup.add(hornTip);
      }

      // Oni fang mask plate
      const oniJaw = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.16, 0.12),
        activeLloyd.isGoldenOni ? matStandard('#4c1d95', { emissive: '#7e22ce', emissiveIntensity: 0.45 }) : darkMat
      );
      oniJaw.position.set(0, -0.14, 0.28);
      headGroup.add(oniJaw);
    }
  }

  // DRAGON FORM WINGS & HORNS (for Emir, Aras, Lloyd, Kai, Zane, Nya, Jay, Cole!)
  const dragonWings: THREE.Object3D[] = [];
  if (isDragonForm) {
    const wingGlowMat = new THREE.MeshBasicMaterial({
      color: colors.aura,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const wingBoneMat = matGlow(colors.auraSecondary, 1.8);

    // Glowing Elemental Dragon Wings on back
    for (const s of [-1, 1]) {
      const wingPivot = new THREE.Group();
      wingPivot.position.set(s * 0.34, 1.48, -0.26);

      const mainSpar = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.1, 0.08), wingBoneMat);
      mainSpar.position.set(s * 0.76, 0.35, -0.05);
      mainSpar.rotation.z = s * 0.32;
      wingPivot.add(mainSpar);

      const upperMembrane = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.62, 0.04), wingGlowMat);
      upperMembrane.position.set(s * 0.92, 0.25, -0.06);
      upperMembrane.rotation.z = s * 0.22;
      wingPivot.add(upperMembrane);

      const lowerMembrane = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.45, 0.04), wingGlowMat);
      lowerMembrane.position.set(s * 0.65, -0.22, -0.06);
      lowerMembrane.rotation.z = -s * 0.12;
      wingPivot.add(lowerMembrane);

      // Wingtip energy feather spikes
      for (let f = 0; f < 3; f++) {
        const feather = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.52, 4), wingBoneMat);
        feather.position.set(s * (1.45 + f * 0.14), 0.55 - f * 0.32, -0.06);
        feather.rotation.z = -s * (1.1 + f * 0.18);
        wingPivot.add(feather);
      }

      bodyGroup.add(wingPivot);
      dragonWings.push(wingPivot);
    }

    // Glowing Swept-Back Elemental Dragon Horns on head
    for (const s of [-1, 1]) {
      const dHorn = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.58, 5), wingBoneMat);
      dHorn.position.set(s * 0.24, 0.42, -0.04);
      dHorn.rotation.z = -s * 0.42;
      dHorn.rotation.x = -0.35;
      headGroup.add(dHorn);

      const dHornTip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.36, 5), matGlow(colors.aura, 2.0));
      dHornTip.position.set(s * 0.4, 0.68, -0.18);
      dHornTip.rotation.z = -s * 0.25;
      dHornTip.rotation.x = -0.5;
      headGroup.add(dHornTip);
    }
  }

  // USTA WU SPIRIT FORM: Translucent glowing white/gold ghostly energy!
  if (isSpiritForm) {
    const spiritMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: new THREE.Color('#fef08a'),
      emissiveIntensity: 1.35,
      transparent: true,
      opacity: 0.48,
      roughness: 0.15,
      metalness: 0.2,
      depthWrite: false,
      toneMapped: false,
    });
    bodyGroup.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        (child as THREE.Mesh).material = spiritMat;
      }
    });
  }

  // Floating Halo / Power Flares for Golden Lloyd, Golden Oni Lloyd, Emir, Dragon Form, and Master Wu
  let floatingHalo: THREE.Object3D | null = null;
  if (
    activeLloyd?.id === 'golden' ||
    activeLloyd?.id === 'golden_oni' ||
    activeLloyd?.id === 'oni' ||
    character.id === 'emir' ||
    character.id === 'wu' ||
    isDragonForm
  ) {
    const haloGroup = new THREE.Group();
    haloGroup.position.set(0, 1.4, -0.38);

    const haloColor = isSpiritForm
      ? '#ffffff'
      : activeLloyd?.isGoldenOni
      ? '#facc15'
      : activeLloyd?.id === 'oni'
      ? '#a855f7'
      : colors.aura;

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(isDragonForm || isSpiritForm || activeLloyd ? 0.7 : 0.48, 0.045, 6, 18),
      matGlow(haloColor, isSpiritForm || isDragonForm ? 2.1 : 1.5)
    );
    haloGroup.add(ring);

    if (activeLloyd?.isGoldenOni) {
      // Twin golden-violet Oni wing-flares!
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const flare = new THREE.Mesh(
          new THREE.ConeGeometry(0.12, 0.55, 4),
          i % 2 === 0 ? matGlow('#fde047', 1.8) : matGlow('#c026d3', 1.8)
        );
        flare.position.set(Math.cos(ang) * 0.72, Math.sin(ang) * 0.72, 0);
        flare.rotation.z = ang - Math.PI / 2;
        haloGroup.add(flare);
      }
    }
    bodyGroup.add(haloGroup);
    floatingHalo = haloGroup;
  }

  // Ground Elemental Aura Ring
  const auraRingGeo = new THREE.RingGeometry(0.62, 0.95, 28);
  auraRingGeo.rotateX(-Math.PI / 2);
  const auraRingMat = new THREE.MeshBasicMaterial({
    color: colors.aura,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const auraRing = new THREE.Mesh(auraRingGeo, auraRingMat);
  auraRing.position.y = 0.06;
  root.add(auraRing);

  // Built-in Spinjitzu Tornado Vortex Mesh (toggled on during Spinjitzu!)
  const spinjitzuGroup = new THREE.Group();
  spinjitzuGroup.visible = false;

  const outerCone = new THREE.Mesh(
    new THREE.ConeGeometry(1.65, 2.75, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: colors.aura,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
  );
  outerCone.rotation.x = Math.PI;
  outerCone.position.y = 1.4;
  spinjitzuGroup.add(outerCone);

  const innerCone = new THREE.Mesh(
    new THREE.ConeGeometry(1.15, 2.4, 14, 1, true),
    new THREE.MeshBasicMaterial({
      color: colors.auraSecondary,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
  );
  innerCone.rotation.x = Math.PI;
  innerCone.position.y = 1.3;
  spinjitzuGroup.add(innerCone);

  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    const swirlRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.55 + t * 1.05, 0.065, 6, 18),
      matGlow(i % 2 === 0 ? colors.aura : colors.auraSecondary, 1.8)
    );
    swirlRing.rotation.x = Math.PI / 2 + (i % 2 === 0 ? 0.18 : -0.18);
    swirlRing.position.y = 0.35 + t * 2.1;
    spinjitzuGroup.add(swirlRing);
  }
  root.add(spinjitzuGroup);

  addCastShadow(bodyGroup);

  return {
    root,
    bodyGroup,
    leftLeg,
    rightLeg,
    leftArm: leftArmObj.pivot,
    rightArm: rightArmObj.pivot,
    headGroup,
    scarf: scarfGroup,
    spinjitzuGroup,
    auraRing,
    floatingHalo,
    spinWeapons: builtWeapons.spinParts,
    dragonWings,
  };
}

export function createDragonRig(primaryColor: string, secondaryColor: string): DragonRig {
  const root = new THREE.Group();
  const bodyMat = matStandard(primaryColor, {
    roughness: 0.3,
    metalness: 0.35,
    emissive: primaryColor,
    emissiveIntensity: 0.45,
  });
  const spineMat = matGlow(secondaryColor, 1.6);
  const eyeMat = matGlow('#ffffff', 2.2);

  // Eastern Dragon Head
  const head = new THREE.Group();
  const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 1.25), bodyMat);
  head.add(cranium);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.95), bodyMat);
  snout.position.set(0, -0.05, 0.95);
  head.add(snout);

  const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.22, 0.85), spineMat);
  lowerJaw.position.set(0, -0.34, 0.8);
  lowerJaw.rotation.x = 0.22;
  head.add(lowerJaw);

  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.25), eyeMat);
    eye.position.set(s * 0.46, 0.14, 0.38);
    head.add(eye);

    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1.15, 5), spineMat);
    horn.position.set(s * 0.36, 0.62, -0.42);
    horn.rotation.x = -0.82;
    horn.rotation.z = -s * 0.22;
    head.add(horn);

    const whisker = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.01, 1.1, 5), spineMat);
    whisker.position.set(s * 0.55, -0.1, 1.1);
    whisker.rotation.z = s * 1.1;
    whisker.rotation.y = -s * 0.5;
    head.add(whisker);
  }
  root.add(head);

  const segments: THREE.Group[] = [];
  const wings: THREE.Object3D[] = [];
  const segCount = 10;

  for (let i = 0; i < segCount; i++) {
    const seg = new THREE.Group();
    const factor = 1 - i / (segCount + 1.5);
    const radius = 0.52 * factor + 0.15;

    const torsoSeg = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.5, radius * 1.35, 1.05), bodyMat);
    seg.add(torsoSeg);

    const dorsalFin = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.32, radius * 1.4, 4), spineMat);
    dorsalFin.position.set(0, radius * 0.95, 0);
    dorsalFin.rotation.x = -0.35;
    seg.add(dorsalFin);

    // Energy Wings on segment 1 and 4
    if (i === 1 || i === 4) {
      const span = i === 1 ? 2.4 : 1.45;
      for (const s of [-1, 1]) {
        const wingPivot = new THREE.Group();
        wingPivot.position.set(s * radius * 0.75, 0.15, 0);
        const wingBlade = new THREE.Mesh(
          new THREE.BoxGeometry(span, 0.08, i === 1 ? 1.0 : 0.65),
          new THREE.MeshBasicMaterial({
            color: secondaryColor,
            transparent: true,
            opacity: 0.72,
            blending: THREE.AdditiveBlending,
            toneMapped: false,
          })
        );
        wingBlade.position.x = s * (span * 0.5);
        wingPivot.add(wingBlade);
        seg.add(wingPivot);
        wings.push(wingPivot);
      }
    }

    seg.position.z = -(i + 1) * 0.92;
    root.add(seg);
    segments.push(seg);
  }

  return { root, head, segments, wings };
}

export function createBossRig(bossId: BossId, variantIndex = 0): BossRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const hitFlashMaterials: THREE.MeshStandardMaterial[] = [];
  const trackMat = (m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial => {
    hitFlashMaterials.push(m);
    return m;
  };

  let scale = 1.25;
  let primaryHex = '#1e1b4b';
  let secondaryHex = '#6d28d9';
  let accentHex = '#c084fc';
  let eyeHex = '#f43f5e';

  if (bossId === 'beatrix') {
    scale = 1.28;
    primaryHex = '#581c87';
    secondaryHex = '#eab308';
    accentHex = '#f0abfc';
    eyeHex = '#fde047';
  } else if (bossId === 'forbidden_five') {
    scale = variantIndex === 0 ? 1.25 : 1.08;
    primaryHex = variantIndex === 0 ? '#111827' : variantIndex === 1 ? '#1e1b4b' : '#1c1917';
    secondaryHex = variantIndex === 0 ? '#dc2626' : variantIndex === 1 ? '#9333ea' : '#f59e0b';
    accentHex = variantIndex === 0 ? '#fb7185' : variantIndex === 1 ? '#e879f9' : '#fde047';
    eyeHex = accentHex;
  } else if (bossId === 'lord_ras') {
    scale = variantIndex === 1 ? 1.78 : 1.52;
    primaryHex = variantIndex === 1 ? '#2e1065' : '#1c1917';
    secondaryHex = '#f59e0b';
    accentHex = variantIndex === 1 ? '#e879f9' : '#fbbf24';
    eyeHex = variantIndex === 1 ? '#f43f5e' : '#facc15';
  } else if (bossId === 'lord_garmadon') {
    scale = 1.55;
    primaryHex = '#09090b';
    secondaryHex = '#9333ea';
    accentHex = '#e879f9';
    eyeHex = '#ef4444';
  } else if (bossId === 'zilver') {
    scale = 1.92;
    primaryHex = '#180514';
    secondaryHex = '#be123c';
    accentHex = '#e11d48';
    eyeHex = '#fb7185';
  } else if (bossId === 'morro') {
    scale = 1.38;
    primaryHex = '#064e3b';
    secondaryHex = '#10b981';
    accentHex = '#34d399';
    eyeHex = '#6ee7b7';
  }

  const primaryMat = trackMat(matStandard(primaryHex, { roughness: 0.4, metalness: 0.35 }));
  const secondaryMat = trackMat(
    matStandard(secondaryHex, {
      roughness: 0.28,
      metalness: 0.65,
      emissive: secondaryHex,
      emissiveIntensity: 0.28,
    })
  );
  const accentGlow = matGlow(accentHex, 1.7);
  const eyeGlow = matGlow(eyeHex, 2.2);

  // Legs
  const makeLeg = (xOff: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 0.78, 0);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.72, 0.38), primaryMat);
    mesh.position.y = -0.36;
    leg.add(mesh);
    const knee = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.42), secondaryMat);
    knee.position.y = -0.35;
    leg.add(knee);
    return leg;
  };
  const leftLeg = makeLeg(-0.24);
  const rightLeg = makeLeg(0.24);
  bodyGroup.add(leftLeg, rightLeg);

  // Torso (broader for Ras, Garmadon, Zilver)
  const torsoW = bossId === 'lord_ras' || bossId === 'zilver' ? 1.05 : 0.88;
  const torsoH = bossId === 'lord_garmadon' ? 1.05 : 0.88;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(torsoW, torsoH, 0.54), primaryMat);
  torso.position.y = 0.8 + torsoH * 0.5;
  bodyGroup.add(torso);

  // Chest core / armor emblem
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(torsoW * 0.75, 0.32, 0.58), secondaryMat);
  chestPlate.position.y = torso.position.y + 0.12;
  bodyGroup.add(chestPlate);

  const coreGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), accentGlow);
  coreGem.position.set(0, torso.position.y + 0.1, 0.31);
  bodyGroup.add(coreGem);

  // Spiked Shoulder Armor
  for (const s of [-1, 1]) {
    const shoulder = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.58), secondaryMat);
    shoulder.position.set(s * (torsoW * 0.56 + 0.12), torso.position.y + torsoH * 0.36, 0);
    shoulder.rotation.z = -s * 0.25;
    bodyGroup.add(shoulder);

    if (bossId === 'zilver' || bossId === 'lord_garmadon' || bossId === 'normal_oni') {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.44, 4), accentGlow);
      spike.position.set(s * (torsoW * 0.65 + 0.14), torso.position.y + torsoH * 0.55, 0);
      spike.rotation.z = -s * 0.45;
      bodyGroup.add(spike);
    }
  }

  // Cape for Beatrix, Zilver, Normal Oni
  if (bossId === 'beatrix' || bossId === 'zilver' || bossId === 'normal_oni') {
    const cape = new THREE.Mesh(
      new THREE.BoxGeometry(torsoW * 0.95, 1.35, 0.08),
      trackMat(matStandard(bossId === 'beatrix' ? '#7e22ce' : '#18181b', { roughness: 0.6 }))
    );
    cape.position.set(0, 1.0, -0.34);
    cape.rotation.x = 0.16;
    bodyGroup.add(cape);
  }

  // Arms factory
  const makeBossArm = (xOff: number, yOff: number): { pivot: THREE.Group; hand: THREE.Group } => {
    const pivot = new THREE.Group();
    pivot.position.set(xOff, yOff, 0);
    const armMesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.68, 0.28), primaryMat);
    armMesh.position.y = -0.3;
    pivot.add(armMesh);
    const bracer = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.18, 0.31), secondaryMat);
    bracer.position.y = -0.52;
    pivot.add(bracer);
    const hand = new THREE.Group();
    hand.position.set(0, -0.66, 0.1);
    pivot.add(hand);
    return { pivot, hand };
  };

  const upperArmY = torso.position.y + torsoH * 0.34;
  const leftArmObj = makeBossArm(-(torsoW * 0.5 + 0.18), upperArmY);
  const rightArmObj = makeBossArm(torsoW * 0.5 + 0.18, upperArmY);
  bodyGroup.add(leftArmObj.pivot, rightArmObj.pivot);

  let extraLeftArm: THREE.Group | undefined;
  let extraRightArm: THREE.Group | undefined;

  // LORD GARMADON'S ICONIC FOUR ARMS!
  if (bossId === 'lord_garmadon') {
    const lowerL = makeBossArm(-(torsoW * 0.5 + 0.22), torso.position.y - 0.12);
    const lowerR = makeBossArm(torsoW * 0.5 + 0.22, torso.position.y - 0.12);
    bodyGroup.add(lowerL.pivot, lowerR.pivot);
    extraLeftArm = lowerL.pivot;
    extraRightArm = lowerR.pivot;

    // Lower arms hold glowing purple Destruction orbs!
    const orbGeo = new THREE.OctahedronGeometry(0.22, 1);
    lowerL.hand.add(new THREE.Mesh(orbGeo, matGlow('#c026d3', 2.0)));
    lowerR.hand.add(new THREE.Mesh(orbGeo, matGlow('#c026d3', 2.0)));

    // Upper arms hold Dual Dark Katanas!
    const makeDarkKatana = () => {
      const k = new THREE.Group();
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.5, 0.14), matGlow('#a855f7', 1.6));
      blade.position.y = 0.78;
      k.add(blade);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.2), secondaryMat);
      k.add(guard);
      k.rotation.x = Math.PI / 2.2;
      return k;
    };
    leftArmObj.hand.add(makeDarkKatana());
    rightArmObj.hand.add(makeDarkKatana());
  }

  // Weapon Pivot on Right Hand for other bosses
  const weaponPivot = rightArmObj.hand;

  if (bossId === 'normal_oni') {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.6, 0.18), matGlow('#9333ea', 1.7));
    blade.position.y = 0.8;
    const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.2), secondaryMat);
    const g = new THREE.Group();
    g.add(blade, hilt);
    g.rotation.x = Math.PI / 2.2;
    weaponPivot.add(g);
  } else if (bossId === 'beatrix') {
    // Imperium Energy-Draining Tech-Staff
    const staff = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.35, 8), secondaryMat);
    pole.position.y = 0.5;
    staff.add(pole);
    const cage = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.05, 6, 12), secondaryMat);
    cage.position.y = 1.75;
    staff.add(cage);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), matGlow('#f0abfc', 2.2));
    core.position.y = 1.75;
    staff.add(core);
    staff.rotation.x = Math.PI / 2.3;
    weaponPivot.add(staff);
  } else if (bossId === 'forbidden_five') {
    const makeWolfBlade = () => {
      const g = new THREE.Group();
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.35, 0.2), accentGlow);
      b.position.y = 0.65;
      b.rotation.x = 0.15;
      g.add(b);
      g.rotation.x = Math.PI / 2.2;
      return g;
    };
    weaponPivot.add(makeWolfBlade());
    leftArmObj.hand.add(makeWolfBlade());
  } else if (bossId === 'lord_ras') {
    // MASSIVE GOLDEN HAMMER!
    const hammer = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 2.1, 8), matStandard('#451a03'));
    handle.position.y = 0.55;
    hammer.add(handle);
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.65, 1.25),
      matStandard('#f59e0b', { metalness: 0.85, roughness: 0.2, emissive: '#d97706', emissiveIntensity: 0.45 })
    );
    head.position.y = 1.65;
    hammer.add(head);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.24, 1.28), matGlow('#fef08a', 1.7));
    stripe.position.y = 1.65;
    hammer.add(stripe);
    hammer.rotation.x = Math.PI / 2.2;
    weaponPivot.add(hammer);
  } else if (bossId === 'zilver') {
    // COLOSSAL WEAPON OF DESTRUCTION (Glowing Crimson-Violet Scythe / Cannon!)
    const weapon = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.75, 8), matStandard('#18181b', { metalness: 0.7 }));
    shaft.position.y = 0.65;
    weapon.add(shaft);

    // Cannon barrel fused at head
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 1.1, 8), secondaryMat);
    barrel.position.set(0, 1.95, 0.35);
    barrel.rotation.x = Math.PI / 2;
    weapon.add(barrel);

    const muzzleGlow = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), matGlow('#f43f5e', 2.4));
    muzzleGlow.position.set(0, 1.95, 0.92);
    weapon.add(muzzleGlow);

    // Massive curved Scythe blade of Destruction
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, 1.35), matGlow('#e11d48', 2.0));
    blade1.position.set(0, 2.05, -0.52);
    blade1.rotation.x = -0.25;
    weapon.add(blade1);

    const blade2 = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.95, 4), matGlow('#c026d3', 2.1));
    blade2.position.set(0, 1.55, -1.18);
    blade2.rotation.x = -Math.PI * 0.72;
    weapon.add(blade2);

    weapon.rotation.x = Math.PI / 2.25;
    weaponPivot.add(weapon);

    // Floating Destruction Halo behind Zilver
    const zilverHalo = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.08, 6, 20), matGlow('#e11d48', 2.0));
    zilverHalo.position.set(0, 1.65, -0.45);
    bodyGroup.add(zilverHalo);
  } else if (bossId === 'morro') {
    // Morro's Cursed Ghost Sword & Wind Dagger
    const makeGhostBlade = (len = 1.55) => {
      const k = new THREE.Group();
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.34, 6), matStandard('#09090b'));
      k.add(grip);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.16), matStandard('#065f46', { metalness: 0.7 }));
      guard.position.y = 0.18;
      k.add(guard);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, len, 0.16), matGlow('#34d399', 1.85));
      blade.position.y = 0.2 + len * 0.5;
      k.add(blade);
      k.rotation.x = Math.PI / 2.2;
      return k;
    };
    weaponPivot.add(makeGhostBlade(1.65));
    leftArmObj.hand.add(makeGhostBlade(1.15));

    // Swirling Ghostly Wind Cape
    const cape = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 1.45, 0.06),
      new THREE.MeshStandardMaterial({
        color: '#064e3b',
        emissive: '#10b981',
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.72,
      })
    );
    cape.position.set(0, 1.05, -0.34);
    cape.rotation.x = 0.18;
    bodyGroup.add(cape);
  }

  // Head + Unique Boss Masks/Helms
  const headGroup = new THREE.Group();
  headGroup.position.set(0, torso.position.y + torsoH * 0.5 + 0.34, 0);
  bodyGroup.add(headGroup);

  const headMat =
    bossId === 'lord_ras'
      ? trackMat(matStandard('#ea580c', { roughness: 0.5 }))
      : bossId === 'beatrix'
      ? trackMat(matStandard('#fde68a', { roughness: 0.4 }))
      : primaryMat;

  const headMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.5, 10), headMat);
  headGroup.add(headMesh);

  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.06), eyeGlow);
    eye.position.set(s * 0.12, 0.06, 0.31);
    eye.rotation.z = s * -0.18;
    headGroup.add(eye);
  }

  if (bossId === 'normal_oni' || bossId === 'zilver') {
    // Curved Oni / Zilver Horns
    const hornScale = bossId === 'zilver' ? 1.55 : 1.0;
    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.1 * hornScale, 0.55 * hornScale, 6), accentGlow);
      horn.position.set(s * 0.28, 0.36 * hornScale, 0.08);
      horn.rotation.z = -s * 0.45;
      headGroup.add(horn);
    }
    const maskPlate = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.34, 0.12), secondaryMat);
    maskPlate.position.set(0, -0.06, 0.3);
    headGroup.add(maskPlate);
  } else if (bossId === 'beatrix') {
    // Royal Imperium Crown
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.32, 0.36, 6), secondaryMat);
    crown.position.y = 0.34;
    headGroup.add(crown);
    const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), accentGlow);
    jewel.position.set(0, 0.36, 0.36);
    headGroup.add(jewel);
  } else if (bossId === 'forbidden_five') {
    // Wolf Mask (snout + pointed wolf ears!)
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.32), secondaryMat);
    snout.position.set(0, -0.08, 0.36);
    headGroup.add(snout);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.36, 4), secondaryMat);
      ear.position.set(s * 0.22, 0.38, 0);
      ear.rotation.z = -s * 0.2;
      headGroup.add(ear);
    }
  } else if (bossId === 'lord_ras') {
    // Tiger Head (snout, tiger stripes, rounded tiger ears!)
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.28), matStandard('#fef3c7'));
    snout.position.set(0, -0.08, 0.34);
    headGroup.add(snout);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.12), matStandard('#1c1917'));
      ear.position.set(s * 0.26, 0.32, 0);
      headGroup.add(ear);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.34), matStandard('#09090b'));
      stripe.position.set(s * 0.24, 0.14, 0.08);
      headGroup.add(stripe);
    }
  } else if (bossId === 'lord_garmadon') {
    // Iconic Dark Samurai Kabuto Helmet with golden crest!
    const helmet = new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.42, 8), primaryMat);
    helmet.position.y = 0.32;
    headGroup.add(helmet);
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.24, 0.08), matStandard('#eab308', { metalness: 0.85 }));
    crest.position.set(0, 0.42, 0.28);
    headGroup.add(crest);
    const toothGuard = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.1), matStandard('#ffffff'));
    toothGuard.position.set(0, -0.14, 0.31);
    headGroup.add(toothGuard);
  } else if (bossId === 'morro') {
    // Ghostly Ninja Mask + Iconic Spiky Black/Green Hair Crest
    const ghostSkin = trackMat(matStandard('#6ee7b7', { emissive: '#10b981', emissiveIntensity: 0.35, roughness: 0.35 }));
    headMesh.material = ghostSkin;
    const mask = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.32, 0.2, 10), matStandard('#09090b'));
    mask.position.y = -0.14;
    headGroup.add(mask);
    for (let i = -2; i <= 2; i++) {
      const spike = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 0.42 - Math.abs(i) * 0.05, 4),
        i === 0 ? matGlow('#34d399', 1.4) : matStandard('#09090b')
      );
      spike.position.set(i * 0.11, 0.36, 0.02 - Math.abs(i) * 0.04);
      spike.rotation.z = -i * 0.22;
      spike.rotation.x = -0.18;
      headGroup.add(spike);
    }
  }

  // Boss Ground Aura Ring
  const auraRingGeo = new THREE.RingGeometry(0.9, 1.35, 32);
  auraRingGeo.rotateX(-Math.PI / 2);
  const auraRing = new THREE.Mesh(
    auraRingGeo,
    new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
  );
  auraRing.position.y = 0.08;
  root.add(auraRing);

  root.scale.setScalar(scale);
  addCastShadow(bodyGroup);

  return {
    root,
    bodyGroup,
    leftArm: leftArmObj.pivot,
    rightArm: rightArmObj.pivot,
    extraLeftArm,
    extraRightArm,
    leftLeg,
    rightLeg,
    headGroup,
    weaponPivot,
    auraRing,
    hitFlashMaterials,
  };
}

export function createCityCitizenRig(shirtColor = '#38bdf8'): THREE.Group {
  const root = new THREE.Group();
  const shirtMat = matStandard(shirtColor, { roughness: 0.55 });
  const pantsMat = matStandard('#1e293b', { roughness: 0.7 });
  const skinMat = matStandard('#facc15', { roughness: 0.4 });
  const hairMat = matStandard('#451a03', { roughness: 0.8 });

  for (const s of [-0.17, 0.17]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.58, 0.26), pantsMat);
    leg.position.set(s, 0.29, 0);
    root.add(leg);
  }
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.68, 0.36), shirtMat);
  torso.position.y = 0.92;
  root.add(torso);

  for (const s of [-0.42, 0.42]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.52, 0.2), shirtMat);
    arm.position.set(s, 0.94, 0);
    arm.rotation.z = s > 0 ? -0.18 : 0.18;
    root.add(arm);
  }

  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.4, 10), skinMat);
  head.position.y = 1.48;
  root.add(head);

  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.5), hairMat);
  hair.position.y = 1.7;
  root.add(hair);

  addCastShadow(root);
  return root;
}

export function createEnergyVehicleRig(): THREE.Group {
  const root = new THREE.Group();
  const hullMat = matStandard('#1e293b', { roughness: 0.32, metalness: 0.7 });
  const trimMat = matStandard('#dc2626', { roughness: 0.3, metalness: 0.5 });
  const headlightMat = matGlow('#fef08a', 2.4);
  const reactorMat = matGlow('#f43f5e', 2.6);
  const hazardMat = matGlow('#fb923c', 2.2);

  // Sleek heavy Ninjago City high-speed energy transport truck
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.3, 6.2), hullMat);
  chassis.position.y = 1.05;
  root.add(chassis);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.15, 2.3), trimMat);
  cabin.position.set(0, 2.15, 1.45);
  root.add(cabin);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.72, 0.12), matGlow('#38bdf8', 1.3));
  windshield.position.set(0, 2.22, 2.61);
  root.add(windshield);

  // Unstable pulsing energy reactor core in back
  const reactorCore = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 1), reactorMat);
  reactorCore.position.set(0, 2.45, -1.35);
  root.add(reactorCore);

  const reactorCage = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.12, 6, 16), hazardMat);
  reactorCage.position.set(0, 2.45, -1.35);
  reactorCage.rotation.x = Math.PI / 2;
  root.add(reactorCage);

  // Blinding front headlights & bumper
  for (const s of [-1.05, 1.05]) {
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.32, 0.2), headlightMat);
    light.position.set(s, 1.1, 3.12);
    root.add(light);
  }

  // 4 glowing cyber-wheels
  const wheelMat = matStandard('#09090b', { roughness: 0.8 });
  for (const x of [-1.65, 1.65]) {
    for (const z of [-1.9, 1.9]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.45, 10), wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.62, z);
      root.add(wheel);
    }
  }

  addCastShadow(root);
  return root;
}

export interface RiyuRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wings: THREE.Object3D[];
  tail: THREE.Group;
  mountPoint: THREE.Group;
}

export function createRiyuRig(): RiyuRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const scaleMat = matStandard('#0284c7', {
    roughness: 0.3,
    metalness: 0.25,
    emissive: '#0369a1',
    emissiveIntensity: 0.4,
  });
  const bellyMat = matStandard('#bae6fd', { roughness: 0.4 });
  const goldMat = matGlow('#facc15', 1.5);
  const eyeMat = matGlow('#fef08a', 2.2);

  // Cute round-snouted young dragon body
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.78, 1.55), scaleMat);
  torso.position.y = 0.85;
  bodyGroup.add(torso);

  const belly = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.24, 1.38), bellyMat);
  belly.position.set(0, 0.5, 0.02);
  bodyGroup.add(belly);

  // Saddle / Mount point on Riyu's back for Wyldfyre
  const mountPoint = new THREE.Group();
  mountPoint.position.set(0, 1.24, 0.05);
  bodyGroup.add(mountPoint);

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.1, 0.65), matStandard('#b45309'));
  saddle.position.set(0, 1.25, 0.05);
  bodyGroup.add(saddle);

  // Neck & Cute Dragon Head
  const head = new THREE.Group();
  head.position.set(0, 1.32, 0.96);
  const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.62, 0.8), scaleMat);
  head.add(cranium);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.36, 0.48), bellyMat);
  snout.position.set(0, -0.08, 0.52);
  head.add(snout);

  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.08), eyeMat);
    eye.position.set(s * 0.28, 0.08, 0.4);
    head.add(eye);

    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.48, 5), goldMat);
    horn.position.set(s * 0.24, 0.46, -0.14);
    horn.rotation.x = -0.55;
    horn.rotation.z = -s * 0.25;
    head.add(horn);
  }
  bodyGroup.add(head);

  // Cute 4 legs
  for (const x of [-0.4, 0.4]) {
    for (const z of [-0.52, 0.52]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.48, 0.26), scaleMat);
      leg.position.set(x, 0.34, z);
      bodyGroup.add(leg);
    }
  }

  // Glowing Blue-Gold Wings
  const wings: THREE.Object3D[] = [];
  const wingMembraneMat = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  for (const s of [-1, 1]) {
    const wingPivot = new THREE.Group();
    wingPivot.position.set(s * 0.5, 1.15, 0.1);
    const spar = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.09, 0.1), goldMat);
    spar.position.set(s * 0.65, 0.18, 0);
    spar.rotation.z = s * 0.2;
    wingPivot.add(spar);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.06, 0.85), wingMembraneMat);
    blade.position.set(s * 0.72, 0.12, -0.25);
    wingPivot.add(blade);

    bodyGroup.add(wingPivot);
    wings.push(wingPivot);
  }

  // Animated Tail
  const tail = new THREE.Group();
  tail.position.set(0, 0.82, -0.78);
  const tail1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.75), scaleMat);
  tail1.position.z = -0.36;
  tail.add(tail1);
  const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.48, 4), goldMat);
  tailTip.rotation.x = -Math.PI / 2;
  tailTip.position.z = -0.88;
  tail.add(tailTip);
  bodyGroup.add(tail);

  addCastShadow(bodyGroup);
  return { root, bodyGroup, wings, tail, mountPoint };
}

export function createAdminStaffRig(hasBlaster = false): BossRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const hitFlashMaterials: THREE.MeshStandardMaterial[] = [];
  const track = (m: THREE.MeshStandardMaterial) => {
    hitFlashMaterials.push(m);
    return m;
  };

  const whiteArmor = track(matStandard('#f8fafc', { roughness: 0.3, metalness: 0.45 }));
  const goldTrim = track(matStandard('#eab308', { roughness: 0.25, metalness: 0.8, emissive: '#a16207', emissiveIntensity: 0.2 }));
  const cyanGlow = matGlow('#38bdf8', 1.9);

  const makeLeg = (x: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0.72, 0);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.65, 0.32), whiteArmor);
    m.position.y = -0.32;
    g.add(m);
    return g;
  };
  const leftLeg = makeLeg(-0.2);
  const rightLeg = makeLeg(0.2);
  bodyGroup.add(leftLeg, rightLeg);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.78, 0.44), whiteArmor);
  torso.position.y = 1.18;
  bodyGroup.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.28, 0.48), goldTrim);
  chest.position.y = 1.24;
  bodyGroup.add(chest);

  const makeArm = (x: number) => {
    const p = new THREE.Group();
    p.position.set(x, 1.48, 0);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.58, 0.26), whiteArmor);
    m.position.y = -0.26;
    p.add(m);
    const hand = new THREE.Group();
    hand.position.set(0, -0.58, 0.1);
    p.add(hand);
    return { p, hand };
  };
  const leftArmObj = makeArm(-0.52);
  const rightArmObj = makeArm(0.52);
  bodyGroup.add(leftArmObj.p, rightArmObj.p);

  if (hasBlaster) {
    // Imperium Laser Blaster
    const blaster = new THREE.Group();
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.78), goldTrim);
    barrel.position.z = 0.35;
    blaster.add(barrel);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), cyanGlow);
    tip.position.z = 0.78;
    blaster.add(tip);
    rightArmObj.hand.add(blaster);
  } else {
    // Energy Baton + Translucent Stun Shield
    const baton = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 6), cyanGlow);
    baton.rotation.x = Math.PI / 2.2;
    baton.position.z = 0.45;
    rightArmObj.hand.add(baton);

    const shield = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 1.1, 0.78),
      new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      })
    );
    shield.position.set(-0.18, 0.1, 0.28);
    leftArmObj.hand.add(shield);
  }

  const headGroup = new THREE.Group();
  headGroup.position.y = 1.85;
  const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.48, 10), whiteArmor);
  headGroup.add(helm);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.14), cyanGlow);
  visor.position.set(0, 0.04, 0.24);
  headGroup.add(visor);
  bodyGroup.add(headGroup);

  const auraGeo = new THREE.RingGeometry(0.65, 0.9, 24);
  auraGeo.rotateX(-Math.PI / 2);
  const auraRing = new THREE.Mesh(
    auraGeo,
    new THREE.MeshBasicMaterial({ color: '#eab308', transparent: true, opacity: 0.45, side: THREE.DoubleSide })
  );
  auraRing.position.y = 0.06;
  root.add(auraRing);

  root.scale.setScalar(1.12);
  addCastShadow(bodyGroup);
  return {
    root,
    bodyGroup,
    leftArm: leftArmObj.p,
    rightArm: rightArmObj.p,
    leftLeg,
    rightLeg,
    headGroup,
    weaponPivot: rightArmObj.hand,
    auraRing,
    hitFlashMaterials,
  };
}

export function createMegaMechRig(): BossRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const hitFlashMaterials: THREE.MeshStandardMaterial[] = [];
  const track = (m: THREE.MeshStandardMaterial) => {
    hitFlashMaterials.push(m);
    return m;
  };

  const hullMat = track(matStandard('#f1f5f9', { roughness: 0.28, metalness: 0.6 }));
  const goldMat = track(matStandard('#eab308', { roughness: 0.22, metalness: 0.85, emissive: '#b45309', emissiveIntensity: 0.3 }));
  const darkJoint = track(matStandard('#1e293b', { roughness: 0.5, metalness: 0.5 }));
  const plasmaGlow = matGlow('#38bdf8', 2.2);
  const rocketGlow = matGlow('#f43f5e', 2.1);

  // Massive Mech Legs
  const makeMechLeg = (x: number) => {
    const leg = new THREE.Group();
    leg.position.set(x, 2.2, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.35, 0.95), hullMat);
    thigh.position.y = -0.65;
    leg.add(thigh);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.15, 1.15), goldMat);
    shin.position.y = -1.65;
    leg.add(shin);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.35, 1.65), darkJoint);
    foot.position.set(0, -2.05, 0.25);
    leg.add(foot);
    return leg;
  };
  const leftLeg = makeMechLeg(-1.05);
  const rightLeg = makeMechLeg(1.05);
  bodyGroup.add(leftLeg, rightLeg);

  // Towering Mech Torso & Glowing Cockpit
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 1.6), darkJoint);
  pelvis.position.y = 2.35;
  bodyGroup.add(pelvis);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.35, 2.1), hullMat);
  chest.position.y = 3.85;
  bodyGroup.add(chest);

  const goldArmor = new THREE.Mesh(new THREE.BoxGeometry(3.38, 0.85, 2.22), goldMat);
  goldArmor.position.y = 4.65;
  bodyGroup.add(goldArmor);

  // Glowing Cyan Cockpit Window with Pilot Silhouette inside!
  const cockpitGlass = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 1.1, 0.45),
    new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.72, toneMapped: false })
  );
  cockpitGlass.position.set(0, 3.9, 1.02);
  bodyGroup.add(cockpitGlass);

  // Shoulder-Mounted Rocket Pods!
  for (const s of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.85, 1.25), darkJoint);
    pod.position.set(s * 1.95, 5.25, -0.1);
    bodyGroup.add(pod);
    const warhead = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.3, 8), rocketGlow);
    warhead.rotation.x = Math.PI / 2;
    warhead.position.set(s * 1.95, 5.25, 0.58);
    bodyGroup.add(warhead);
  }

  // Twin Heavy Plasma Cannon Arms!
  const makeCannonArm = (x: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 4.35, 0);
    const shoulder = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 1.1), goldMat);
    pivot.add(shoulder);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.75, 0.82), hullMat);
    arm.position.y = -1.1;
    pivot.add(arm);
    const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.65, 8), darkJoint);
    cannon.rotation.x = Math.PI / 2;
    cannon.position.set(0, -1.7, 0.78);
    pivot.add(cannon);
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), plasmaGlow);
    muzzle.position.set(0, -1.7, 1.65);
    pivot.add(muzzle);
    return pivot;
  };

  const leftArm = makeCannonArm(-2.15);
  const rightArm = makeCannonArm(2.15);
  bodyGroup.add(leftArm, rightArm);

  const headGroup = new THREE.Group();
  headGroup.position.y = 5.35;
  const mechHead = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.72, 1.05), goldMat);
  headGroup.add(mechHead);
  const mechVisor = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.24, 0.2), plasmaGlow);
  mechVisor.position.set(0, 0.02, 0.52);
  headGroup.add(mechVisor);
  bodyGroup.add(headGroup);

  const auraGeo = new THREE.RingGeometry(2.0, 2.75, 32);
  auraGeo.rotateX(-Math.PI / 2);
  const auraRing = new THREE.Mesh(
    auraGeo,
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.6,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
  );
  auraRing.position.y = 0.08;
  root.add(auraRing);

  addCastShadow(bodyGroup);
  return {
    root,
    bodyGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    headGroup,
    weaponPivot: rightArm,
    auraRing,
    hitFlashMaterials,
  };
}

export function createElementalMasterRig(
  primaryHex: string,
  secondaryHex: string,
  accentHex: string,
  scale = 1.18
): BossRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const hitFlashMaterials: THREE.MeshStandardMaterial[] = [];
  const track = (m: THREE.MeshStandardMaterial) => {
    hitFlashMaterials.push(m);
    return m;
  };

  const primaryMat = track(matStandard(primaryHex, { roughness: 0.4, metalness: 0.3 }));
  const secondaryMat = track(
    matStandard(secondaryHex, { roughness: 0.28, metalness: 0.6, emissive: secondaryHex, emissiveIntensity: 0.25 })
  );
  const accentGlow = matGlow(accentHex, 1.8);
  const skinMat = matStandard('#facc15', { roughness: 0.4 });

  const makeLeg = (x: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0.72, 0);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.64, 0.34), primaryMat);
    m.position.y = -0.32;
    g.add(m);
    return g;
  };
  const leftLeg = makeLeg(-0.2);
  const rightLeg = makeLeg(0.2);
  bodyGroup.add(leftLeg, rightLeg);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.8, 0.46), primaryMat);
  torso.position.y = 1.2;
  bodyGroup.add(torso);

  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.22, 0.5), secondaryMat);
  sash.position.y = 1.22;
  sash.rotation.z = 0.4;
  bodyGroup.add(sash);

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), accentGlow);
  core.position.set(0, 1.26, 0.26);
  bodyGroup.add(core);

  const makeArm = (x: number) => {
    const p = new THREE.Group();
    p.position.set(x, 1.48, 0);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.58, 0.26), primaryMat);
    m.position.y = -0.26;
    p.add(m);
    const hand = new THREE.Group();
    hand.position.set(0, -0.58, 0.1);
    p.add(hand);
    return { p, hand };
  };
  const leftArmObj = makeArm(-0.54);
  const rightArmObj = makeArm(0.54);
  bodyGroup.add(leftArmObj.p, rightArmObj.p);

  // Glowing Elemental Blade
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.25, 0.16), accentGlow);
  blade.position.y = 0.65;
  const weaponGrp = new THREE.Group();
  weaponGrp.add(blade);
  weaponGrp.rotation.x = Math.PI / 2.2;
  rightArmObj.hand.add(weaponGrp);

  const headGroup = new THREE.Group();
  headGroup.position.y = 1.88;
  const headMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.46, 10), skinMat);
  headGroup.add(headMesh);
  const headband = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.14, 10), secondaryMat);
  headband.position.y = 0.15;
  headGroup.add(headband);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.05), accentGlow);
    eye.position.set(s * 0.1, 0.03, 0.28);
    headGroup.add(eye);
  }
  bodyGroup.add(headGroup);

  const auraGeo = new THREE.RingGeometry(0.68, 0.96, 24);
  auraGeo.rotateX(-Math.PI / 2);
  const auraRing = new THREE.Mesh(
    auraGeo,
    new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
  );
  auraRing.position.y = 0.06;
  root.add(auraRing);

  root.scale.setScalar(scale);
  addCastShadow(bodyGroup);
  return {
    root,
    bodyGroup,
    leftArm: leftArmObj.p,
    rightArm: rightArmObj.p,
    leftLeg,
    rightLeg,
    headGroup,
    weaponPivot: rightArmObj.hand,
    auraRing,
    hitFlashMaterials,
  };
}

export function createUltimateZilverRig(): BossRig {
  // Start from Zilver's base rig and upgrade to God-Like Nihai Yıkım Formu!
  const base = createBossRig('zilver', 0);
  base.root.scale.setScalar(2.35);

  const cosmicWingMat = new THREE.MeshBasicMaterial({
    color: '#c026d3',
    transparent: true,
    opacity: 0.75,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const crimsonMat = matGlow('#f43f5e', 2.4);

  // Colossal Dark Cosmic Wings
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 0.08), cosmicWingMat);
    wing.position.set(s * 1.65, 1.85, -0.55);
    wing.rotation.z = s * 0.35;
    base.bodyGroup.add(wing);

    const lowerWing = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.6, 0.08), cosmicWingMat);
    lowerWing.position.set(s * 1.25, 1.15, -0.55);
    lowerWing.rotation.z = -s * 0.15;
    base.bodyGroup.add(lowerWing);
  }

  // Outer Cosmic Destruction Halo
  const outerHalo = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.09, 6, 24), crimsonMat);
  outerHalo.position.set(0, 1.75, -0.55);
  base.bodyGroup.add(outerHalo);

  return base;
}
