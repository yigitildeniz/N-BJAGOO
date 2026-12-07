import * as THREE from 'three';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  life: number;
  maxLife: number;
  size: number;
  endSize: number;
  rotX: number;
  rotY: number;
  rotSpeed: number;
  color: THREE.Color;
}

interface Shockwave {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  duration: number;
  startRadius: number;
  endRadius: number;
}

interface SlashArc {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  duration: number;
  spinSpeed: number;
}

export interface TelegraphZone {
  group: THREE.Group;
  fillMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  age: number;
  duration: number;
  radius: number;
  onComplete: () => void;
  completed: boolean;
}

const MAX_PARTICLES = 750;

export class ParticleSystem {
  private scene: THREE.Scene;
  private instancedMesh: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private cursor = 0;

  private dummy = new THREE.Object3D();
  private tempColor = new THREE.Color();
  private zeroScaleMatrix = new THREE.Matrix4().makeScale(0, 0, 0);

  private shockwaves: Shockwave[] = [];
  private slashArcs: SlashArc[] = [];
  private telegraphs: TelegraphZone[] = [];

  private ringGeo: THREE.RingGeometry;
  private slashGeo: THREE.RingGeometry;
  private circleGeo: THREE.CircleGeometry;

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    const geo = new THREE.OctahedronGeometry(0.16, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });

    this.instancedMesh = new THREE.InstancedMesh(geo, mat, MAX_PARTICLES);
    this.instancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.instancedMesh.frustumCulled = false;

    const defaultColor = new THREE.Color(0xffffff);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 0,
        life: 0,
        maxLife: 1,
        size: 1,
        endSize: 0,
        rotX: 0,
        rotY: 0,
        rotSpeed: 0,
        color: new THREE.Color(0xffffff),
      });
      this.instancedMesh.setMatrixAt(i, this.zeroScaleMatrix);
      this.instancedMesh.setColorAt(i, defaultColor);
    }
    this.instancedMesh.instanceMatrix.needsUpdate = true;
    if (this.instancedMesh.instanceColor) {
      this.instancedMesh.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.instancedMesh);

    this.ringGeo = new THREE.RingGeometry(0.76, 1.0, 32);
    this.ringGeo.rotateX(-Math.PI / 2);

    this.slashGeo = new THREE.RingGeometry(1.15, 2.35, 20, 1, -Math.PI * 0.45, Math.PI * 0.9);
    this.slashGeo.rotateX(-Math.PI / 2);

    this.circleGeo = new THREE.CircleGeometry(1.0, 32);
    this.circleGeo.rotateX(-Math.PI / 2);
  }

  public spawn(opts: {
    pos: THREE.Vector3;
    vel?: THREE.Vector3;
    color: string | number;
    size?: number;
    endSize?: number;
    life?: number;
    gravity?: number;
  }): void {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;

    p.active = true;
    p.x = opts.pos.x;
    p.y = opts.pos.y;
    p.z = opts.pos.z;
    p.vx = opts.vel ? opts.vel.x : 0;
    p.vy = opts.vel ? opts.vel.y : 0;
    p.vz = opts.vel ? opts.vel.z : 0;
    p.gravity = opts.gravity ?? -6;
    p.life = 0;
    p.maxLife = opts.life ?? 0.6;
    p.size = opts.size ?? 1.0;
    p.endSize = opts.endSize ?? 0.05;
    p.rotX = Math.random() * Math.PI * 2;
    p.rotY = Math.random() * Math.PI * 2;
    p.rotSpeed = (Math.random() - 0.5) * 8;
    p.color.set(opts.color);
  }

  public burst(
    pos: THREE.Vector3,
    colorA: string | number,
    colorB: string | number,
    count = 18,
    speed = 7,
    size = 1.1,
    upwardBias = 3.5,
    life = 0.55
  ): void {
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.5) * Math.PI;
      const spd = speed * (0.45 + Math.random() * 0.75);
      const vx = Math.cos(theta) * Math.cos(phi) * spd;
      const vy = Math.sin(phi) * spd * 0.7 + upwardBias * (0.4 + Math.random() * 0.8);
      const vz = Math.sin(theta) * Math.cos(phi) * spd;
      this.spawn({
        pos,
        vel: new THREE.Vector3(vx, vy, vz),
        color: i % 2 === 0 ? colorA : colorB,
        size: size * (0.65 + Math.random() * 0.65),
        endSize: 0.02,
        life: life * (0.7 + Math.random() * 0.55),
        gravity: -10,
      });
    }
  }

  public spawnGoldenShower(center: THREE.Vector3, radius = 16, count = 12): void {
    const palette = [0xfacc15, 0xfef08a, 0xf59e0b, 0xffffff, 0xfb923c];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * radius;
      this.spawn({
        pos: new THREE.Vector3(
          center.x + Math.cos(angle) * r,
          center.y + 8 + Math.random() * 8,
          center.z + Math.sin(angle) * r
        ),
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 2.2,
          -2.4 - Math.random() * 2.0,
          (Math.random() - 0.5) * 2.2
        ),
        color: palette[Math.floor(Math.random() * palette.length)],
        size: 0.9 + Math.random() * 1.1,
        endSize: 0.2,
        life: 2.2 + Math.random() * 1.2,
        gravity: -0.6,
      });
    }
  }

  public spawnShockwave(
    pos: THREE.Vector3,
    color: string | number,
    startRadius = 0.8,
    endRadius = 7.5,
    duration = 0.55,
    yOffset = 0.14
  ): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.position.set(pos.x, pos.y + yOffset, pos.z);
    mesh.scale.setScalar(startRadius);
    this.scene.add(mesh);

    this.shockwaves.push({
      mesh,
      mat,
      age: 0,
      duration,
      startRadius,
      endRadius,
    });
  }

  public spawnSlashArc(
    pos: THREE.Vector3,
    yaw: number,
    color: string | number,
    scale = 1.15,
    tilt = 0.2
  ): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(this.slashGeo, mat);
    mesh.position.set(pos.x, pos.y + 1.15, pos.z);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = yaw - Math.PI / 2;
    mesh.rotation.z = tilt;
    mesh.scale.setScalar(scale);
    this.scene.add(mesh);

    this.slashArcs.push({
      mesh,
      mat,
      age: 0,
      duration: 0.22,
      spinSpeed: tilt >= 0 ? 7.5 : -7.5,
    });
  }

  public addTelegraph(
    pos: THREE.Vector3,
    radius: number,
    color: string | number,
    duration: number,
    onComplete: () => void
  ): TelegraphZone {
    const group = new THREE.Group();
    group.position.set(pos.x, 0.1, pos.z);

    const ringMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ringMesh = new THREE.Mesh(this.ringGeo, ringMat);
    ringMesh.scale.setScalar(radius);
    group.add(ringMesh);

    const fillMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const fillMesh = new THREE.Mesh(this.circleGeo, fillMat);
    fillMesh.scale.setScalar(0.05);
    group.add(fillMesh);

    this.scene.add(group);
    const zone: TelegraphZone = {
      group,
      fillMesh,
      ringMesh,
      age: 0,
      duration,
      radius,
      onComplete,
      completed: false,
    };
    this.telegraphs.push(zone);
    return zone;
  }

  public clearTelegraphs(): void {
    for (const t of this.telegraphs) {
      this.scene.remove(t.group);
      (t.fillMesh.material as THREE.Material).dispose();
      (t.ringMesh.material as THREE.Material).dispose();
    }
    this.telegraphs = [];
  }

  public clearAll(): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles[i].active = false;
      this.instancedMesh.setMatrixAt(i, this.zeroScaleMatrix);
    }
    this.instancedMesh.instanceMatrix.needsUpdate = true;

    for (const sw of this.shockwaves) {
      this.scene.remove(sw.mesh);
      sw.mat.dispose();
    }
    this.shockwaves = [];

    for (const s of this.slashArcs) {
      this.scene.remove(s.mesh);
      s.mat.dispose();
    }
    this.slashArcs = [];

    this.clearTelegraphs();
  }

  public update(dt: number): void {
    let anyChanged = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyChanged = true;

      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        this.instancedMesh.setMatrixAt(i, this.zeroScaleMatrix);
        continue;
      }

      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.08 && p.vy < 0) {
        p.y = 0.08;
        p.vy *= -0.35;
        p.vx *= 0.7;
        p.vz *= 0.7;
      }

      p.rotX += p.rotSpeed * dt;
      p.rotY += p.rotSpeed * 0.7 * dt;

      const t = p.life / p.maxLife;
      const s = THREE.MathUtils.lerp(p.size, p.endSize, t);

      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(p.rotX, p.rotY, 0);
      this.dummy.scale.setScalar(Math.max(0.001, s));
      this.dummy.updateMatrix();
      this.instancedMesh.setMatrixAt(i, this.dummy.matrix);

      // Fade brightness smoothly toward the end
      const fade = 1 - t * t * 0.75;
      this.tempColor.copy(p.color).multiplyScalar(fade);
      this.instancedMesh.setColorAt(i, this.tempColor);
    }

    if (anyChanged) {
      this.instancedMesh.instanceMatrix.needsUpdate = true;
      if (this.instancedMesh.instanceColor) {
        this.instancedMesh.instanceColor.needsUpdate = true;
      }
    }

    // Update shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.age += dt;
      const t = Math.min(1, sw.age / sw.duration);
      const eased = 1 - Math.pow(1 - t, 2.2);
      const radius = THREE.MathUtils.lerp(sw.startRadius, sw.endRadius, eased);
      sw.mesh.scale.setScalar(radius);
      sw.mat.opacity = (1 - t) * 0.9;
      if (t >= 1) {
        this.scene.remove(sw.mesh);
        sw.mat.dispose();
        this.shockwaves.splice(i, 1);
      }
    }

    // Update slash arcs
    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      const s = this.slashArcs[i];
      s.age += dt;
      const t = Math.min(1, s.age / s.duration);
      s.mesh.rotation.y += s.spinSpeed * dt;
      s.mat.opacity = (1 - t) * 0.95;
      if (t >= 1) {
        this.scene.remove(s.mesh);
        s.mat.dispose();
        this.slashArcs.splice(i, 1);
      }
    }

    // Update boss attack telegraphs
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const tz = this.telegraphs[i];
      tz.age += dt;
      const t = Math.min(1, tz.age / tz.duration);
      tz.fillMesh.scale.setScalar(Math.max(0.05, tz.radius * t));
      (tz.fillMesh.material as THREE.MeshBasicMaterial).opacity = 0.16 + t * 0.38;
      if (t >= 1) {
        this.scene.remove(tz.group);
        (tz.fillMesh.material as THREE.Material).dispose();
        (tz.ringMesh.material as THREE.Material).dispose();
        this.telegraphs.splice(i, 1);
        if (!tz.completed) {
          tz.completed = true;
          tz.onComplete();
        }
      }
    }
  }
}
