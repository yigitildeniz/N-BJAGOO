import * as THREE from 'three';
import {
  BossUnitHud,
  CharacterConfig,
  CharacterId,
  FloatingCallout,
  GameMode,
  HudState,
  LloydFormId,
  TrainingUpgrades,
} from '../types/game';
import { CHARACTER_MAP, CHARACTERS, LLOYD_FORM_ORDER, LLOYD_FORMS } from '../data/characters';
import { BOSSES } from '../data/bosses';
import { AudioEngine } from './AudioEngine';
import { ParticleSystem } from './ParticleSystem';
import {
  BossRig,
  createBossRig,
  createDragonRig,
  createNinjaRig,
  DragonRig,
  NinjaRig,
} from './ModelBuilder';
import { BossArenaWorld, buildBossArenaWorld, buildDojoWorld, DojoWorld } from './EnvironmentBuilder';

interface Projectile {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  radius: number;
  damage: number;
  fromPlayer: boolean;
  color: string;
  secondaryColor: string;
  life: number;
  deflected: boolean;
  isTrainingShot?: boolean;
  drainEnergy?: boolean;
}

interface ActiveMeteor {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  target: THREE.Vector3;
  speed: number;
  radius: number;
  damage: number;
}

interface BossEntity {
  name: string;
  rig: BossRig;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  attackTimer: number;
  actionState: 'chase' | 'windup' | 'dash' | 'spin' | 'recover';
  actionTimer: number;
  dashDir: THREE.Vector3;
  hitFlash: number;
  variantIndex: number;
  spinTicks: number;
  attackAnimTimer: number;
}

interface ActiveDragonSummon {
  rig: DragonRig;
  age: number;
  duration: number;
  startPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  primaryColor: string;
  secondaryColor: string;
  hasStruck: boolean;
  damage: number;
}

export class GameEngine {
  private container: HTMLElement;
  private onHudUpdate: (state: HudState) => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private dirLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private ambientLight: THREE.AmbientLight;

  private audio: AudioEngine;
  private particles: ParticleSystem;
  private dojoWorld: DojoWorld;
  private arenaWorld: BossArenaWorld;

  private rafId = 0;
  private lastTime = 0;
  private elapsedTime = 0;
  private hudSyncTimer = 0;
  private disposed = false;

  // Game Mode & Selection
  private mode: GameMode = 'lobby';
  private selectedCharacterId: CharacterId = 'emir';
  private lloydForm: LloydFormId = 'normal';
  private lloydTransformEnergy = 100;

  // Player state
  private playerRig: NinjaRig | null = null;
  private playerPos = new THREE.Vector3(0, 0, 0);
  private playerVel = new THREE.Vector3(0, 0, 0);
  private playerYaw = 0;
  private playerGrounded = true;
  private playerHp = 230;
  private playerMaxHp = 230;
  private elementalEnergy = 100;
  private dragonCharge = 50;
  private invulnTimer = 0;
  private hitStunTimer = 0;

  // Combat & Animation state
  private comboCount = 0;
  private comboResetTimer = 0;
  private meleeStep = 0;
  private meleeAnimTimer = 0;
  private spinjitzuTimer = 0;
  private spinjitzuTickTimer = 0;
  private dashTimer = 0;
  private dashDir = new THREE.Vector3();
  private cooldowns = { melee: 0, ball: 0, spinjitzu: 0, dragon: 0, dash: 0 };

  // Upgrades (persisted across Dojo & Bosses)
  private upgrades: TrainingUpgrades = {
    hpLevel: 1,
    weaponLevel: 1,
    elementLevel: 1,
    chiPoints: 0,
    totalTrainingHits: 0,
  };

  // Entities
  private projectiles: Projectile[] = [];
  private meteors: ActiveMeteor[] = [];
  private activeDragon: ActiveDragonSummon | null = null;
  private bossEntities: BossEntity[] = [];
  private currentBossIndex = 0;
  private bossIntroTimer = 0;
  private bossTelegraphWarning: string | null = null;
  private bossWarningTimer = 0;

  // Ending cutscene
  private endingGroup: THREE.Group | null = null;
  private endingWuRig: NinjaRig | null = null;
  private endingStep: 'shower' | 'wu_approach' | 'wu_dialogue' | 'summary' = 'shower';
  private endingTimer = 0;
  private endingChimePlayed = false;

  // Camera & Lobby interaction
  private cameraTarget = new THREE.Vector3(0, 1.5, 0);
  private cameraShake = 0;
  private lobbyOrbitYaw = 0.25;
  private isDraggingLobby = false;
  private lastPointerX = 0;

  // Input state
  private keys = new Set<string>();
  private joyInput = new THREE.Vector2(0, 0);

  // Stats & Floating Callouts
  private stats = {
    elapsedSeconds: 0,
    bossesDefeated: 0,
    maxCombo: 0,
    projectilesDeflected: 0,
    dragonsSummoned: 0,
  };
  private callouts: (FloatingCallout & { ttl: number })[] = [];
  private nextCalloutId = 1;

  // Reusable shared projectile geometries
  private projGeo = new THREE.IcosahedronGeometry(0.45, 1);
  private projRingGeo = new THREE.TorusGeometry(0.68, 0.08, 6, 16);
  private meteorGeo = new THREE.DodecahedronGeometry(1.15, 0);

  constructor(container: HTMLElement, onHudUpdate: (state: HudState) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#2a1b3d');
    this.scene.fog = new THREE.FogExp2('#2a1b3d', 0.015);

    this.camera = new THREE.PerspectiveCamera(
      52,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      200
    );
    this.camera.position.set(0, 4.2, 10.5);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    container.appendChild(this.renderer.domElement);

    // Lighting
    this.hemiLight = new THREE.HemisphereLight('#fde68a', '#312e81', 0.95);
    this.scene.add(this.hemiLight);

    this.ambientLight = new THREE.AmbientLight('#fef3c7', 0.45);
    this.scene.add(this.ambientLight);

    this.dirLight = new THREE.DirectionalLight('#fff7ed', 1.85);
    this.dirLight.position.set(16, 26, 14);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 75;
    const d = 26;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0005;
    this.scene.add(this.dirLight);

    // Core subsystems
    this.audio = new AudioEngine();
    this.particles = new ParticleSystem(this.scene);

    this.dojoWorld = buildDojoWorld();
    this.scene.add(this.dojoWorld.group);

    this.arenaWorld = buildBossArenaWorld();
    this.arenaWorld.group.visible = false;
    this.scene.add(this.arenaWorld.group);

    // Spawn initial lobby character
    this.rebuildPlayerRig();
    this.applyDojoAtmosphere();

    // Event listeners
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('contextmenu', this.handleContextMenu);

    this.lastTime = performance.now();
    this.pushHudState();
    this.loop(this.lastTime);
  }

  private getActiveCharacter(): CharacterConfig {
    return CHARACTER_MAP[this.selectedCharacterId];
  }

  private getActiveColors() {
    const ch = this.getActiveCharacter();
    if (ch.isLloyd) return LLOYD_FORMS[this.lloydForm].colors;
    return ch.colors;
  }

  private computeMaxHp(): number {
    const ch = this.getActiveCharacter();
    return Math.round(ch.stats.hp + (this.upgrades.hpLevel - 1) * 45);
  }

  private computeMeleeDamage(): number {
    const ch = this.getActiveCharacter();
    const lloydMult = ch.isLloyd ? LLOYD_FORMS[this.lloydForm].attackMultiplier : 1;
    return Math.round((ch.stats.attack + (this.upgrades.weaponLevel - 1) * 8) * lloydMult);
  }

  private computeElementDamage(): number {
    const ch = this.getActiveCharacter();
    const lloydMult = ch.isLloyd ? LLOYD_FORMS[this.lloydForm].elementMultiplier : 1;
    return Math.round((ch.stats.element + (this.upgrades.elementLevel - 1) * 9) * lloydMult);
  }

  private computeMoveSpeed(): number {
    const ch = this.getActiveCharacter();
    const lloydMult = ch.isLloyd ? LLOYD_FORMS[this.lloydForm].speedMultiplier : 1;
    return ch.stats.speed * lloydMult * (this.spinjitzuTimer > 0 ? 1.38 : 1);
  }

  private rebuildPlayerRig(): void {
    if (this.playerRig) {
      this.scene.remove(this.playerRig.root);
    }
    const ch = this.getActiveCharacter();
    this.playerRig = createNinjaRig(ch, this.lloydForm);
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.scene.add(this.playerRig.root);

    this.playerMaxHp = this.computeMaxHp();
    if (this.mode === 'lobby') {
      this.playerHp = this.playerMaxHp;
    } else {
      this.playerHp = Math.min(this.playerHp, this.playerMaxHp);
    }
  }

  private applyDojoAtmosphere(goldenVictory = false): void {
    const skyHex = goldenVictory ? '#451a03' : '#2e1d3b';
    const fogHex = goldenVictory ? '#78350f' : '#3b2449';
    this.scene.background = new THREE.Color(skyHex);
    this.scene.fog = new THREE.FogExp2(fogHex, goldenVictory ? 0.011 : 0.013);
    this.hemiLight.color.set(goldenVictory ? '#fef08a' : '#fed7aa');
    this.hemiLight.groundColor.set(goldenVictory ? '#92400e' : '#3b1d54');
    this.hemiLight.intensity = goldenVictory ? 1.25 : 0.95;
    this.dirLight.color.set(goldenVictory ? '#fde047' : '#ffedd5');
    this.dirLight.intensity = goldenVictory ? 2.3 : 1.85;
  }

  private applyBossAtmosphere(bossIndex: number): void {
    const b = BOSSES[bossIndex];
    this.scene.background = new THREE.Color(b.skyTop);
    this.scene.fog = new THREE.FogExp2(b.fogColor, 0.016);
    this.hemiLight.color.set(b.ambientColor);
    this.hemiLight.groundColor.set(b.skyBottom);
    this.hemiLight.intensity = 0.95;
    this.dirLight.color.set('#ffffff');
    this.dirLight.intensity = 1.6;
    this.arenaWorld.applyTheme(b.secondaryColor, b.accentColor);
  }

  private disposeProjectileMesh(mesh: THREE.Mesh): void {
    this.scene.remove(mesh);
    (mesh.material as THREE.Material).dispose();
    for (const child of mesh.children) {
      if ((child as THREE.Mesh).isMesh) {
        ((child as THREE.Mesh).material as THREE.Material).dispose();
      }
    }
  }

  private clearCombatObjects(): void {
    for (const p of this.projectiles) {
      this.disposeProjectileMesh(p.mesh);
    }
    this.projectiles = [];

    for (const m of this.meteors) {
      this.scene.remove(m.mesh);
      (m.mesh.material as THREE.Material).dispose();
    }
    this.meteors = [];

    if (this.activeDragon) {
      this.scene.remove(this.activeDragon.rig.root);
      this.activeDragon = null;
    }

    this.clearBossEntities();
    this.particles.clearTelegraphs();
  }

  private clearBossEntities(): void {
    for (const b of this.bossEntities) {
      this.scene.remove(b.rig.root);
    }
    this.bossEntities = [];
  }

  private clearEndingStage(): void {
    if (this.endingGroup) {
      this.scene.remove(this.endingGroup);
      this.endingGroup = null;
      this.endingWuRig = null;
    }
  }

