import * as THREE from 'three';

export interface TrainingDummy {
  id: number;
  root: THREE.Group;
  spinner: THREE.Group;
  pos: THREE.Vector3;
  spinAngle: number;
  spinSpeed: number;
  wobble: number;
  hitCooldown: number;
  isAttacking: boolean;
}

export interface ElementalTarget {
  id: number;
  root: THREE.Group;
  crystal: THREE.Mesh;
  basePos: THREE.Vector3;
  pos: THREE.Vector3;
  phase: number;
  respawnTimer: number;
  active: boolean;
}

export interface TrainingTotem {
  root: THREE.Group;
  orbMesh: THREE.Mesh;
  pos: THREE.Vector3;
  fireTimer: number;
}

export interface DojoWorld {
  group: THREE.Group;
  dummies: TrainingDummy[];
  targets: ElementalTarget[];
  totem: TrainingTotem;
  lanternLights: THREE.PointLight[];
  petalMesh: THREE.InstancedMesh;
  update: (dt: number, time: number, trainingActive: boolean) => void;
}

export interface BossArenaWorld {
  group: THREE.Group;
  brazierFlames: THREE.Mesh[];
  runeRing: THREE.Mesh;
  pillarLight: THREE.PointLight;
  applyTheme: (primary: string, accent: string) => void;
  update: (dt: number, time: number) => void;
}

interface FallingPetal {
  x: number;
  y: number;
  z: number;
  vy: number;
  vx: number;
  vz: number;
  rotX: number;
  rotY: number;
  scale: number;
  phase: number;
}

