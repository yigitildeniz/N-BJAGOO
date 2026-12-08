import * as THREE from 'three';
import { CHARACTER_MAP } from '../data/characters';
import { createNinjaRig, NinjaRig } from './ModelBuilder';

export interface AdminWorld {
  group: THREE.Group;
  soraCageGroup: THREE.Group;
  arinCageGroup: THREE.Group;
  soraCageMesh: THREE.Mesh;
  arinCageMesh: THREE.Mesh;
  soraRig: NinjaRig;
  arinRig: NinjaRig;
  holoScreens: THREE.Mesh[];
  update: (dt: number, time: number) => void;
  setCaptivesVisible: (captured: boolean, rescuedCelebration?: boolean) => void;
}

export function buildAdminWorld(): AdminWorld {
  const group = new THREE.Group();

  const whiteMarble = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.28, metalness: 0.25, flatShading: true });
  const lightSlate = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.35, metalness: 0.3, flatShading: true });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#eab308',
    roughness: 0.22,
    metalness: 0.85,
    emissive: new THREE.Color('#a16207'),
    emissiveIntensity: 0.22,
    flatShading: true,
  });
  const cyanGlow = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const barrierMat = new THREE.MeshBasicMaterial({
    color: '#facc15',
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });

  // Main Futuristic Central Command Arena Floor
  const floor = new THREE.Mesh(new THREE.BoxGeometry(56, 0.8, 56), whiteMarble);
  floor.position.y = -0.4;
  floor.receiveShadow = true;
  group.add(floor);

  // Glowing Golden Command Ring & Tech Circuit Lines on Floor
  const centerRing = new THREE.Mesh(
    new THREE.RingGeometry(8.5, 9.2, 36),
    new THREE.MeshBasicMaterial({ color: '#eab308', side: THREE.DoubleSide })
  );
  centerRing.rotation.x = -Math.PI / 2;
  centerRing.position.y = 0.04;
  group.add(centerRing);

  const innerRing = new THREE.Mesh(
    new THREE.RingGeometry(16.5, 17.0, 36),
    new THREE.MeshBasicMaterial({ color: '#38bdf8', side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
  );
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = 0.04;
  group.add(innerRing);

  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 52), new THREE.MeshBasicMaterial({ color: '#eab308' }));
    line.rotation.x = -Math.PI / 2;
    line.rotation.z = ang;
    line.position.y = 0.03;
    group.add(line);
  }

  // Sleek Gold-and-White Imperium Walls & High-Tech Corridors
  const addCorridorWall = (x: number, z: number, w: number, d: number, h = 14) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lightSlate);
    wall.position.set(x, h * 0.5, z);
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.15, 0.7, d + 0.15), goldMat);
    trim.position.set(x, h - 1.2, z);
    group.add(trim);

    const baseTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.15, 0.6, d + 0.15), goldMat);
    baseTrim.position.set(x, 0.3, z);
    group.add(baseTrim);
  };

  // Perimeter High-Tech Walls + Corridor Alcoves
  addCorridorWall(0, -28.5, 56, 2.2, 16);
  addCorridorWall(-28.5, 0, 2.2, 56, 14);
  addCorridorWall(28.5, 0, 2.2, 56, 14);
  addCorridorWall(-18, 28.5, 20, 2.2, 12);
  addCorridorWall(18, 28.5, 20, 2.2, 12);

  // Towering Gold-and-White Tech Columns
  const colCoords: [number, number][] = [
    [-20, -20],
    [20, -20],
    [-20, 0],
    [20, 0],
    [-20, 18],
    [20, 18],
  ];
  for (const [cx, cz] of colCoords) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 14, 8), whiteMarble);
    col.position.set(cx, 7, cz);
    col.castShadow = true;
    group.add(col);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 0.8, 8), goldMat);
    band.position.set(cx, 4.5, cz);
    group.add(band);
    const topBand = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 0.8, 8), goldMat);
    topBand.position.set(cx, 11.5, cz);
    group.add(topBand);
  }

  // Translucent Golden Energy Barriers framing the Command Arena
  for (const s of [-1, 1]) {
    const barrier = new THREE.Mesh(new THREE.PlaneGeometry(36, 4.2), barrierMat);
    barrier.position.set(s * 25.5, 2.2, 0);
    barrier.rotation.y = Math.PI / 2;
    group.add(barrier);
  }

  // Elevated Imperium Central Command Deck (North)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(22, 1.2, 9), lightSlate);
  deck.position.set(0, 0.6, -22);
  deck.receiveShadow = true;
  group.add(deck);
  const deckTrim = new THREE.Mesh(new THREE.BoxGeometry(22.4, 0.3, 9.4), goldMat);
  deckTrim.position.set(0, 1.2, -22);
  group.add(deckTrim);

  // Glowing Floating Holographic Screens!
  const holoScreens: THREE.Mesh[] = [];
  const holoDefs: [number, number, number, number, number][] = [
    [0, 7.5, -26.5, 11, 5.2],
    [-14, 6.2, -25.8, 6.2, 3.6],
    [14, 6.2, -25.8, 6.2, 3.6],
    [-26.5, 6.0, -8, 6.8, 3.8],
    [26.5, 6.0, -8, 6.8, 3.8],
    [-26.5, 6.0, 10, 6.8, 3.8],
    [26.5, 6.0, 10, 6.8, 3.8],
  ];
  holoDefs.forEach(([hx, hy, hz, hw, hh], idx) => {
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(hw, hh), cyanGlow.clone());
    screen.position.set(hx, hy, hz);
    if (Math.abs(hx) > 22) {
      screen.rotation.y = hx < 0 ? Math.PI / 2 : -Math.PI / 2;
    }
    group.add(screen);
    holoScreens.push(screen);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(hw + 0.35, 0.22, 0.22), goldMat);
    frame.position.set(hx, hy + hh * 0.5 + 0.12, hz);
    if (Math.abs(hx) > 22) frame.rotation.y = Math.PI / 2;
    group.add(frame);
  });

  // High-Security Purple Energy Cages for SORA & ARIN (used during Empowered Lord Ras twist!)
  const makeCaptivePod = (charId: 'sora' | 'arin', xPos: number) => {
    const pod = new THREE.Group();
    pod.position.set(xPos, 1.2, -21.5);
    pod.visible = false;

    const rig = createNinjaRig(CHARACTER_MAP[charId]);
    rig.root.position.y = 0.05;
    pod.add(rig.root);

    const cageMat = new THREE.MeshBasicMaterial({
      color: '#a855f7',
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const cageMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 3.4, 10, 1, true), cageMat);
    cageMesh.position.y = 1.7;
    pod.add(cageMesh);

    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.65, 0.25, 10), goldMat);
    capTop.position.y = 3.45;
    pod.add(capTop);

    group.add(pod);
    return { pod, cageMesh, rig };
  };

  const soraPod = makeCaptivePod('sora', -6.5);
  const arinPod = makeCaptivePod('arin', 6.5);

  const setCaptivesVisible = (captured: boolean, rescuedCelebration = false) => {
    soraPod.pod.visible = captured || rescuedCelebration;
    arinPod.pod.visible = captured || rescuedCelebration;
    soraPod.cageMesh.visible = captured;
    arinPod.cageMesh.visible = captured;
  };

  const update = (_dt: number, time: number) => {
    centerRing.rotation.z = time * 0.25;
    innerRing.rotation.z = -time * 0.15;

    holoScreens.forEach((sc, idx) => {
      sc.position.y += Math.sin(time * 2.2 + idx) * 0.002;
      (sc.material as THREE.MeshBasicMaterial).opacity = 0.58 + Math.sin(time * 3.5 + idx) * 0.16;
    });

    if (soraPod.pod.visible && soraPod.cageMesh.visible) {
      soraPod.cageMesh.rotation.y = time * 1.8;
      arinPod.cageMesh.rotation.y = -time * 1.8;
    }
  };

  return {
    group,
    soraCageGroup: soraPod.pod,
    arinCageGroup: arinPod.pod,
    soraCageMesh: soraPod.cageMesh,
    arinCageMesh: arinPod.cageMesh,
    soraRig: soraPod.rig,
    arinRig: arinPod.rig,
    holoScreens,
    update,
    setCaptivesVisible,
  };
}