  private addCallout(text: string, color = '#facc15', isBig = false): void {
    this.callouts.push({
      id: this.nextCalloutId++,
      text,
      color,
      isBig,
      ttl: isBig ? 2.1 : 1.45,
    });
    if (this.callouts.length > 5) {
      this.callouts.shift();
    }
    this.pushHudState();
  }

  // --- PUBLIC API FOR REACT UI ---

  public unlockAudio(): void {
    this.audio.unlock();
  }

  public toggleMute(): void {
    this.audio.toggleMute();
    this.pushHudState();
  }

  public selectCharacter(id: CharacterId): void {
    this.audio.unlock();
    if (this.selectedCharacterId === id) return;
    this.selectedCharacterId = id;
    this.lloydForm = 'normal';
    this.rebuildPlayerRig();
    const colors = this.getActiveColors();
    this.particles.burst(
      new THREE.Vector3(this.playerPos.x, this.playerPos.y + 1.2, this.playerPos.z),
      colors.aura,
      colors.auraSecondary,
      24,
      6.5,
      1.0,
      3.5
    );
    this.audio.playUpgrade();
    this.pushHudState();
  }

  public setLloydForm(form: LloydFormId): void {
    this.audio.unlock();
    if (!this.getActiveCharacter().isLloyd) return;
    if (this.lloydForm === form) return;
    if (form !== 'normal' && this.mode !== 'lobby' && this.lloydTransformEnergy < 8) {
      this.addCallout('Dönüşüm Enerjisi Yetersiz!', '#f87171');
      return;
    }

    this.lloydForm = form;
    this.rebuildPlayerRig();
    const formCfg = LLOYD_FORMS[form];
    this.particles.burst(
      new THREE.Vector3(this.playerPos.x, this.playerPos.y + 1.25, this.playerPos.z),
      formCfg.colors.aura,
      formCfg.colors.auraSecondary,
      34,
      9,
      1.3,
      4.5
    );
    this.particles.spawnShockwave(this.playerPos, formCfg.colors.aura, 0.7, 5.8, 0.5);
    this.audio.playTransform(form === 'oni' || form === 'golden_oni');
    if (this.mode !== 'lobby') {
      this.addCallout(`${formCfg.name} Aktif!`, formCfg.colors.aura, true);
    }
    this.pushHudState();
  }

  public cycleLloydForm(): void {
    if (!this.getActiveCharacter().isLloyd) return;
    const idx = LLOYD_FORM_ORDER.indexOf(this.lloydForm);
    const next = LLOYD_FORM_ORDER[(idx + 1) % LLOYD_FORM_ORDER.length];
    this.setLloydForm(next);
  }

  public startDojoTraining(): void {
    this.audio.unlock();
    this.clearCombatObjects();
    this.clearEndingStage();
    this.particles.clearAll();

    this.mode = 'dojo';
    this.dojoWorld.group.visible = true;
    this.arenaWorld.group.visible = false;
    this.applyDojoAtmosphere(false);
    this.audio.setTrack('lobby');

    this.playerPos.set(0, 0, 5.5);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = Math.PI;
    this.playerMaxHp = this.computeMaxHp();
    this.playerHp = this.playerMaxHp;
    this.elementalEnergy = 100;
    this.dragonCharge = Math.max(this.dragonCharge, 60);
    this.lloydTransformEnergy = 100;
    this.spinjitzuTimer = 0;

    if (this.playerRig) {
      this.playerRig.root.visible = true;
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = this.playerYaw;
    }

    this.addCallout('Dojo Eğitimi Başladı! Kuklalara ve Hedeflere Saldır!', '#facc15', true);
    this.pushHudState();
  }

  public returnToLobby(): void {
    this.audio.unlock();
    this.clearCombatObjects();
    this.clearEndingStage();
    this.particles.clearAll();

    this.mode = 'lobby';
    this.dojoWorld.group.visible = true;
    this.arenaWorld.group.visible = false;
    this.applyDojoAtmosphere(false);
    this.audio.setTrack('lobby');

    this.playerPos.set(0, 0, 0);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = 0;
    this.spinjitzuTimer = 0;
    this.rebuildPlayerRig();
    if (this.playerRig) this.playerRig.root.visible = true;
    this.pushHudState();
  }

  public startBossRush(stageIndex = 0): void {
    this.audio.unlock();
    this.clearCombatObjects();
    this.clearEndingStage();
    this.particles.clearAll();

    this.currentBossIndex = Math.max(0, Math.min(BOSSES.length - 1, stageIndex));
    this.mode = 'boss_intro';
    this.bossIntroTimer = 2.85;
    this.bossTelegraphWarning = null;

    this.dojoWorld.group.visible = false;
    this.arenaWorld.group.visible = true;
    this.applyBossAtmosphere(this.currentBossIndex);
    this.audio.setTrack('boss');
    this.audio.playBossIntro();

    this.playerPos.set(0, 0, 13.5);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = Math.PI;
    this.playerMaxHp = this.computeMaxHp();
    this.playerHp = this.playerMaxHp;
    this.elementalEnergy = 100;
    this.dragonCharge = Math.max(this.dragonCharge, 55);
    this.lloydTransformEnergy = 100;
    this.spinjitzuTimer = 0;
    this.invulnTimer = 0.6;

    if (this.playerRig) {
      this.playerRig.root.visible = true;
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = this.playerYaw;
    }

    this.spawnBossStage(this.currentBossIndex);
    this.pushHudState();
  }

  public nextBossStage(): void {
    if (this.currentBossIndex + 1 < BOSSES.length) {
      this.startBossRush(this.currentBossIndex + 1);
    } else {
      this.beginVictoryEnding();
    }
  }

  public retryCurrentBoss(): void {
    this.startBossRush(this.currentBossIndex);
  }

  public restartFullGame(): void {
    this.upgrades = {
      hpLevel: 1,
      weaponLevel: 1,
      elementLevel: 1,
      chiPoints: 0,
      totalTrainingHits: 0,
    };
    this.stats = {
      elapsedSeconds: 0,
      bossesDefeated: 0,
      maxCombo: 0,
      projectilesDeflected: 0,
      dragonsSummoned: 0,
    };
    this.currentBossIndex = 0;
    this.lloydForm = 'normal';
    this.returnToLobby();
  }

  public upgradeStat(stat: 'hp' | 'weapon' | 'element'): void {
    this.audio.unlock();
    const cost = this.getUpgradeCost(stat);
    if (this.upgrades.chiPoints < cost) {
      this.addCallout(`Yetersiz Chi! (${cost} Chi Gerekli)`, '#f87171');
      return;
    }

    this.upgrades.chiPoints -= cost;
    if (stat === 'hp') {
      this.upgrades.hpLevel += 1;
      this.playerMaxHp = this.computeMaxHp();
      this.playerHp = this.playerMaxHp;
      this.addCallout(`Can Seviyesi ${this.upgrades.hpLevel} Oldu! (+45 Maks Can)`, '#4ade80', true);
    } else if (stat === 'weapon') {
      this.upgrades.weaponLevel += 1;
      this.addCallout(`Silah Gücü Seviye ${this.upgrades.weaponLevel}!`, '#fb923c', true);
    } else {
      this.upgrades.elementLevel += 1;
      this.elementalEnergy = 100;
      this.addCallout(`Element Enerjisi Seviye ${this.upgrades.elementLevel}!`, '#38bdf8', true);
    }

    const colors = this.getActiveColors();
    this.particles.burst(
      new THREE.Vector3(this.playerPos.x, this.playerPos.y + 1.2, this.playerPos.z),
      '#facc15',
      colors.aura,
      26,
      8,
      1.1,
      4.5
    );
    this.audio.playUpgrade();
    this.pushHudState();
  }

  public getUpgradeCost(stat: 'hp' | 'weapon' | 'element'): number {
    const lvl =
      stat === 'hp'
        ? this.upgrades.hpLevel
        : stat === 'weapon'
        ? this.upgrades.weaponLevel
        : this.upgrades.elementLevel;
    return 30 + (lvl - 1) * 25;
  }

  public advanceEndingToSummary(): void {
    if (this.mode === 'ending') {
      this.endingStep = 'summary';
      this.pushHudState();
    }
  }

  // Mobile / HUD trigger inputs
  public setJoystick(x: number, y: number): void {
    this.joyInput.set(x, y);
  }

  public triggerJumpOrDash(): void {
    this.audio.unlock();
    if (this.mode !== 'dojo' && this.mode !== 'boss') return;

    if (this.playerGrounded) {
      this.playerVel.y = 12.6;
      this.playerGrounded = false;
      const colors = this.getActiveColors();
      this.particles.burst(this.playerPos, colors.aura, '#ffffff', 10, 4.5, 0.75, 1.5, 0.35);
      // Also perform forward micro-dash boost if moving!
      if (this.cooldowns.dash <= 0) {
        this.performDashBurst();
      }
    } else if (this.cooldowns.dash <= 0) {
      this.performDashBurst();
    }
  }

