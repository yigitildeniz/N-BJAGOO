import * as THREE from 'three';
import { createRiyuRig, RiyuRig } from './ModelBuilder';

export interface TemplePlatform {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  halfW: number;
  halfD: number;
  // Moving platform params
  baseX?: number;
  baseY?: number;
  ampX?: number;
  ampY?: number;
  speed?: number;
  phase?: number;
  dx?: number;
  dz?: number;
  // Collapsing bridge params
  collapsible?: boolean;
  collapseState?: 'solid' | 'shaking' | 'fallen';
  collapseTimer?: number;
}

export interface TempleLaserTrap {
  pivot: THREE.Group;
  center: THREE.Vector3;
  armLength: number;
  angle: number;
  speed: number;
}

export interface TempleWorld {
  group: THREE.Group;
  platforms: TemplePlatform[];
  traps: TempleLaserTrap[];
  checkpoints: THREE.Vector3[];
  riyuCageGroup: THREE.Group;
  riyuCageMesh: THREE.Mesh;
  cagedRiyu: RiyuRig;
  lavaPlane: THREE.Mesh;
  update: (dt: number, time: number, playerPos: THREE.Vector3) => { trapHit: boolean };
  getGroundHeight: (x: number, z: number, currentY: number) => { y: number; platform: TemplePlatform | null };
  resetBridges: () => void;
}