export function buildDojoWorld(): DojoWorld {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.85, flatShading: true });
  const warmStoneMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.78, flatShading: true });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.82, flatShading: true });
  const redWoodMat = new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.55, flatShading: true });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.3, metalness: 0.75, flatShading: true });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65, flatShading: true });
  const grassMat = new THREE.MeshStandardMaterial({ color: '#365314', roughness: 0.92, flatShading: true });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: new THREE.Color('#f59e0b'),
    emissiveIntensity: 1.9,
    toneMapped: false,
  });

  // Outer grass ground
  const outerGround = new THREE.Mesh(new THREE.CircleGeometry(75, 32), grassMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.15;
  outerGround.receiveShadow = true;
  group.add(outerGround);

  // Main raised monastery stone courtyard
  const courtyard = new THREE.Mesh(new THREE.CylinderGeometry(22, 23.2, 0.3, 16), stoneMat);
  courtyard.position.y = -0.15;
  courtyard.receiveShadow = true;
  group.add(courtyard);

  const innerFloor = new THREE.Mesh(new THREE.CylinderGeometry(18.5, 18.5, 0.32, 16), warmStoneMat);
  innerFloor.position.y = -0.14;
  innerFloor.receiveShadow = true;
  group.add(innerFloor);

  // Decorative Golden Dragon Ring inlay on courtyard center
  const centerRingGeo = new THREE.RingGeometry(4.2, 4.75, 32);
  centerRingGeo.rotateX(-Math.PI / 2);
  const centerRing = new THREE.Mesh(
    centerRingGeo,
    new THREE.MeshStandardMaterial({
      color: '#eab308',
      emissive: '#a16207',
      emissiveIntensity: 0.35,
      roughness: 0.4,
    })
  );
  centerRing.position.y = 0.03;
  group.add(centerRing);

  const innerDotGeo = new THREE.RingGeometry(0.2, 1.8, 16);
  innerDotGeo.rotateX(-Math.PI / 2);
  const innerDot = new THREE.Mesh(
    innerDotGeo,
    new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.7 })
  );
  innerDot.position.y = 0.025;
  group.add(innerDot);

  // Grand Ninjago Monastery Pagoda Hall (North side, z = -19)
  const pagoda = new THREE.Group();
  pagoda.position.set(0, 0, -18.5);

  const basePlatform = new THREE.Mesh(new THREE.BoxGeometry(16, 1.2, 8.5), stoneMat);
  basePlatform.position.y = 0.6;
  basePlatform.receiveShadow = true;
  pagoda.add(basePlatform);

  const steps = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.6, 2.2), warmStoneMat);
  steps.position.set(0, 0.3, 5.1);
  pagoda.add(steps);

  const hallWall = new THREE.Mesh(new THREE.BoxGeometry(13.5, 5.2, 6.4), matPaperWall());
  hallWall.position.y = 3.8;
  hallWall.castShadow = true;
  hallWall.receiveShadow = true;
  pagoda.add(hallWall);

  // Glowing Shoji Doors
  const shojiMat = new THREE.MeshStandardMaterial({
    color: '#fef3c7',
    emissive: '#f59e0b',
    emissiveIntensity: 0.7,
    roughness: 0.4,
  });
  for (const xPos of [-2.4, 0, 2.4]) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.7, 3.6, 0.14), shojiMat);
    door.position.set(xPos, 3.1, 3.22);
    pagoda.add(door);
  }

  // Vermilion Pillars
  for (const xPos of [-6.4, -3.6, 3.6, 6.4]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 5.5, 8), redWoodMat);
    pillar.position.set(xPos, 3.9, 3.5);
    pillar.castShadow = true;
    pagoda.add(pillar);
  }

  // 2-tier Pagoda Curved Roofs
  const roof1 = new THREE.Mesh(new THREE.ConeGeometry(11.2, 2.5, 4), roofMat);
  roof1.position.y = 7.4;
  roof1.rotation.y = Math.PI / 4;
  roof1.scale.set(1.22, 1, 0.72);
  roof1.castShadow = true;
  pagoda.add(roof1);

  const roofTrim1 = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.28, 9.6), redWoodMat);
  roofTrim1.position.y = 6.2;
  pagoda.add(roofTrim1);

  const upperTier = new THREE.Mesh(new THREE.BoxGeometry(8.5, 3.2, 4.6), redWoodMat);
  upperTier.position.y = 9.4;
  pagoda.add(upperTier);

  const roof2 = new THREE.Mesh(new THREE.ConeGeometry(7.6, 2.6, 4), roofMat);
  roof2.position.y = 12.1;
  roof2.rotation.y = Math.PI / 4;
  roof2.scale.set(1.2, 1, 0.75);
  roof2.castShadow = true;
  pagoda.add(roof2);

  const finial = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.6, 6), goldMat);
  finial.position.y = 13.8;
  pagoda.add(finial);
  group.add(pagoda);

  // Traditional Torii Entrance Gate (South-East accent)
  const torii = new THREE.Group();
  torii.position.set(0, 0, 20.5);
  for (const s of [-1, 1]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 6.8, 8), redWoodMat);
    col.position.set(s * 3.4, 3.4, 0);
    col.castShadow = true;
    torii.add(col);
  }
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.55, 0.8), redWoodMat);
  topBeam.position.y = 6.8;
  torii.add(topBeam);
  const capBeam = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.3, 0.9), roofMat);
  capBeam.position.y = 7.15;
  torii.add(capBeam);
  const midBeam = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.35, 0.5), redWoodMat);
  midBeam.position.y = 5.4;
  torii.add(midBeam);
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.2, 0.3), goldMat);
  plaque.position.y = 6.1;
  torii.add(plaque);
  group.add(torii);

  // Warm Courtyard Lanterns (6 around perimeter with warm glowing cores & 3 key point lights)
  const lanternLights: THREE.PointLight[] = [];
  const lanternPositions: [number, number][] = [
    [-11.5, -11.5],
    [11.5, -11.5],
    [-15.5, 0],
    [15.5, 0],
    [-10.5, 13.5],
    [10.5, 13.5],
  ];

  lanternPositions.forEach(([lx, lz], idx) => {
    const lantern = new THREE.Group();
    lantern.position.set(lx, 0, lz);

    const post = new THREE.Mesh(new THREE.BoxGeometry(0.36, 3.2, 0.36), woodMat);
    post.position.y = 1.6;
    post.castShadow = true;
    lantern.add(post);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.9), woodMat);
    arm.position.set(0, 3.1, 0.35);
    lantern.add(arm);

    const lampBody = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.78, 0.58), lanternGlowMat);
    lampBody.position.set(0, 2.75, 0.65);
    lantern.add(lampBody);

    const lampRoof = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.35, 4), roofMat);
    lampRoof.position.set(0, 3.3, 0.65);
    lampRoof.rotation.y = Math.PI / 4;
    lantern.add(lampRoof);

    // Keep 3 warm PointLights for smooth 60fps performance
    if (idx % 2 === 0) {
      const pl = new THREE.PointLight('#fb923c', 16, 18, 1.5);
      pl.position.set(0, 2.8, 0.65);
      lantern.add(pl);
      lanternLights.push(pl);
    }

    lantern.lookAt(0, 0, 0);
    group.add(lantern);
  });

  // CHERRY BLOSSOM (SAKURA) TREES using InstancedMesh for blossoms!
  const treePositions: [number, number, number][] = [
    [-16.5, -13.5, 1.15],
    [16.5, -13.5, 1.2],
    [-19.5, 5.5, 1.05],
    [19.5, 6.5, 1.1],
    [-14.5, 16.5, 0.95],
    [15.0, 16.0, 1.05],
    [-8.5, -24.5, 1.35],
    [9.5, -24.0, 1.3],
  ];

  const blossomTransforms: { pos: THREE.Vector3; scale: number; color: THREE.Color }[] = [];
  const sakuraColors = [new THREE.Color('#f9a8d4'), new THREE.Color('#fbcfe8'), new THREE.Color('#f472b6'), new THREE.Color('#fce7f3')];

  for (const [tx, tz, sc] of treePositions) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * sc, 0.55 * sc, 4.4 * sc, 7), woodMat);
    trunk.position.set(tx, 2.1 * sc, tz);
    trunk.rotation.z = (Math.sin(tx) * 0.12);
    trunk.castShadow = true;
    group.add(trunk);

    // Branches
    for (let b = 0; b < 3; b++) {
      const ang = (b * Math.PI * 2) / 3 + tx;
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * sc, 0.24 * sc, 2.4 * sc, 5), woodMat);
      branch.position.set(tx + Math.cos(ang) * 1.0 * sc, 4.1 * sc, tz + Math.sin(ang) * 1.0 * sc);
      branch.rotation.z = -Math.cos(ang) * 0.7;
      branch.rotation.x = Math.sin(ang) * 0.7;
      group.add(branch);

      // Blossom foliage cluster positions
      for (let c = 0; c < 11; c++) {
        const ca = Math.random() * Math.PI * 2;
        const cr = (0.8 + Math.random() * 2.1) * sc;
        blossomTransforms.push({
          pos: new THREE.Vector3(
            tx + Math.cos(ang) * 1.2 * sc + Math.cos(ca) * cr,
            (4.5 + Math.random() * 2.2) * sc,
            tz + Math.sin(ang) * 1.2 * sc + Math.sin(ca) * cr
          ),
          scale: (0.75 + Math.random() * 0.85) * sc,
          color: sakuraColors[Math.floor(Math.random() * sakuraColors.length)],
        });
      }
    }
  }

  const blossomGeo = new THREE.IcosahedronGeometry(0.95, 0);
  const blossomMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.72,
    flatShading: true,
    emissive: new THREE.Color('#831843'),
    emissiveIntensity: 0.14,
  });
  const blossomInstanced = new THREE.InstancedMesh(blossomGeo, blossomMat, blossomTransforms.length);
  blossomInstanced.castShadow = true;
  const dummyObj = new THREE.Object3D();
  blossomTransforms.forEach((b, i) => {
    dummyObj.position.copy(b.pos);
    dummyObj.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    dummyObj.scale.setScalar(b.scale);
    dummyObj.updateMatrix();
    blossomInstanced.setMatrixAt(i, dummyObj.matrix);
    blossomInstanced.setColorAt(i, b.color);
  });
  blossomInstanced.instanceMatrix.needsUpdate = true;
  if (blossomInstanced.instanceColor) blossomInstanced.instanceColor.needsUpdate = true;
  group.add(blossomInstanced);

  // Drifting Falling Sakura Petals (InstancedMesh)
  const PETAL_COUNT = 120;
  const petalGeo = new THREE.PlaneGeometry(0.24, 0.16);
  const petalMat = new THREE.MeshBasicMaterial({
    color: '#fbcfe8',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.88,
  });
  const petalMesh = new THREE.InstancedMesh(petalGeo, petalMat, PETAL_COUNT);
  const petals: FallingPetal[] = [];
  for (let i = 0; i < PETAL_COUNT; i++) {
    petals.push({
      x: (Math.random() - 0.5) * 40,
      y: 1 + Math.random() * 14,
      z: (Math.random() - 0.5) * 40,
      vy: -(0.7 + Math.random() * 0.9),
      vx: 0.4 + Math.random() * 0.6,
      vz: (Math.random() - 0.5) * 0.5,
      rotX: Math.random() * Math.PI,
      rotY: Math.random() * Math.PI,
      scale: 0.7 + Math.random() * 0.8,
      phase: Math.random() * Math.PI * 2,
    });
  }
  group.add(petalMesh);

  // Distant Mountain Peaks around Monastery
  const mountainMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.95, flatShading: true });
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const dist = 58 + (i % 3) * 8;
    const h = 22 + (i % 4) * 9;
    const peak = new THREE.Mesh(new THREE.ConeGeometry(16 + (i % 3) * 4, h, 5), mountainMat);
    peak.position.set(Math.cos(ang) * dist, h * 0.45 - 2, Math.sin(ang) * dist);
    group.add(peak);
  }

  // INTERACTIVE TRAINING PROPS:
  // 1) 3 Spinning Wooden Training Dummies
  const dummies: TrainingDummy[] = [];
  const dummyCoords: [number, number][] = [
    [-7.5, -5.0],
    [7.5, -5.0],
    [0, -9.5],
  ];
  const dummyWoodMat = new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.7, flatShading: true });
  const ropeMat = new THREE.MeshStandardMaterial({ color: '#fde68a', roughness: 0.9 });

  dummyCoords.forEach(([dx, dz], idx) => {
    const dRoot = new THREE.Group();
    dRoot.position.set(dx, 0, dz);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 0.35, 8), stoneMat);
    base.position.y = 0.18;
    dRoot.add(base);

    const spinner = new THREE.Group();
    spinner.position.y = 0.35;
    dRoot.add(spinner);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 2.1, 8), dummyWoodMat);
    trunk.position.y = 1.05;
    trunk.castShadow = true;
    spinner.add(trunk);

    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.25, 8), redWoodMat);
    band.position.y = 1.25;
    spinner.add(band);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 6), ropeMat);
    head.position.y = 2.28;
    spinner.add(head);

    const crossArm = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.24, 0.24), dummyWoodMat);
    crossArm.position.y = 1.48;
    crossArm.castShadow = true;
    spinner.add(crossArm);

    for (const s of [-1, 1]) {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.32, 6), redWoodMat);
      pad.rotation.z = Math.PI / 2;
      pad.position.set(s * 1.25, 1.48, 0);
      spinner.add(pad);
    }

    group.add(dRoot);
    dummies.push({
      id: idx,
      root: dRoot,
      spinner,
      pos: new THREE.Vector3(dx, 0, dz),
      spinAngle: idx * 1.4,
      spinSpeed: 2.2 + idx * 0.4,
      wobble: 0,
      hitCooldown: 0,
      isAttacking: false,
    });
  });

  // 2) 3 Floating Elemental Targets (for Element Topu ranged practice)
  const targets: ElementalTarget[] = [];
  const targetCoords: [number, number, string][] = [
    [-11.5, 4.5, '#38bdf8'],
    [11.5, 4.5, '#a855f7'],
    [0, 11.5, '#facc15'],
  ];

  targetCoords.forEach(([tx, tz, col], idx) => {
    const tRoot = new THREE.Group();
    tRoot.position.set(tx, 0, tz);

    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 0.9, 6), stoneMat);
    pedestal.position.y = 0.45;
    tRoot.add(pedestal);

    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.68, 0),
      new THREE.MeshStandardMaterial({
        color: col,
        emissive: new THREE.Color(col),
        emissiveIntensity: 1.5,
        roughness: 0.2,
        toneMapped: false,
      })
    );
    crystal.position.y = 2.3;
    tRoot.add(crystal);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.05, 6, 16),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.65 })
    );
    ring.position.y = 2.3;
    tRoot.add(ring);

    group.add(tRoot);
    targets.push({
      id: idx,
      root: tRoot,
      crystal,
      basePos: new THREE.Vector3(tx, 2.3, tz),
      pos: new THREE.Vector3(tx, 2.3, tz),
      phase: idx * 2.1,
      respawnTimer: 0,
      active: true,
    });
  });

  // 3) Training Shot Totem (for practicing Spinjitzu Deflect!)
  const totemRoot = new THREE.Group();
  totemRoot.position.set(0, 0, -13.2);
  const totemPillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.4, 1.1), stoneMat);
  totemPillar.position.y = 1.2;
  totemRoot.add(totemPillar);
  const totemOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 10, 10),
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0284c7',
      emissiveIntensity: 1.8,
      toneMapped: false,
    })
  );
  totemOrb.position.y = 2.85;
  totemRoot.add(totemOrb);
  group.add(totemRoot);

  const totem: TrainingTotem = {
    root: totemRoot,
    orbMesh: totemOrb,
    pos: new THREE.Vector3(0, 2.4, -13.2),
    fireTimer: 3.5,
  };

  const update = (dt: number, time: number, trainingActive: boolean) => {
    // Flicker dojo lanterns warmly
    lanternLights.forEach((pl, i) => {
      pl.intensity = 15 + Math.sin(time * 5.2 + i * 1.7) * 2.2;
    });

    // Drift falling cherry blossom petals
    for (let i = 0; i < PETAL_COUNT; i++) {
      const p = petals[i];
      p.y += p.vy * dt;
      p.x += (p.vx + Math.sin(time * 1.4 + p.phase) * 0.45) * dt;
      p.z += (p.vz + Math.cos(time * 1.1 + p.phase) * 0.35) * dt;
      p.rotX += dt * 1.6;
      p.rotY += dt * 1.1;

      if (p.y < 0.05) {
        p.y = 11 + Math.random() * 5;
        p.x = (Math.random() - 0.5) * 38;
        p.z = (Math.random() - 0.5) * 38;
      }

      dummyObj.position.set(p.x, p.y, p.z);
      dummyObj.rotation.set(p.rotX, p.rotY, 0);
      dummyObj.scale.setScalar(p.scale);
      dummyObj.updateMatrix();
      petalMesh.setMatrixAt(i, dummyObj.matrix);
    }
    petalMesh.instanceMatrix.needsUpdate = true;

    // Spin wooden training dummies
    for (const d of dummies) {
      d.spinAngle += (trainingActive ? d.spinSpeed : 0.8) * dt;
      d.spinner.rotation.y = d.spinAngle;
      if (d.wobble > 0) {
        d.wobble = Math.max(0, d.wobble - dt * 4.5);
        d.spinner.rotation.z = Math.sin(time * 38) * d.wobble * 0.35;
      } else {
        d.spinner.rotation.z = 0;
      }
      if (d.hitCooldown > 0) d.hitCooldown -= dt;
    }

    // Float elemental crystal targets
    for (const t of targets) {
      if (!t.active) {
        t.respawnTimer -= dt;
        t.crystal.visible = false;
        if (t.respawnTimer <= 0) {
          t.active = true;
          t.crystal.visible = true;
        }
      } else {
        t.crystal.visible = true;
        t.crystal.rotation.y = time * 2.2 + t.phase;
        t.crystal.rotation.x = Math.sin(time * 1.8 + t.phase) * 0.35;
        const bob = Math.sin(time * 2.4 + t.phase) * 0.38;
        t.crystal.position.y = 2.3 + bob;
        t.pos.set(t.basePos.x, 2.3 + bob, t.basePos.z);
      }
    }

    totem.orbMesh.rotation.y = time * 2.0;
    totem.orbMesh.scale.setScalar(1 + Math.sin(time * 4) * 0.08);
  };

  return { group, dummies, targets, totem, lanternLights, petalMesh, update };
}