  private performDashBurst(): void {
    this.cooldowns.dash = 0.85;
    this.dashTimer = 0.22;
    this.invulnTimer = Math.max(this.invulnTimer, 0.32);
    this.dashDir.set(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw)).normalize();
    const colors = this.getActiveColors();
    this.particles.burst(
      new THREE.Vector3(this.playerPos.x, this.playerPos.y + 1.0, this.playerPos.z),
      colors.aura,
      colors.auraSecondary,
      14,
      6,
      0.85,
      1.5,
      0.32
    );
    this.audio.playSlash(2);
  }

  public triggerMelee(): void {
    this.audio.unlock();
    if (this.mode !== 'dojo' && this.mode !== 'boss') return;
    if (this.cooldowns.melee > 0) return;

    this.faceNearestTarget(11);
    this.cooldowns.melee = 0.28;
    this.meleeAnimTimer = 0.26;
    this.meleeStep = (this.meleeStep + 1) % 3;

    const colors = this.getActiveColors();
    const tilt = this.meleeStep === 0 ? 0.28 : this.meleeStep === 1 ? -0.28 : 0.04;
    const scale = this.meleeStep === 2 ? 1.48 : 1.18;
    this.particles.spawnSlashArc(this.playerPos, this.playerYaw, colors.weapon, scale, tilt);
    this.audio.playSlash(this.meleeStep);

    // Lunge forward slightly on combo hit
    const fwdX = Math.sin(this.playerYaw);
    const fwdZ = Math.cos(this.playerYaw);
    this.playerPos.x += fwdX * 0.45;
    this.playerPos.z += fwdZ * 0.45;

    const dmg = Math.round(this.computeMeleeDamage() * (this.meleeStep === 2 ? 1.4 : 1.0));
    const reach = this.meleeStep === 2 ? 4.4 : 3.6;

    if (this.mode === 'dojo') {
      this.hitDojoTargetsInArea(
        new THREE.Vector3(this.playerPos.x + fwdX * 1.4, this.playerPos.y + 1, this.playerPos.z + fwdZ * 1.4),
        reach,
        dmg,
        false
      );
    } else if (this.mode === 'boss') {
      this.hitBossesInArea(
        new THREE.Vector3(this.playerPos.x + fwdX * 1.5, this.playerPos.y + 1, this.playerPos.z + fwdZ * 1.5),
        reach,
        dmg,
        this.meleeStep === 2
      );
    }
  }

  public triggerElementBall(): void {
    this.audio.unlock();
    if (this.mode !== 'dojo' && this.mode !== 'boss') return;
    if (this.cooldowns.ball > 0) return;
    if (this.elementalEnergy < 16) {
      this.addCallout('Element Enerjisi Doluyor...', '#94a3b8');
      return;
    }

    this.faceNearestTarget(24);
    this.elementalEnergy = Math.max(0, this.elementalEnergy - 16);
    this.cooldowns.ball = 0.48;
    this.meleeAnimTimer = 0.2;

    const colors = this.getActiveColors();
    const dir = new THREE.Vector3(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw)).normalize();
    const spawnPos = new THREE.Vector3(
      this.playerPos.x + dir.x * 1.15,
      this.playerPos.y + 1.35,
      this.playerPos.z + dir.z * 1.15
    );

    const mat = new THREE.MeshStandardMaterial({
      color: colors.aura,
      emissive: new THREE.Color(colors.aura),
      emissiveIntensity: 2.1,
      roughness: 0.15,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(this.projGeo, mat);
    mesh.position.copy(spawnPos);
    mesh.scale.setScalar(1.15);

    const ringMat = new THREE.MeshBasicMaterial({
      color: colors.auraSecondary,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const orbRing = new THREE.Mesh(this.projRingGeo, ringMat);
    orbRing.rotation.x = Math.PI / 3;
    mesh.add(orbRing);
    this.scene.add(mesh);

    this.projectiles.push({
      mesh,
      pos: spawnPos,
      vel: dir.multiplyScalar(25),
      radius: 0.85,
      damage: Math.round(this.computeElementDamage() * 1.35),
      fromPlayer: true,
      color: colors.aura,
      secondaryColor: colors.auraSecondary,
      life: 2.2,
      deflected: false,
    });

    this.particles.burst(spawnPos, colors.aura, colors.auraSecondary, 10, 5, 0.7, 1, 0.3);
    this.audio.playElementBall();
    this.pushHudState();
  }

  public triggerSpinjitzu(): void {
    this.audio.unlock();
    if (this.mode !== 'dojo' && this.mode !== 'boss') return;
    if (this.spinjitzuTimer > 0) return;
    if (this.cooldowns.spinjitzu > 0) return;
    if (this.elementalEnergy < 22) {
      this.addCallout('Spinjitzu İçin Element Enerjisi Gerekli!', '#94a3b8');
      return;
    }

    this.elementalEnergy = Math.max(0, this.elementalEnergy - 22);
    this.spinjitzuTimer = 2.6;
    this.spinjitzuTickTimer = 0;
    this.cooldowns.spinjitzu = 3.2;

    const ch = this.getActiveCharacter();
    const colors = this.getActiveColors();
    this.particles.spawnShockwave(this.playerPos, colors.aura, 0.6, 5.2, 0.45);
    this.audio.playSpinjitzu();
    this.addCallout(`${ch.spinjitzuName}!`, colors.aura);
    this.pushHudState();
  }

  public triggerRisingDragon(): void {
    this.audio.unlock();
    if (this.mode !== 'dojo' && this.mode !== 'boss') return;
    if (this.dragonCharge < 100 || this.activeDragon) {
      if (this.dragonCharge < 100) {
        this.addCallout(`Ejderha Enerjisi %${Math.floor(this.dragonCharge)} — Saldırarak Doldur!`, '#facc15');
      }
      return;
    }

    this.faceNearestTarget(32);
    this.dragonCharge = 0;
    this.cooldowns.dragon = 2.0;
    this.invulnTimer = Math.max(this.invulnTimer, 2.0);
    this.stats.dragonsSummoned += 1;

    // Vault player dramatically skyward!
    this.playerVel.y = 11.5;
    this.playerGrounded = false;

    const ch = this.getActiveCharacter();
    const colors = this.getActiveColors();
    const dragonRig = createDragonRig(colors.dragonPrimary, colors.dragonSecondary);
    this.scene.add(dragonRig.root);

    // Find target point (nearest alive boss, or nearest dummy/ahead)
    const targetPos = this.findPrimaryTargetPosition();
    const startPos = new THREE.Vector3(this.playerPos.x, this.playerPos.y + 2.4, this.playerPos.z);

    this.activeDragon = {
      rig: dragonRig,
      age: 0,
      duration: 1.9,
      startPos,
      targetPos,
      primaryColor: colors.dragonPrimary,
      secondaryColor: colors.dragonSecondary,
      hasStruck: false,
      damage: Math.round(this.computeElementDamage() * 5.2 + this.computeMeleeDamage() * 2.2),
    };

    this.particles.spawnShockwave(this.playerPos, colors.dragonPrimary, 1.0, 9.0, 0.65);
    this.particles.burst(startPos, colors.dragonPrimary, colors.dragonSecondary, 38, 12, 1.4, 6);
    this.audio.playDragonRoar();
    this.cameraShake = 0.5;
    this.addCallout(`YÜKSELEN EJDERHA: ${ch.dragonName.toUpperCase()}!`, colors.dragonSecondary, true);
    this.pushHudState();
  }

  private findPrimaryTargetPosition(): THREE.Vector3 {
    if (this.mode === 'boss') {
      let best: BossEntity | null = null;
      let bestDist = Infinity;
      for (const b of this.bossEntities) {
        if (!b.alive) continue;
        const d = b.pos.distanceTo(this.playerPos);
        if (d < bestDist) {
          bestDist = d;
          best = b;
        }
      }
      if (best) return best.pos.clone();
    } else if (this.mode === 'dojo') {
      let bestPos: THREE.Vector3 | null = null;
      let bestDist = Infinity;
      for (const dm of this.dojoWorld.dummies) {
        const d = dm.pos.distanceTo(this.playerPos);
        if (d < bestDist) {
          bestDist = d;
          bestPos = dm.pos;
        }
      }
      if (bestPos) return bestPos.clone();
    }
    return new THREE.Vector3(
      this.playerPos.x + Math.sin(this.playerYaw) * 10,
      0,
      this.playerPos.z + Math.cos(this.playerYaw) * 10
    );
  }

  private faceNearestTarget(maxRange: number): void {
    let bestPos: THREE.Vector3 | null = null;
    let bestDist = maxRange;

    if (this.mode === 'boss') {
      for (const b of this.bossEntities) {
        if (!b.alive) continue;
        const d = b.pos.distanceTo(this.playerPos);
        if (d < bestDist) {
          bestDist = d;
          bestPos = b.pos;
        }
      }
    } else if (this.mode === 'dojo') {
      for (const dm of this.dojoWorld.dummies) {
        const d = dm.pos.distanceTo(this.playerPos);
        if (d < bestDist) {
          bestDist = d;
          bestPos = dm.pos;
        }
      }
      for (const t of this.dojoWorld.targets) {
        if (!t.active) continue;
        const d = t.pos.distanceTo(this.playerPos);
        if (d < bestDist) {
          bestDist = d;
          bestPos = t.pos;
        }
      }
    }

    if (bestPos) {
      this.playerYaw = Math.atan2(bestPos.x - this.playerPos.x, bestPos.z - this.playerPos.z);
    }
  }

  // --- BOSS SPAWNING & AI ---

  private spawnBossStage(index: number): void {
    this.clearBossEntities();
    const cfg = BOSSES[index];

    if (cfg.isTrio) {
      // Yasaklı Beşli: Nokt (leader) + Rox + Drix!
      const trioDefs = [
        { name: 'Nokt (Lider)', hp: Math.round(cfg.maxHp * 0.44), pos: new THREE.Vector3(0, 0, -9), variant: 0 },
        { name: 'Rox (Kurt Ustası)', hp: Math.round(cfg.maxHp * 0.28), pos: new THREE.Vector3(-8, 0, -6), variant: 1 },
        { name: 'Drix (Kurt Ustası)', hp: Math.round(cfg.maxHp * 0.28), pos: new THREE.Vector3(8, 0, -6), variant: 2 },
      ];
      for (const td of trioDefs) {
        const rig = createBossRig('forbidden_five', td.variant);
        rig.root.position.copy(td.pos);
        this.scene.add(rig.root);
        this.bossEntities.push({
          name: td.name,
          rig,
          pos: td.pos.clone(),
          vel: new THREE.Vector3(),
          yaw: 0,
          hp: td.hp,
          maxHp: td.hp,
          alive: true,
          attackTimer: 1.5 + td.variant * 0.9,
          actionState: 'chase',
          actionTimer: 0,
          dashDir: new THREE.Vector3(),
          hitFlash: 0,
          variantIndex: td.variant,
          spinTicks: 0,
          attackAnimTimer: 0,
        });
      }
    } else {
      const rig = createBossRig(cfg.id, 0);
      const pos = new THREE.Vector3(0, 0, -10);
      rig.root.position.copy(pos);
      this.scene.add(rig.root);
      this.bossEntities.push({
        name: cfg.name,
        rig,
        pos,
        vel: new THREE.Vector3(),
        yaw: 0,
        hp: cfg.maxHp,
        maxHp: cfg.maxHp,
        alive: true,
        attackTimer: 1.8,
        actionState: 'chase',
        actionTimer: 0,
        dashDir: new THREE.Vector3(),
        hitFlash: 0,
        variantIndex: 0,
        spinTicks: 0,
        attackAnimTimer: 0,
      });
    }
  }

  private damageBoss(boss: BossEntity, amount: number, heavy = false): void {
    if (!boss.alive) return;
    boss.hp = Math.max(0, boss.hp - amount);
    boss.hitFlash = 0.16;

    this.comboCount += 1;
    this.comboResetTimer = 3.2;
    if (this.comboCount > this.stats.maxCombo) this.stats.maxCombo = this.comboCount;

    this.dragonCharge = Math.min(100, this.dragonCharge + (heavy ? 12 : 5.5));
    this.elementalEnergy = Math.min(100, this.elementalEnergy + 5);
    if (this.getActiveCharacter().isLloyd) {
      this.lloydTransformEnergy = Math.min(100, this.lloydTransformEnergy + 4.5);
    }

    const colors = this.getActiveColors();
    this.particles.burst(
      new THREE.Vector3(boss.pos.x, boss.pos.y + 1.8, boss.pos.z),
      colors.aura,
      '#ffffff',
      heavy ? 24 : 12,
      heavy ? 9 : 6,
      heavy ? 1.15 : 0.8,
      3.5
    );
    this.audio.playHit(heavy);
    if (heavy) this.cameraShake = Math.max(this.cameraShake, 0.25);

    if (boss.hp <= 0) {
      boss.alive = false;
      this.particles.burst(
        new THREE.Vector3(boss.pos.x, boss.pos.y + 2, boss.pos.z),
        '#facc15',
        BOSSES[this.currentBossIndex].accentColor,
        45,
        11,
        1.35,
        6,
        0.9
      );
      this.particles.spawnShockwave(boss.pos, '#facc15', 1, 10, 0.7);
      this.scene.remove(boss.rig.root);

      // Check if all bosses in this stage are defeated
      const anyAlive = this.bossEntities.some((b) => b.alive);
      if (!anyAlive) {
        this.onStageBossDefeated();
      } else {
        this.addCallout(`${boss.name} Yenildi!`, '#facc15', true);
      }
    }
  }

  private onStageBossDefeated(): void {
    this.stats.bossesDefeated = Math.max(this.stats.bossesDefeated, this.currentBossIndex + 1);
    this.upgrades.chiPoints += 45 + this.currentBossIndex * 20;
    this.particles.clearTelegraphs();

    // Clear remaining enemy projectiles & meteors
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      if (!this.projectiles[i].fromPlayer) {
        this.disposeProjectileMesh(this.projectiles[i].mesh);
        this.projectiles.splice(i, 1);
      }
    }
    for (const m of this.meteors) {
      this.scene.remove(m.mesh);
      (m.mesh.material as THREE.Material).dispose();
    }
    this.meteors = [];

    const cfg = BOSSES[this.currentBossIndex];
    if (cfg.isFinalBoss) {
      this.beginVictoryEnding();
    } else {
      this.mode = 'boss_victory';
      this.audio.playUpgrade();
      this.addCallout(`${cfg.name} Yenildi! +${45 + this.currentBossIndex * 20} Chi!`, '#4ade80', true);
      this.pushHudState();
    }
  }

  private damagePlayer(amount: number, drainEnergy = false): void {
    if (this.invulnTimer > 0 || this.mode !== 'boss') return;

    this.playerHp = Math.max(0, this.playerHp - amount);
    this.invulnTimer = 0.65;
    this.hitStunTimer = 0.14;
    this.comboCount = 0;
    this.cameraShake = 0.35;

    if (drainEnergy) {
      this.elementalEnergy = Math.max(0, this.elementalEnergy - 28);
      this.addCallout('Enerji Emildi!', '#e879f9');
    }

    this.particles.burst(
      new THREE.Vector3(this.playerPos.x, this.playerPos.y + 1.2, this.playerPos.z),
      '#ef4444',
      '#fca5a5',
      16,
      7,
      0.9,
      3
    );
    this.audio.playPlayerHurt();

    if (this.playerHp <= 0) {
      this.mode = 'defeat';
      this.particles.clearTelegraphs();
      this.addCallout('Yenildin! Dojo’da Güçlenip Tekrar Dene!', '#ef4444', true);
      this.pushHudState();
    }
  }

  private hitBossesInArea(center: THREE.Vector3, radius: number, damage: number, heavy: boolean): void {
    for (const b of this.bossEntities) {
      if (!b.alive) continue;
      const dist = Math.hypot(b.pos.x - center.x, b.pos.z - center.z);
      if (dist <= radius + BOSSES[this.currentBossIndex].scale * 0.75) {
        this.damageBoss(b, damage, heavy);
      }
    }
  }

  private hitDojoTargetsInArea(center: THREE.Vector3, radius: number, _damage: number, fromElemental: boolean): void {
    let hitSomething = false;

    for (const d of this.dojoWorld.dummies) {
      if (d.hitCooldown > 0) continue;
      const dist = Math.hypot(d.pos.x - center.x, d.pos.z - center.z);
      if (dist <= radius + 1.1) {
        d.wobble = 1.0;
        d.hitCooldown = 0.25;
        d.spinSpeed = Math.min(8.5, d.spinSpeed + 1.4);
        hitSomething = true;

        const chiGain = fromElemental ? 12 : 10;
        this.upgrades.chiPoints += chiGain;
        this.upgrades.totalTrainingHits += 1;
        this.comboCount += 1;
        this.comboResetTimer = 3.2;
        if (this.comboCount > this.stats.maxCombo) this.stats.maxCombo = this.comboCount;
        this.dragonCharge = Math.min(100, this.dragonCharge + 9);
        this.elementalEnergy = Math.min(100, this.elementalEnergy + 10);
        if (this.getActiveCharacter().isLloyd) {
          this.lloydTransformEnergy = Math.min(100, this.lloydTransformEnergy + 10);
        }

        const colors = this.getActiveColors();
        this.particles.burst(
          new THREE.Vector3(d.pos.x, 1.5, d.pos.z),
          colors.aura,
          '#fde68a',
          14,
          6,
          0.9,
          3
        );
        this.audio.playHit(false);
        this.addCallout(`+${chiGain} Chi!`, '#fde047');
      }
    }

    for (const t of this.dojoWorld.targets) {
      if (!t.active) continue;
      const dist = Math.hypot(t.pos.x - center.x, t.pos.z - center.z);
      if (dist <= radius + 1.2) {
        t.active = false;
        t.respawnTimer = 4.2;
        hitSomething = true;

        const chiGain = 20;
        this.upgrades.chiPoints += chiGain;
        this.upgrades.totalTrainingHits += 1;
        this.comboCount += 1;
        this.comboResetTimer = 3.2;
        this.dragonCharge = Math.min(100, this.dragonCharge + 16);
        this.elementalEnergy = Math.min(100, this.elementalEnergy + 20);

        this.particles.burst(t.pos, '#38bdf8', '#facc15', 22, 8, 1.0, 3.5);
        this.particles.spawnShockwave(new THREE.Vector3(t.pos.x, 0.1, t.pos.z), '#38bdf8', 0.5, 3.8, 0.4);
        this.audio.playUpgrade();
        this.addCallout(`Element Hedefi! +${chiGain} Chi!`, '#38bdf8');
      }
    }

    if (hitSomething) {
      this.pushHudState();
    }
  }

  private spawnBossProjectile(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    speed: number,
    damage: number,
    color: string,
    drainEnergy = false,
    isTrainingShot = false
  ): void {
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: new THREE.Color(color),
      emissiveIntensity: 2.0,
      roughness: 0.2,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(this.projGeo, mat);
    mesh.position.copy(origin);
    mesh.scale.setScalar(isTrainingShot ? 1.1 : 1.05);
    this.scene.add(mesh);

    this.projectiles.push({
      mesh,
      pos: origin.clone(),
      vel: dir.clone().normalize().multiplyScalar(speed),
      radius: 0.8,
      damage,
      fromPlayer: false,
      color,
      secondaryColor: '#ffffff',
      life: 4.5,
      deflected: false,
      drainEnergy,
      isTrainingShot,
    });
  }

  private setBossWarning(text: string): void {
    this.bossTelegraphWarning = text;
    this.bossWarningTimer = 1.65;
    this.pushHudState();
  }

  private updateBosses(dt: number, time: number): void {
    const cfg = BOSSES[this.currentBossIndex];
    const totalHp = this.bossEntities.reduce((s, b) => s + b.hp, 0);
    const totalMax = this.bossEntities.reduce((s, b) => s + b.maxHp, 0);
    const phase2 = totalHp < totalMax * 0.5;

    for (const boss of this.bossEntities) {
      if (!boss.alive) continue;

      const toPlayer = new THREE.Vector3(
        this.playerPos.x - boss.pos.x,
        0,
        this.playerPos.z - boss.pos.z
      );
      const dist = toPlayer.length();
      const dirToPlayer = dist > 0.01 ? toPlayer.clone().divideScalar(dist) : new THREE.Vector3(0, 0, 1);

      // Hit flash decay
      if (boss.hitFlash > 0) {
        boss.hitFlash = Math.max(0, boss.hitFlash - dt);
        const flashVal = boss.hitFlash > 0 ? 1 : 0;
        for (const m of boss.rig.hitFlashMaterials) {
          m.emissive.set(flashVal ? '#ffffff' : cfg.secondaryColor);
          m.emissiveIntensity = flashVal ? 1.2 : 0.2;
        }
      }

      // Aura pulse
      boss.rig.auraRing.rotation.z = -time * 1.4;

      // State Machine
      if (boss.actionState === 'dash') {
        boss.actionTimer -= dt;
        const dashSpd = cfg.id === 'lord_ras' ? 23 : 18;
        boss.pos.x += boss.dashDir.x * dashSpd * dt;
        boss.pos.z += boss.dashDir.z * dashSpd * dt;
        this.clampToArena(boss.pos, 22);

        if (Math.random() < 0.65) {
          this.particles.spawn({
            pos: new THREE.Vector3(boss.pos.x, 0.8, boss.pos.z),
            vel: new THREE.Vector3((Math.random() - 0.5) * 2, 1.5, (Math.random() - 0.5) * 2),
            color: cfg.accentColor,
            size: 1.0,
            life: 0.35,
          });
        }

        if (dist < cfg.scale * 1.65 && this.playerPos.y < 1.8) {
          this.damagePlayer(cfg.damage);
        }

        if (boss.actionTimer <= 0) {
          boss.actionState = 'recover';
          boss.actionTimer = 0.65;
          if (cfg.id === 'lord_ras') {
            // Hammer slam shockwave at end of Ras dash!
            this.particles.spawnShockwave(boss.pos, '#facc15', 1.0, 9.5, 0.55);
            this.particles.burst(boss.pos, '#f59e0b', '#fef08a', 26, 9, 1.2, 5);
            this.cameraShake = 0.42;
            this.audio.playHit(true);
            if (dist < 8.2 && this.playerPos.y < 1.3) {
              this.damagePlayer(cfg.damage);
            }
          }
        }
      } else if (boss.actionState === 'spin') {
        // Shatterspin / Garmadon 4-arm whirlwind
        boss.actionTimer -= dt;
        boss.yaw += dt * 15;
        boss.pos.x += dirToPlayer.x * (cfg.speed * 1.2) * dt;
        boss.pos.z += dirToPlayer.z * (cfg.speed * 1.2) * dt;
        this.clampToArena(boss.pos, 22);

        boss.spinTicks -= dt;
        if (boss.spinTicks <= 0) {
          boss.spinTicks = 0.35;
          this.particles.spawnShockwave(boss.pos, cfg.accentColor, 0.8, 5.2, 0.35);
          if (dist < 4.8 && this.playerPos.y < 2.2) {
            this.damagePlayer(Math.round(cfg.damage * 0.72));
          }
        }
        if (boss.actionTimer <= 0) {
          boss.actionState = 'recover';
          boss.actionTimer = 0.75;
        }
      } else if (boss.actionState === 'recover') {
        boss.actionTimer -= dt;
        boss.yaw = Math.atan2(dirToPlayer.x, dirToPlayer.z);
        if (boss.actionTimer <= 0) {
          boss.actionState = 'chase';
        }
      } else {
        // CHASE & ATTACK SELECTION
        boss.yaw = Math.atan2(dirToPlayer.x, dirToPlayer.z);
        const preferredDist = cfg.id === 'beatrix' ? 9.5 : 4.2;
        if (dist > preferredDist) {
          const spd = cfg.speed * (phase2 ? 1.18 : 1.0);
          boss.pos.x += dirToPlayer.x * spd * dt;
          boss.pos.z += dirToPlayer.z * spd * dt;
          this.clampToArena(boss.pos, 22);
        }

        // Walk limb swing & attack swing
        const walkPhase = time * 6.5 + boss.variantIndex;
        boss.rig.leftLeg.rotation.x = Math.sin(walkPhase) * 0.55;
        boss.rig.rightLeg.rotation.x = -Math.sin(walkPhase) * 0.55;
        if (boss.attackAnimTimer > 0) {
          boss.attackAnimTimer = Math.max(0, boss.attackAnimTimer - dt);
          const swing = Math.sin((1 - boss.attackAnimTimer / 0.55) * Math.PI);
          boss.rig.rightArm.rotation.x = -2.0 * swing;
          boss.rig.leftArm.rotation.x = -1.2 * swing;
          if (boss.rig.extraLeftArm && boss.rig.extraRightArm) {
            boss.rig.extraLeftArm.rotation.x = -1.6 * swing;
            boss.rig.extraRightArm.rotation.x = -1.6 * swing;
          }
        } else {
          boss.rig.leftArm.rotation.x = -Math.sin(walkPhase) * 0.4;
          boss.rig.rightArm.rotation.x = Math.sin(walkPhase) * 0.45 - 0.35;
          if (boss.rig.extraLeftArm && boss.rig.extraRightArm) {
            boss.rig.extraLeftArm.rotation.x = Math.cos(walkPhase) * 0.5 - 0.4;
            boss.rig.extraRightArm.rotation.x = -Math.cos(walkPhase) * 0.5 - 0.4;
          }
        }

        boss.attackTimer -= dt * (phase2 ? 1.25 : 1.0);
        if (boss.attackTimer <= 0) {
          this.executeBossAttack(boss, cfg, dirToPlayer, phase2);
        }
      }

      boss.rig.root.position.copy(boss.pos);
      boss.rig.root.rotation.y = boss.yaw;
      boss.rig.bodyGroup.position.y = Math.abs(Math.sin(time * 5 + boss.variantIndex)) * 0.08;
    }
  }

  private executeBossAttack(
    boss: BossEntity,
    cfg: (typeof BOSSES)[number],
    dirToPlayer: THREE.Vector3,
    phase2: boolean
  ): void {
    const roll = Math.random();
    boss.attackAnimTimer = 0.55;
    const origin = new THREE.Vector3(boss.pos.x, 1.9 * cfg.scale * 0.65, boss.pos.z);

    if (cfg.id === 'normal_oni') {
      boss.attackTimer = 2.1;
      if (roll < 0.48) {
        // 3-way Oni Shadow Orbs (deflectable with Spinjitzu!)
        this.setBossWarning('Oni Gölge Küreleri — Spinjitzu ile Saptır!');
        for (const spread of [-0.24, 0, 0.24]) {
          const d = dirToPlayer.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), spread);
          this.spawnBossProjectile(origin, d, 14.5, cfg.damage, '#a855f7');
        }
      } else {
        // Telegraphed Shadow Dash
        this.setBossWarning('Oni Gölge Atılımı!');
        boss.dashDir.copy(dirToPlayer);
        boss.actionState = 'dash';
        boss.actionTimer = 0.55;
      }
    } else if (cfg.id === 'beatrix') {
      boss.attackTimer = 2.0;
      if (roll < 0.45) {
        // Imperium Energy-Draining Tech-Staff Wave!
        this.setBossWarning('Beatrix Enerji Emici Dalga — Zıpla!');
        const waveOrigin = boss.pos.clone();
        this.particles.addTelegraph(waveOrigin, 9.5, '#e879f9', 0.85, () => {
          if (this.mode !== 'boss') return;
          this.particles.spawnShockwave(waveOrigin, '#f0abfc', 1, 11.5, 0.55);
          this.audio.playElementBall();
          const d = Math.hypot(this.playerPos.x - waveOrigin.x, this.playerPos.z - waveOrigin.z);
          if (d < 10.2 && this.playerPos.y < 1.35) {
            this.damagePlayer(cfg.damage, true);
          }
        });
      } else {
        // Imperium Tech Bolts (deflectable!)
        for (const spread of [-0.28, -0.08, 0.08, 0.28]) {
          const d = dirToPlayer.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), spread);
          this.spawnBossProjectile(origin, d, 16, Math.round(cfg.damage * 0.85), '#f0abfc', true);
        }
      }
    } else if (cfg.id === 'forbidden_five') {
      boss.attackTimer = boss.variantIndex === 0 ? 2.2 : 2.9;
      if (boss.variantIndex === 0 && roll < 0.55) {
        // Nokt's Shatterspin Whirlwind!
        this.setBossWarning('Nokt: Parçalayan Dönüş!');
        boss.actionState = 'spin';
        boss.actionTimer = 1.65;
        boss.spinTicks = 0.1;
      } else if (roll < 0.5) {
        // Wolf-mask flanking dash
        boss.dashDir.copy(dirToPlayer);
        boss.actionState = 'dash';
        boss.actionTimer = 0.48;
      } else {
        // Dark elemental fang projectiles
        const col = boss.variantIndex === 0 ? '#fb7185' : boss.variantIndex === 1 ? '#c084fc' : '#facc15';
        for (const spread of [-0.18, 0.18]) {
          const d = dirToPlayer.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), spread);
          this.spawnBossProjectile(origin, d, 15.5, cfg.damage, col);
        }
      }
    } else if (cfg.id === 'lord_ras') {
      boss.attackTimer = 2.0;
      if (roll < 0.52) {
        // Golden Hammer Dash Slam!
        this.setBossWarning('Lord Ras: Altın Çekiç Atılımı!');
        boss.dashDir.copy(dirToPlayer);
        boss.actionState = 'dash';
        boss.actionTimer = 0.62;
      } else {
        // Seismic Hammer Crater on player position
        this.setBossWarning('Lord Ras: Deprem Çekici — Kaç veya Zıpla!');
        const slamTarget = this.playerPos.clone();
        this.particles.addTelegraph(slamTarget, 5.2, '#f59e0b', 0.9, () => {
          if (this.mode !== 'boss') return;
          this.particles.spawnShockwave(slamTarget, '#facc15', 0.8, 7.5, 0.5);
          this.particles.burst(slamTarget, '#f59e0b', '#fef08a', 24, 9, 1.2, 5);
          this.cameraShake = 0.4;
          this.audio.playHit(true);
          const d = Math.hypot(this.playerPos.x - slamTarget.x, this.playerPos.z - slamTarget.z);
          if (d < 5.3 && this.playerPos.y < 1.8) {
            this.damagePlayer(cfg.damage);
          }
        });
      }
    } else if (cfg.id === 'lord_garmadon') {
      boss.attackTimer = 1.85;
      if (roll < 0.4) {
        // Four-Armed Destruction Barrage (5 purple Destruction orbs - deflectable!)
        this.setBossWarning('Lord Garmadon: Yıkım Enerjisi Yağmuru!');
        for (const spread of [-0.42, -0.21, 0, 0.21, 0.42]) {
          const d = dirToPlayer.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), spread);
          this.spawnBossProjectile(origin, d, 17, cfg.damage, '#c026d3');
        }
      } else if (roll < 0.72) {
        // 4-Arm Dark Katana Whirlwind!
        this.setBossWarning('Lord Garmadon: Dört Kollu Katana Kasırgası!');
        boss.actionState = 'spin';
        boss.actionTimer = 1.8;
        boss.spinTicks = 0.1;
      } else {
        // Twin Destruction Pillars
        for (let k = 0; k < (phase2 ? 3 : 2); k++) {
          const pt = new THREE.Vector3(
            this.playerPos.x + (k === 0 ? 0 : (Math.random() - 0.5) * 9),
            0,
            this.playerPos.z + (k === 0 ? 0 : (Math.random() - 0.5) * 9)
          );
          this.clampToArena(pt, 20);
          this.particles.addTelegraph(pt, 4.4, '#a855f7', 0.95, () => {
            if (this.mode !== 'boss') return;
            this.particles.spawnShockwave(pt, '#e879f9', 0.8, 5.8, 0.45);
            this.particles.burst(pt, '#9333ea', '#e879f9', 26, 10, 1.3, 7);
            this.audio.playHit(true);
            const d = Math.hypot(this.playerPos.x - pt.x, this.playerPos.z - pt.z);
            if (d < 4.5 && this.playerPos.y < 2.2) {
              this.damagePlayer(cfg.damage);
            }
          });
        }
      }
    } else if (cfg.id === 'zilver') {
      // FINAL BOSS: YIKIM SİLAHLI ZİLVER!
      boss.attackTimer = phase2 ? 1.65 : 2.05;
      if (roll < 0.38) {
        // METEOR STRIKES from the sky!
        this.setBossWarning('YIKIM SİLAHLI ZİLVER: METEOR YAĞMURU!');
        const meteorCount = phase2 ? 6 : 4;
        for (let m = 0; m < meteorCount; m++) {
          const target = new THREE.Vector3(
            m === 0 ? this.playerPos.x : (Math.random() - 0.5) * 30,
            0,
            m === 0 ? this.playerPos.z : (Math.random() - 0.5) * 30
          );
          this.clampToArena(target, 20);
          const delay = 0.95 + m * 0.14;
          this.particles.addTelegraph(target, 4.2, '#f43f5e', delay, () => {
            if (this.mode !== 'boss') return;
            this.particles.spawnShockwave(target, '#e11d48', 0.9, 6.4, 0.5);
            this.particles.burst(target, '#e11d48', '#c026d3', 30, 11, 1.4, 6.5);
            this.cameraShake = 0.48;
            this.audio.playHit(true);
            const d = Math.hypot(this.playerPos.x - target.x, this.playerPos.z - target.z);
            if (d < 4.4 && this.playerPos.y < 2.4) {
              this.damagePlayer(cfg.damage);
            }
          });

          // Spawn falling glowing crimson-violet meteor mesh visually descending toward target!
          const mMat = new THREE.MeshStandardMaterial({
            color: '#4c0519',
            emissive: new THREE.Color('#e11d48'),
            emissiveIntensity: 2.2,
            roughness: 0.3,
            toneMapped: false,
          });
          const mMesh = new THREE.Mesh(this.meteorGeo, mMat);
          const startPos = new THREE.Vector3(target.x + 6, 26, target.z - 6);
          mMesh.position.copy(startPos);
          this.scene.add(mMesh);
          const distToFall = startPos.distanceTo(target);
          this.meteors.push({
            mesh: mMesh,
            pos: startPos,
            target,
            speed: distToFall / delay,
            radius: 4.2,
            damage: cfg.damage,
          });
        }
      } else if (roll < 0.7) {
        // Expanding Crimson-Violet DARK SHOCKWAVES!
        this.setBossWarning('ZİLVER: KARANLIK ŞOK DALGASI — Zıpla!');
        const originCenter = boss.pos.clone();
        this.particles.addTelegraph(originCenter, 13.5, '#c026d3', 0.9, () => {
          if (this.mode !== 'boss') return;
          this.particles.spawnShockwave(originCenter, '#e11d48', 1.2, 16.5, 0.65);
          this.particles.spawnShockwave(originCenter, '#c026d3', 0.8, 12.0, 0.55);
          this.cameraShake = 0.5;
          this.audio.playDragonRoar();
          const d = Math.hypot(this.playerPos.x - originCenter.x, this.playerPos.z - originCenter.z);
          if (d < 14.5 && this.playerPos.y < 1.55) {
            this.damagePlayer(cfg.damage);
          }
        });
      } else {
        // Scythe-Cannon Destruction Volley (deflectable with Spinjitzu!)
        this.setBossWarning('ZİLVER: YIKIM TOPU ATEŞİ — Spinjitzu ile Saptır!');
        const shots = phase2 ? [-0.45, -0.22, 0, 0.22, 0.45] : [-0.3, -0.1, 0.1, 0.3];
        for (const spread of shots) {
          const d = dirToPlayer.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), spread);
          this.spawnBossProjectile(origin, d, 18.5, cfg.damage, '#e11d48');
        }
      }
    }
  }

  // --- VICTORY ENDING CUTSCENE ---

  private beginVictoryEnding(): void {
    this.clearCombatObjects();
    this.clearEndingStage();
    this.mode = 'ending';
    this.endingStep = 'shower';
    this.endingTimer = 0;
    this.endingChimePlayed = false;
    this.audio.setTrack('victory');
    this.audio.playDragonRoar();
    this.particles.spawnShockwave(new THREE.Vector3(0, 0.2, 0), '#facc15', 1.5, 22, 1.2);
    this.particles.burst(new THREE.Vector3(0, 3, -6), '#facc15', '#ffffff', 60, 14, 1.5, 8, 1.6);
    this.pushHudState();
  }

  private setupWuEndingStage(): void {
    this.clearEndingStage();
    this.dojoWorld.group.visible = true;
    this.arenaWorld.group.visible = false;
    this.applyDojoAtmosphere(true);

    if (this.playerRig) {
      this.playerRig.root.visible = false;
    }

    const group = new THREE.Group();
    this.endingGroup = group;

    // Assemble the ninja team in a proud semi-circle behind Master Wu!
    const teamChars = CHARACTERS.filter((c) => c.id !== 'wu');
    teamChars.forEach((ch, idx) => {
      const t = idx / (teamChars.length - 1);
      const angle = THREE.MathUtils.lerp(-Math.PI * 0.42, Math.PI * 0.42, t);
      const radius = ch.id === this.selectedCharacterId ? 4.4 : 6.4;
      const rig = createNinjaRig(ch, ch.isLloyd ? this.lloydForm : 'normal');
      rig.root.position.set(Math.sin(angle) * radius, 0, -Math.cos(angle) * radius + 1.5);
      rig.root.rotation.y = Math.atan2(-rig.root.position.x, 8 - rig.root.position.z);
      // Celebratory weapon raise pose
      rig.rightArm.rotation.x = -0.85;
      group.add(rig.root);
    });

    // Usta Wu steps forward front-and-center!
    const wuRig = createNinjaRig(CHARACTER_MAP.wu);
    wuRig.root.position.set(0, 0, -1.8);
    wuRig.root.rotation.y = 0;
    wuRig.root.scale.setScalar(1.12);
    group.add(wuRig.root);
    this.endingWuRig = wuRig;

    this.scene.add(group);
  }

  private updateEndingCutscene(dt: number, time: number): void {
    this.endingTimer += dt;

    // Continuous celebratory golden particle shower!
    if (Math.random() < 0.72) {
      this.particles.spawnGoldenShower(new THREE.Vector3(0, 0, 0), 16, 4);
    }

    if (this.endingStep === 'shower') {
      // Celebratory camera orbit over golden arena shower
      const ang = this.endingTimer * 0.65;
      this.camera.position.lerp(
        new THREE.Vector3(Math.sin(ang) * 14, 7.5, Math.cos(ang) * 14),
        Math.min(1, dt * 3.5)
      );
      this.cameraTarget.lerp(new THREE.Vector3(0, 2.5, 0), Math.min(1, dt * 4));
      this.camera.lookAt(this.cameraTarget);

      if (this.endingTimer >= 2.5) {
        this.endingStep = 'wu_approach';
        this.endingTimer = 0;
        this.setupWuEndingStage();
        this.pushHudState();
      }
    } else if (this.endingStep === 'wu_approach' || this.endingStep === 'wu_dialogue' || this.endingStep === 'summary') {
      this.dojoWorld.update(dt, time, false);

      if (this.endingWuRig) {
        const walkProgress = Math.min(1, this.endingTimer / 2.2);
        const zPos = THREE.MathUtils.lerp(-1.8, 2.8, 1 - Math.pow(1 - walkProgress, 2));
        this.endingWuRig.root.position.z = zPos;

        if (walkProgress < 1 && this.endingStep === 'wu_approach') {
          this.endingWuRig.leftLeg.rotation.x = Math.sin(time * 8) * 0.45;
          this.endingWuRig.rightLeg.rotation.x = -Math.sin(time * 8) * 0.45;
          this.endingWuRig.rightArm.rotation.x = -0.35;
        } else {
          this.endingWuRig.leftLeg.rotation.x = 0;
          this.endingWuRig.rightLeg.rotation.x = 0;
          // Wise gesture raising his Golden Bo Staff!
          this.endingWuRig.rightArm.rotation.x = -1.15 + Math.sin(time * 2.2) * 0.08;
          this.endingWuRig.leftArm.rotation.x = -0.45;
          if (this.endingWuRig.floatingHalo) {
            this.endingWuRig.floatingHalo.rotation.z = time * 1.1;
          }
        }
      }

      // Heroic close-up framing on Master Wu with ninja team behind him
      const camTargetPos = new THREE.Vector3(
        Math.sin(time * 0.35) * 1.4,
        3.15,
        8.6
      );
      this.camera.position.lerp(camTargetPos, Math.min(1, dt * 3));
      this.cameraTarget.lerp(new THREE.Vector3(0, 1.9, 1.6), Math.min(1, dt * 4));
      this.camera.lookAt(this.cameraTarget);

      if (this.endingStep === 'wu_approach' && this.endingTimer >= 2.2) {
        this.endingStep = 'wu_dialogue';
        if (!this.endingChimePlayed) {
          this.endingChimePlayed = true;
          this.audio.playWuChime();
          this.particles.spawnShockwave(new THREE.Vector3(0, 0.1, 2.8), '#facc15', 0.8, 9, 0.9);
        }
        this.pushHudState();
      }
    }
  }

  // --- MAIN LOOP & SIMULATION ---

  private loop = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsedTime += dt;

    this.update(dt, this.elapsedTime);
    this.renderer.render(this.scene, this.camera);
  };

  private update(dt: number, time: number): void {
    // Update callout lifetimes
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      this.callouts[i].ttl -= dt;
      if (this.callouts[i].ttl <= 0) {
        this.callouts.splice(i, 1);
      }
    }
    if (this.bossWarningTimer > 0) {
      this.bossWarningTimer -= dt;
      if (this.bossWarningTimer <= 0) this.bossTelegraphWarning = null;
    }

    // Mode-specific updates
    if (this.mode === 'lobby') {
      this.dojoWorld.update(dt, time, false);
      this.updateLobbyCamera(dt, time);
      this.animatePlayerIdle(dt, time);
    } else if (this.mode === 'ending') {
      this.updateEndingCutscene(dt, time);
    } else if (this.mode === 'boss_intro') {
      this.arenaWorld.update(dt, time);
      this.bossIntroTimer -= dt;
      // Dramatic camera sweep toward boss
      const bossFocus = this.bossEntities[0]?.pos ?? new THREE.Vector3(0, 2, -10);
      const t = 1 - Math.max(0, this.bossIntroTimer / 2.85);
      const zPull = BOSSES[this.currentBossIndex].isTrio ? 15.0 : 12.0;
      const sweepPos = new THREE.Vector3(
        Math.sin(t * 1.4) * 9,
        5.5 - t * 1.2,
        bossFocus.z + zPull
      );
      this.camera.position.lerp(sweepPos, Math.min(1, dt * 4));
      this.cameraTarget.lerp(new THREE.Vector3(bossFocus.x, 2.4, bossFocus.z), Math.min(1, dt * 5));
      this.camera.lookAt(this.cameraTarget);

      if (this.bossIntroTimer <= 0) {
        this.mode = 'boss';
        this.pushHudState();
      }
    } else if (this.mode === 'dojo' || this.mode === 'boss') {
      this.stats.elapsedSeconds += dt;
      if (this.mode === 'dojo') {
        this.dojoWorld.update(dt, time, true);
        this.updateDojoTotem(dt);
      } else {
        this.arenaWorld.update(dt, time);
        this.updateBosses(dt, time);
      }

      this.updatePlayer(dt, time);
      this.updateProjectiles(dt);
      this.updateMeteors(dt);
      this.updateDragonSummon(dt, time);
      this.updateGameplayCamera(dt);
    } else {
      // boss_victory / defeat
      this.arenaWorld.update(dt, time);
      this.animatePlayerIdle(dt, time);
    }

    this.particles.update(dt);

    // Throttled HUD sync (~15Hz) so React UI stays ultra-smooth without hurting 60fps Three.js
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.065) {
      this.hudSyncTimer = 0;
      this.pushHudState();
    }
  }

  private updateLobbyCamera(dt: number, time: number): void {
    if (!this.isDraggingLobby) {
      this.lobbyOrbitYaw += dt * 0.22;
    }
    const isWide = (this.container.clientWidth || window.innerWidth) >= 1024;
    const radius = isWide ? 6.0 : 6.8;
    const camX = Math.sin(this.lobbyOrbitYaw) * radius;
    const camZ = Math.cos(this.lobbyOrbitYaw) * radius + 0.6;
    const targetCamPos = new THREE.Vector3(camX, 2.55 + Math.sin(time * 0.8) * 0.12, camZ);
    this.camera.position.lerp(targetCamPos, Math.min(1, dt * 5));

    // Gently frame the ninja slightly left-of-center on desktop so the right info card never overlaps it
    const rightVec = new THREE.Vector3(Math.cos(this.lobbyOrbitYaw), 0, -Math.sin(this.lobbyOrbitYaw));
    const lookTarget = new THREE.Vector3(0, 1.0, 0).addScaledVector(rightVec, isWide ? 1.15 : 0);
    this.cameraTarget.lerp(lookTarget, Math.min(1, dt * 6));
    this.camera.lookAt(this.cameraTarget);

    if (this.playerRig) {
      this.playerRig.root.rotation.y = Math.sin(time * 0.6) * 0.25;
      // Subtle lobby elemental aura sparks
      if (Math.random() < 0.28) {
        const colors = this.getActiveColors();
        const a = Math.random() * Math.PI * 2;
        this.particles.spawn({
          pos: new THREE.Vector3(Math.cos(a) * 0.85, 0.2 + Math.random() * 0.5, Math.sin(a) * 0.85),
          vel: new THREE.Vector3(0, 1.4 + Math.random() * 1.2, 0),
          color: Math.random() > 0.4 ? colors.aura : colors.auraSecondary,
          size: 0.55,
          endSize: 0.02,
          life: 0.9,
          gravity: 0.4,
        });
      }
    }
  }

  private animatePlayerIdle(dt: number, time: number): void {
    if (!this.playerRig) return;
    this.playerRig.bodyGroup.position.y = Math.sin(time * 3.0) * 0.05;
    this.playerRig.leftArm.rotation.x = Math.sin(time * 2.5) * 0.08;
    this.playerRig.rightArm.rotation.x = -0.25 + Math.cos(time * 2.5) * 0.08;
    this.playerRig.leftLeg.rotation.x = 0;
    this.playerRig.rightLeg.rotation.x = 0;
    this.playerRig.auraRing.rotation.z = time * 1.2;
    if (this.playerRig.floatingHalo) {
      this.playerRig.floatingHalo.rotation.z = time * 1.5;
    }
    for (const sw of this.playerRig.spinWeapons) {
      sw.rotation.z += dt * 7;
    }
  }

  private updateDojoTotem(dt: number): void {
    const totem = this.dojoWorld.totem;
    totem.fireTimer -= dt;
    if (totem.fireTimer <= 0) {
      totem.fireTimer = 3.4;
      const toPlayer = new THREE.Vector3(
        this.playerPos.x - totem.pos.x,
        0,
        this.playerPos.z - totem.pos.z
      );
      if (toPlayer.length() < 18) {
        this.spawnBossProjectile(
          new THREE.Vector3(totem.pos.x, 1.5, totem.pos.z),
          toPlayer,
          10.5,
          0,
          '#38bdf8',
          false,
          true
        );
      }
    }
  }

  private updatePlayer(dt: number, time: number): void {
    // Cooldowns & timers
    this.cooldowns.melee = Math.max(0, this.cooldowns.melee - dt);
    this.cooldowns.ball = Math.max(0, this.cooldowns.ball - dt);
    this.cooldowns.spinjitzu = Math.max(0, this.cooldowns.spinjitzu - dt);
    this.cooldowns.dragon = Math.max(0, this.cooldowns.dragon - dt);
    this.cooldowns.dash = Math.max(0, this.cooldowns.dash - dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.hitStunTimer = Math.max(0, this.hitStunTimer - dt);
    this.meleeAnimTimer = Math.max(0, this.meleeAnimTimer - dt);

    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) this.comboCount = 0;
    }

    // Passive energy regen (boosted by Element upgrade level!)
    const regenRate = 11 + (this.upgrades.elementLevel - 1) * 3.5;
    this.elementalEnergy = Math.min(100, this.elementalEnergy + regenRate * dt);
    this.dragonCharge = Math.min(100, this.dragonCharge + (2.5 + (this.upgrades.elementLevel - 1) * 0.6) * dt);

    // Lloyd Transformation Energy Meter
    if (this.getActiveCharacter().isLloyd) {
      const activeCfg = LLOYD_FORMS[this.lloydForm];
      if (activeCfg.drainPerSecond > 0) {
        this.lloydTransformEnergy = Math.max(0, this.lloydTransformEnergy - activeCfg.drainPerSecond * dt);
        if (this.lloydTransformEnergy <= 0) {
          this.lloydForm = 'normal';
          this.rebuildPlayerRig();
          this.addCallout('Dönüşüm Enerjisi Tükendi — Normal Form', '#4ade80');
        }
      } else {
        this.lloydTransformEnergy = Math.min(100, this.lloydTransformEnergy + 12 * dt);
      }
    }

    // Movement Input (Keyboard + Mobile Virtual Joystick)
    let moveX = this.joyInput.x;
    let moveZ = this.joyInput.y;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;

    const inputLen = Math.hypot(moveX, moveZ);
    if (inputLen > 1) {
      moveX /= inputLen;
      moveZ /= inputLen;
    }

    const spd = this.computeMoveSpeed();
    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.playerPos.x += this.dashDir.x * (spd * 2.1) * dt;
      this.playerPos.z += this.dashDir.z * (spd * 2.1) * dt;
    } else if (inputLen > 0.08 && this.hitStunTimer <= 0) {
      this.playerPos.x += moveX * spd * dt;
      this.playerPos.z += moveZ * spd * dt;
      const targetYaw = Math.atan2(moveX, moveZ);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, dt * 14);
    }

    // Gravity & Jump
    if (!this.playerGrounded || this.playerVel.y > 0) {
      this.playerVel.y -= 32 * dt;
      this.playerPos.y += this.playerVel.y * dt;
      if (this.playerPos.y <= 0) {
        this.playerPos.y = 0;
        this.playerVel.y = 0;
        this.playerGrounded = true;
      }
    }

    // Keep inside Dojo or Arena bounds
    const maxRadius = this.mode === 'dojo' ? 18.2 : 22.4;
    this.clampToArena(this.playerPos, maxRadius);

    // Active SPINJITZU TORNADO!
    const colors = this.getActiveColors();
    if (this.spinjitzuTimer > 0) {
      this.spinjitzuTimer -= dt;
      this.spinjitzuTickTimer -= dt;

      if (this.playerRig) {
        this.playerRig.spinjitzuGroup.visible = true;
        this.playerRig.spinjitzuGroup.rotation.y += dt * 18;
        this.playerRig.bodyGroup.rotation.y += dt * 22;
      }

      // Swirling tornado particles
      if (Math.random() < 0.8) {
        const ang = Math.random() * Math.PI * 2;
        const h = 0.2 + Math.random() * 2.2;
        const r = 0.7 + (h / 2.2) * 1.1;
        this.particles.spawn({
          pos: new THREE.Vector3(
            this.playerPos.x + Math.cos(ang) * r,
            this.playerPos.y + h,
            this.playerPos.z + Math.sin(ang) * r
          ),
          vel: new THREE.Vector3(-Math.sin(ang) * 4, 2.2, Math.cos(ang) * 4),
          color: Math.random() > 0.45 ? colors.aura : colors.auraSecondary,
          size: 0.9,
          life: 0.35,
          gravity: 0,
        });
      }

      // Periodic AoE Tornado Damage!
      if (this.spinjitzuTickTimer <= 0) {
        this.spinjitzuTickTimer = 0.26;
        const spinDmg = Math.round(this.computeElementDamage() * 0.78);
        if (this.mode === 'dojo') {
          this.hitDojoTargetsInArea(this.playerPos, 3.6, spinDmg, true);
        } else {
          this.hitBossesInArea(this.playerPos, 3.8, spinDmg, false);
        }
      }
    } else if (this.playerRig) {
      this.playerRig.spinjitzuGroup.visible = false;
      this.playerRig.bodyGroup.rotation.y = 0;
    }

    // Animate Ninja Rig
    if (this.playerRig) {
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = this.playerYaw;
      this.playerRig.auraRing.rotation.z = time * 1.6;
      if (this.playerRig.floatingHalo) {
        this.playerRig.floatingHalo.rotation.z = time * 1.9;
      }
      for (const sw of this.playerRig.spinWeapons) {
        sw.rotation.z += dt * 10;
      }

      // Running limb swing vs melee swing
      if (inputLen > 0.1 && this.playerGrounded) {
        const runCycle = time * 12;
        this.playerRig.leftLeg.rotation.x = Math.sin(runCycle) * 0.72;
        this.playerRig.rightLeg.rotation.x = -Math.sin(runCycle) * 0.72;
        if (this.meleeAnimTimer <= 0) {
          this.playerRig.leftArm.rotation.x = -Math.sin(runCycle) * 0.55;
          this.playerRig.rightArm.rotation.x = Math.sin(runCycle) * 0.55 - 0.2;
        }
        this.playerRig.bodyGroup.position.y = Math.abs(Math.sin(runCycle)) * 0.12;
      } else {
        this.playerRig.leftLeg.rotation.x = THREE.MathUtils.lerp(this.playerRig.leftLeg.rotation.x, 0, dt * 10);
        this.playerRig.rightLeg.rotation.x = THREE.MathUtils.lerp(this.playerRig.rightLeg.rotation.x, 0, dt * 10);
        if (this.meleeAnimTimer <= 0) {
          this.playerRig.leftArm.rotation.x = THREE.MathUtils.lerp(this.playerRig.leftArm.rotation.x, 0.1, dt * 10);
          this.playerRig.rightArm.rotation.x = THREE.MathUtils.lerp(this.playerRig.rightArm.rotation.x, -0.25, dt * 10);
        }
        this.playerRig.bodyGroup.position.y = Math.sin(time * 3.5) * 0.04;
      }

      if (this.meleeAnimTimer > 0) {
        const swing = Math.sin((1 - this.meleeAnimTimer / 0.26) * Math.PI);
        this.playerRig.rightArm.rotation.x = -1.65 * swing;
        this.playerRig.leftArm.rotation.x = this.meleeStep === 1 ? -1.4 * swing : 0.4 * swing;
      }

      if (this.playerRig.scarf) {
        this.playerRig.scarf.rotation.x = 0.2 + inputLen * 0.65 + Math.sin(time * 8) * 0.12;
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;

      // Mild homing assist for player elemental balls
      if (p.fromPlayer && !p.deflected) {
        const target = this.findHomingTarget(p.pos);
        if (target) {
          const desired = target.clone().sub(p.pos).setY(0).normalize().multiplyScalar(25);
          p.vel.lerp(desired, dt * 3.4);
        }
      }

      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);
      p.mesh.rotation.x += dt * 7;
      p.mesh.rotation.y += dt * 9;

      // Dynamic projectile particle trail
      if (Math.random() < 0.72) {
        this.particles.spawn({
          pos: p.pos,
          vel: new THREE.Vector3((Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.5),
          color: p.color,
          size: 0.6,
          endSize: 0.02,
          life: 0.28,
          gravity: 0,
        });
      }

      let remove = p.life <= 0 || p.pos.length() > 36;

      if (!remove && p.fromPlayer) {
        if (this.mode === 'boss') {
          for (const b of this.bossEntities) {
            if (!b.alive) continue;
            const d = Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z);
            if (d < p.radius + BOSSES[this.currentBossIndex].scale * 0.9) {
              this.damageBoss(b, p.damage, p.deflected);
              this.particles.burst(p.pos, p.color, p.secondaryColor, 18, 8, 1.0, 3);
              remove = true;
              break;
            }
          }
        } else if (this.mode === 'dojo') {
          for (const t of this.dojoWorld.targets) {
            if (!t.active) continue;
            const d = Math.hypot(t.pos.x - p.pos.x, t.pos.z - p.pos.z);
            if (d < 1.65) {
              this.hitDojoTargetsInArea(t.pos, 1.5, p.damage, true);
              remove = true;
              break;
            }
          }
          if (!remove) {
            for (const dm of this.dojoWorld.dummies) {
              const d = Math.hypot(dm.pos.x - p.pos.x, dm.pos.z - p.pos.z);
              if (d < 1.55) {
                this.hitDojoTargetsInArea(dm.pos, 1.5, p.damage, true);
                remove = true;
                break;
              }
            }
          }
        }
      } else if (!remove && !p.fromPlayer) {
        // Enemy projectile vs Player (or SPINJITZU DEFLECT!)
        const distPlayer = Math.hypot(this.playerPos.x - p.pos.x, this.playerPos.z - p.pos.z);
        if (this.spinjitzuTimer > 0 && distPlayer < 2.85) {
          // DEFLECTED BACK AT ENEMY / TOTEM!
          p.fromPlayer = true;
          p.deflected = true;
          p.life = 2.6;
          p.damage = Math.max(45, Math.round(p.damage * 2.5 + this.computeElementDamage()));
          const colors = this.getActiveColors();
          p.color = colors.aura;
          (p.mesh.material as THREE.MeshStandardMaterial).color.set(colors.aura);
          (p.mesh.material as THREE.MeshStandardMaterial).emissive.set(colors.aura);

          const backTarget = this.findPrimaryTargetPosition();
          const backDir = backTarget.sub(p.pos).setY(0).normalize();
          p.vel.copy(backDir.multiplyScalar(28));

          this.stats.projectilesDeflected += 1;
          this.dragonCharge = Math.min(100, this.dragonCharge + 14);
          if (p.isTrainingShot) {
            this.upgrades.chiPoints += 30;
            this.addCallout('SAPTIRILDI! +30 Chi!', '#38bdf8', true);
          } else {
            this.addCallout('SPİNJİTZU SAPTIRMASI!', '#fde047', true);
          }
          this.particles.burst(p.pos, '#ffffff', colors.aura, 20, 9, 1.0, 3);
          this.audio.playDeflect();
        } else if (distPlayer < 1.25 && Math.abs(this.playerPos.y + 1.1 - p.pos.y) < 1.4) {
          if (!p.isTrainingShot) {
            this.damagePlayer(p.damage, p.drainEnergy);
          } else {
            this.particles.burst(p.pos, '#38bdf8', '#ffffff', 10, 5, 0.7, 2);
            this.addCallout('İpucu: Spinjitzu (3) ile Küreyi Saptır!', '#7dd3fc');
          }
          remove = true;
        }
      }

      if (remove) {
        this.disposeProjectileMesh(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private findHomingTarget(fromPos: THREE.Vector3): THREE.Vector3 | null {
    let best: THREE.Vector3 | null = null;
    let bestDist = 20;
    if (this.mode === 'boss') {
      for (const b of this.bossEntities) {
        if (!b.alive) continue;
        const d = b.pos.distanceTo(fromPos);
        if (d < bestDist) {
          bestDist = d;
          best = b.pos;
        }
      }
    } else if (this.mode === 'dojo') {
      for (const t of this.dojoWorld.targets) {
        if (!t.active) continue;
        const d = t.pos.distanceTo(fromPos);
        if (d < bestDist) {
          bestDist = d;
          best = t.pos;
        }
      }
    }
    return best;
  }

  private updateMeteors(dt: number): void {
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      const step = m.target.clone().sub(m.pos);
      const dist = step.length();
      if (dist <= m.speed * dt + 0.5) {
        this.scene.remove(m.mesh);
        (m.mesh.material as THREE.Material).dispose();
        this.meteors.splice(i, 1);
      } else {
        m.pos.add(step.normalize().multiplyScalar(m.speed * dt));
        m.mesh.position.copy(m.pos);
        m.mesh.rotation.x += dt * 4;
        m.mesh.rotation.z += dt * 5;
        if (Math.random() < 0.75) {
          this.particles.spawn({
            pos: m.pos,
            vel: new THREE.Vector3((Math.random() - 0.5) * 2, 2.5, (Math.random() - 0.5) * 2),
            color: Math.random() > 0.5 ? '#e11d48' : '#c026d3',
            size: 1.0,
            life: 0.35,
            gravity: 0,
          });
        }
      }
    }
  }

  private updateDragonSummon(dt: number, time: number): void {
    if (!this.activeDragon) return;
    const dr = this.activeDragon;
    dr.age += dt;
    const t = Math.min(1, dr.age / dr.duration);

    // Dramatic Rising-then-Diving parabolic dragon arc!
    const arcX = THREE.MathUtils.lerp(dr.startPos.x, dr.targetPos.x, t);
    const arcZ = THREE.MathUtils.lerp(dr.startPos.z, dr.targetPos.z, t);
    const arcY = Math.sin(t * Math.PI) * 10.5 + 1.2;

    const prevPos = dr.rig.root.position.clone();
    dr.rig.root.position.set(
      arcX + Math.sin(t * Math.PI * 3) * 1.4,
      arcY,
      arcZ
    );

    if (dr.age > 0.03) {
      const lookDir = dr.rig.root.position.clone().sub(prevPos);
      if (lookDir.lengthSq() > 0.0001) {
        dr.rig.root.lookAt(dr.rig.root.position.clone().add(lookDir));
      }
    }

    // Undulate serpentine Eastern Dragon body segments & flap energy wings!
    dr.rig.segments.forEach((seg, idx) => {
      seg.position.x = Math.sin(time * 12 - idx * 0.65) * 0.42;
      seg.position.y = Math.cos(time * 10 - idx * 0.55) * 0.28;
    });
    dr.rig.wings.forEach((w, idx) => {
      const side = idx % 2 === 0 ? -1 : 1;
      w.rotation.z = side * Math.sin(time * 14) * 0.45;
    });

    // Radiant elemental dragon trail particles
    this.particles.spawn({
      pos: dr.rig.root.position,
      vel: new THREE.Vector3((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4),
      color: Math.random() > 0.5 ? dr.primaryColor : dr.secondaryColor,
      size: 1.35,
      endSize: 0.1,
      life: 0.55,
      gravity: 0,
    });

    // Massive impact strike at apex-dive (~72% through flight)
    if (!dr.hasStruck && t >= 0.72) {
      dr.hasStruck = true;
      this.particles.spawnShockwave(dr.targetPos, dr.primaryColor, 1.2, 13.5, 0.75);
      this.particles.spawnShockwave(dr.targetPos, dr.secondaryColor, 0.8, 9.5, 0.55);
      this.particles.burst(
        new THREE.Vector3(dr.targetPos.x, 1.8, dr.targetPos.z),
        dr.primaryColor,
        dr.secondaryColor,
        52,
        14,
        1.5,
        7,
        0.85
      );
      this.cameraShake = 0.65;
      this.audio.playHit(true);

      if (this.mode === 'boss') {
        this.hitBossesInArea(dr.targetPos, 11.5, dr.damage, true);
      } else if (this.mode === 'dojo') {
        this.hitDojoTargetsInArea(dr.targetPos, 11.5, dr.damage, true);
        this.upgrades.chiPoints += 25;
        this.addCallout('Yükselen Ejderha Vuruşu! +25 Chi!', '#facc15', true);
      }
    }

    if (t >= 1) {
      this.scene.remove(dr.rig.root);
      this.activeDragon = null;
      this.pushHudState();
    }
  }

  private updateGameplayCamera(dt: number): void {
    const camOffset = this.mode === 'boss' ? new THREE.Vector3(0, 10.2, 13.5) : new THREE.Vector3(0, 8.8, 11.8);
    const desiredPos = new THREE.Vector3(
      this.playerPos.x * 0.78 + camOffset.x,
      this.playerPos.y * 0.45 + camOffset.y,
      this.playerPos.z * 0.78 + camOffset.z
    );

    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 1.8);
      desiredPos.x += (Math.random() - 0.5) * this.cameraShake * 1.4;
      desiredPos.y += (Math.random() - 0.5) * this.cameraShake * 1.4;
    }

    this.camera.position.lerp(desiredPos, Math.min(1, dt * 6.5));

    const lookPoint = new THREE.Vector3(this.playerPos.x * 0.85, this.playerPos.y + 1.35, this.playerPos.z * 0.85 - 1.4);
    if (this.mode === 'boss' && this.bossEntities.length > 0) {
      const aliveBoss = this.bossEntities.find((b) => b.alive);
      if (aliveBoss) {
        lookPoint.lerp(new THREE.Vector3(aliveBoss.pos.x, 1.8, aliveBoss.pos.z), 0.22);
      }
    }
    this.cameraTarget.lerp(lookPoint, Math.min(1, dt * 8));
    this.camera.lookAt(this.cameraTarget);
  }

  private clampToArena(pos: THREE.Vector3, maxRadius: number): void {
    const r = Math.hypot(pos.x, pos.z);
    if (r > maxRadius) {
      pos.x = (pos.x / r) * maxRadius;
      pos.z = (pos.z / r) * maxRadius;
    }
  }

  private pushHudState(): void {
    const bossCfg = BOSSES[this.currentBossIndex];
    const bossHp = this.bossEntities.reduce((s, b) => s + b.hp, 0);
    const bossMaxHp = Math.max(1, this.bossEntities.reduce((s, b) => s + b.maxHp, 0));
    const bossSubUnits: BossUnitHud[] =
      this.bossEntities.length > 1
        ? this.bossEntities.map((b) => ({ name: b.name, hp: b.hp, maxHp: b.maxHp }))
        : [];

    this.onHudUpdate({
      mode: this.mode,
      selectedCharacterId: this.selectedCharacterId,
      lloydForm: this.lloydForm,
      lloydTransformEnergy: this.lloydTransformEnergy,
      playerHp: Math.ceil(this.playerHp),
      playerMaxHp: this.playerMaxHp,
      elementalEnergy: this.elementalEnergy,
      dragonCharge: this.dragonCharge,
      comboCount: this.comboCount,
      spinjitzuActive: this.spinjitzuTimer > 0,
      dragonActive: this.activeDragon !== null,
      cooldowns: { ...this.cooldowns },
      upgrades: { ...this.upgrades },
      currentBossIndex: this.currentBossIndex,
      bossName: bossCfg.name,
      bossSubtitle: bossCfg.subtitle,
      bossQuote: bossCfg.introQuote,
      bossHp: Math.ceil(bossHp),
      bossMaxHp,
      bossPhase: bossHp < bossMaxHp * 0.5 ? 2 : 1,
      bossSubUnits,
      bossTelegraphWarning: this.bossTelegraphWarning,
      endingStep: this.endingStep,
      stats: { ...this.stats },
      muted: this.audio.isMuted(),
      callouts: this.callouts.map(({ id, text, color, isBig }) => ({ id, text, color, isBig })),
    });
  }

  // --- DOM INPUT HANDLERS ---

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.audio.unlock();
    this.keys.add(e.code);

    if (this.mode === 'lobby') {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        const idx = CHARACTERS.findIndex((c) => c.id === this.selectedCharacterId);
        this.selectCharacter(CHARACTERS[(idx - 1 + CHARACTERS.length) % CHARACTERS.length].id);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        const idx = CHARACTERS.findIndex((c) => c.id === this.selectedCharacterId);
        this.selectCharacter(CHARACTERS[(idx + 1) % CHARACTERS.length].id);
      } else if (e.code === 'KeyQ' || e.code === 'KeyT') {
        this.cycleLloydForm();
      }
      return;
    }

    if (this.mode === 'dojo' || this.mode === 'boss') {
      if (e.code === 'Space') {
        e.preventDefault();
        this.triggerJumpOrDash();
      } else if (e.code === 'Digit1' || e.code === 'KeyJ') {
        this.triggerMelee();
      } else if (e.code === 'Digit2' || e.code === 'KeyK') {
        this.triggerElementBall();
      } else if (e.code === 'Digit3' || e.code === 'KeyE' || e.code === 'KeyL') {
        this.triggerSpinjitzu();
      } else if (e.code === 'Digit4' || e.code === 'KeyR' || e.code === 'KeyU') {
        this.triggerRisingDragon();
      } else if (e.code === 'KeyQ' || e.code === 'KeyT' || e.code === 'Digit5') {
        this.cycleLloydForm();
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        if (this.cooldowns.dash <= 0) this.performDashBurst();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.audio.unlock();
    if (this.mode === 'lobby') {
      this.isDraggingLobby = true;
      this.lastPointerX = e.clientX;
      return;
    }
    if (this.mode === 'dojo' || this.mode === 'boss') {
      if (e.button === 0) {
        this.triggerMelee();
      } else if (e.button === 2) {
        this.triggerElementBall();
      }
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.isDraggingLobby || this.mode !== 'lobby') return;
    const dx = e.clientX - this.lastPointerX;
    this.lastPointerX = e.clientX;
    this.lobbyOrbitYaw -= dx * 0.01;
  };

  private handlePointerUp = (): void => {
    this.isDraggingLobby = false;
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenu);
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}