export function buildTempleWorld(): TempleWorld {
  const group = new THREE.Group();

  const obsidianMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.72, metalness: 0.3, flatShading: true });
  const darkStoneMat = new THREE.MeshStandardMaterial({ color: '#27272a', roughness: 0.8, flatShading: true });
  const purpleTrimMat = new THREE.MeshStandardMaterial({
    color: '#7e22ce',
    emissive: new THREE.Color('#6b21a8'),
    emissiveIntensity: 0.45,
    roughness: 0.4,
  });
  const bridgeMat = new THREE.MeshStandardMaterial({
    color: '#4c1d95',
    emissive: new THREE.Color('#3b0764'),
    emissiveIntensity: 0.35,
    roughness: 0.6,
    flatShading: true,
  });
  const crimsonGlow = new THREE.MeshStandardMaterial({
    color: '#f43f5e',
    emissive: new THREE.Color('#e11d48'),
    emissiveIntensity: 2.1,
    toneMapped: false,
  });
  const purpleGlow = new THREE.MeshStandardMaterial({
    color: '#c084fc',
    emissive: new THREE.Color('#a855f7'),
    emissiveIntensity: 2.0,
    toneMapped: false,
  });

  // Glowing Lava / Void Pit far below
  const lavaPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 220),
    new THREE.MeshBasicMaterial({ color: '#4c0519' })
  );
  lavaPlane.rotation.x = -Math.PI / 2;
  lavaPlane.position.set(0, -6.5, -40);
  group.add(lavaPlane);

  // Floating magma/void energy veins
  for (let i = 0; i < 12; i++) {
    const vein = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 1.4),
      new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? '#be123c' : '#7e22ce',
        transparent: true,
        opacity: 0.45,
      })
    );
    vein.rotation.x = -Math.PI / 2;
    vein.position.set(0, -6.35, 25 - i * 13);
    group.add(vein);
  }

  const platforms: TemplePlatform[] = [];

  const addPlatform = (
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    thickness: number,
    mat: THREE.Material,
    extra?: Partial<TemplePlatform>
  ): TemplePlatform => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, thickness, d), mat);
    mesh.position.set(x, y - thickness * 0.5, z);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    group.add(mesh);

    // Subtle glowing purple trim around platform edges
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.12, d + 0.14), purpleTrimMat);
    trim.position.y = thickness * 0.5 - 0.08;
    mesh.add(trim);

    const p: TemplePlatform = {
      mesh,
      x,
      y,
      z,
      halfW: w * 0.5,
      halfD: d * 0.5,
      dx: 0,
      dz: 0,
      ...extra,
    };
    platforms.push(p);
    return p;
  };

  // 1) START COURTYARD (Checkpoint 0)
  addPlatform(0, 0, 3, 22, 18, 2.2, obsidianMat);

  // 2) PARKOUR SECTION 1: Floating Obsidian Stones
  addPlatform(0, 0.6, -10.5, 5.8, 4.8, 1.0, darkStoneMat);
  addPlatform(0, 1.0, -17.8, 5.4, 4.6, 1.0, darkStoneMat, {
    baseX: 0,
    ampX: 4.8,
    speed: 1.35,
    phase: 0,
  });
  addPlatform(0, 1.4, -25.2, 5.4, 4.6, 1.0, darkStoneMat, {
    baseX: 0,
    ampX: 4.8,
    speed: 1.45,
    phase: Math.PI,
  });

  // 3) CHECKPOINT 1 COURTYARD (Elite Oni Guards + Rotating Laser Traps)
  addPlatform(0, 1.4, -36.5, 20, 13, 2.2, obsidianMat);

  // 4) PARKOUR SECTION 2: Collapsing Bridges + Vertical Lift
  addPlatform(0, 1.6, -46.2, 4.6, 4.8, 0.7, bridgeMat.clone(), {
    collapsible: true,
    collapseState: 'solid',
    collapseTimer: 0,
  });
  addPlatform(0, 1.8, -52.6, 4.6, 4.8, 0.7, bridgeMat.clone(), {
    collapsible: true,
    collapseState: 'solid',
    collapseTimer: 0,
  });
  addPlatform(0, 2.0, -59.2, 5.6, 4.6, 1.0, darkStoneMat, {
    baseY: 2.0,
    ampY: 0.9,
    speed: 1.6,
    phase: 0.4,
  });

  // 5) INNER SANCTUM ALTAR (Morro Boss + Riyu's Cage!)
  addPlatform(0, 2.0, -78.0, 32, 28, 2.6, obsidianMat);

  // Ancient Oni Statues & Purple/Crimson Torches flanking the temple!
  const addOniStatue = (x: number, y: number, z: number, facingRight: boolean) => {
    const st = new THREE.Group();
    st.position.set(x, y, z);
    st.rotation.y = facingRight ? Math.PI / 2 : -Math.PI / 2;

    const ped = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 2.6), darkStoneMat);
    ped.position.y = 0.7;
    st.add(ped);

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 3.4, 1.2), obsidianMat);
    body.position.y = 3.1;
    st.add(body);

    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 1.1, 8), obsidianMat);
    head.position.y = 5.3;
    st.add(head);

    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.1), crimsonGlow);
      eye.position.set(s * 0.24, 5.4, 0.62);
      st.add(eye);

      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.2, 5), purpleGlow);
      horn.position.set(s * 0.5, 6.2, 0.1);
      horn.rotation.z = -s * 0.45;
      st.add(horn);
    }
    group.add(st);
  };

  addOniStatue(-8.5, 0, -2, true);
  addOniStatue(8.5, 0, -2, false);
  addOniStatue(-13.5, 2.0, -70, true);
  addOniStatue(13.5, 2.0, -70, false);
  addOniStatue(-13.5, 2.0, -86, true);
  addOniStatue(13.5, 2.0, -86, false);

  // Purple & Crimson Temple Torches
  const torchCoords: [number, number, number, boolean][] = [
    [-8.5, 0, 8, false],
    [8.5, 0, 8, true],
    [-8.2, 1.4, -31.5, false],
    [8.2, 1.4, -31.5, true],
    [-8.2, 1.4, -41.5, false],
    [8.2, 1.4, -41.5, true],
    [-12, 2.0, -66, false],
    [12, 2.0, -66, true],
    [-12, 2.0, -88, true],
    [12, 2.0, -88, false],
  ];
  for (const [tx, ty, tz, isCrimson] of torchCoords) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 3.2, 6), darkStoneMat);
    post.position.set(tx, ty + 1.6, tz);
    group.add(post);
    const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), isCrimson ? crimsonGlow : purpleGlow);
    flame.position.set(tx, ty + 3.6, tz);
    group.add(flame);
  }

  // Floating decorative background obsidian monoliths
  for (let i = 0; i < 14; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const mono = new THREE.Mesh(
      new THREE.BoxGeometry(2.4 + (i % 3), 8 + (i % 4) * 3, 2.4),
      obsidianMat
    );
    mono.position.set(side * (20 + (i % 3) * 7), 2 + (i % 4) * 2.5, 8 - i * 8);
    mono.rotation.set(0.12 * (i % 2), i * 0.5, 0.08);
    group.add(mono);
  }

  // ROTATING SPIKE / LASER TRAPS
  const traps: TempleLaserTrap[] = [];
  const addTrap = (x: number, y: number, z: number, armLength: number, speed: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.8, 0.8, 8), darkStoneMat);
    hub.position.y = 0.4;
    pivot.add(hub);

    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, armLength * 2, 8), crimsonGlow);
    beam.rotation.z = Math.PI / 2;
    beam.position.y = 0.85;
    pivot.add(beam);

    for (const s of [-1, 1]) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.7, 4), purpleGlow);
      spike.position.set(s * armLength, 0.85, 0);
      spike.rotation.z = -s * (Math.PI / 2);
      pivot.add(spike);
    }

    group.add(pivot);
    traps.push({
      pivot,
      center: new THREE.Vector3(x, y, z),
      armLength,
      angle: Math.random() * Math.PI * 2,
      speed,
    });
  };

  addTrap(-4.8, 1.4, -36.5, 3.6, 1.85);
  addTrap(4.8, 1.4, -36.5, 3.6, -1.85);

  // RIYU'S GLOWING ENERGY CAGE AT THE TEMPLE ALTAR!
  const riyuCageGroup = new THREE.Group();
  riyuCageGroup.position.set(0, 2.0, -87.5);

  const altarPedestal = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, 0.6, 8), darkStoneMat);
  altarPedestal.position.y = 0.3;
  riyuCageGroup.add(altarPedestal);

  const cagedRiyu = createRiyuRig();
  cagedRiyu.root.position.y = 0.65;
  riyuCageGroup.add(cagedRiyu.root);

  const riyuCageMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(2.1, 2.1, 3.6, 10, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#10b981',
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
  );
  riyuCageMesh.position.y = 2.4;
  riyuCageGroup.add(riyuCageMesh);
  group.add(riyuCageGroup);

  const checkpoints = [
    new THREE.Vector3(0, 0, 8),
    new THREE.Vector3(0, 1.4, -32),
    new THREE.Vector3(0, 2.0, -67),
  ];

  const resetBridges = () => {
    for (const p of platforms) {
      if (p.collapsible) {
        p.collapseState = 'solid';
        p.collapseTimer = 0;
        p.mesh.visible = true;
        p.mesh.position.set(p.x, p.y - 0.35, p.z);
      }
    }
  };

  const getGroundHeight = (
    x: number,
    z: number,
    currentY: number
  ): { y: number; platform: TemplePlatform | null } => {
    let bestY = -999;
    let bestPlat: TemplePlatform | null = null;
    for (const p of platforms) {
      if (p.collapseState === 'fallen') continue;
      if (
        Math.abs(x - p.x) <= p.halfW + 0.35 &&
        Math.abs(z - p.z) <= p.halfD + 0.35 &&
        currentY >= p.y - 1.35
      ) {
        if (p.y > bestY) {
          bestY = p.y;
          bestPlat = p;
        }
      }
    }
    return { y: bestY, platform: bestPlat };
  };

  const update = (dt: number, time: number, playerPos: THREE.Vector3): { trapHit: boolean } => {
    // Animate moving & collapsing platforms
    for (const p of platforms) {
      if (p.baseX !== undefined && p.ampX !== undefined) {
        const oldX = p.x;
        p.x = p.baseX + Math.sin(time * (p.speed ?? 1) + (p.phase ?? 0)) * p.ampX;
        p.dx = p.x - oldX;
        p.mesh.position.x = p.x;
      }
      if (p.baseY !== undefined && p.ampY !== undefined) {
        p.y = p.baseY + Math.sin(time * (p.speed ?? 1) + (p.phase ?? 0)) * p.ampY;
        p.mesh.position.y = p.y - 0.5;
      }
      if (p.collapsible) {
        if (p.collapseState === 'shaking') {
          p.collapseTimer = (p.collapseTimer ?? 0) - dt;
          p.mesh.position.x = p.x + Math.sin(time * 48) * 0.12;
          if ((p.collapseTimer ?? 0) <= 0) {
            p.collapseState = 'fallen';
            p.collapseTimer = 3.2;
            p.mesh.visible = false;
          }
        } else if (p.collapseState === 'fallen') {
          p.collapseTimer = (p.collapseTimer ?? 0) - dt;
          if ((p.collapseTimer ?? 0) <= 0) {
            p.collapseState = 'solid';
            p.mesh.visible = true;
            p.mesh.position.set(p.x, p.y - 0.35, p.z);
          }
        }
      }
    }

    // Rotate laser/spike traps & check collision
    let trapHit = false;
    for (const tr of traps) {
      tr.angle += tr.speed * dt;
      tr.pivot.rotation.y = tr.angle;

      // Distance from player to rotating laser line segment
      if (Math.abs(playerPos.y - tr.center.y) < 1.25) {
        const dirX = Math.cos(-tr.angle);
        const dirZ = Math.sin(-tr.angle);
        const relX = playerPos.x - tr.center.x;
        const relZ = playerPos.z - tr.center.z;
        const proj = THREE.MathUtils.clamp(relX * dirX + relZ * dirZ, -tr.armLength, tr.armLength);
        const closestX = tr.center.x + dirX * proj;
        const closestZ = tr.center.z + dirZ * proj;
        const distToBeam = Math.hypot(playerPos.x - closestX, playerPos.z - closestZ);
        if (distToBeam < 0.72) {
          trapHit = true;
        }
      }
    }

    // Animate caged Riyu
    if (riyuCageMesh.visible) {
      riyuCageMesh.rotation.y = time * 1.4;
      cagedRiyu.root.position.y = 0.65 + Math.sin(time * 3.5) * 0.14;
      cagedRiyu.wings.forEach((w, idx) => {
        w.rotation.z = (idx === 0 ? -1 : 1) * Math.sin(time * 9) * 0.35;
      });
    }

    return { trapHit };
  };

  return {
    group,
    platforms,
    traps,
    checkpoints,
    riyuCageGroup,
    riyuCageMesh,
    cagedRiyu,
    lavaPlane,
    update,
    getGroundHeight,
    resetBridges,
  };
}