function matPaperWall(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    roughness: 0.82,
    flatShading: true,
  });
}

export function buildBossArenaWorld(): BossArenaWorld {
  const group = new THREE.Group();

  const obsidianMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.72, metalness: 0.25, flatShading: true });
  const rimGoldMat = new THREE.MeshStandardMaterial({ color: '#ca8a04', roughness: 0.35, metalness: 0.75, flatShading: true });
  const pillarMat = new THREE.MeshStandardMaterial({ color: '#27272a', roughness: 0.7, flatShading: true });

  // Main Grand Circular Arena Floor (radius 24)
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(24, 26, 1.4, 24), obsidianMat);
  floor.position.y = -0.7;
  floor.receiveShadow = true;
  group.add(floor);

  // Outer golden stepped rim
  const rim = new THREE.Mesh(new THREE.TorusGeometry(23.9, 0.45, 6, 36), rimGoldMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.05;
  group.add(rim);

  // Glowing Ancient Runic Circle on Arena Floor
  const runeRingGeo = new THREE.RingGeometry(10.5, 11.4, 36);
  runeRingGeo.rotateX(-Math.PI / 2);
  const runeMat = new THREE.MeshBasicMaterial({
    color: '#a855f7',
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const runeRing = new THREE.Mesh(runeRingGeo, runeMat);
  runeRing.position.y = 0.04;
  group.add(runeRing);

  const innerRuneGeo = new THREE.RingGeometry(4.0, 4.35, 24);
  innerRuneGeo.rotateX(-Math.PI / 2);
  const innerRune = new THREE.Mesh(innerRuneGeo, runeMat);
  innerRune.position.y = 0.04;
  group.add(innerRune);

  // 8 Dragon Temple Pillars with Glowing Braziers
  const brazierFlames: THREE.Mesh[] = [];
  const flameMat = new THREE.MeshStandardMaterial({
    color: '#f43f5e',
    emissive: new THREE.Color('#e11d48'),
    emissiveIntensity: 2.2,
    toneMapped: false,
  });

  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const px = Math.cos(ang) * 23.2;
    const pz = Math.sin(ang) * 23.2;

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, 9.5, 6), pillarMat);
    pillar.position.set(px, 4.75, pz);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    group.add(pillar);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.0, 0.85, 6), rimGoldMat);
    cap.position.set(px, 9.8, pz);
    group.add(cap);

    const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), flameMat);
    flame.position.set(px, 11.0, pz);
    group.add(flame);
    brazierFlames.push(flame);
  }

  // Floating Shattered Monoliths in the outer void
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2 + 0.2;
    const dist = 36 + (i % 3) * 8;
    const monolith = new THREE.Mesh(new THREE.BoxGeometry(2.8, 9 + (i % 4) * 4, 2.8), obsidianMat);
    monolith.position.set(Math.cos(ang) * dist, 5 + (i % 3) * 4, Math.sin(ang) * dist);
    monolith.rotation.set(0.15 * (i % 2), ang, 0.1);
    group.add(monolith);
  }

  const pillarLight = new THREE.PointLight('#a855f7', 35, 50, 1.4);
  pillarLight.position.set(0, 12, 0);
  group.add(pillarLight);

  const applyTheme = (primary: string, accent: string) => {
    runeMat.color.set(accent);
    flameMat.color.set(accent);
    flameMat.emissive.set(primary);
    pillarLight.color.set(accent);
  };

  const update = (_dt: number, time: number) => {
    runeRing.rotation.z = time * 0.12;
    brazierFlames.forEach((f, idx) => {
      f.rotation.y = time * 2.5 + idx;
      const sc = 0.88 + Math.sin(time * 7 + idx * 1.4) * 0.16;
      f.scale.set(sc, 1.15 + Math.cos(time * 6 + idx) * 0.18, sc);
    });
  };

  return { group, brazierFlames, runeRing, pillarLight, applyTheme, update };
}
