import * as THREE from 'three';
import { createCityCitizenRig, createElementalMasterRig } from './ModelBuilder';

export interface TournamentWorld {
  group: THREE.Group;
  rubyHostPos: THREE.Vector3;
  spectatorStandPos: THREE.Vector3;
  spiritBombGroup: THREE.Group;
  setNightChaos: (isNight: boolean) => void;
  update: (dt: number, time: number) => void;
}

export function buildTournamentWorld(): TournamentWorld {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.65, flatShading: true });
  const darkStoneMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.78, flatShading: true });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#eab308',
    roughness: 0.25,
    metalness: 0.82,
    emissive: new THREE.Color('#a16207'),
    emissiveIntensity: 0.25,
    flatShading: true,
  });
  const crimsonMat = new THREE.MeshStandardMaterial({ color: '#9f1239', roughness: 0.45, flatShading: true });

  // Main Floating Circular Tournament Arena Ring (radius 25)
  const arenaFloor = new THREE.Mesh(new THREE.CylinderGeometry(25, 22, 2.4, 32), stoneMat);
  arenaFloor.position.y = -1.2;
  arenaFloor.receiveShadow = true;
  group.add(arenaFloor);

  // Floating underside ancient stone cone
  const underside = new THREE.Mesh(new THREE.ConeGeometry(21, 14, 16), darkStoneMat);
  underside.rotation.x = Math.PI;
  underside.position.y = -9.4;
  group.add(underside);

  // Golden Arena Rim & Inner Elemental Ring
  const rim = new THREE.Mesh(new THREE.TorusGeometry(24.9, 0.55, 8, 40), goldMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.08;
  group.add(rim);

  const arenaGlowMat = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0.6,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const innerRing = new THREE.Mesh(new THREE.RingGeometry(11.5, 12.4, 36), arenaGlowMat);
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = 0.04;
  group.add(innerRing);

  // Tiered Spectator Stands / Balcony wrapping around stadium
  for (let tier = 0; tier < 2; tier++) {
    const r = 27.5 + tier * 3.4;
    const h = 2.6 + tier * 2.8;
    const stand = new THREE.Mesh(new THREE.TorusGeometry(r, 1.8, 6, 36), tier === 0 ? darkStoneMat : crimsonMat);
    stand.rotation.x = Math.PI / 2;
    stand.position.y = h;
    group.add(stand);
  }

  // Cheering Spectators around the balcony
  const specColors = ['#38bdf8', '#f472b6', '#4ade80', '#facc15', '#fb923c', '#a855f7'];
  const spectators: THREE.Group[] = [];
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    // Leave north gap for Ruby's throne & south gap for Player spectator view
    if (Math.abs(Math.sin(ang)) > 0.92) continue;
    const spec = createCityCitizenRig(specColors[i % specColors.length]);
    spec.position.set(Math.cos(ang) * 27.5, 4.1, Math.sin(ang) * 27.5);
    spec.lookAt(0, 4.1, 0);
    group.add(spec);
    spectators.push(spec);
  }

  // Stadium Pillars & Flickering Elemental Torches (12 around stadium)
  const torchMat = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: new THREE.Color('#f59e0b'),
    emissiveIntensity: 2.0,
    toneMapped: false,
  });
  const torchFlames: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const px = Math.cos(ang) * 25.6;
    const pz = Math.sin(ang) * 25.6;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.85, 9.5, 6), darkStoneMat);
    pillar.position.set(px, 4.75, pz);
    group.add(pillar);

    const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), torchMat);
    flame.position.set(px, 10.2, pz);
    group.add(flame);
    torchFlames.push(flame);
  }

  // RUBY'S ELEVATED HOST THRONE / BALCONY (North side, z = -27.5)
  const rubyPodium = new THREE.Group();
  rubyPodium.position.set(0, 4.2, -27.5);
  const podiumBase = new THREE.Mesh(new THREE.BoxGeometry(8, 2.2, 5.2), crimsonMat);
  podiumBase.position.y = -0.6;
  rubyPodium.add(podiumBase);
  const podiumTrim = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.35, 5.6), goldMat);
  podiumTrim.position.y = 0.55;
  rubyPodium.add(podiumTrim);

  const rubyRig = createElementalMasterRig('#9f1239', '#facc15', '#fb7185', 1.35);
  rubyRig.root.position.set(0, 0.72, 0.4);
  rubyPodium.add(rubyRig.root);
  group.add(rubyPodium);

  // Floating Elemental Crystals in the sky surrounding the floating stadium
  const crystalPalette = ['#ef4444', '#3b82f6', '#22c55e', '#facc15', '#a855f7', '#06b6d4'];
  const floatingCrystals: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2 + 0.15;
    const dist = 42 + (i % 3) * 6;
    const cMat = new THREE.MeshStandardMaterial({
      color: crystalPalette[i % crystalPalette.length],
      emissive: new THREE.Color(crystalPalette[i % crystalPalette.length]),
      emissiveIntensity: 1.5,
      toneMapped: false,
    });
    const crys = new THREE.Mesh(new THREE.OctahedronGeometry(2.2 + (i % 2), 0), cMat);
    crys.position.set(Math.cos(ang) * dist, 6 + (i % 4) * 4, Math.sin(ang) * dist);
    group.add(crys);
    floatingCrystals.push(crys);
  }

  // COLOSSAL MULTI-COLORED COMBINED ELEMENTAL SPIRIT BOMB (Hidden until Grand Finale!)
  const spiritBombGroup = new THREE.Group();
  spiritBombGroup.visible = false;
  spiritBombGroup.position.set(0, 14, 0);

  const coreSphere = new THREE.Mesh(
    new THREE.SphereGeometry(2.8, 16, 16),
    new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })
  );
  spiritBombGroup.add(coreSphere);

  const shellColors = ['#ef4444', '#38bdf8', '#22c55e', '#facc15', '#a855f7', '#10b981', '#f97316'];
  const bombRings: THREE.Mesh[] = [];
  shellColors.forEach((hex, idx) => {
    const rMesh = new THREE.Mesh(
      new THREE.TorusGeometry(3.2 + idx * 0.25, 0.18, 6, 24),
      new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      })
    );
    rMesh.rotation.set(idx * 0.6, idx * 0.9, idx * 0.4);
    spiritBombGroup.add(rMesh);
    bombRings.push(rMesh);
  });
  group.add(spiritBombGroup);

  const setNightChaos = (isNight: boolean) => {
    if (isNight) {
      arenaGlowMat.color.set('#e11d48');
      torchMat.color.set('#c026d3');
      torchMat.emissive.set('#9333ea');
    } else {
      arenaGlowMat.color.set('#38bdf8');
      torchMat.color.set('#fef08a');
      torchMat.emissive.set('#f59e0b');
    }
  };

  const update = (dt: number, time: number) => {
    innerRing.rotation.z = time * 0.22;
    torchFlames.forEach((f, i) => {
      f.rotation.y = time * 2.5 + i;
      const sc = 0.85 + Math.sin(time * 7 + i) * 0.18;
      f.scale.set(sc, 1.15 + Math.cos(time * 6 + i) * 0.18, sc);
    });
    spectators.forEach((sp, i) => {
      sp.position.y = 4.1 + Math.abs(Math.sin(time * 5 + i)) * 0.28;
    });
    floatingCrystals.forEach((c, i) => {
      c.rotation.y = time * 0.9 + i;
      c.position.y += Math.sin(time * 1.6 + i) * 0.012;
    });
    if (spiritBombGroup.visible) {
      bombRings.forEach((r, idx) => {
        r.rotation.x += dt * (2.2 + idx * 0.35);
        r.rotation.y += dt * (1.8 + idx * 0.28);
      });
    }
  };

  return {
    group,
    rubyHostPos: new THREE.Vector3(0, 5.2, -27.5),
    spectatorStandPos: new THREE.Vector3(0, 5.8, 27.5),
    spiritBombGroup,
    setNightChaos,
    update,
  };
}
