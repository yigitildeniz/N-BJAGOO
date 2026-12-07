import * as THREE from 'three';
import { createCityCitizenRig } from './ModelBuilder';

export interface TrappedCitizenProp {
  id: number;
  root: THREE.Group;
  cageMesh: THREE.Mesh;
  beacon: THREE.Mesh;
  citizen: THREE.Group;
  pos: THREE.Vector3;
  rescued: boolean;
}

export interface ElementalScrollProp {
  id: number;
  root: THREE.Group;
  scrollMesh: THREE.Group;
  beacon: THREE.Mesh;
  pos: THREE.Vector3;
  collected: boolean;
}

interface StrollingCitizen {
  rig: THREE.Group;
  center: THREE.Vector3;
  radius: number;
  speed: number;
  angle: number;
}

export interface CityWorld {
  group: THREE.Group;
  trappedCitizens: TrappedCitizenProp[];
  scrolls: ElementalScrollProp[];
  highwayCenterZ: number;
  update: (dt: number, time: number) => void;
  setMissionVisibility: (missionIndex: number) => void;
}

export function buildCityWorld(): CityWorld {
  const group = new THREE.Group();

  const asphaltMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85, flatShading: true });
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.8, flatShading: true });
  const plazaMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.72, flatShading: true });
  const redBridgeMat = new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.55, flatShading: true });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.3, metalness: 0.75, flatShading: true });
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#0284c7',
    emissive: new THREE.Color('#0369a1'),
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.4,
  });

  // Base city ground
  const baseFloor = new THREE.Mesh(new THREE.BoxGeometry(110, 0.4, 110), sidewalkMat);
  baseFloor.position.y = -0.2;
  baseFloor.receiveShadow = true;
  group.add(baseFloor);

  // Main intersecting Ninjago City Avenues (North-South & East-West)
  const nsRoad = new THREE.Mesh(new THREE.PlaneGeometry(14, 96), asphaltMat);
  nsRoad.rotation.x = -Math.PI / 2;
  nsRoad.position.y = 0.02;
  nsRoad.receiveShadow = true;
  group.add(nsRoad);

  const ewRoad = new THREE.Mesh(new THREE.PlaneGeometry(96, 14), asphaltMat);
  ewRoad.rotation.x = -Math.PI / 2;
  ewRoad.position.y = 0.025;
  ewRoad.receiveShadow = true;
  group.add(ewRoad);

  // Dashed golden road stripes
  const stripeMat = new THREE.MeshBasicMaterial({ color: '#facc15' });
  for (let i = -38; i <= 38; i += 6) {
    if (Math.abs(i) < 10) continue;
    const s1 = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 2.8), stripeMat);
    s1.rotation.x = -Math.PI / 2;
    s1.position.set(0, 0.04, i);
    group.add(s1);

    const s2 = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.45), stripeMat);
    s2.rotation.x = -Math.PI / 2;
    s2.position.set(i, 0.04, 0);
    group.add(s2);
  }

  // Central Ninjago Dragon Plaza
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 12.2, 0.14, 16), plazaMat);
  plaza.position.y = 0.02;
  plaza.receiveShadow = true;
  group.add(plaza);

  const plazaRing = new THREE.Mesh(
    new THREE.RingGeometry(8.8, 9.6, 32),
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.7,
      toneMapped: false,
    })
  );
  plazaRing.rotation.x = -Math.PI / 2;
  plazaRing.position.y = 0.11;
  group.add(plazaRing);

  // Glowing Ninjago Canal (z = -19) + Iconic Red-Gold Bridge
  const canal = new THREE.Mesh(new THREE.PlaneGeometry(100, 7.5), waterMat);
  canal.rotation.x = -Math.PI / 2;
  canal.position.set(0, 0.04, -19);
  group.add(canal);

  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.45, 9.2), redBridgeMat);
  bridgeDeck.position.set(0, 0.22, -19);
  bridgeDeck.receiveShadow = true;
  group.add(bridgeDeck);

  for (const s of [-7.0, 7.0]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.4, 9.2), redBridgeMat);
    rail.position.set(s, 0.95, -19);
    group.add(rail);
    for (const pz of [-22.8, -19, -15.2]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.2, 0.65), goldMat);
      post.position.set(s, 1.3, pz);
      group.add(post);
      const lamp = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.35, 0),
        new THREE.MeshBasicMaterial({ color: '#fef08a', toneMapped: false })
      );
      lamp.position.set(s, 2.65, pz);
      group.add(lamp);
    }
  }

  // SKYSCRAPERS & NEON SIGNS framing Ninjago City!
  const buildingPalette = ['#0f172a', '#1e1b4b', '#172554', '#1e293b', '#312e81'];
  const neonPalette = ['#38bdf8', '#f472b6', '#facc15', '#34d399', '#fb7185', '#a855f7'];
  const neonMeshes: THREE.Mesh[] = [];

  const towerDefs: [number, number, number, number, number, boolean][] = [
    // [x, z, width, depth, height, hasPagodaRoof]
    [-25, -34, 12, 12, 30, true],
    [0, -40, 14, 14, 46, true], // Iconic Borg Tower centerpiece!
    [25, -34, 12, 12, 32, true],
    [-36, -12, 12, 10, 26, false],
    [36, -12, 12, 10, 28, true],
    [-36, 14, 12, 12, 24, true],
    [36, 14, 12, 12, 26, false],
    [-24, 34, 14, 11, 29, true],
    [24, 34, 14, 11, 27, true],
    [-44, -30, 11, 11, 36, false],
    [44, -30, 11, 11, 38, false],
    [-44, 30, 11, 11, 32, false],
    [44, 30, 11, 11, 34, false],
    [0, 42, 15, 11, 24, true],
  ];

  towerDefs.forEach(([bx, bz, bw, bd, bh, hasPagoda], idx) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(bx, 0, bz);

    const bMat = new THREE.MeshStandardMaterial({
      color: buildingPalette[idx % buildingPalette.length],
      roughness: 0.6,
      metalness: 0.35,
      flatShading: true,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bMat);
    body.position.y = bh * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    bGroup.add(body);

    const neonCol = neonPalette[idx % neonPalette.length];
    const neonMat = new THREE.MeshBasicMaterial({ color: neonCol, toneMapped: false });

    // Glowing vertical neon trim strips + horizontal neon billboard sign
    const sign = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.68, 2.2, 0.35), neonMat);
    sign.position.set(0, Math.min(11, bh * 0.45), bz < 0 ? bd * 0.5 + 0.2 : -bd * 0.5 - 0.2);
    bGroup.add(sign);
    neonMeshes.push(sign);

    // Glowing skyscraper window bands
    const winMat = new THREE.MeshBasicMaterial({
      color: idx % 2 === 0 ? '#bae6fd' : '#fef08a',
      transparent: true,
      opacity: 0.72,
    });
    for (let y = 5; y < bh - 3; y += 5) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.12, 0.75, bd + 0.12), winMat);
      band.position.y = y;
      bGroup.add(band);
    }

    if (hasPagoda) {
      const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(bw, bd) * 0.72, 4.2, 4), redBridgeMat);
      roof.position.y = bh + 2.1;
      roof.rotation.y = Math.PI / 4;
      bGroup.add(roof);

      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.42, 6.5, 6), goldMat);
      spire.position.y = bh + 6.5;
      bGroup.add(spire);
    }

    group.add(bGroup);
  });

  // Glowing Street Lamps along avenues
  const lampPostMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.6 });
  const lampGlow = new THREE.MeshBasicMaterial({ color: '#fef08a', toneMapped: false });
  const lampCoords: [number, number][] = [
    [-9, -9],
    [9, -9],
    [-9, 9],
    [9, 9],
    [-22, 8],
    [22, 8],
    [-22, -8],
    [22, -8],
  ];
  for (const [lx, lz] of lampCoords) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 5.2, 6), lampPostMat);
    post.position.set(lx, 2.6, lz);
    group.add(post);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), lampGlow);
    bulb.position.set(lx, 5.4, lz);
    group.add(bulb);
  }

  // Animated Strolling Citizens around Ninjago City
  const citizenColors = ['#38bdf8', '#f472b6', '#4ade80', '#fb923c', '#a855f7', '#facc15'];
  const citizens: StrollingCitizen[] = [];
  for (let i = 0; i < 8; i++) {
    const rig = createCityCitizenRig(citizenColors[i % citizenColors.length]);
    const center = new THREE.Vector3(
      (i % 2 === 0 ? -1 : 1) * (12 + (i % 3) * 5),
      0,
      (i < 4 ? 1 : -1) * (10 + (i % 2) * 8)
    );
    group.add(rig);
    citizens.push({
      rig,
      center,
      radius: 3.5 + (i % 3) * 1.2,
      speed: 0.6 + (i % 3) * 0.2,
      angle: i * 1.1,
    });
  }

  // MISSION 2 PROPS: 3 Trapped Citizens in Dark Oni Energy Cages
  const trappedCitizens: TrappedCitizenProp[] = [];
  const cageCoords: [number, number][] = [
    [-18, -8],
    [18, -8],
    [0, -25],
  ];
  const beaconGeo = new THREE.CylinderGeometry(0.32, 0.55, 22, 8, 1, true);

  cageCoords.forEach(([cx, cz], idx) => {
    const root = new THREE.Group();
    root.position.set(cx, 0, cz);
    root.visible = false;

    const citizen = createCityCitizenRig(citizenColors[(idx + 2) % citizenColors.length]);
    root.add(citizen);

    const cageMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1.45, 1.45, 2.9, 8, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#a855f7',
        transparent: true,
        opacity: 0.48,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      })
    );
    cageMesh.position.y = 1.45;
    root.add(cageMesh);

    const beacon = new THREE.Mesh(
      beaconGeo,
      new THREE.MeshBasicMaterial({
        color: '#34d399',
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      })
    );
    beacon.position.y = 11;
    root.add(beacon);

    group.add(root);
    trappedCitizens.push({
      id: idx,
      root,
      cageMesh,
      beacon,
      citizen,
      pos: new THREE.Vector3(cx, 0, cz),
      rescued: false,
    });
  });

  // MISSION 3 PROPS: 4 Stolen Elemental Scrolls
  const scrolls: ElementalScrollProp[] = [];
  const scrollCoords: [number, number, number][] = [
    [-22, 1.8, 16],
    [22, 1.8, 16],
    [0, 2.2, -19], // On the iconic bridge!
    [16, 2.0, -26],
  ];
  scrollCoords.forEach(([sx, sy, sz], idx) => {
    const root = new THREE.Group();
    root.position.set(sx, 0, sz);
    root.visible = false;

    const scrollMesh = new THREE.Group();
    scrollMesh.position.y = sy;

    const parchment = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 1.15, 8),
      new THREE.MeshStandardMaterial({
        color: '#fef08a',
        emissive: new THREE.Color('#f59e0b'),
        emissiveIntensity: 1.5,
        toneMapped: false,
      })
    );
    parchment.rotation.z = Math.PI / 2;
    scrollMesh.add(parchment);

    for (const s of [-0.65, 0.65]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.16, 8), goldMat);
      cap.rotation.z = Math.PI / 2;
      cap.position.x = s;
      scrollMesh.add(cap);
    }

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.06, 6, 16),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', toneMapped: false })
    );
    scrollMesh.add(ring);
    root.add(scrollMesh);

    const beacon = new THREE.Mesh(
      beaconGeo,
      new THREE.MeshBasicMaterial({
        color: '#facc15',
        transparent: true,
        opacity: 0.26,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      })
    );
    beacon.position.y = 11;
    root.add(beacon);

    group.add(root);
    scrolls.push({
      id: idx,
      root,
      scrollMesh,
      beacon,
      pos: new THREE.Vector3(sx, sy, sz),
      collected: false,
    });
  });

  const setMissionVisibility = (missionIndex: number) => {
    for (const tc of trappedCitizens) {
      tc.root.visible = missionIndex === 1 && !tc.rescued;
    }
    for (const sc of scrolls) {
      sc.root.visible = missionIndex === 2 && !sc.collected;
    }
  };

  const update = (dt: number, time: number) => {
    plazaRing.rotation.z = time * 0.4;

    // Gentle neon sign pulse
    neonMeshes.forEach((m, i) => {
      const s = 0.96 + Math.sin(time * 3 + i) * 0.04;
      m.scale.set(s, 1, 1);
    });

    // Strolling citizens
    for (const c of citizens) {
      c.angle += c.speed * dt;
      const nx = c.center.x + Math.cos(c.angle) * c.radius;
      const nz = c.center.z + Math.sin(c.angle) * c.radius;
      c.rig.position.set(nx, Math.abs(Math.sin(time * 6 + c.angle)) * 0.08, nz);
      c.rig.rotation.y = Math.atan2(-Math.sin(c.angle), Math.cos(c.angle));
    }

    // Animate trapped citizens & Oni cages
    for (const tc of trappedCitizens) {
      if (!tc.root.visible) continue;
      tc.cageMesh.rotation.y = time * 1.8;
      tc.citizen.position.y = Math.abs(Math.sin(time * 5 + tc.id)) * 0.25;
      tc.beacon.rotation.y = -time * 1.2;
    }

    // Animate elemental scrolls
    for (const sc of scrolls) {
      if (!sc.root.visible) continue;
      sc.scrollMesh.rotation.y = time * 2.4 + sc.id;
      sc.scrollMesh.position.y = sc.pos.y + Math.sin(time * 3 + sc.id) * 0.35;
      sc.beacon.rotation.y = time * 1.2;
    }
  };

  return {
    group,
    trappedCitizens,
    scrolls,
    highwayCenterZ: 0,
    update,
    setMissionVisibility,
  };
}
