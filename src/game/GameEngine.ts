import * as THREE from 'three';
import {
  AdminPhase,
  AdminProgressHud,
  BossUnitHud,
  CharacterConfig,
  CharacterId,
  CityMissionHud,
  FloatingCallout,
  GameMode,
  HudState,
  LloydFormId,
  TempleProgressHud,
  TournamentPhase,
  TournamentProgressHud,
  TrainingUpgrades,
} from '../types/game';
import { CHARACTER_MAP, CHARACTERS, LLOYD_FORM_ORDER, LLOYD_FORMS } from '../data/characters';
import { BOSSES } from '../data/bosses';
import { TOURNAMENT_ROUNDS } from '../data/tournament';
import { AudioEngine } from './AudioEngine';
import { ParticleSystem } from './ParticleSystem';
import {
  BossRig,
  createAdminStaffRig,
  createBossRig,
  createDragonRig,
  createElementalMasterRig,
  createEnergyVehicleRig,
  createMegaMechRig,
  createNinjaRig,
  createRiyuRig,
  createUltimateZilverRig,
  DragonRig,
  NinjaRig,
  RiyuRig,
} from './ModelBuilder';
import { BossArenaWorld, buildBossArenaWorld, buildDojoWorld, DojoWorld } from './EnvironmentBuilder';
import { buildCityWorld, CityWorld } from './CityWorldBuilder';
import { buildTempleWorld, TempleWorld } from './TempleWorldBuilder';
import { AdminWorld, buildAdminWorld } from './AdminWorldBuilder';
import { buildTournamentWorld, TournamentWorld } from './TournamentWorldBuilder';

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
  isMinion?: boolean;
}

const CITY_MISSION_DEFS = [
  {
    title: 'Oni Sokak Baskını',
    objective: 'Neon Meydanı’ndaki 4 Oni Sokak Akıncısını durdur!',
    target: 4,
  },
  {
    title: 'Vatandaşları Kurtar',
    objective: 'Oni enerji kafeslerindeki 3 vatandaşı serbest bırak! (Yaklaş veya saldır)',
    target: 3,
  },
  {
    title: 'Element Parşömenleri',
    objective: 'Şehre dağılan 4 çalıntı Element Parşömenini topla!',
    target: 4,
  },
  {
    title: 'Köprü ve Çatı Pususu',
    objective: 'Oni Şehir Komutanı ve 3 Gölge Akıncısını yen!',
    target: 4,
  },
];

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
  private cityWorld: CityWorld;
  private templeWorld: TempleWorld;
  private adminWorld: AdminWorld;
  private tournamentWorld: TournamentWorld;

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
  private dragonFormActive = false;
  private spiritFormActive = false;
  private specialFormEnergy = 100;

  // Player state
  private playerRig: NinjaRig | null = null;
  private playerDragonRig: DragonRig | null = null;
  private risingDragonTimer = 0;
  private risingDragonTickTimer = 0;
  private risingDragonPrimary = '#facc15';
  private risingDragonSecondary = '#ffffff';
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
  private bossEntities: BossEntity[] = [];
  private currentBossIndex = 0;
  private bossIntroTimer = 0;
  private bossTelegraphWarning: string | null = null;
  private bossWarningTimer = 0;
  private zilverSummonTimer = 9.0;

  // Act 2: Ninjago City State & Final Dramatic Cutscene
  private cityMissionIndex = 0;
  private cityMissionProgress = 0;
  private cityEnemies: BossEntity[] = [];
  private cityEndingGroup: THREE.Group | null = null;
  private cityEndingLloyd: NinjaRig | null = null;
  private cityEndingAras: NinjaRig | null = null;
  private cityEndingVehicle: THREE.Group | null = null;
  private cityEndingStep: 'approaching' | 'slowmo_leap' | 'flash' | 'credits' = 'approaching';
  private cityEndingTimer = 0;
  private cityEndingFlashPlayed = false;

  // Act 3: Oni Temple, Elite Onis, Morro Boss & Riyu Companion / Wyldfyre Mount
  private templeEnemies: BossEntity[] = [];
  private templeMorro: BossEntity | null = null;
  private templeCheckpointIdx = 0;
  private templeTrapCooldown = 0;
  private riyuRescued = false;
  private ridingRiyu = false;
  private riyuCompanionRig: RiyuRig | null = null;
  private riyuCompanionPos = new THREE.Vector3(2, 1.8, 2);

  // Act 4: Yönetim Merkezi (Imperium HQ), Mega Mech, Empowered Ras Twist & Lloyd Ultimate
  private adminPhase: AdminPhase = 'wave1';
  private adminEnemies: BossEntity[] = [];
  private adminBoss: BossEntity | null = null;
  private adminCutsceneTimer = 0;
  private adminPilotRig: BossRig | null = null;
  private adminRedemptionRasRig: NinjaRig | null = null;
  private soraArinCaptured = false;
  private lloydUltimateUsed = false;
  private lloydUltimateActive = false;
  private rasUnlocked = false;

  // Act 5: Ruby's Elementler Turnuvası, Spectator Mode, Night Chaos & Ultimate Zilver Spirit Bomb
  private tournamentRoundIdx = 0;
  private tournamentPhase: TournamentPhase = 'player_match';
  private tournamentEnemies: BossEntity[] = [];
  private spectatorFighterA: BossEntity | null = null;
  private spectatorFighterB: BossEntity | null = null;
  private spectatorCinematicCam = false;
  private allOutAllies: { rig: NinjaRig; pos: THREE.Vector3; color: string; shootTimer: number }[] = [];
  private tournamentTimer = 0;
  private spiritBombCharge = 0;
  private rubyAnnouncement: string | null = null;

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
    cityMissionsCompleted: 0,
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

    this.cityWorld = buildCityWorld();
    this.cityWorld.group.visible = false;
    this.scene.add(this.cityWorld.group);

    this.templeWorld = buildTempleWorld();
    this.templeWorld.group.visible = false;
    this.scene.add(this.templeWorld.group);

    this.adminWorld = buildAdminWorld();
    this.adminWorld.group.visible = false;
    this.scene.add(this.adminWorld.group);

    this.tournamentWorld = buildTournamentWorld();
    this.tournamentWorld.group.visible = false;
    this.scene.add(this.tournamentWorld.group);

    this.riyuCompanionRig = createRiyuRig();
    this.riyuCompanionRig.root.visible = false;
    this.scene.add(this.riyuCompanionRig.root);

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
    if (ch.isLloyd && this.lloydUltimateActive) {
      return Math.round((ch.stats.attack + (this.upgrades.weaponLevel - 1) * 8) * 3.1);
    }
    const lloydMult = ch.isLloyd ? LLOYD_FORMS[this.lloydForm].attackMultiplier : 1;
    const formMult = this.dragonFormActive ? 1.25 : this.spiritFormActive ? 1.2 : 1;
    return Math.round((ch.stats.attack + (this.upgrades.weaponLevel - 1) * 8) * lloydMult * formMult);
  }

  private computeElementDamage(): number {
    const ch = this.getActiveCharacter();
    if (ch.isLloyd && this.lloydUltimateActive) {
      return Math.round((ch.stats.element + (this.upgrades.elementLevel - 1) * 9) * 3.1);
    }
    const lloydMult = ch.isLloyd ? LLOYD_FORMS[this.lloydForm].elementMultiplier : 1;
    const formMult = this.dragonFormActive ? 1.45 : this.spiritFormActive ? 1.3 : 1;
    return Math.round((ch.stats.element + (this.upgrades.elementLevel - 1) * 9) * lloydMult * formMult);
  }

  private computeMoveSpeed(): number {
    const ch = this.getActiveCharacter();
    if (ch.isLloyd && this.lloydUltimateActive) {
      return ch.stats.speed * 1.55 * (this.spinjitzuTimer > 0 ? 1.3 : 1);
    }
    const lloydMult = ch.isLloyd ? LLOYD_FORMS[this.lloydForm].speedMultiplier : 1;
    const formMult = this.dragonFormActive ? 1.32 : this.spiritFormActive ? 1.15 : 1;
    const dragonUltMult = this.risingDragonTimer > 0 ? 1.85 : this.ridingRiyu ? 1.65 : 1;
    return ch.stats.speed * lloydMult * formMult * dragonUltMult * (this.spinjitzuTimer > 0 ? 1.38 : 1);
  }

  private rebuildPlayerRig(): void {
    if (this.playerRig) {
      this.scene.remove(this.playerRig.root);
    }
    const ch = this.getActiveCharacter();
    if (!ch.hasDragonForm) this.dragonFormActive = false;
    if (!ch.hasSpiritForm) this.spiritFormActive = false;
    if (!ch.isLloyd) this.lloydUltimateActive = false;

    this.playerRig = createNinjaRig(ch, this.lloydForm, {
      dragonForm: this.dragonFormActive,
      spiritForm: this.spiritFormActive,
      ultimateMerged: this.lloydUltimateActive,
    });
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.playerRig.root.visible = this.risingDragonTimer <= 0;
    this.scene.add(this.playerRig.root);

    this.playerMaxHp = this.computeMaxHp();
    if (this.mode === 'lobby') {
      this.playerHp = this.playerMaxHp;
    } else {
      this.playerHp = Math.min(this.playerHp, this.playerMaxHp);
    }
  }

  private applyCityAtmosphere(): void {
    this.scene.background = new THREE.Color('#0c1528');
    this.scene.fog = new THREE.FogExp2('#0f1d36', 0.009);
    this.hemiLight.color.set('#bae6fd');
    this.hemiLight.groundColor.set('#1e1b4b');
    this.hemiLight.intensity = 1.05;
    this.dirLight.color.set('#fef9c3');
    this.dirLight.intensity = 1.65;
  }

  private applyTempleAtmosphere(): void {
    this.scene.background = new THREE.Color('#0d0518');
    this.scene.fog = new THREE.FogExp2('#1b092e', 0.014);
    this.hemiLight.color.set('#c084fc');
    this.hemiLight.groundColor.set('#4c0519');
    this.hemiLight.intensity = 1.0;
    this.dirLight.color.set('#e9d5ff');
    this.dirLight.intensity = 1.55;
  }

  private applyAdminAtmosphere(): void {
    this.scene.background = new THREE.Color('#1e293b');
    this.scene.fog = new THREE.FogExp2('#334155', 0.0085);
    this.hemiLight.color.set('#ffffff');
    this.hemiLight.groundColor.set('#b45309');
    this.hemiLight.intensity = 1.25;
    this.dirLight.color.set('#fef9c3');
    this.dirLight.intensity = 2.0;
  }

  private applyTournamentAtmosphere(isNight: boolean): void {
    this.tournamentWorld.setNightChaos(isNight);
    if (isNight) {
      this.scene.background = new THREE.Color('#090312');
      this.scene.fog = new THREE.FogExp2('#1f0624', 0.016);
      this.hemiLight.color.set('#e879f9');
      this.hemiLight.groundColor.set('#4c0519');
      this.hemiLight.intensity = 0.72;
      this.dirLight.color.set('#fda4af');
      this.dirLight.intensity = 0.95;
    } else {
      this.scene.background = new THREE.Color('#1d4ed8');
      this.scene.fog = new THREE.FogExp2('#38bdf8', 0.0065);
      this.hemiLight.color.set('#fef9c3');
      this.hemiLight.groundColor.set('#9a3412');
      this.hemiLight.intensity = 1.25;
      this.dirLight.color.set('#fffbeb');
      this.dirLight.intensity = 2.05;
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

    if (this.playerDragonRig) {
      this.scene.remove(this.playerDragonRig.root);
      this.playerDragonRig = null;
      this.risingDragonTimer = 0;
    }

    this.clearBossEntities();
    this.clearCityEnemies();
    this.clearTempleEnemies();
    this.clearAdminEntities();
    this.clearTournamentEntities();
    this.particles.clearTelegraphs();
  }

  private clearTournamentEntities(): void {
    for (const e of this.tournamentEnemies) {
      this.scene.remove(e.rig.root);
    }
    this.tournamentEnemies = [];
    if (this.spectatorFighterA) {
      this.scene.remove(this.spectatorFighterA.rig.root);
      this.spectatorFighterA = null;
    }
    if (this.spectatorFighterB) {
      this.scene.remove(this.spectatorFighterB.rig.root);
      this.spectatorFighterB = null;
    }
    for (const a of this.allOutAllies) {
      this.scene.remove(a.rig.root);
    }
    this.allOutAllies = [];
    this.tournamentWorld.spiritBombGroup.visible = false;
  }

  private clearAdminEntities(): void {
    for (const e of this.adminEnemies) {
      this.scene.remove(e.rig.root);
    }
    this.adminEnemies = [];
    if (this.adminBoss) {
      this.scene.remove(this.adminBoss.rig.root);
      this.adminBoss = null;
    }
    if (this.adminPilotRig) {
      this.scene.remove(this.adminPilotRig.root);
      this.adminPilotRig = null;
    }
    if (this.adminRedemptionRasRig) {
      this.scene.remove(this.adminRedemptionRasRig.root);
      this.adminRedemptionRasRig = null;
    }
  }

  private clearTempleEnemies(): void {
    for (const e of this.templeEnemies) {
      this.scene.remove(e.rig.root);
    }
    this.templeEnemies = [];
    if (this.templeMorro) {
      this.scene.remove(this.templeMorro.rig.root);
      this.templeMorro = null;
    }
  }

  private clearCityEnemies(): void {
    for (const e of this.cityEnemies) {
      this.scene.remove(e.rig.root);
    }
    this.cityEnemies = [];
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
    if (this.cityEndingGroup) {
      this.scene.remove(this.cityEndingGroup);
      this.cityEndingGroup = null;
      this.cityEndingLloyd = null;
      this.cityEndingAras = null;
      this.cityEndingVehicle = null;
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
    if (this.soraArinCaptured && (id === 'sora' || id === 'arin')) {
      this.addCallout('Sora ve Arin esir! Önce Güçlenmiş Lord Ras’ı yen!', '#c084fc', true);
      return;
    }
    if (id === 'ras' && !this.rasUnlocked) {
      this.addCallout('Ninja Lord Ras henüz açılmadı! 4. Bölümü tamamla!', '#facc15', true);
      return;
    }
    if (this.selectedCharacterId === id) return;
    this.selectedCharacterId = id;
    this.lloydForm = 'normal';
    this.dragonFormActive = false;
    this.spiritFormActive = false;
    this.lloydUltimateActive = false;
    if (id !== 'wyldfyre' && this.ridingRiyu) {
      this.ridingRiyu = false;
    }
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
    if (this.mode === 'city') {
      this.addCallout(`${CHARACTER_MAP[id].name} Seçildi!`, colors.aura);
    }
    this.pushHudState();
  }

  public toggleSpecialForm(): void {
    this.audio.unlock();
    const ch = this.getActiveCharacter();
    if (!ch.hasDragonForm && !ch.hasSpiritForm) return;
    if (this.risingDragonTimer > 0) return;

    if (ch.hasDragonForm) {
      if (!this.dragonFormActive) {
        if (this.mode !== 'lobby' && this.specialFormEnergy < 12) {
          this.addCallout('Ejderha Formu Enerjisi Yetersiz!', '#f87171');
          return;
        }
        this.dragonFormActive = true;
        this.rebuildPlayerRig();
        const colors = this.getActiveColors();
        this.particles.burst(
          new THREE.Vector3(this.playerPos.x, this.playerPos.y + 1.4, this.playerPos.z),
          colors.aura,
          colors.auraSecondary,
          36,
          10,
          1.3,
          5
        );
        this.particles.spawnShockwave(this.playerPos, colors.aura, 0.8, 6.8, 0.5);
        this.audio.playDragonRoar();
        if (this.mode !== 'lobby') {
          this.addCallout('EJDERHA FORMU AKTİF! (Uçmak için Boşluk)', colors.aura, true);
        }
      } else {
        this.dragonFormActive = false;
        this.rebuildPlayerRig();
        if (this.mode !== 'lobby') this.addCallout('Ejderha Formu Kapatıldı', '#cbd5e1');
      }
      this.pushHudState();
    } else if (ch.hasSpiritForm) {
      if (!this.spiritFormActive) {
        if (this.mode !== 'lobby' && this.specialFormEnergy < 12) {
          this.addCallout('Ruh Formu Enerjisi Yetersiz!', '#f87171');
          return;
        }
        this.spiritFormActive = true;
        this.rebuildPlayerRig();
        this.particles.burst(
          new THREE.Vector3(this.playerPos.x, this.playerPos.y + 1.4, this.playerPos.z),
          '#ffffff',
          '#fef08a',
          36,
          9,
          1.3,
          4.5
        );
        this.particles.spawnShockwave(this.playerPos, '#fef08a', 0.8, 6.5, 0.55);
        this.audio.playWuChime();
        if (this.mode !== 'lobby') {
          this.addCallout('USTA WU: RUH FORMU AKTİF (DOKUNULMAZ)!', '#fef08a', true);
        }
      } else {
        this.spiritFormActive = false;
        this.rebuildPlayerRig();
        if (this.mode !== 'lobby') this.addCallout('Ruh Formu Kapatıldı', '#cbd5e1');
      }
      this.pushHudState();
    }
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
    this.cityWorld.group.visible = false;
    this.templeWorld.group.visible = false;
    this.adminWorld.group.visible = false;
    this.tournamentWorld.group.visible = false;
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
    this.specialFormEnergy = 100;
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
    this.cityWorld.group.visible = false;
    this.templeWorld.group.visible = false;
    this.adminWorld.group.visible = false;
    this.tournamentWorld.group.visible = false;
    this.ridingRiyu = false;
    this.lloydUltimateActive = false;
    this.applyDojoAtmosphere(false);
    this.audio.setTrack('lobby');

    this.playerPos.set(0, 0, 0);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = 0;
    this.spinjitzuTimer = 0;
    this.dragonFormActive = false;
    this.spiritFormActive = false;
    this.rebuildPlayerRig();
    if (this.playerRig) this.playerRig.root.visible = true;
    this.pushHudState();
  }

  public enterNinjagoCity(): void {
    this.audio.unlock();
    this.clearCombatObjects();
    this.clearEndingStage();
    this.particles.clearAll();

    this.mode = 'city';
    this.dojoWorld.group.visible = false;
    this.arenaWorld.group.visible = false;
    this.cityWorld.group.visible = true;
    this.templeWorld.group.visible = false;
    this.adminWorld.group.visible = false;
    this.tournamentWorld.group.visible = false;
    this.applyCityAtmosphere();
    this.audio.setTrack('lobby');

    // Reset city mission props
    for (const tc of this.cityWorld.trappedCitizens) {
      tc.rescued = false;
      tc.cageMesh.visible = true;
    }
    for (const sc of this.cityWorld.scrolls) {
      sc.collected = false;
    }

    this.playerPos.set(0, 0, 14);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = Math.PI;
    this.playerMaxHp = this.computeMaxHp();
    this.playerHp = this.playerMaxHp;
    this.elementalEnergy = 100;
    this.dragonCharge = 100;
    this.lloydTransformEnergy = 100;
    this.specialFormEnergy = 100;
    this.spinjitzuTimer = 0;

    this.rebuildPlayerRig();
    if (this.playerRig) {
      this.playerRig.root.visible = true;
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = this.playerYaw;
    }

    this.startCityMission(0);
    this.addCallout('NİNJAGO ŞEHRİNE HOŞ GELDİN!', '#38bdf8', true);
    this.pushHudState();
  }

  private startCityMission(index: number): void {
    this.clearCityEnemies();
    this.cityMissionIndex = index;
    this.cityMissionProgress = 0;
    this.cityWorld.setMissionVisibility(index);

    if (index === 0) {
      // Mission 1: Stop 4 Oni Street Raiders in Neon Plaza
      const coords: [number, number][] = [
        [-10, -4],
        [10, -4],
        [-7, 6],
        [7, 6],
      ];
      coords.forEach(([x, z], i) => this.spawnCityEnemy(`Oni Akıncısı ${i + 1}`, new THREE.Vector3(x, 0, z), 160, 0.95));
      this.addCallout('GÖREV 1: Oni Sokak Baskınını Durdur!', '#facc15', true);
    } else if (index === 1) {
      // Mission 2: Rescue 3 trapped citizens
      this.addCallout('GÖREV 2: Mahsur Kalan 3 Vatandaşı Kurtar!', '#34d399', true);
    } else if (index === 2) {
      // Mission 3: Collect 4 stolen elemental scrolls
      this.addCallout('GÖREV 3: 4 Element Parşömenini Topla!', '#38bdf8', true);
    } else if (index === 3) {
      // Mission 4: Bridge & Rooftop Ambush (Commander + 3 Raiders)
      this.spawnCityEnemy('Oni Şehir Komutanı', new THREE.Vector3(0, 0, -21), 340, 1.32);
      this.spawnCityEnemy('Gölge Akıncısı 1', new THREE.Vector3(-8, 0, -17), 170, 0.98);
      this.spawnCityEnemy('Gölge Akıncısı 2', new THREE.Vector3(8, 0, -17), 170, 0.98);
      this.spawnCityEnemy('Gölge Akıncısı 3', new THREE.Vector3(0, 0, -13), 170, 0.98);
      this.addCallout('SON GÖREV: Köprü Pususu — Oni Komutanını Yen!', '#fb7185', true);
    }
    this.pushHudState();
  }

  private spawnCityEnemy(name: string, pos: THREE.Vector3, hp: number, scale: number): void {
    const rig = createBossRig('normal_oni', 0);
    rig.root.scale.setScalar(scale);
    rig.root.position.copy(pos);
    this.scene.add(rig.root);
    this.cityEnemies.push({
      name,
      rig,
      pos: pos.clone(),
      vel: new THREE.Vector3(),
      yaw: 0,
      hp,
      maxHp: hp,
      alive: true,
      attackTimer: 1.5 + Math.random() * 1.4,
      actionState: 'chase',
      actionTimer: 0,
      dashDir: new THREE.Vector3(),
      hitFlash: 0,
      variantIndex: 0,
      spinTicks: 0,
      attackAnimTimer: 0,
    });
  }

  public enterOniTemple(): void {
    this.audio.unlock();
    this.clearCombatObjects();
    this.clearEndingStage();
    this.particles.clearAll();

    this.mode = 'temple';
    this.dojoWorld.group.visible = false;
    this.arenaWorld.group.visible = false;
    this.cityWorld.group.visible = false;
    this.templeWorld.group.visible = true;
    this.adminWorld.group.visible = false;
    this.tournamentWorld.group.visible = false;
    this.templeWorld.resetBridges();
    this.templeWorld.riyuCageMesh.visible = !this.riyuRescued;
    this.templeWorld.cagedRiyu.root.visible = !this.riyuRescued;
    this.applyTempleAtmosphere();
    this.audio.setTrack('boss');

    this.templeCheckpointIdx = 0;
    this.templeTrapCooldown = 0;
    this.playerPos.copy(this.templeWorld.checkpoints[0]);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = Math.PI;
    this.playerGrounded = true;
    this.playerMaxHp = this.computeMaxHp();
    this.playerHp = this.playerMaxHp;
    this.elementalEnergy = 100;
    this.dragonCharge = 100;
    this.lloydTransformEnergy = 100;
    this.specialFormEnergy = 100;
    this.spinjitzuTimer = 0;

    this.spawnTempleGuardsAndMorro();
    this.rebuildPlayerRig();
    if (this.playerRig) {
      this.playerRig.root.visible = true;
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = this.playerYaw;
    }

    this.addCallout('BÖLÜM 3: KARANLIK ONİ TAPINAĞI! Riyu’yu Kurtar!', '#c084fc', true);
    this.pushHudState();
  }

  private spawnTempleGuardsAndMorro(): void {
    this.clearTempleEnemies();

    const addEliteOni = (name: string, pos: THREE.Vector3, hp: number) => {
      const rig = createBossRig('normal_oni', 0);
      rig.root.scale.setScalar(1.38);
      rig.root.position.copy(pos);
      this.scene.add(rig.root);
      this.templeEnemies.push({
        name,
        rig,
        pos: pos.clone(),
        vel: new THREE.Vector3(),
        yaw: 0,
        hp,
        maxHp: hp,
        alive: true,
        attackTimer: 1.8 + Math.random() * 1.2,
        actionState: 'chase',
        actionTimer: 0,
        dashDir: new THREE.Vector3(),
        hitFlash: 0,
        variantIndex: 0,
        spinTicks: 0,
        attackAnimTimer: 0,
      });
    };

    // Guarding Start Courtyard, Parkour Checkpoint 1, and Sanctum Entrance
    addEliteOni('Elit Oni Muhafızı 1', new THREE.Vector3(-4.5, 0, -2.5), 420);
    addEliteOni('Elit Oni Muhafızı 2', new THREE.Vector3(4.5, 0, -2.5), 420);
    addEliteOni('Elit Oni Şampiyonu 1', new THREE.Vector3(-4.5, 1.4, -39), 520);
    addEliteOni('Elit Oni Şampiyonu 2', new THREE.Vector3(4.5, 1.4, -39), 520);

    // Final Temple Boss: MORRO (Master of Wind) guarding Riyu's cage!
    const morroRig = createBossRig('morro', 0);
    const morroPos = new THREE.Vector3(0, 2.0, -79);
    morroRig.root.position.copy(morroPos);
    this.scene.add(morroRig.root);
    this.templeMorro = {
      name: 'Morro (Rüzgarın Ustası)',
      rig: morroRig,
      pos: morroPos,
      vel: new THREE.Vector3(),
      yaw: 0,
      hp: 1550,
      maxHp: 1550,
      alive: true,
      attackTimer: 2.0,
      actionState: 'chase',
      actionTimer: 0,
      dashDir: new THREE.Vector3(),
      hitFlash: 0,
      variantIndex: 0,
      spinTicks: 0,
      attackAnimTimer: 0,
    };
  }

  public toggleMountRiyu(): void {
    this.audio.unlock();
    if (!this.riyuRescued || this.selectedCharacterId !== 'wyldfyre') return;
    if (!this.isPlayableMode() && this.mode !== 'lobby') return;
    if (this.risingDragonTimer > 0) return;

    this.ridingRiyu = !this.ridingRiyu;
    if (this.ridingRiyu) {
      this.spinjitzuTimer = 0;
      this.playerGrounded = false;
      this.playerPos.y = Math.max(this.playerPos.y, 1.5);
      this.particles.burst(this.playerPos, '#38bdf8', '#fb923c', 30, 9, 1.2, 4);
      this.particles.spawnShockwave(this.playerPos, '#38bdf8', 0.8, 6.0, 0.5);
      this.audio.playDragonRoar();
      this.addCallout('WYLDFYRE & RIYU: GÖKYÜZÜ UÇUŞU!', '#38bdf8', true);
    } else {
      this.addCallout('Riyu’dan İnildi', '#fb923c');
    }
    this.pushHudState();
  }

  public enterAdminHQ(): void {
    this.audio.unlock();
    this.clearCombatObjects();
    this.clearEndingStage();
    this.particles.clearAll();

    this.mode = 'admin';
    this.dojoWorld.group.visible = false;
    this.arenaWorld.group.visible = false;
    this.cityWorld.group.visible = false;
    this.templeWorld.group.visible = false;
    this.adminWorld.group.visible = true;
    this.tournamentWorld.group.visible = false;
    this.adminWorld.setCaptivesVisible(false, false);
    this.applyAdminAtmosphere();
    this.audio.setTrack('boss');

    this.soraArinCaptured = false;
    this.lloydUltimateUsed = false;
    this.lloydUltimateActive = false;

    this.playerPos.set(0, 0, 18);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = Math.PI;
    this.playerGrounded = true;
    this.playerMaxHp = this.computeMaxHp();
    this.playerHp = this.playerMaxHp;
    this.elementalEnergy = 100;
    this.dragonCharge = 100;
    this.lloydTransformEnergy = 100;
    this.specialFormEnergy = 100;
    this.spinjitzuTimer = 0;

    this.rebuildPlayerRig();
    if (this.playerRig) {
      this.playerRig.root.visible = true;
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.rotation.y = this.playerYaw;
    }

    this.spawnAdminWave(1);
    this.addCallout('BÖLÜM 4: YÖNETİM MERKEZİ OPERASYONU!', '#facc15', true);
    this.pushHudState();
  }

  public activateLloydUltimate(): void {
    this.audio.unlock();
    if (this.mode !== 'admin' || this.adminPhase !== 'ras_boss') return;
    if (this.selectedCharacterId !== 'lloyd') {
      this.addCallout('Bu nihai form sadece Lloyd için kullanılabilir!', '#facc15');
      return;
    }
    if (this.lloydUltimateUsed || this.lloydUltimateActive) return;

    this.lloydUltimateUsed = true;
    this.lloydUltimateActive = true;
    this.dragonFormActive = true;
    this.lloydForm = 'golden_oni';
    this.playerHp = this.playerMaxHp;
    this.elementalEnergy = 100;
    this.dragonCharge = 100;
    this.invulnTimer = 2.0;

    this.rebuildPlayerRig();
    this.particles.spawnShockwave(this.playerPos, '#facc15', 1.0, 18.0, 0.85);
    this.particles.spawnShockwave(this.playerPos, '#c026d3', 0.8, 13.5, 0.7);
    this.particles.burst(
      new THREE.Vector3(this.playerPos.x, this.playerPos.y + 1.8, this.playerPos.z),
      '#facc15',
      '#c026d3',
      65,
      15,
      1.6,
      7.5,
      1.1
    );
    this.cameraShake = 0.7;
    this.audio.playDragonRoar();
    this.audio.playWuChime();
    this.addCallout('LLOYD: TÜM FORMLARIN NİHAİ BİRLEŞİMİ!', '#fef08a', true);
    this.pushHudState();
  }

  private spawnAdminWave(waveNum: 1 | 2): void {
    this.clearAdminEntities();
    this.adminPhase = waveNum === 1 ? 'wave1' : 'wave2';

    const count = waveNum === 1 ? 4 : 5;
    for (let i = 0; i < count; i++) {
      const ang = ((i - (count - 1) / 2) * 0.45);
      const pos = new THREE.Vector3(Math.sin(ang) * 14, 0, -8 - (i % 2) * 5);
      const hasBlaster = i % 2 === 1;
      const rig = createAdminStaffRig(hasBlaster);
      rig.root.position.copy(pos);
      this.scene.add(rig.root);

      const hp = waveNum === 1 ? 185 : 245;
      this.adminEnemies.push({
        name: hasBlaster ? 'Yönetim Lazer Muhafızı' : 'Yönetim Kalkan Görevlisi',
        rig,
        pos,
        vel: new THREE.Vector3(),
        yaw: 0,
        hp,
        maxHp: hp,
        alive: true,
        attackTimer: 1.4 + i * 0.35,
        actionState: 'chase',
        actionTimer: 0,
        dashDir: new THREE.Vector3(),
        hitFlash: 0,
        variantIndex: hasBlaster ? 1 : 0,
        spinTicks: 0,
        attackAnimTimer: 0,
      });
    }
    this.addCallout(
      waveNum === 1
        ? 'DALGA 1: Yönetim Muhafızlarını Durdur!'
        : 'DALGA 2: Kıdemli Yönetim Çalışanları Saldırıyor!',
      '#38bdf8',
      true
    );
    this.pushHudState();
  }

  private startMechCutscene(): void {
    this.clearAdminEntities();
    this.adminPhase = 'mech_cutscene';
    this.adminCutsceneTimer = 0;
    this.audio.playBossIntro();

    // Towering Mega Mech Boss positioned on command pad
    const mechRig = createMegaMechRig();
    const mechPos = new THREE.Vector3(0, 0, -10);
    mechRig.root.position.copy(mechPos);
    this.scene.add(mechRig.root);

    this.adminBoss = {
      name: 'İmparatorluk Savaş Robotu (Mega Mech)',
      rig: mechRig,
      pos: mechPos,
      vel: new THREE.Vector3(),
      yaw: 0,
      hp: 1650,
      maxHp: 1650,
      alive: true,
      attackTimer: 2.0,
      actionState: 'chase',
      actionTimer: 0,
      dashDir: new THREE.Vector3(),
      hitFlash: 0,
      variantIndex: 0,
      spinTicks: 0,
      attackAnimTimer: 0,
    };

    // Surviving Management Staff pilot leaping into cockpit!
    this.adminPilotRig = createAdminStaffRig(false);
    this.adminPilotRig.root.position.set(6, 0, -4);
    this.scene.add(this.adminPilotRig.root);
    this.pushHudState();
  }

  private startRasCaptureCutscene(): void {
    this.clearAdminEntities();
    this.adminPhase = 'ras_cutscene';
    this.adminCutsceneTimer = 0;
    this.soraArinCaptured = true;
    this.adminWorld.setCaptivesVisible(true, false);
    this.audio.playBossIntro();

    // If player was playing Sora or Arin, switch them automatically to Lloyd for the decisive battle!
    if (this.selectedCharacterId === 'sora' || this.selectedCharacterId === 'arin') {
      this.selectedCharacterId = 'lloyd';
      this.lloydForm = 'normal';
      this.rebuildPlayerRig();
    }

    // Newly Empowered Glowing Lord Ras!
    const rasRig = createBossRig('lord_ras', 1);
    const rasPos = new THREE.Vector3(0, 0, -14);
    rasRig.root.position.copy(rasPos);
    this.scene.add(rasRig.root);

    this.adminBoss = {
      name: 'Güçlenmiş Lord Ras',
      rig: rasRig,
      pos: rasPos,
      vel: new THREE.Vector3(),
      yaw: 0,
      hp: 2200,
      maxHp: 2200,
      alive: true,
      attackTimer: 1.9,
      actionState: 'chase',
      actionTimer: 0,
      dashDir: new THREE.Vector3(),
      hitFlash: 0,
      variantIndex: 1,
      spinTicks: 0,
      attackAnimTimer: 0,
    };

    this.particles.spawnShockwave(new THREE.Vector3(-6.5, 1.4, -21.5), '#a855f7', 0.8, 6.5, 0.7);
    this.particles.spawnShockwave(new THREE.Vector3(6.5, 1.4, -21.5), '#a855f7', 0.8, 6.5, 0.7);
    this.pushHudState();
  }

  private startRasRedemptionCutscene(): void {
    this.clearAdminEntities();
    this.particles.clearTelegraphs();
    this.adminPhase = 'redemption_cutscene';
    this.adminCutsceneTimer = 0;

    // Free Sora & Arin!
    this.soraArinCaptured = false;
    this.adminWorld.setCaptivesVisible(false, true);
    this.particles.burst(new THREE.Vector3(-6.5, 2.5, -21.5), '#38bdf8', '#facc15', 36, 10, 1.2, 5);
    this.particles.burst(new THREE.Vector3(6.5, 2.5, -21.5), '#fb923c', '#facc15', 36, 10, 1.2, 5);

    // Conclude Lloyd's one-time ultimate form heroically
    if (this.lloydUltimateActive) {
      this.lloydUltimateActive = false;
      this.dragonFormActive = false;
      this.lloydForm = 'normal';
      this.rebuildPlayerRig();
    }

    // Unlock 13th Playable Ninja: Ninja Lord Ras!
    this.rasUnlocked = true;
    this.adminRedemptionRasRig = createNinjaRig(CHARACTER_MAP.ras);
    this.adminRedemptionRasRig.root.position.set(0, 0, -8);
    this.adminRedemptionRasRig.root.rotation.y = 0;
    this.scene.add(this.adminRedemptionRasRig.root);

    this.audio.setTrack('victory');
    this.audio.playWuChime();
    this.pushHudState();
  }

  public enterTournament(): void {
    this.audio.unlock();
    this.clearCombatObjects();
    this.clearEndingStage();
    this.particles.clearAll();

    this.mode = 'tournament';
    this.dojoWorld.group.visible = false;
    this.arenaWorld.group.visible = false;
    this.cityWorld.group.visible = false;
    this.templeWorld.group.visible = false;
    this.adminWorld.group.visible = false;
    this.tournamentWorld.group.visible = true;

    this.tournamentRoundIdx = 0;
    this.spectatorCinematicCam = false;
    this.spiritBombCharge = 0;
    this.playerMaxHp = this.computeMaxHp();
    this.playerHp = this.playerMaxHp;
    this.elementalEnergy = 100;
    this.dragonCharge = 100;
    this.lloydTransformEnergy = 100;
    this.specialFormEnergy = 100;

    this.rebuildPlayerRig();
    this.startTournamentRound(0);
    this.pushHudState();
  }

  public toggleSpectatorCamera(): void {
    this.spectatorCinematicCam = !this.spectatorCinematicCam;
    this.pushHudState();
  }

  public skipSpectatorMatch(): void {
    if (this.mode !== 'tournament' || this.tournamentPhase !== 'spectator_match') return;
    this.audio.playUpgrade();
    this.addCallout('Sıradaki Tura Geçildi!', '#facc15');
    this.advanceTournamentRound();
  }

  public triggerSpiritBombFinale(): void {
    this.audio.unlock();
    if (this.mode !== 'tournament' || this.tournamentPhase !== 'all_out_assault') return;
    const zilver = this.tournamentEnemies[0];
    const ready = this.spiritBombCharge >= 100 || (zilver && zilver.hp <= zilver.maxHp * 0.35);
    if (!ready) {
      this.addCallout(`Birleşik Enerji %${Math.floor(this.spiritBombCharge)} — Saldırarak Doldur!`, '#facc15');
      return;
    }

    this.tournamentPhase = 'spirit_bomb_finale';
    this.tournamentTimer = 0;
    this.tournamentWorld.spiritBombGroup.visible = true;
    this.tournamentWorld.spiritBombGroup.position.set(0, 13, 6);
    this.tournamentWorld.spiritBombGroup.scale.setScalar(0.2);
    this.rubyAnnouncement = 'TÜM ELEMENT USTALARI GÜÇLERİNİ BİRLEŞTİRİYOR — DEVASA BİRLEŞİK ENERJİ TOPU!';
    this.audio.playDragonRoar();
    this.audio.playWuChime();
    this.addCallout('BİRLEŞİK ELEMENT ENERJİ TOPU!', '#fef08a', true);
    this.pushHudState();
  }

  private startTournamentRound(idx: number): void {
    this.clearTournamentEntities();
    this.particles.clearTelegraphs();
    this.tournamentRoundIdx = idx;
    this.tournamentTimer = 0;
    this.playerHp = this.playerMaxHp;
    this.elementalEnergy = 100;
    this.spinjitzuTimer = 0;

    if (idx >= TOURNAMENT_ROUNDS.length) {
      this.startUltimateZilverInvasion();
      return;
    }

    const round = TOURNAMENT_ROUNDS[idx];
    this.tournamentPhase = round.type;
    this.rubyAnnouncement = round.rubyLine;

    if (round.type === 'player_match' && round.opponent) {
      this.applyTournamentAtmosphere(false);
      this.audio.setTrack('boss');
      this.playerPos.set(0, 0, 12);
      this.playerYaw = Math.PI;
      if (this.playerRig) {
        this.playerRig.root.visible = true;
        this.playerRig.root.position.copy(this.playerPos);
      }

      const opp = round.opponent;
      const rig = createElementalMasterRig(opp.primaryColor, opp.secondaryColor, opp.accentColor, 1.24);
      const pos = new THREE.Vector3(0, 0, -11);
      rig.root.position.copy(pos);
      this.scene.add(rig.root);

      this.tournamentEnemies.push({
        name: `${opp.name} (${opp.element})`,
        rig,
        pos,
        vel: new THREE.Vector3(),
        yaw: 0,
        hp: opp.hp,
        maxHp: opp.hp,
        alive: true,
        attackTimer: 1.8,
        actionState: 'chase',
        actionTimer: 0,
        dashDir: new THREE.Vector3(),
        hitFlash: 0,
        variantIndex: idx,
        spinTicks: 0,
        attackAnimTimer: 0,
      });
      this.addCallout(round.title, '#facc15', true);
    } else if (round.type === 'spectator_match' && round.fighterA && round.fighterB) {
      this.applyTournamentAtmosphere(false);
      this.audio.setTrack('lobby');
      // Place Player up in the Spectator Stands!
      this.playerPos.copy(this.tournamentWorld.spectatorStandPos);
      this.playerYaw = Math.PI;
      if (this.playerRig) {
        this.playerRig.root.visible = true;
        this.playerRig.root.position.copy(this.playerPos);
        this.playerRig.root.rotation.y = Math.PI;
      }

      const fA = round.fighterA;
      const fB = round.fighterB;
      const rigA = createElementalMasterRig(fA.primaryColor, fA.secondaryColor, fA.accentColor, 1.22);
      const rigB = createElementalMasterRig(fB.primaryColor, fB.secondaryColor, fB.accentColor, 1.22);
      rigA.root.position.set(-9, 0, 0);
      rigB.root.position.set(9, 0, 0);
      this.scene.add(rigA.root, rigB.root);

      this.spectatorFighterA = {
        name: fA.name,
        rig: rigA,
        pos: new THREE.Vector3(-9, 0, 0),
        vel: new THREE.Vector3(),
        yaw: Math.PI / 2,
        hp: fA.hp,
        maxHp: fA.hp,
        alive: true,
        attackTimer: 1.0,
        actionState: 'chase',
        actionTimer: 0,
        dashDir: new THREE.Vector3(),
        hitFlash: 0,
        variantIndex: 0,
        spinTicks: 0,
        attackAnimTimer: 0,
      };
      this.spectatorFighterB = {
        name: fB.name,
        rig: rigB,
        pos: new THREE.Vector3(9, 0, 0),
        vel: new THREE.Vector3(),
        yaw: -Math.PI / 2,
        hp: fB.hp,
        maxHp: fB.hp,
        alive: true,
        attackTimer: 1.3,
        actionState: 'chase',
        actionTimer: 0,
        dashDir: new THREE.Vector3(),
        hitFlash: 0,
        variantIndex: 1,
        spinTicks: 0,
        attackAnimTimer: 0,
      };
      this.addCallout(`MAÇI İZLE: ${fA.name} vs ${fB.name}`, '#38bdf8', true);
    } else if (round.type === 'night_chaos') {
      // NIGHTTIME CHAOS MODE!
      this.applyTournamentAtmosphere(true);
      this.audio.setTrack('boss');
      this.audio.playBossIntro();
      this.playerPos.set(0, 0, 10);
      this.playerYaw = Math.PI;
      if (this.playerRig) {
        this.playerRig.root.visible = true;
        this.playerRig.root.position.copy(this.playerPos);
      }

      const count = round.nightEnemyCount ?? 4;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2;
        const pos = new THREE.Vector3(Math.cos(ang) * 14, 0, Math.sin(ang) * 14 - 4);
        const rig = createElementalMasterRig('#180514', '#9333ea', '#e11d48', 1.15);
        rig.root.position.copy(pos);
        this.scene.add(rig.root);
        this.tournamentEnemies.push({
          name: `Gece Gölge Suikastçısı ${i + 1}`,
          rig,
          pos,
          vel: new THREE.Vector3(),
          yaw: 0,
          hp: 250,
          maxHp: 250,
          alive: true,
          attackTimer: 1.4 + i * 0.4,
          actionState: 'chase',
          actionTimer: 0,
          dashDir: new THREE.Vector3(),
          hitFlash: 0,
          variantIndex: i,
          spinTicks: 0,
          attackAnimTimer: 0,
        });
      }
      this.addCallout('GECE KAOSU BAŞLADI! Şafağa Kadar Hayatta Kal!', '#f43f5e', true);
    }
    this.pushHudState();
  }

  private advanceTournamentRound(): void {
    this.startTournamentRound(this.tournamentRoundIdx + 1);
  }

  private startUltimateZilverInvasion(): void {
    this.clearTournamentEntities();
    this.applyTournamentAtmosphere(true);
    this.tournamentPhase = 'zilver_invasion';
    this.tournamentTimer = 0;
    this.spiritBombCharge = 0;
    this.rubyAnnouncement = 'NİHAİ YIKIM FORMU ZİLVER STADYUMU BASTI! TÜM ELEMENT USTALARI ARENAYA!';
    this.audio.setTrack('boss');
    this.audio.playBossIntro();
    this.audio.playDragonRoar();

    const zRig = createUltimateZilverRig();
    const zPos = new THREE.Vector3(0, 0, -10);
    zRig.root.position.copy(zPos);
    this.scene.add(zRig.root);

    this.tournamentEnemies.push({
      name: 'Nihai Zilver (Nihai Yıkım Formu)',
      rig: zRig,
      pos: zPos,
      vel: new THREE.Vector3(),
      yaw: 0,
      hp: 3000,
      maxHp: 3000,
      alive: true,
      attackTimer: 1.8,
      actionState: 'chase',
      actionTimer: 0,
      dashDir: new THREE.Vector3(),
      hitFlash: 0,
      variantIndex: 99,
      spinTicks: 0,
      attackAnimTimer: 0,
    });

    // ALL Ninjas & Elemental Masters enter the arena together to assault Ultimate Zilver simultaneously!
    const allies = CHARACTERS.filter((c) => c.id !== this.selectedCharacterId);
    allies.forEach((ch, idx) => {
      const ang = ((idx / allies.length) * Math.PI * 1.45) - Math.PI * 0.725;
      const r = 15.5 + (idx % 2) * 3.0;
      const pos = new THREE.Vector3(Math.sin(ang) * r, 0, Math.cos(ang) * r + 3.5);
      const rig = createNinjaRig(ch);
      rig.root.position.copy(pos);
      rig.root.rotation.y = Math.atan2(-pos.x, -10 - pos.z);
      this.scene.add(rig.root);
      this.allOutAllies.push({
        rig,
        pos,
        color: ch.colors.aura,
        shootTimer: 0.5 + (idx % 5) * 0.35,
      });
    });

    this.playerPos.set(0, 0, 14);
    this.playerYaw = Math.PI;
    if (this.playerRig) {
      this.playerRig.root.visible = true;
      this.playerRig.root.position.copy(this.playerPos);
    }

    this.particles.spawnShockwave(zPos, '#e11d48', 1.5, 22, 1.0);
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
    this.cityWorld.group.visible = false;
    this.templeWorld.group.visible = false;
    this.adminWorld.group.visible = false;
    this.tournamentWorld.group.visible = false;
    this.ridingRiyu = false;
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
    this.specialFormEnergy = 100;
    this.spinjitzuTimer = 0;
    this.invulnTimer = 0.6;
    this.zilverSummonTimer = 7.5;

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
      cityMissionsCompleted: 0,
    };
    this.currentBossIndex = 0;
    this.lloydForm = 'normal';
    this.dragonFormActive = false;
    this.spiritFormActive = false;
    this.riyuRescued = false;
    this.ridingRiyu = false;
    if (this.riyuCompanionRig) this.riyuCompanionRig.root.visible = false;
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

  private isPlayableMode(): boolean {
    if (this.mode === 'admin') {
      return (
        this.adminPhase === 'wave1' ||
        this.adminPhase === 'wave2' ||
        this.adminPhase === 'mech_boss' ||
        this.adminPhase === 'ras_boss'
      );
    }
    if (this.mode === 'tournament') {
      return (
        this.tournamentPhase === 'player_match' ||
        this.tournamentPhase === 'night_chaos' ||
        this.tournamentPhase === 'all_out_assault'
      );
    }
    return this.mode === 'dojo' || this.mode === 'boss' || this.mode === 'city' || this.mode === 'temple';
  }

  public triggerJumpOrDash(): void {
    this.audio.unlock();
    if (!this.isPlayableMode()) return;

    // Riding Riyu allows free high-speed flight!
    if (this.ridingRiyu) {
      this.playerVel.y = 9.5;
      this.playerGrounded = false;
      this.particles.burst(this.playerPos, '#38bdf8', '#facc15', 10, 5, 0.8, -1, 0.35);
      return;
    }

    // While physically transformed into Rising Dragon, Space triggers a blazing Dragon Dash Surge!
    if (this.risingDragonTimer > 0) {
      if (this.cooldowns.dash <= 0) {
        this.performDashBurst();
        this.particles.spawnShockwave(this.playerPos, this.risingDragonPrimary, 1.0, 6.5, 0.4);
      }
      return;
    }

    // Dragon Form grants hover/flight upward boost even in mid-air!
    if (this.dragonFormActive && !this.playerGrounded) {
      this.playerVel.y = Math.max(this.playerVel.y, 9.2);
      const colors = this.getActiveColors();
      this.particles.burst(this.playerPos, colors.aura, colors.auraSecondary, 10, 5, 0.75, -1, 0.35);
      return;
    }

    if (this.playerGrounded) {
      this.playerVel.y = this.dragonFormActive ? 14.5 : 12.6;
      this.playerGrounded = false;
      const colors = this.getActiveColors();
      this.particles.burst(this.playerPos, colors.aura, '#ffffff', 10, 4.5, 0.75, 1.5, 0.35);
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
    if (!this.isPlayableMode()) return;
    if (this.cooldowns.melee > 0) return;

    // While in Rising Dragon 3D Dragon form, attack unleashes a massive Dragon Dive-Dash Burst!
    if (this.risingDragonTimer > 0) {
      this.faceNearestTarget(24);
      this.cooldowns.melee = 0.35;
      this.dashTimer = 0.25;
      this.dashDir.set(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw)).normalize();
      const burstDmg = Math.round(this.computeElementDamage() * 2.4 + this.computeMeleeDamage());
      this.particles.spawnShockwave(this.playerPos, this.risingDragonPrimary, 1.0, 8.5, 0.45);
      this.particles.burst(this.playerPos, this.risingDragonPrimary, this.risingDragonSecondary, 24, 11, 1.2, 4);
      this.audio.playDragonRoar();
      this.cameraShake = 0.35;
      if (this.mode === 'boss') this.hitBossesInArea(this.playerPos, 7.5, burstDmg, true);
      else if (this.mode === 'city') this.hitCityEnemiesInArea(this.playerPos, 7.5, burstDmg, true);
      else if (this.mode === 'temple') this.hitTempleEnemiesInArea(this.playerPos, 7.5, burstDmg, true);
      else if (this.mode === 'admin') this.hitAdminEnemiesInArea(this.playerPos, 7.5, burstDmg, true);
      else if (this.mode === 'tournament') this.hitTournamentEnemiesInArea(this.playerPos, 7.5, burstDmg, true);
      else if (this.mode === 'dojo') this.hitDojoTargetsInArea(this.playerPos, 7.5, burstDmg, true);
      return;
    }

    // If Wyldfyre is riding Riyu, melee also unleashes a Riyu Blue Elemental Blast + Wyldfyre Heat Slash!
    if (this.ridingRiyu) {
      this.fireRiyuComboBlast();
    }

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
    const hitCenter = new THREE.Vector3(this.playerPos.x + fwdX * 1.5, this.playerPos.y + 1, this.playerPos.z + fwdZ * 1.5);

    if (this.mode === 'dojo') {
      this.hitDojoTargetsInArea(hitCenter, reach, dmg, false);
    } else if (this.mode === 'boss') {
      this.hitBossesInArea(hitCenter, reach, dmg, this.meleeStep === 2);
    } else if (this.mode === 'city') {
      this.hitCityEnemiesInArea(hitCenter, reach, dmg, this.meleeStep === 2);
    } else if (this.mode === 'temple') {
      this.hitTempleEnemiesInArea(hitCenter, reach, dmg, this.meleeStep === 2);
    } else if (this.mode === 'admin') {
      this.hitAdminEnemiesInArea(hitCenter, reach, dmg, this.meleeStep === 2 || this.lloydUltimateActive);
    } else if (this.mode === 'tournament') {
      this.hitTournamentEnemiesInArea(hitCenter, reach, dmg, this.meleeStep === 2);
    }
    // Lloyd's Cosmic-Golden Ultimate Slash Wave!
    if (this.lloydUltimateActive) {
      this.particles.spawnSlashArc(this.playerPos, this.playerYaw, '#c026d3', 1.9, -tilt);
    }
  }

  private fireRiyuComboBlast(): void {
    this.faceNearestTarget(28);
    const dir = new THREE.Vector3(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw)).normalize();
    const spawnPos = new THREE.Vector3(
      this.playerPos.x + dir.x * 1.6,
      this.playerPos.y + 1.4,
      this.playerPos.z + dir.z * 1.6
    );
    const mat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: new THREE.Color('#0ea5e9'),
      emissiveIntensity: 2.2,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(this.projGeo, mat);
    mesh.position.copy(spawnPos);
    mesh.scale.setScalar(1.25);
    this.scene.add(mesh);

    this.projectiles.push({
      mesh,
      pos: spawnPos,
      vel: dir.multiplyScalar(28),
      radius: 1.0,
      damage: Math.round(this.computeElementDamage() * 1.45),
      fromPlayer: true,
      color: '#38bdf8',
      secondaryColor: '#facc15',
      life: 2.2,
      deflected: false,
    });
    this.audio.playElementBall();
  }

  public triggerElementBall(): void {
    this.audio.unlock();
    if (!this.isPlayableMode()) return;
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
    if (!this.isPlayableMode()) return;
    if (this.risingDragonTimer > 0) return;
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
    if (!this.isPlayableMode()) return;
    if (this.dragonCharge < 100 || this.risingDragonTimer > 0) {
      if (this.dragonCharge < 100) {
        this.addCallout(`Ejderha Enerjisi %${Math.floor(this.dragonCharge)} — Saldırarak Doldur!`, '#facc15');
      }
      return;
    }

    // UPGRADED RISING DRAGON TECHNIQUE: Ninja physically transforms into a full 3D Elemental Dragon!
    this.faceNearestTarget(32);
    this.dragonCharge = 0;
    this.cooldowns.dragon = 2.0;
    this.spinjitzuTimer = 0;
    this.risingDragonTimer = 4.6;
    this.risingDragonTickTimer = 0.05;
    this.invulnTimer = Math.max(this.invulnTimer, 4.8);
    this.stats.dragonsSummoned += 1;

    const ch = this.getActiveCharacter();
    const colors = this.getActiveColors();
    this.risingDragonPrimary = colors.dragonPrimary;
    this.risingDragonSecondary = colors.dragonSecondary;

    if (this.playerDragonRig) {
      this.scene.remove(this.playerDragonRig.root);
    }
    this.playerDragonRig = createDragonRig(colors.dragonPrimary, colors.dragonSecondary);
    this.playerDragonRig.root.scale.setScalar(1.22);
    this.playerDragonRig.root.position.set(this.playerPos.x, 2.5, this.playerPos.z);
    this.playerDragonRig.root.rotation.y = this.playerYaw;
    this.scene.add(this.playerDragonRig.root);

    if (this.playerRig) {
      this.playerRig.root.visible = false;
    }

    // Initial transformation shockwave & roar
    this.particles.spawnShockwave(this.playerPos, colors.dragonPrimary, 1.0, 11.5, 0.65);
    this.particles.burst(
      new THREE.Vector3(this.playerPos.x, this.playerPos.y + 2.2, this.playerPos.z),
      colors.dragonPrimary,
      colors.dragonSecondary,
      46,
      14,
      1.5,
      6.5
    );
    this.audio.playDragonRoar();
    this.cameraShake = 0.55;
    this.addCallout(`YÜKSELEN EJDERHA DÖNÜŞÜMÜ: ${ch.dragonName.toUpperCase()}!`, colors.dragonSecondary, true);
    this.pushHudState();
  }

  private endRisingDragonTransform(): void {
    if (this.playerDragonRig) {
      this.scene.remove(this.playerDragonRig.root);
      this.playerDragonRig = null;
    }
    this.risingDragonTimer = 0;
    if (this.playerRig) {
      this.playerRig.root.visible = true;
    }
    this.particles.spawnShockwave(this.playerPos, this.risingDragonPrimary, 0.8, 9.5, 0.55);
    this.particles.burst(
      new THREE.Vector3(this.playerPos.x, this.playerPos.y + 1.8, this.playerPos.z),
      this.risingDragonPrimary,
      this.risingDragonSecondary,
      32,
      10,
      1.2,
      5
    );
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
    } else if (this.mode === 'city') {
      for (const e of this.cityEnemies) {
        if (!e.alive) continue;
        const d = e.pos.distanceTo(this.playerPos);
        if (d < bestDist) {
          bestDist = d;
          bestPos = e.pos;
        }
      }
    } else if (this.mode === 'temple') {
      for (const e of this.templeEnemies) {
        if (!e.alive) continue;
        const d = e.pos.distanceTo(this.playerPos);
        if (d < bestDist) {
          bestDist = d;
          bestPos = e.pos;
        }
      }
      if (this.templeMorro && this.templeMorro.alive) {
        const d = this.templeMorro.pos.distanceTo(this.playerPos);
        if (d < bestDist) {
          bestDist = d;
          bestPos = this.templeMorro.pos;
        }
      }
    } else if (this.mode === 'admin') {
      for (const e of this.adminEnemies) {
        if (!e.alive) continue;
        const d = e.pos.distanceTo(this.playerPos);
        if (d < bestDist) {
          bestDist = d;
          bestPos = e.pos;
        }
      }
      if (this.adminBoss && this.adminBoss.alive) {
        const d = this.adminBoss.pos.distanceTo(this.playerPos);
        if (d < bestDist) {
          bestDist = d;
          bestPos = this.adminBoss.pos;
        }
      }
    } else if (this.mode === 'tournament') {
      for (const e of this.tournamentEnemies) {
        if (!e.alive) continue;
        const d = e.pos.distanceTo(this.playerPos);
        if (d < bestDist) {
          bestDist = d;
          bestPos = e.pos;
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
    if (this.getActiveCharacter().hasDragonForm || this.getActiveCharacter().hasSpiritForm) {
      this.specialFormEnergy = Math.min(100, this.specialFormEnergy + 4.0);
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

      if (boss.isMinion) {
        this.upgrades.chiPoints += 15;
        this.dragonCharge = Math.min(100, this.dragonCharge + 15);
        this.addCallout(`${boss.name} Yok Edildi! +15 Chi`, '#facc15');
        return;
      }

      // Check if all main bosses in this stage are defeated (dissolve remaining minions!)
      const anyMainAlive = this.bossEntities.some((b) => b.alive && !b.isMinion);
      if (!anyMainAlive) {
        for (const m of this.bossEntities) {
          if (m.alive && m.isMinion) {
            m.alive = false;
            this.scene.remove(m.rig.root);
            this.particles.burst(m.pos, '#facc15', '#ffffff', 16, 8, 1.0, 4);
          }
        }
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
    if (
      this.mode !== 'boss' &&
      this.mode !== 'city' &&
      this.mode !== 'temple' &&
      this.mode !== 'admin' &&
      this.mode !== 'tournament'
    )
      return;

    // USTA WU SPIRIT FORM: 100% immune to all enemy damage!
    if (this.spiritFormActive) {
      if (this.invulnTimer <= 0) {
        this.invulnTimer = 0.45;
        this.particles.burst(
          new THREE.Vector3(this.playerPos.x, this.playerPos.y + 1.3, this.playerPos.z),
          '#ffffff',
          '#fef08a',
          12,
          6,
          0.9,
          2.5
        );
        this.audio.playDeflect();
        this.addCallout('RUH FORMU: HASARSIZ!', '#fef08a');
      }
      return;
    }

    if (this.invulnTimer > 0 || this.risingDragonTimer > 0) return;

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
      if (this.mode === 'city') {
        // In Ninjago City, ninja recovers at Central Plaza cleanly
        this.playerHp = this.playerMaxHp;
        this.playerPos.set(0, 0, 12);
        this.invulnTimer = 1.5;
        this.addCallout('Şehir Meydanında Yeniden Toparlandın!', '#38bdf8', true);
        this.pushHudState();
      } else if (this.mode === 'temple') {
        // Respawn at latest Temple checkpoint
        this.playerHp = this.playerMaxHp;
        this.playerPos.copy(this.templeWorld.checkpoints[this.templeCheckpointIdx]);
        this.playerVel.set(0, 0, 0);
        this.invulnTimer = 1.5;
        this.addCallout('Tapınak Kontrol Noktasında Toparlandın!', '#c084fc', true);
        this.pushHudState();
      } else if (this.mode === 'admin') {
        // Quick recovery in Imperium HQ Command Arena
        this.playerHp = this.playerMaxHp;
        this.playerPos.set(0, 0, 18);
        this.invulnTimer = 1.6;
        this.addCallout('Yönetim Merkezi Girişinde Toparlandın!', '#facc15', true);
        this.pushHudState();
      } else if (this.mode === 'tournament') {
        // Recover cleanly in Tournament Arena so player can keep fighting!
        this.playerHp = this.playerMaxHp;
        this.playerPos.set(0, 0, 14);
        this.invulnTimer = 1.6;
        this.addCallout('Turnuva Arenasında Yeniden Toparlandın!', '#38bdf8', true);
        this.pushHudState();
      } else {
        this.mode = 'defeat';
        this.particles.clearTelegraphs();
        this.addCallout('Yenildin! Dojo’da Güçlenip Tekrar Dene!', '#ef4444', true);
        this.pushHudState();
      }
    }
  }

  private hitTempleEnemiesInArea(center: THREE.Vector3, radius: number, damage: number, heavy: boolean): void {
    for (const e of this.templeEnemies) {
      if (!e.alive) continue;
      const dist = Math.hypot(e.pos.x - center.x, e.pos.z - center.z);
      if (dist <= radius + 1.3 && Math.abs(e.pos.y - center.y) < 3.5) {
        this.damageTempleEnemy(e, damage, heavy);
      }
    }
    if (this.templeMorro && this.templeMorro.alive) {
      const dist = Math.hypot(this.templeMorro.pos.x - center.x, this.templeMorro.pos.z - center.z);
      if (dist <= radius + 1.4 && Math.abs(this.templeMorro.pos.y - center.y) < 4.0) {
        this.damageMorro(this.templeMorro, damage, heavy);
      }
    }
  }

  private damageTempleEnemy(enemy: BossEntity, amount: number, heavy = false): void {
    if (!enemy.alive) return;
    enemy.hp = Math.max(0, enemy.hp - amount);
    enemy.hitFlash = 0.16;
    this.comboCount += 1;
    this.comboResetTimer = 3.2;
    if (this.comboCount > this.stats.maxCombo) this.stats.maxCombo = this.comboCount;
    this.dragonCharge = Math.min(100, this.dragonCharge + (heavy ? 14 : 7));
    this.elementalEnergy = Math.min(100, this.elementalEnergy + 6);

    const colors = this.getActiveColors();
    this.particles.burst(
      new THREE.Vector3(enemy.pos.x, enemy.pos.y + 1.6, enemy.pos.z),
      colors.aura,
      '#ffffff',
      heavy ? 22 : 11,
      8,
      1.0,
      3.5
    );
    this.audio.playHit(heavy);

    if (enemy.hp <= 0) {
      enemy.alive = false;
      this.scene.remove(enemy.rig.root);
      this.particles.burst(new THREE.Vector3(enemy.pos.x, enemy.pos.y + 1.5, enemy.pos.z), '#c084fc', '#facc15', 34, 10, 1.2, 5);
      this.particles.spawnShockwave(enemy.pos, '#c084fc', 0.8, 7.0, 0.5);
      this.upgrades.chiPoints += 35;
      this.addCallout(`${enemy.name} Yenildi! +35 Chi`, '#4ade80', true);
      this.pushHudState();
    }
  }

  private damageMorro(morro: BossEntity, amount: number, heavy = false): void {
    if (!morro.alive) return;
    morro.hp = Math.max(0, morro.hp - amount);
    morro.hitFlash = 0.16;
    this.comboCount += 1;
    this.comboResetTimer = 3.2;
    if (this.comboCount > this.stats.maxCombo) this.stats.maxCombo = this.comboCount;
    this.dragonCharge = Math.min(100, this.dragonCharge + (heavy ? 12 : 6));
    this.elementalEnergy = Math.min(100, this.elementalEnergy + 6);

    const colors = this.getActiveColors();
    this.particles.burst(
      new THREE.Vector3(morro.pos.x, morro.pos.y + 1.8, morro.pos.z),
      '#34d399',
      colors.aura,
      heavy ? 24 : 12,
      8.5,
      1.1,
      4
    );
    this.audio.playHit(heavy);

    if (morro.hp <= 0) {
      morro.alive = false;
      this.scene.remove(morro.rig.root);
      this.particles.clearTelegraphs();
      this.particles.burst(new THREE.Vector3(morro.pos.x, morro.pos.y + 2, morro.pos.z), '#34d399', '#facc15', 55, 13, 1.5, 7, 1.0);
      this.particles.spawnShockwave(morro.pos, '#34d399', 1.2, 12, 0.75);

      // SHATTER RIYU'S ENERGY CAGE & FREE RIYU!
      this.templeWorld.riyuCageMesh.visible = false;
      this.templeWorld.cagedRiyu.root.visible = false;
      this.particles.burst(new THREE.Vector3(0, 4.0, -87.5), '#38bdf8', '#facc15', 60, 14, 1.5, 7, 1.2);
      this.particles.spawnShockwave(new THREE.Vector3(0, 2.2, -87.5), '#38bdf8', 1.0, 14, 0.8);
      this.audio.playWuChime();

      this.riyuRescued = true;
      this.upgrades.chiPoints += 120;
      this.mode = 'temple_victory';
      this.addCallout('MORRO YENİLDİ! RIYU KURTARILDI!', '#38bdf8', true);
      this.pushHudState();
    }
  }

  private hitCityEnemiesInArea(center: THREE.Vector3, radius: number, damage: number, heavy: boolean): void {
    // Also shatter Oni cages in Mission 2 if attacked!
    if (this.cityMissionIndex === 1) {
      for (const tc of this.cityWorld.trappedCitizens) {
        if (tc.rescued) continue;
        const d = Math.hypot(tc.pos.x - center.x, tc.pos.z - center.z);
        if (d <= radius + 1.8) {
          this.rescueTrappedCitizen(tc.id);
        }
      }
    }

    for (const e of this.cityEnemies) {
      if (!e.alive) continue;
      const dist = Math.hypot(e.pos.x - center.x, e.pos.z - center.z);
      if (dist <= radius + 1.1) {
        this.damageCityEnemy(e, damage, heavy);
      }
    }
  }

  private damageCityEnemy(enemy: BossEntity, amount: number, heavy = false): void {
    if (!enemy.alive) return;
    enemy.hp = Math.max(0, enemy.hp - amount);
    enemy.hitFlash = 0.16;

    this.comboCount += 1;
    this.comboResetTimer = 3.2;
    if (this.comboCount > this.stats.maxCombo) this.stats.maxCombo = this.comboCount;
    this.dragonCharge = Math.min(100, this.dragonCharge + (heavy ? 14 : 7));
    this.elementalEnergy = Math.min(100, this.elementalEnergy + 6);
    if (this.getActiveCharacter().hasDragonForm || this.getActiveCharacter().hasSpiritForm) {
      this.specialFormEnergy = Math.min(100, this.specialFormEnergy + 6);
    }

    const colors = this.getActiveColors();
    this.particles.burst(
      new THREE.Vector3(enemy.pos.x, 1.5, enemy.pos.z),
      colors.aura,
      '#ffffff',
      heavy ? 20 : 10,
      7,
      0.95,
      3
    );
    this.audio.playHit(heavy);

    if (enemy.hp <= 0) {
      enemy.alive = false;
      this.scene.remove(enemy.rig.root);
      this.particles.burst(enemy.pos, '#facc15', '#a855f7', 30, 10, 1.2, 5);
      this.particles.spawnShockwave(enemy.pos, '#facc15', 0.8, 6.5, 0.5);
      this.upgrades.chiPoints += 20;
      this.cityMissionProgress += 1;
      this.addCallout(`${enemy.name} Yenildi!`, '#4ade80');
      this.checkCityMissionComplete();
    }
  }

  private rescueTrappedCitizen(id: number): void {
    const tc = this.cityWorld.trappedCitizens.find((c) => c.id === id);
    if (!tc || tc.rescued) return;
    tc.rescued = true;
    tc.cageMesh.visible = false;
    tc.root.visible = false;
    this.particles.burst(new THREE.Vector3(tc.pos.x, 1.5, tc.pos.z), '#34d399', '#facc15', 28, 9, 1.1, 4.5);
    this.particles.spawnShockwave(tc.pos, '#34d399', 0.8, 6.0, 0.5);
    this.audio.playUpgrade();
    this.cityMissionProgress += 1;
    this.addCallout('Vatandaş Kurtarıldı! Teşekkürler Ninja!', '#34d399', true);
    this.checkCityMissionComplete();
  }

  private checkCityMissionComplete(): void {
    const def = CITY_MISSION_DEFS[this.cityMissionIndex];
    if (!def) return;
    if (this.cityMissionProgress >= def.target) {
      this.stats.cityMissionsCompleted = Math.max(this.stats.cityMissionsCompleted, this.cityMissionIndex + 1);
      this.audio.playUpgrade();
      this.playerHp = this.playerMaxHp;
      if (this.cityMissionIndex + 1 < CITY_MISSION_DEFS.length) {
        this.startCityMission(this.cityMissionIndex + 1);
      } else {
        // ALL NINJAGO CITY MISSIONS COMPLETED -> TRIGGER FINAL DRAMATIC LLOYD & ARAS CUTSCENE!
        this.beginCityEndingCutscene();
      }
    } else {
      this.pushHudState();
    }
  }

  private summonZilverOniMinions(zilverPos: THREE.Vector3): void {
    const activeMinions = this.bossEntities.filter((b) => b.alive && b.isMinion).length;
    if (activeMinions >= 3) return;
    const toSpawn = Math.min(2, 3 - activeMinions);

    this.setBossWarning('YIKIM SİLAHLI ZİLVER: ONİ HİZMETKARLARI ÇAĞIRDI!');
    this.audio.playBossIntro();

    for (let i = 0; i < toSpawn; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spawnPos = new THREE.Vector3(
        zilverPos.x + Math.cos(ang) * 6.5,
        0,
        zilverPos.z + Math.sin(ang) * 6.5
      );
      this.clampToArena(spawnPos, 20);

      const rig = createBossRig('normal_oni', 0);
      rig.root.scale.setScalar(0.95);
      rig.root.position.copy(spawnPos);
      this.scene.add(rig.root);

      this.particles.spawnShockwave(spawnPos, '#c026d3', 0.6, 5.2, 0.5);
      this.particles.burst(new THREE.Vector3(spawnPos.x, 1.5, spawnPos.z), '#9333ea', '#e11d48', 24, 8, 1.1, 4);

      this.bossEntities.push({
        name: 'Oni Hizmetkarı',
        rig,
        pos: spawnPos,
        vel: new THREE.Vector3(),
        yaw: 0,
        hp: 175,
        maxHp: 175,
        alive: true,
        attackTimer: 1.8 + i * 0.6,
        actionState: 'chase',
        actionTimer: 0,
        dashDir: new THREE.Vector3(),
        hitFlash: 0,
        variantIndex: i + 1,
        spinTicks: 0,
        attackAnimTimer: 0,
        isMinion: true,
      });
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
    const mainBosses = this.bossEntities.filter((b) => !b.isMinion);
    const totalHp = mainBosses.reduce((s, b) => s + b.hp, 0);
    const totalMax = Math.max(1, mainBosses.reduce((s, b) => s + b.maxHp, 0));
    const phase2 = totalHp < totalMax * 0.5;

    // Periodic Normal Oni minion summon for Boss 6: Yıkım Silahlı Zilver!
    if (cfg.id === 'zilver') {
      const zilver = mainBosses.find((b) => b.alive);
      if (zilver) {
        this.zilverSummonTimer -= dt * (phase2 ? 1.3 : 1.0);
        if (this.zilverSummonTimer <= 0) {
          this.zilverSummonTimer = 11.5;
          this.summonZilverOniMinions(zilver.pos);
        }
      }
    }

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

    // Summoned Normal Oni minions attack with shadow orbs or quick dash
    if (boss.isMinion) {
      boss.attackTimer = 2.5;
      if (roll < 0.6) {
        this.spawnBossProjectile(
          new THREE.Vector3(boss.pos.x, 1.4, boss.pos.z),
          dirToPlayer,
          13.5,
          14,
          '#a855f7'
        );
      } else {
        boss.dashDir.copy(dirToPlayer);
        boss.actionState = 'dash';
        boss.actionTimer = 0.42;
      }
      return;
    }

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

  // --- ACT 2: NINJAGO CITY SIMULATION & DRAMATIC LLOYD/ARAS ENDING ---

  private updateCityMode(dt: number, time: number): void {
    this.cityWorld.update(dt, time);

    // Update City Oni Raiders AI
    for (const enemy of this.cityEnemies) {
      if (!enemy.alive) continue;

      const toPlayer = new THREE.Vector3(this.playerPos.x - enemy.pos.x, 0, this.playerPos.z - enemy.pos.z);
      const dist = toPlayer.length();
      const dir = dist > 0.01 ? toPlayer.clone().divideScalar(dist) : new THREE.Vector3(0, 0, 1);

      if (enemy.hitFlash > 0) {
        enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
        for (const m of enemy.rig.hitFlashMaterials) {
          m.emissive.set(enemy.hitFlash > 0 ? '#ffffff' : '#6d28d9');
          m.emissiveIntensity = enemy.hitFlash > 0 ? 1.2 : 0.2;
        }
      }

      enemy.yaw = Math.atan2(dir.x, dir.z);
      if (dist > 3.6 && dist < 34) {
        enemy.pos.x += dir.x * 5.8 * dt;
        enemy.pos.z += dir.z * 5.8 * dt;
      }

      const walkPhase = time * 6.5;
      enemy.rig.leftLeg.rotation.x = Math.sin(walkPhase) * 0.5;
      enemy.rig.rightLeg.rotation.x = -Math.sin(walkPhase) * 0.5;
      enemy.rig.rightArm.rotation.x = Math.sin(walkPhase) * 0.4 - 0.35;

      enemy.attackTimer -= dt;
      if (enemy.attackTimer <= 0 && dist < 24) {
        enemy.attackTimer = 2.4 + Math.random() * 0.8;
        this.spawnBossProjectile(
          new THREE.Vector3(enemy.pos.x, 1.4, enemy.pos.z),
          dir,
          13.5,
          14,
          '#a855f7'
        );
      }

      enemy.rig.root.position.copy(enemy.pos);
      enemy.rig.root.rotation.y = enemy.yaw;
    }

    // Mission 2: Proximity rescue for trapped citizens (or attacking their cage also works!)
    if (this.cityMissionIndex === 1) {
      for (const tc of this.cityWorld.trappedCitizens) {
        if (tc.rescued) continue;
        const d = Math.hypot(this.playerPos.x - tc.pos.x, this.playerPos.z - tc.pos.z);
        if (d < 3.4) {
          this.rescueTrappedCitizen(tc.id);
        }
      }
    }

    // Mission 3: Collect glowing Elemental Scrolls
    if (this.cityMissionIndex === 2) {
      for (const sc of this.cityWorld.scrolls) {
        if (sc.collected) continue;
        const d = Math.hypot(this.playerPos.x - sc.pos.x, this.playerPos.z - sc.pos.z);
        if (d < 3.2) {
          sc.collected = true;
          sc.root.visible = false;
          this.particles.burst(sc.pos, '#facc15', '#38bdf8', 26, 9, 1.1, 4);
          this.particles.spawnShockwave(new THREE.Vector3(sc.pos.x, 0.1, sc.pos.z), '#facc15', 0.6, 5.5, 0.45);
          this.audio.playUpgrade();
          this.cityMissionProgress += 1;
          this.addCallout(`Element Parşömeni Alındı! (${this.cityMissionProgress}/4)`, '#facc15', true);
          this.checkCityMissionComplete();
        }
      }
    }
  }

  private beginCityEndingCutscene(): void {
    this.clearCombatObjects();
    this.clearEndingStage();
    this.particles.clearAll();

    this.mode = 'city_ending';
    this.cityEndingStep = 'approaching';
    this.cityEndingTimer = 0;
    this.cityEndingFlashPlayed = false;

    this.dojoWorld.group.visible = false;
    this.arenaWorld.group.visible = false;
    this.cityWorld.group.visible = true;
    this.cityWorld.setMissionVisibility(-1);
    this.applyCityAtmosphere();
    this.audio.setTrack('boss');
    this.audio.playBossIntro();

    if (this.playerRig) this.playerRig.root.visible = false;

    const group = new THREE.Group();
    this.cityEndingGroup = group;

    // Lloyd caught on the Ninjago City main avenue!
    const lloydRig = createNinjaRig(CHARACTER_MAP.lloyd, 'normal');
    lloydRig.root.position.set(1.2, 0, 0);
    lloydRig.root.rotation.y = -Math.PI / 2;
    group.add(lloydRig.root);
    this.cityEndingLloyd = lloydRig;

    // Aras poised to leap heroically from the side!
    const arasRig = createNinjaRig(CHARACTER_MAP.aras, 'normal', { dragonForm: false });
    arasRig.root.position.set(-0.6, 0, 9.5);
    arasRig.root.rotation.y = Math.PI;
    group.add(arasRig.root);
    this.cityEndingAras = arasRig;

    // Unstable high-speed energy vehicle hurtling straight toward Lloyd!
    const vehicle = createEnergyVehicleRig();
    vehicle.position.set(-34, 0, 0);
    vehicle.rotation.y = Math.PI / 2;
    group.add(vehicle);
    this.cityEndingVehicle = vehicle;

    this.scene.add(group);
    this.pushHudState();
  }

  private updateCityEndingCutscene(dt: number, time: number): void {
    this.cityWorld.update(dt * (this.cityEndingStep === 'slowmo_leap' ? 0.25 : 1), time);
    this.cityEndingTimer += dt;

    if (this.cityEndingStep === 'approaching') {
      const t = Math.min(1, this.cityEndingTimer / 2.2);
      // Vehicle rockets down avenue toward Lloyd
      if (this.cityEndingVehicle) {
        this.cityEndingVehicle.position.x = THREE.MathUtils.lerp(-34, -8.5, t);
        if (Math.random() < 0.85) {
          this.particles.spawn({
            pos: new THREE.Vector3(this.cityEndingVehicle.position.x - 1.5, 2.3, (Math.random() - 0.5) * 1.6),
            vel: new THREE.Vector3(-6, 3 + Math.random() * 4, (Math.random() - 0.5) * 3),
            color: Math.random() > 0.4 ? '#f43f5e' : '#fb923c',
            size: 1.15,
            life: 0.45,
          });
        }
      }
      if (this.cityEndingLloyd) {
        this.cityEndingLloyd.leftArm.rotation.x = -1.2;
        this.cityEndingLloyd.rightArm.rotation.x = -1.2;
      }

      // Dramatic low-angle highway tracking camera
      this.camera.position.lerp(new THREE.Vector3(-4, 3.2, 11.5), Math.min(1, dt * 4));
      this.cameraTarget.lerp(new THREE.Vector3(-2, 1.8, 0), Math.min(1, dt * 5));
      this.camera.lookAt(this.cameraTarget);

      if (this.cityEndingTimer >= 2.2) {
        this.cityEndingStep = 'slowmo_leap';
        this.cityEndingTimer = 0;
        this.audio.playDragonRoar();
        this.pushHudState();
      }
    } else if (this.cityEndingStep === 'slowmo_leap') {
      // DRAMATIC SLOW-MOTION: Aras leaps heroically right beside Lloyd as the vehicle nears impact!
      const t = Math.min(1, this.cityEndingTimer / 2.4);
      if (this.cityEndingVehicle) {
        this.cityEndingVehicle.position.x = THREE.MathUtils.lerp(-8.5, -3.3, t);
        if (Math.random() < 0.7) {
          this.particles.spawn({
            pos: new THREE.Vector3(this.cityEndingVehicle.position.x + 2.5, 1.5, (Math.random() - 0.5) * 1.4),
            vel: new THREE.Vector3(-2, 2.5, (Math.random() - 0.5) * 2),
            color: '#f43f5e',
            size: 1.2,
            life: 0.6,
          });
        }
      }
      if (this.cityEndingAras) {
        // Heroic parabolic slow-motion dive right beside Lloyd!
        this.cityEndingAras.root.position.set(
          THREE.MathUtils.lerp(-0.6, -0.4, t),
          Math.sin(t * Math.PI) * 3.4,
          THREE.MathUtils.lerp(9.5, 0.25, t)
        );
        this.cityEndingAras.root.rotation.y = THREE.MathUtils.lerp(Math.PI, -Math.PI / 2, t);
        this.cityEndingAras.rightArm.rotation.x = -1.45;
        this.cityEndingAras.leftArm.rotation.x = -1.1;

        if (Math.random() < 0.85) {
          this.particles.spawn({
            pos: this.cityEndingAras.root.position.clone().add(new THREE.Vector3(0, 1.2, 0)),
            vel: new THREE.Vector3((Math.random() - 0.5) * 2, 1.5, 2),
            color: Math.random() > 0.4 ? '#10b981' : '#2dd4bf',
            size: 1.1,
            life: 0.65,
            gravity: 0,
          });
        }
      }

      // Dramatic sweeping close-up around Lloyd & Aras!
      const camAngle = THREE.MathUtils.lerp(0.35, -0.25, t);
      this.camera.position.lerp(
        new THREE.Vector3(Math.sin(camAngle) * 7.5 + 1.0, 2.4, Math.cos(camAngle) * 7.5),
        Math.min(1, dt * 4)
      );
      this.cameraTarget.lerp(new THREE.Vector3(-0.2, 1.6, 0), Math.min(1, dt * 6));
      this.camera.lookAt(this.cameraTarget);

      if (this.cityEndingTimer >= 2.4) {
        this.cityEndingStep = 'flash';
        this.cityEndingTimer = 0;
        if (!this.cityEndingFlashPlayed) {
          this.cityEndingFlashPlayed = true;
          this.audio.playWuChime();
          this.particles.spawnShockwave(new THREE.Vector3(-0.5, 0.2, 0), '#10b981', 1.0, 24, 0.9);
          this.particles.burst(new THREE.Vector3(-0.5, 2.0, 0), '#ffffff', '#10b981', 70, 16, 1.6, 8, 1.2);
          this.cameraShake = 0.85;
        }
        this.pushHudState();
      }
    } else if (this.cityEndingStep === 'flash') {
      if (this.cityEndingTimer >= 1.15) {
        this.cityEndingStep = 'credits';
        this.audio.setTrack('victory');
        this.pushHudState();
      }
    } else {
      // 'credits' — serene slow sky orbit over Ninjago City
      const ang = time * 0.15;
      this.camera.position.lerp(new THREE.Vector3(Math.sin(ang) * 24, 15, Math.cos(ang) * 24), Math.min(1, dt * 2));
      this.cameraTarget.lerp(new THREE.Vector3(0, 6, -6), Math.min(1, dt * 2));
      this.camera.lookAt(this.cameraTarget);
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
    } else if (this.mode === 'city_ending') {
      this.updateCityEndingCutscene(dt, time);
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
    } else if (
      this.mode === 'dojo' ||
      this.mode === 'boss' ||
      this.mode === 'city' ||
      this.mode === 'temple' ||
      this.mode === 'admin' ||
      this.mode === 'tournament'
    ) {
      this.stats.elapsedSeconds += dt;
      if (this.mode === 'dojo') {
        this.dojoWorld.update(dt, time, true);
        this.updateDojoTotem(dt);
      } else if (this.mode === 'boss') {
        this.arenaWorld.update(dt, time);
        this.updateBosses(dt, time);
      } else if (this.mode === 'city') {
        this.updateCityMode(dt, time);
      } else if (this.mode === 'temple') {
        this.updateTempleMode(dt, time);
      } else if (this.mode === 'admin') {
        this.updateAdminMode(dt, time);
      } else if (this.mode === 'tournament') {
        this.updateTournamentMode(dt, time);
      }

      if (this.isPlayableMode()) {
        this.updatePlayer(dt, time);
        this.updateProjectiles(dt);
        this.updateMeteors(dt);
        this.updatePlayerRisingDragon(dt, time);
        this.updateRiyuCompanion(dt, time);
        this.updateGameplayCamera(dt);
      }
    } else {
      // boss_victory / defeat / temple_victory / admin_victory / tournament_victory
      if (this.mode === 'temple_victory') {
        this.templeWorld.update(dt, time, this.playerPos);
        this.updateRiyuCompanion(dt, time);
      } else if (this.mode === 'admin_victory') {
        this.adminWorld.update(dt, time);
        this.updateRiyuCompanion(dt, time);
      } else if (this.mode === 'tournament_victory') {
        this.tournamentWorld.update(dt, time);
        if (Math.random() < 0.65) {
          this.particles.spawnGoldenShower(new THREE.Vector3(0, 0, 0), 18, 4);
        }
      } else {
        this.arenaWorld.update(dt, time);
      }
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
    if (this.playerRig.dragonWings.length > 0) {
      this.playerRig.dragonWings.forEach((w, idx) => {
        const side = idx === 0 ? -1 : 1;
        w.rotation.y = side * Math.sin(time * 4.5) * 0.28;
      });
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
    if (this.getActiveCharacter().isLloyd && !this.lloydUltimateActive) {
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

    // Dragon Form & Usta Wu Spirit Form Energy Meter
    if ((this.dragonFormActive || this.spiritFormActive) && !this.lloydUltimateActive) {
      const drain = this.spiritFormActive ? 7.2 : 5.8;
      this.specialFormEnergy = Math.max(0, this.specialFormEnergy - drain * dt);
      if (this.specialFormEnergy <= 0) {
        const wasSpirit = this.spiritFormActive;
        this.dragonFormActive = false;
        this.spiritFormActive = false;
        this.rebuildPlayerRig();
        this.addCallout(wasSpirit ? 'Ruh Formu Sona Erdi' : 'Ejderha Formu Sona Erdi', '#cbd5e1');
      } else if (Math.random() < 0.55) {
        const colors = this.getActiveColors();
        this.particles.spawn({
          pos: new THREE.Vector3(
            this.playerPos.x + (Math.random() - 0.5) * 1.1,
            this.playerPos.y + 0.5 + Math.random() * 1.4,
            this.playerPos.z + (Math.random() - 0.5) * 1.1
          ),
          vel: new THREE.Vector3(0, 2.2, 0),
          color: this.spiritFormActive ? '#fef08a' : colors.aura,
          size: 0.65,
          life: 0.45,
          gravity: 0,
        });
      }
    } else if (this.getActiveCharacter().hasDragonForm || this.getActiveCharacter().hasSpiritForm) {
      this.specialFormEnergy = Math.min(100, this.specialFormEnergy + 14 * dt);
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

    // Gravity, Jump, Dragon Form Hover / Flight & Temple Platforming
    if (this.risingDragonTimer > 0) {
      // Smooth soaring altitude while physically transformed into the 3D Elemental Dragon!
      const baseAlt = this.mode === 'temple' ? Math.max(2.5, this.playerPos.y) : 2.5;
      this.playerPos.y = THREE.MathUtils.lerp(this.playerPos.y, baseAlt + Math.sin(time * 5.5) * 0.35, dt * 8);
      this.playerVel.y = 0;
      this.playerGrounded = false;
    } else if (this.ridingRiyu) {
      // Wyldfyre flying freely on Riyu's back!
      if (this.keys.has('Space')) {
        this.playerVel.y = Math.min(10.0, this.playerVel.y + 24 * dt);
      } else {
        this.playerVel.y = THREE.MathUtils.lerp(this.playerVel.y, Math.sin(time * 3.5) * 0.6, dt * 4);
      }
      this.playerPos.y = THREE.MathUtils.clamp(this.playerPos.y + this.playerVel.y * dt, 1.4, 14.0);
      this.playerGrounded = false;
      if (Math.random() < 0.55) {
        this.particles.spawn({
          pos: new THREE.Vector3(this.playerPos.x, this.playerPos.y - 0.3, this.playerPos.z),
          vel: new THREE.Vector3((Math.random() - 0.5) * 2, -1.2, (Math.random() - 0.5) * 2),
          color: Math.random() > 0.4 ? '#38bdf8' : '#facc15',
          size: 0.75,
          life: 0.45,
          gravity: 0,
        });
      }
    } else if (this.dragonFormActive && this.keys.has('Space')) {
      // Holding Space in Dragon Form lets the ninja hover & ascend smoothly!
      this.playerVel.y = Math.min(8.0, this.playerVel.y + 22 * dt);
      this.playerPos.y = Math.min(9.5, this.playerPos.y + this.playerVel.y * dt);
      this.playerGrounded = false;
    } else if (!this.playerGrounded || this.playerVel.y > 0 || this.mode === 'temple') {
      const grav = this.dragonFormActive ? 13.5 : 30;
      this.playerVel.y -= grav * dt;
      this.playerPos.y += this.playerVel.y * dt;

      if (this.mode === 'temple') {
        const ground = this.templeWorld.getGroundHeight(this.playerPos.x, this.playerPos.z, this.playerPos.y);
        if (ground.platform && this.playerPos.y <= ground.y && this.playerVel.y <= 0) {
          this.playerPos.y = ground.y;
          this.playerVel.y = 0;
          this.playerGrounded = true;
          if (ground.platform.dx) {
            this.playerPos.x += ground.platform.dx;
          }
          if (ground.platform.collapsible && ground.platform.collapseState === 'solid') {
            ground.platform.collapseState = 'shaking';
            ground.platform.collapseTimer = 0.85;
          }
        } else {
          this.playerGrounded = false;
        }
        // Void / Lava fall respawn at latest Temple checkpoint
        if (this.playerPos.y < -4.2) {
          this.playerPos.copy(this.templeWorld.checkpoints[this.templeCheckpointIdx]);
          this.playerVel.set(0, 0, 0);
          this.playerGrounded = true;
          this.templeWorld.resetBridges();
          this.damagePlayer(18);
          this.addCallout('Boşluğa Düştün! Kontrol Noktasına Dönüldü!', '#f87171', true);
        }
      } else if (this.playerPos.y <= 0) {
        this.playerPos.y = 0;
        this.playerVel.y = 0;
        this.playerGrounded = true;
      }
    }

    // Keep inside Dojo, Arena, City, Oni Temple, or Yönetim Merkezi bounds
    if (this.mode === 'city') {
      this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, -30, 30);
      this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, -29, 29);
    } else if (this.mode === 'temple') {
      this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, -16.5, 16.5);
      this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, -90, 12);
    } else if (this.mode === 'admin') {
      this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, -24, 24);
      this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, -16.5, 24.5);
    } else {
      const maxRadius = this.mode === 'dojo' ? 18.2 : 22.4;
      this.clampToArena(this.playerPos, maxRadius);
    }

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
        } else if (this.mode === 'boss') {
          this.hitBossesInArea(this.playerPos, 3.8, spinDmg, false);
        } else if (this.mode === 'city') {
          this.hitCityEnemiesInArea(this.playerPos, 3.8, spinDmg, false);
        } else if (this.mode === 'temple') {
          this.hitTempleEnemiesInArea(this.playerPos, 3.8, spinDmg, false);
        } else if (this.mode === 'admin') {
          this.hitAdminEnemiesInArea(this.playerPos, 3.8, spinDmg, false);
        } else if (this.mode === 'tournament') {
          this.hitTournamentEnemiesInArea(this.playerPos, 3.8, spinDmg, false);
        }
      }
    } else if (this.playerRig) {
      this.playerRig.spinjitzuGroup.visible = false;
      this.playerRig.bodyGroup.rotation.y = 0;
    }

    // Animate Ninja Rig (or Seated Position on Riyu!)
    if (this.playerRig) {
      if (this.ridingRiyu) {
        this.playerRig.root.position.set(this.playerPos.x, this.playerPos.y + 0.88, this.playerPos.z);
        this.playerRig.root.rotation.y = this.playerYaw;
        this.playerRig.leftLeg.rotation.x = -0.9;
        this.playerRig.rightLeg.rotation.x = -0.9;
        this.playerRig.auraRing.visible = false;
      } else {
        this.playerRig.auraRing.visible = true;
        this.playerRig.root.position.copy(this.playerPos);
        this.playerRig.root.rotation.y = this.playerYaw;
      }
      this.playerRig.auraRing.rotation.z = time * 1.6;
      if (this.playerRig.floatingHalo) {
        this.playerRig.floatingHalo.rotation.z = time * 1.9;
      }
      for (const sw of this.playerRig.spinWeapons) {
        sw.rotation.z += dt * 10;
      }
      // Flap Dragon Form wings!
      if (this.playerRig.dragonWings.length > 0) {
        const flapSpeed = this.playerGrounded ? 6.5 : 14.5;
        const flapAmp = this.playerGrounded ? 0.22 : 0.55;
        this.playerRig.dragonWings.forEach((w, idx) => {
          const side = idx === 0 ? -1 : 1;
          w.rotation.y = side * Math.sin(time * flapSpeed) * flapAmp;
        });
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

      let remove = p.life <= 0 || p.pos.distanceTo(this.playerPos) > 46;

      if (!remove && p.fromPlayer) {
        if (this.mode === 'boss') {
          for (const b of this.bossEntities) {
            if (!b.alive) continue;
            const d = Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z);
            if (d < p.radius + (b.isMinion ? 1.0 : BOSSES[this.currentBossIndex].scale * 0.9)) {
              this.damageBoss(b, p.damage, p.deflected);
              this.particles.burst(p.pos, p.color, p.secondaryColor, 18, 8, 1.0, 3);
              remove = true;
              break;
            }
          }
        } else if (this.mode === 'city') {
          for (const e of this.cityEnemies) {
            if (!e.alive) continue;
            const d = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z);
            if (d < p.radius + 1.15) {
              this.damageCityEnemy(e, p.damage, p.deflected);
              this.particles.burst(p.pos, p.color, p.secondaryColor, 16, 8, 1.0, 3);
              remove = true;
              break;
            }
          }
          if (!remove && this.cityMissionIndex === 1) {
            for (const tc of this.cityWorld.trappedCitizens) {
              if (tc.rescued) continue;
              if (Math.hypot(tc.pos.x - p.pos.x, tc.pos.z - p.pos.z) < 2.2) {
                this.rescueTrappedCitizen(tc.id);
                remove = true;
                break;
              }
            }
          }
        } else if (this.mode === 'temple') {
          for (const e of this.templeEnemies) {
            if (!e.alive) continue;
            const d = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z);
            if (d < p.radius + 1.3 && Math.abs(e.pos.y + 1.2 - p.pos.y) < 2.6) {
              this.damageTempleEnemy(e, p.damage, p.deflected);
              this.particles.burst(p.pos, p.color, p.secondaryColor, 16, 8, 1.0, 3);
              remove = true;
              break;
            }
          }
          if (!remove && this.templeMorro && this.templeMorro.alive) {
            const d = Math.hypot(this.templeMorro.pos.x - p.pos.x, this.templeMorro.pos.z - p.pos.z);
            if (d < p.radius + 1.4 && Math.abs(this.templeMorro.pos.y + 1.2 - p.pos.y) < 3.0) {
              this.damageMorro(this.templeMorro, p.damage, p.deflected);
              this.particles.burst(p.pos, p.color, p.secondaryColor, 18, 8, 1.0, 3);
              remove = true;
            }
          }
        } else if (this.mode === 'admin') {
          for (const e of this.adminEnemies) {
            if (!e.alive) continue;
            const d = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z);
            if (d < p.radius + 1.2) {
              this.damageAdminUnit(e, p.damage, p.deflected, false);
              this.particles.burst(p.pos, p.color, p.secondaryColor, 16, 8, 1.0, 3);
              remove = true;
              break;
            }
          }
          if (!remove && this.adminBoss && this.adminBoss.alive) {
            const hitRad = this.adminPhase === 'mech_boss' ? 2.6 : 1.7;
            const d = Math.hypot(this.adminBoss.pos.x - p.pos.x, this.adminBoss.pos.z - p.pos.z);
            if (d < p.radius + hitRad) {
              this.damageAdminUnit(this.adminBoss, p.damage, p.deflected, true);
              this.particles.burst(p.pos, p.color, p.secondaryColor, 18, 8, 1.1, 3);
              remove = true;
            }
          }
        } else if (this.mode === 'tournament') {
          for (const e of this.tournamentEnemies) {
            if (!e.alive) continue;
            const hitRad = this.tournamentPhase === 'all_out_assault' ? 2.5 : 1.3;
            const d = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z);
            if (d < p.radius + hitRad) {
              this.damageTournamentUnit(e, p.damage, p.deflected);
              this.particles.burst(p.pos, p.color, p.secondaryColor, 16, 8, 1.0, 3);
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
    } else if (this.mode === 'city') {
      for (const e of this.cityEnemies) {
        if (!e.alive) continue;
        const d = e.pos.distanceTo(fromPos);
        if (d < bestDist) {
          bestDist = d;
          best = e.pos;
        }
      }
    } else if (this.mode === 'temple') {
      for (const e of this.templeEnemies) {
        if (!e.alive) continue;
        const d = e.pos.distanceTo(fromPos);
        if (d < bestDist) {
          bestDist = d;
          best = e.pos;
        }
      }
      if (this.templeMorro && this.templeMorro.alive) {
        const d = this.templeMorro.pos.distanceTo(fromPos);
        if (d < bestDist) {
          bestDist = d;
          best = this.templeMorro.pos;
        }
      }
    } else if (this.mode === 'admin') {
      for (const e of this.adminEnemies) {
        if (!e.alive) continue;
        const d = e.pos.distanceTo(fromPos);
        if (d < bestDist) {
          bestDist = d;
          best = e.pos;
        }
      }
      if (this.adminBoss && this.adminBoss.alive) {
        const d = this.adminBoss.pos.distanceTo(fromPos);
        if (d < bestDist) {
          bestDist = d;
          best = this.adminBoss.pos;
        }
      }
    } else if (this.mode === 'tournament') {
      for (const e of this.tournamentEnemies) {
        if (!e.alive) continue;
        const d = e.pos.distanceTo(fromPos);
        if (d < bestDist) {
          bestDist = d;
          best = e.pos;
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

  private hitTournamentEnemiesInArea(center: THREE.Vector3, radius: number, damage: number, heavy: boolean): void {
    for (const e of this.tournamentEnemies) {
      if (!e.alive) continue;
      const hitRad = this.tournamentPhase === 'all_out_assault' ? 2.5 : 1.3;
      if (Math.hypot(e.pos.x - center.x, e.pos.z - center.z) <= radius + hitRad) {
        this.damageTournamentUnit(e, damage, heavy);
      }
    }
  }

  private damageTournamentUnit(unit: BossEntity, amount: number, heavy: boolean): void {
    if (!unit.alive) return;
    // During All-Out Assault, keep Ultimate Zilver at 1 HP until the Combined Elemental Spirit Bomb finishes him!
    if (this.tournamentPhase === 'all_out_assault') {
      unit.hp = Math.max(1, unit.hp - amount);
      this.spiritBombCharge = Math.min(100, this.spiritBombCharge + (heavy ? 8 : 4.5));
    } else {
      unit.hp = Math.max(0, unit.hp - amount);
    }
    unit.hitFlash = 0.16;

    this.comboCount += 1;
    this.comboResetTimer = 3.2;
    if (this.comboCount > this.stats.maxCombo) this.stats.maxCombo = this.comboCount;
    this.dragonCharge = Math.min(100, this.dragonCharge + (heavy ? 12 : 6));
    this.elementalEnergy = Math.min(100, this.elementalEnergy + 6);

    const colors = this.getActiveColors();
    this.particles.burst(
      new THREE.Vector3(unit.pos.x, 1.8, unit.pos.z),
      colors.aura,
      '#ffffff',
      heavy ? 22 : 10,
      8,
      1.0,
      3.5
    );
    this.audio.playHit(heavy);

    if (unit.hp <= 0) {
      unit.alive = false;
      this.scene.remove(unit.rig.root);
      this.particles.burst(new THREE.Vector3(unit.pos.x, 1.8, unit.pos.z), '#facc15', '#38bdf8', 40, 11, 1.3, 5.5);
      this.particles.spawnShockwave(unit.pos, '#facc15', 0.9, 9.5, 0.6);
      this.upgrades.chiPoints += 35;

      const anyLeft = this.tournamentEnemies.some((e) => e.alive);
      if (!anyLeft) {
        this.audio.playUpgrade();
        this.addCallout('TUR KAZANILDI! Sıradaki Aşama!', '#4ade80', true);
        this.advanceTournamentRound();
      }
      this.pushHudState();
    }
  }

  private updateTournamentMode(dt: number, time: number): void {
    this.tournamentWorld.update(dt, time);
    this.tournamentTimer += dt;

    // 1) SPECTATOR MODE: LIVE AI-VS-AI ELEMENTAL BATTLE!
    if (this.tournamentPhase === 'spectator_match') {
      const fA = this.spectatorFighterA;
      const fB = this.spectatorFighterB;
      if (fA && fB && fA.alive && fB.alive) {
        const diff = fB.pos.clone().sub(fA.pos);
        const dist = diff.length();
        const dirA = dist > 0.01 ? diff.clone().divideScalar(dist) : new THREE.Vector3(1, 0, 0);
        const dirB = dirA.clone().negate();

        fA.yaw = Math.atan2(dirA.x, dirA.z);
        fB.yaw = Math.atan2(dirB.x, dirB.z);

        // Dynamic circling & clashing AI movement
        const orbitDir = new THREE.Vector3(-dirA.z, 0, dirA.x);
        if (dist > 4.2) {
          fA.pos.addScaledVector(dirA, 5.8 * dt).addScaledVector(orbitDir, Math.sin(time * 2) * 2.5 * dt);
          fB.pos.addScaledVector(dirB, 5.8 * dt).addScaledVector(orbitDir, -Math.sin(time * 2) * 2.5 * dt);
        } else {
          fA.pos.addScaledVector(orbitDir, 4.2 * dt);
          fB.pos.addScaledVector(orbitDir, -4.2 * dt);
        }
        this.clampToArena(fA.pos, 20);
        this.clampToArena(fB.pos, 20);

        fA.rig.root.position.copy(fA.pos);
        fA.rig.root.rotation.y = fA.yaw;
        fB.rig.root.position.copy(fB.pos);
        fB.rig.root.rotation.y = fB.yaw;

        fA.attackTimer -= dt;
        fB.attackTimer -= dt;
        if (fA.attackTimer <= 0) {
          fA.attackTimer = 1.15;
          fB.hp = Math.max(0, fB.hp - 52);
          this.particles.burst(new THREE.Vector3(fB.pos.x, 1.5, fB.pos.z), '#38bdf8', '#facc15', 16, 8, 1.0, 3);
          this.particles.spawnShockwave(fB.pos, '#38bdf8', 0.6, 4.5, 0.35);
          this.audio.playSlash(1);
        }
        if (fB.attackTimer <= 0 && fB.hp > 0) {
          fB.attackTimer = 1.45;
          fA.hp = Math.max(0, fA.hp - 36);
          this.particles.burst(new THREE.Vector3(fA.pos.x, 1.5, fA.pos.z), '#a855f7', '#4ade80', 14, 7, 0.9, 3);
        }

        if (fB.hp <= 0 || fA.hp <= 0) {
          const winner = fA.hp > 0 ? fA.name : fB.name;
          fA.alive = false;
          fB.alive = false;
          this.audio.playUpgrade();
          this.addCallout(`MAÇ BİTTİ — KAZANAN: ${winner}!`, '#4ade80', true);
          this.advanceTournamentRound();
          return;
        }
      }

      // Spectator Camera: Balcony Overlook OR Cinematic Orbit!
      if (this.spectatorCinematicCam) {
        const ang = time * 0.55;
        this.camera.position.lerp(new THREE.Vector3(Math.sin(ang) * 18, 9.5, Math.cos(ang) * 18), Math.min(1, dt * 4));
      } else {
        this.camera.position.lerp(new THREE.Vector3(0, 11.5, 31.5), Math.min(1, dt * 4));
      }
      this.cameraTarget.lerp(new THREE.Vector3(0, 1.6, 0), Math.min(1, dt * 5));
      this.camera.lookAt(this.cameraTarget);
      return;
    }

    // 2) ULTIMATE ZILVER INVASION CUTSCENE!
    if (this.tournamentPhase === 'zilver_invasion') {
      const t = Math.min(1, this.tournamentTimer / 3.2);
      this.camera.position.lerp(new THREE.Vector3(Math.sin(t * 1.4) * 13, 6.8, 12), Math.min(1, dt * 3.5));
      this.cameraTarget.lerp(new THREE.Vector3(0, 3.2, -10), Math.min(1, dt * 4));
      this.camera.lookAt(this.cameraTarget);
      if (Math.random() < 0.7) {
        this.particles.spawn({
          pos: new THREE.Vector3((Math.random() - 0.5) * 8, 2 + Math.random() * 5, -10 + (Math.random() - 0.5) * 6),
          vel: new THREE.Vector3(0, 4, 0),
          color: Math.random() > 0.5 ? '#e11d48' : '#c026d3',
          size: 1.3,
          life: 0.6,
          gravity: 0,
        });
      }
      if (this.tournamentTimer >= 3.2) {
        this.tournamentPhase = 'all_out_assault';
        this.addCallout('TÜM NİNJALAR VE ELEMENT USTALARI SALDIRIYOR!', '#facc15', true);
        this.pushHudState();
      }
      return;
    }

    // 3) CLIMAX: COMBINED ELEMENTAL SPIRIT BOMB ("BİRLEŞİK ELEMENT ENERJİ TOPU")!
    if (this.tournamentPhase === 'spirit_bomb_finale') {
      const zilver = this.tournamentEnemies[0];
      const bomb = this.tournamentWorld.spiritBombGroup;
      const t = this.tournamentTimer;

      // Raise every ally's arms skyward & channel colorful elemental streams into the Spirit Bomb!
      for (const a of this.allOutAllies) {
        a.rig.leftArm.rotation.x = -2.8;
        a.rig.rightArm.rotation.x = -2.8;
        if (t < 3.0 && Math.random() < 0.45) {
          const toBomb = bomb.position.clone().sub(a.pos).normalize().multiplyScalar(14);
          this.particles.spawn({
            pos: a.pos.clone().add(new THREE.Vector3(0, 2.2, 0)),
            vel: toBomb,
            color: a.color,
            size: 1.0,
            life: 0.7,
            gravity: 0,
          });
        }
      }

      if (t < 3.0) {
        // Channeling & Growing Colossal Multi-Colored Energy Sphere in the sky!
        const grow = 0.25 + (t / 3.0) * 1.95;
        bomb.scale.setScalar(grow);
        bomb.position.set(0, 12.5, 4);
        this.camera.position.lerp(new THREE.Vector3(Math.sin(t * 0.8) * 16, 10, 22), Math.min(1, dt * 3));
        this.cameraTarget.lerp(new THREE.Vector3(0, 10, 0), Math.min(1, dt * 4));
        this.camera.lookAt(this.cameraTarget);
      } else if (t < 4.9) {
        // DRAMATIC SLOW-MOTION LAUNCH STRAIGHT INTO ULTIMATE ZILVER!
        const launchT = (t - 3.0) / 1.9;
        const targetPos = zilver ? zilver.pos.clone().add(new THREE.Vector3(0, 2.8, 0)) : new THREE.Vector3(0, 2.8, -10);
        bomb.position.lerpVectors(new THREE.Vector3(0, 12.5, 4), targetPos, launchT);
        this.camera.position.lerp(new THREE.Vector3(14, 7.5, 4), Math.min(1, dt * 4));
        this.cameraTarget.lerp(bomb.position, Math.min(1, dt * 6));
        this.camera.lookAt(this.cameraTarget);
      } else {
        // SHATTER ULTIMATE ZILVER'S DARK ARMOR & WIN THE ULTIMATE VICTORY!
        bomb.visible = false;
        if (zilver && zilver.alive) {
          zilver.alive = false;
          this.scene.remove(zilver.rig.root);
          const boomPos = zilver.pos.clone();
          this.particles.spawnShockwave(boomPos, '#facc15', 1.5, 28, 1.1);
          this.particles.spawnShockwave(boomPos, '#38bdf8', 1.2, 22, 0.9);
          this.particles.spawnShockwave(boomPos, '#10b981', 1.0, 18, 0.8);
          this.particles.burst(new THREE.Vector3(boomPos.x, 3, boomPos.z), '#facc15', '#38bdf8', 80, 18, 1.8, 9, 1.4);
          this.cameraShake = 0.9;
          this.audio.playDragonRoar();
          this.audio.playWuChime();
          this.audio.setTrack('victory');
        }
        if (t >= 5.8) {
          this.mode = 'tournament_victory';
          this.pushHudState();
        }
      }
      return;
    }

    // 4) ACTIVE COMBAT: PLAYER MATCH / NIGHT CHAOS / ALL-OUT ASSAULT VS ULTIMATE ZILVER!
    if (this.tournamentPhase === 'all_out_assault') {
      const zilver = this.tournamentEnemies[0];
      if (zilver && zilver.alive) {
        // Passive charge boost as all 16 heroes assault Ultimate Zilver together!
        this.spiritBombCharge = Math.min(100, this.spiritBombCharge + 4.8 * dt);
        for (const a of this.allOutAllies) {
          a.shootTimer -= dt;
          if (a.shootTimer <= 0) {
            a.shootTimer = 1.2 + Math.random() * 1.1;
            const dir = zilver.pos.clone().sub(a.pos).setY(0).normalize();
            this.particles.burst(
              new THREE.Vector3(zilver.pos.x + (Math.random() - 0.5) * 3, 2.5 + Math.random() * 2, zilver.pos.z),
              a.color,
              '#ffffff',
              8,
              6,
              0.9,
              2
            );
            zilver.hp = Math.max(1, zilver.hp - 12);
            a.rig.rightArm.rotation.x = -1.4;
          } else {
            a.rig.rightArm.rotation.x = THREE.MathUtils.lerp(a.rig.rightArm.rotation.x, -0.25, dt * 6);
          }
        }
      }
    }

    for (const enemy of this.tournamentEnemies) {
      if (!enemy.alive) continue;
      const toPlayer = new THREE.Vector3(this.playerPos.x - enemy.pos.x, 0, this.playerPos.z - enemy.pos.z);
      const dist = toPlayer.length();
      const dir = dist > 0.01 ? toPlayer.clone().divideScalar(dist) : new THREE.Vector3(0, 0, 1);

      if (enemy.hitFlash > 0) {
        enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
        for (const m of enemy.rig.hitFlashMaterials) {
          m.emissive.set(enemy.hitFlash > 0 ? '#ffffff' : '#9333ea');
          m.emissiveIntensity = enemy.hitFlash > 0 ? 1.2 : 0.25;
        }
      }

      enemy.yaw = Math.atan2(dir.x, dir.z);
      const isUltZilver = this.tournamentPhase === 'all_out_assault';
      if (dist > (isUltZilver ? 5.5 : 4.0)) {
        enemy.pos.x += dir.x * (isUltZilver ? 6.2 : 6.4) * dt;
        enemy.pos.z += dir.z * (isUltZilver ? 6.2 : 6.4) * dt;
        this.clampToArena(enemy.pos, 22);
      }

      const walkPhase = time * 6.5 + enemy.variantIndex;
      enemy.rig.leftLeg.rotation.x = Math.sin(walkPhase) * 0.5;
      enemy.rig.rightLeg.rotation.x = -Math.sin(walkPhase) * 0.5;
      enemy.rig.rightArm.rotation.x = Math.sin(walkPhase) * 0.4 - 0.35;

      enemy.attackTimer -= dt;
      if (enemy.attackTimer <= 0) {
        enemy.attackTimer = isUltZilver ? 1.75 : 2.1;
        if (isUltZilver && Math.random() < 0.45) {
          this.setBossWarning('Nihai Zilver: Kozmik Yıkım Şok Dalgası — Zıpla!');
          const center = enemy.pos.clone();
          this.particles.addTelegraph(center, 14, '#e11d48', 0.9, () => {
            if (this.mode !== 'tournament') return;
            this.particles.spawnShockwave(center, '#e11d48', 1.2, 16.5, 0.6);
            this.cameraShake = 0.5;
            this.audio.playHit(true);
            if (Math.hypot(this.playerPos.x - center.x, this.playerPos.z - center.z) < 14.5 && this.playerPos.y < 1.6) {
              this.damagePlayer(32);
            }
          });
        } else {
          const spreads = isUltZilver ? [-0.36, -0.18, 0, 0.18, 0.36] : [-0.2, 0, 0.2];
          const shotCol = isUltZilver ? '#e11d48' : this.tournamentPhase === 'night_chaos' ? '#c026d3' : '#38bdf8';
          for (const sp of spreads) {
            const d = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), sp);
            this.spawnBossProjectile(
              new THREE.Vector3(enemy.pos.x, isUltZilver ? 2.6 : 1.5, enemy.pos.z),
              d,
              16.5,
              isUltZilver ? 28 : 18,
              shotCol
            );
          }
        }
      }

      enemy.rig.root.position.copy(enemy.pos);
      enemy.rig.root.rotation.y = enemy.yaw;
    }
  }

  private hitAdminEnemiesInArea(center: THREE.Vector3, radius: number, damage: number, heavy: boolean): void {
    for (const e of this.adminEnemies) {
      if (!e.alive) continue;
      if (Math.hypot(e.pos.x - center.x, e.pos.z - center.z) <= radius + 1.2) {
        this.damageAdminUnit(e, damage, heavy, false);
      }
    }
    if (this.adminBoss && this.adminBoss.alive) {
      const hitRad = this.adminPhase === 'mech_boss' ? 2.6 : 1.7;
      if (Math.hypot(this.adminBoss.pos.x - center.x, this.adminBoss.pos.z - center.z) <= radius + hitRad) {
        this.damageAdminUnit(this.adminBoss, damage, heavy, true);
      }
    }
  }

  private damageAdminUnit(unit: BossEntity, amount: number, heavy: boolean, isBoss: boolean): void {
    if (!unit.alive) return;
    unit.hp = Math.max(0, unit.hp - amount);
    unit.hitFlash = 0.16;

    this.comboCount += 1;
    this.comboResetTimer = 3.2;
    if (this.comboCount > this.stats.maxCombo) this.stats.maxCombo = this.comboCount;
    this.dragonCharge = Math.min(100, this.dragonCharge + (heavy ? 12 : 6));
    this.elementalEnergy = Math.min(100, this.elementalEnergy + 6);

    const colors = this.getActiveColors();
    this.particles.burst(
      new THREE.Vector3(unit.pos.x, isBoss ? 2.4 : 1.5, unit.pos.z),
      this.lloydUltimateActive ? '#facc15' : colors.aura,
      this.lloydUltimateActive ? '#c026d3' : '#ffffff',
      heavy ? 24 : 12,
      heavy ? 9.5 : 6.5,
      heavy ? 1.2 : 0.9,
      3.5
    );
    this.audio.playHit(heavy);

    if (unit.hp <= 0) {
      unit.alive = false;
      this.scene.remove(unit.rig.root);
      this.particles.burst(new THREE.Vector3(unit.pos.x, 2.0, unit.pos.z), '#facc15', '#38bdf8', 48, 12, 1.4, 6, 0.95);
      this.particles.spawnShockwave(unit.pos, '#facc15', 1.0, 11.5, 0.65);

      if (!isBoss) {
        this.upgrades.chiPoints += 25;
        const aliveLeft = this.adminEnemies.some((e) => e.alive);
        if (!aliveLeft) {
          if (this.adminPhase === 'wave1') {
            this.spawnAdminWave(2);
          } else if (this.adminPhase === 'wave2') {
            this.startMechCutscene();
          }
        }
      } else if (this.adminPhase === 'mech_boss') {
        this.upgrades.chiPoints += 80;
        this.addCallout('DEV SAVAŞ ROBOTU PATLADI!', '#38bdf8', true);
        this.startRasCaptureCutscene();
      } else if (this.adminPhase === 'ras_boss') {
        this.upgrades.chiPoints += 150;
        this.addCallout('GÜÇLENMİŞ LORD RAS YENİLDİ! SORA & ARİN KURTULDU!', '#fef08a', true);
        this.startRasRedemptionCutscene();
      }
      this.pushHudState();
    }
  }

  private updateAdminMode(dt: number, time: number): void {
    this.adminWorld.update(dt, time);

    if (this.adminPhase === 'mech_cutscene') {
      this.adminCutsceneTimer += dt;
      const t = Math.min(1, this.adminCutsceneTimer / 3.0);
      // Surviving staff leaps up into the Mega Mech cockpit!
      if (this.adminPilotRig) {
        this.adminPilotRig.root.position.set(
          THREE.MathUtils.lerp(6, 0, t),
          Math.sin(t * Math.PI) * 5.2 + t * 3.5,
          THREE.MathUtils.lerp(-4, -9.8, t)
        );
        if (t > 0.85) this.adminPilotRig.root.visible = false;
      }
      this.camera.position.lerp(new THREE.Vector3(7, 5.5, 6), Math.min(1, dt * 3.5));
      this.cameraTarget.lerp(new THREE.Vector3(0, 3.6, -10), Math.min(1, dt * 5));
      this.camera.lookAt(this.cameraTarget);

      if (this.adminCutsceneTimer >= 3.2) {
        if (this.adminPilotRig) {
          this.scene.remove(this.adminPilotRig.root);
          this.adminPilotRig = null;
        }
        this.adminPhase = 'mech_boss';
        this.addCallout('MİNİ-BOSS: İMPARATORLUK SAVAŞ ROBOTU!', '#38bdf8', true);
        this.pushHudState();
      }
      return;
    }

    if (this.adminPhase === 'ras_cutscene') {
      this.adminCutsceneTimer += dt;
      const t = Math.min(1, this.adminCutsceneTimer / 3.8);
      if (this.adminBoss) {
        this.adminBoss.pos.z = THREE.MathUtils.lerp(-18, -10, t);
        this.adminBoss.rig.root.position.copy(this.adminBoss.pos);
        if (Math.random() < 0.65) {
          this.particles.spawn({
            pos: new THREE.Vector3(this.adminBoss.pos.x + (Math.random() - 0.5) * 2, 1.5, this.adminBoss.pos.z),
            vel: new THREE.Vector3(0, 3, 0),
            color: Math.random() > 0.5 ? '#f59e0b' : '#c026d3',
            size: 1.0,
            life: 0.5,
            gravity: 0,
          });
        }
      }
      this.camera.position.lerp(new THREE.Vector3(Math.sin(t * 1.2) * 8, 5.2, 4), Math.min(1, dt * 3.5));
      this.cameraTarget.lerp(new THREE.Vector3(0, 2.4, -15), Math.min(1, dt * 4));
      this.camera.lookAt(this.cameraTarget);

      if (this.adminCutsceneTimer >= 4.0) {
        this.adminPhase = 'ras_boss';
        this.addCallout('SORA & ARİN ESİR ALINDI! Lloyd ile Nihai Formu Aç!', '#facc15', true);
        this.pushHudState();
      }
      return;
    }

    if (this.adminPhase === 'redemption_cutscene') {
      this.adminCutsceneTimer += dt;
      if (Math.random() < 0.7) {
        this.particles.spawnGoldenShower(new THREE.Vector3(0, 0, -8), 14, 4);
      }
      if (this.adminRedemptionRasRig) {
        this.adminRedemptionRasRig.root.position.z = THREE.MathUtils.lerp(-12, -4, Math.min(1, this.adminCutsceneTimer / 2.2));
        this.adminRedemptionRasRig.rightArm.rotation.x = -0.9 + Math.sin(time * 3) * 0.08;
      }
      this.camera.position.lerp(new THREE.Vector3(0, 3.6, 5.5), Math.min(1, dt * 3.5));
      this.cameraTarget.lerp(new THREE.Vector3(0, 1.8, -5), Math.min(1, dt * 4));
      this.camera.lookAt(this.cameraTarget);

      if (this.adminCutsceneTimer >= 4.2) {
        this.mode = 'admin_victory';
        this.pushHudState();
      }
      return;
    }

    // Active Combat in Yönetim Merkezi: Staff Waves
    for (const enemy of this.adminEnemies) {
      if (!enemy.alive) continue;
      const toPlayer = new THREE.Vector3(this.playerPos.x - enemy.pos.x, 0, this.playerPos.z - enemy.pos.z);
      const dist = toPlayer.length();
      const dir = dist > 0.01 ? toPlayer.clone().divideScalar(dist) : new THREE.Vector3(0, 0, 1);

      if (enemy.hitFlash > 0) {
        enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
        for (const m of enemy.rig.hitFlashMaterials) {
          m.emissive.set(enemy.hitFlash > 0 ? '#ffffff' : '#a16207');
          m.emissiveIntensity = enemy.hitFlash > 0 ? 1.2 : 0.15;
        }
      }

      enemy.yaw = Math.atan2(dir.x, dir.z);
      const prefDist = enemy.variantIndex === 1 ? 10.5 : 3.2;
      if (dist > prefDist) {
        enemy.pos.x += dir.x * 6.0 * dt;
        enemy.pos.z += dir.z * 6.0 * dt;
      }
      enemy.attackTimer -= dt;
      if (enemy.attackTimer <= 0) {
        enemy.attackTimer = enemy.variantIndex === 1 ? 2.1 : 2.5;
        if (enemy.variantIndex === 1) {
          // Laser blaster shot (deflectable!)
          this.spawnBossProjectile(
            new THREE.Vector3(enemy.pos.x, 1.4, enemy.pos.z),
            dir,
            16.5,
            16,
            '#38bdf8'
          );
        } else if (dist < 4.5) {
          this.damagePlayer(18);
          this.particles.spawnShockwave(enemy.pos, '#38bdf8', 0.5, 4.0, 0.35);
        }
      }
      enemy.rig.root.position.copy(enemy.pos);
      enemy.rig.root.rotation.y = enemy.yaw;
    }

    // Active Admin Boss AI: Mega Mech OR Empowered Lord Ras
    const boss = this.adminBoss;
    if (boss && boss.alive) {
      const toPlayer = new THREE.Vector3(this.playerPos.x - boss.pos.x, 0, this.playerPos.z - boss.pos.z);
      const dist = toPlayer.length();
      const dir = dist > 0.01 ? toPlayer.clone().divideScalar(dist) : new THREE.Vector3(0, 0, 1);

      if (boss.hitFlash > 0) {
        boss.hitFlash = Math.max(0, boss.hitFlash - dt);
        for (const m of boss.rig.hitFlashMaterials) {
          m.emissive.set(boss.hitFlash > 0 ? '#ffffff' : '#b45309');
          m.emissiveIntensity = boss.hitFlash > 0 ? 1.2 : 0.25;
        }
      }

      boss.yaw = Math.atan2(dir.x, dir.z);
      const isMech = this.adminPhase === 'mech_boss';
      const spd = isMech ? 4.4 : 7.8;
      if (dist > (isMech ? 7.5 : 4.2)) {
        boss.pos.x = THREE.MathUtils.clamp(boss.pos.x + dir.x * spd * dt, -20, 20);
        boss.pos.z = THREE.MathUtils.clamp(boss.pos.z + dir.z * spd * dt, -15, 20);
      }

      boss.attackTimer -= dt;
      if (boss.attackTimer <= 0) {
        const roll = Math.random();
        if (isMech) {
          boss.attackTimer = 2.0;
          if (roll < 0.38) {
            // Twin Plasma Cannons (deflectable!)
            this.setBossWarning('Savaş Robotu: Plazma Topları — Spinjitzu ile Saptır!');
            for (const sp of [-0.25, -0.07, 0.07, 0.25]) {
              const d = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), sp);
              this.spawnBossProjectile(new THREE.Vector3(boss.pos.x, 3.0, boss.pos.z), d, 18, 24, '#38bdf8');
            }
          } else if (roll < 0.72) {
            // Rocket Barrages onto marked danger circles!
            this.setBossWarning('Savaş Robotu: Roket Yağmuru — Kaç!');
            for (let r = 0; r < 4; r++) {
              const target = new THREE.Vector3(
                r === 0 ? this.playerPos.x : (Math.random() - 0.5) * 32,
                0,
                r === 0 ? this.playerPos.z : (Math.random() - 0.5) * 26
              );
              this.particles.addTelegraph(target, 4.2, '#f43f5e', 0.95 + r * 0.12, () => {
                if (this.mode !== 'admin') return;
                this.particles.spawnShockwave(target, '#fb923c', 0.8, 5.8, 0.45);
                this.particles.burst(target, '#f43f5e', '#facc15', 26, 10, 1.3, 6);
                this.audio.playHit(true);
                if (Math.hypot(this.playerPos.x - target.x, this.playerPos.z - target.z) < 4.3 && this.playerPos.y < 2.2) {
                  this.damagePlayer(26);
                }
              });
            }
          } else {
            // Heavy Stomp Shockwave!
            this.setBossWarning('Savaş Robotu: Dev Basma Şok Dalgası — Zıpla!');
            const center = boss.pos.clone();
            this.particles.addTelegraph(center, 12.5, '#facc15', 0.9, () => {
              if (this.mode !== 'admin') return;
              this.particles.spawnShockwave(center, '#facc15', 1.2, 15.0, 0.6);
              this.cameraShake = 0.5;
              this.audio.playHit(true);
              if (Math.hypot(this.playerPos.x - center.x, this.playerPos.z - center.z) < 13.5 && this.playerPos.y < 1.6) {
                this.damagePlayer(28);
              }
            });
          }
        } else {
          // EMPOWERED LORD RAS!
          boss.attackTimer = 1.85;
          if (roll < 0.42) {
            this.setBossWarning('Güçlenmiş Lord Ras: Altın-Mor Çekiç Şoku — Zıpla!');
            const slamTarget = this.playerPos.clone();
            this.particles.addTelegraph(slamTarget, 5.6, '#c026d3', 0.85, () => {
              if (this.mode !== 'admin') return;
              this.particles.spawnShockwave(slamTarget, '#facc15', 0.9, 8.5, 0.55);
              this.particles.burst(slamTarget, '#f59e0b', '#c026d3', 28, 10, 1.3, 5.5);
              this.cameraShake = 0.45;
              this.audio.playHit(true);
              if (Math.hypot(this.playerPos.x - slamTarget.x, this.playerPos.z - slamTarget.z) < 5.8 && this.playerPos.y < 2.0) {
                this.damagePlayer(32);
              }
            });
          } else {
            this.setBossWarning('Güçlenmiş Lord Ras: Yıkıcı Kaplan Küreleri!');
            for (const sp of [-0.36, -0.18, 0, 0.18, 0.36]) {
              const d = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), sp);
              this.spawnBossProjectile(new THREE.Vector3(boss.pos.x, 2.1, boss.pos.z), d, 18, 28, '#e879f9');
            }
          }
        }
      }

      boss.rig.root.position.copy(boss.pos);
      boss.rig.root.rotation.y = boss.yaw;
      boss.rig.bodyGroup.position.y = Math.abs(Math.sin(time * 5)) * 0.1;
    }
  }

  private updateTempleMode(dt: number, time: number): void {
    const res = this.templeWorld.update(dt, time, this.playerPos);
    if (res.trapHit && this.templeTrapCooldown <= 0) {
      this.templeTrapCooldown = 0.85;
      this.damagePlayer(18);
      this.addCallout('Lazer Tuzağı!', '#f43f5e');
    }
    this.templeTrapCooldown = Math.max(0, this.templeTrapCooldown - dt);

    // Update Parkour Checkpoints
    if (this.playerPos.z < -29 && this.templeCheckpointIdx < 1) {
      this.templeCheckpointIdx = 1;
      this.addCallout('Kontrol Noktası 1 Açıldı!', '#c084fc', true);
    }
    if (this.playerPos.z < -63 && this.templeCheckpointIdx < 2) {
      this.templeCheckpointIdx = 2;
      this.addCallout('İç Tapınak Sunağı: MORRO!', '#34d399', true);
    }

    // Update Elite Oni Warriors (Guarding Temple Courtyard & Parkour)
    for (const enemy of this.templeEnemies) {
      if (!enemy.alive) continue;
      const toPlayer = new THREE.Vector3(this.playerPos.x - enemy.pos.x, 0, this.playerPos.z - enemy.pos.z);
      const dist = toPlayer.length();
      const dir = dist > 0.01 ? toPlayer.clone().divideScalar(dist) : new THREE.Vector3(0, 0, 1);

      if (enemy.hitFlash > 0) {
        enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
        for (const m of enemy.rig.hitFlashMaterials) {
          m.emissive.set(enemy.hitFlash > 0 ? '#ffffff' : '#6d28d9');
          m.emissiveIntensity = enemy.hitFlash > 0 ? 1.2 : 0.25;
        }
      }

      // Only engage if player is on/near the same temple section
      if (Math.abs(this.playerPos.z - enemy.pos.z) < 16 && dist < 18) {
        enemy.yaw = Math.atan2(dir.x, dir.z);
        if (dist > 3.6) {
          enemy.pos.x += dir.x * 5.2 * dt;
          enemy.pos.z += dir.z * 5.2 * dt;
        }
        enemy.attackTimer -= dt;
        if (enemy.attackTimer <= 0) {
          enemy.attackTimer = 2.4;
          if (Math.random() < 0.55) {
            // Purple Shadow Slash Orbs
            for (const sp of [-0.2, 0, 0.2]) {
              const d = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), sp);
              this.spawnBossProjectile(
                new THREE.Vector3(enemy.pos.x, enemy.pos.y + 1.6, enemy.pos.z),
                d,
                14.5,
                22,
                '#a855f7'
              );
            }
          } else {
            // Heavy Ground Slam
            const slamPos = enemy.pos.clone();
            this.particles.addTelegraph(slamPos, 4.6, '#c084fc', 0.85, () => {
              if (this.mode !== 'temple') return;
              this.particles.spawnShockwave(slamPos, '#a855f7', 0.8, 6.2, 0.45);
              this.audio.playHit(true);
              if (Math.hypot(this.playerPos.x - slamPos.x, this.playerPos.z - slamPos.z) < 4.8 && Math.abs(this.playerPos.y - slamPos.y) < 1.8) {
                this.damagePlayer(25);
              }
            });
          }
        }
      }
      enemy.rig.root.position.copy(enemy.pos);
      enemy.rig.root.rotation.y = enemy.yaw;
    }

    // Update Final Temple Boss: MORRO (Master of Wind) at the Inner Sanctum!
    const morro = this.templeMorro;
    if (morro && morro.alive && this.playerPos.z < -61) {
      const toPlayer = new THREE.Vector3(this.playerPos.x - morro.pos.x, 0, this.playerPos.z - morro.pos.z);
      const dist = toPlayer.length();
      const dir = dist > 0.01 ? toPlayer.clone().divideScalar(dist) : new THREE.Vector3(0, 0, 1);

      if (morro.hitFlash > 0) {
        morro.hitFlash = Math.max(0, morro.hitFlash - dt);
        for (const m of morro.rig.hitFlashMaterials) {
          m.emissive.set(morro.hitFlash > 0 ? '#ffffff' : '#10b981');
          m.emissiveIntensity = morro.hitFlash > 0 ? 1.2 : 0.25;
        }
      }

      morro.rig.auraRing.rotation.z = -time * 1.8;

      if (morro.actionState === 'dash') {
        morro.actionTimer -= dt;
        morro.pos.x += morro.dashDir.x * 20 * dt;
        morro.pos.z += morro.dashDir.z * 20 * dt;
        morro.pos.x = THREE.MathUtils.clamp(morro.pos.x, -14, 14);
        morro.pos.z = THREE.MathUtils.clamp(morro.pos.z, -89, -66);
        if (dist < 2.2 && Math.abs(this.playerPos.y - morro.pos.y) < 2.2) {
          this.damagePlayer(26);
        }
        if (morro.actionTimer <= 0) {
          morro.actionState = 'chase';
        }
      } else {
        morro.yaw = Math.atan2(dir.x, dir.z);
        if (dist > 4.5) {
          morro.pos.x += dir.x * 6.8 * dt;
          morro.pos.z += dir.z * 6.8 * dt;
          morro.pos.x = THREE.MathUtils.clamp(morro.pos.x, -14, 14);
          morro.pos.z = THREE.MathUtils.clamp(morro.pos.z, -89, -66);
        }

        const walkPhase = time * 7;
        morro.rig.leftLeg.rotation.x = Math.sin(walkPhase) * 0.5;
        morro.rig.rightLeg.rotation.x = -Math.sin(walkPhase) * 0.5;
        morro.rig.rightArm.rotation.x = Math.sin(walkPhase) * 0.45 - 0.35;

        morro.attackTimer -= dt;
        if (morro.attackTimer <= 0) {
          morro.attackTimer = 2.05;
          const roll = Math.random();
          if (roll < 0.38) {
            // Cursed Ghost Wind Blades (deflectable!)
            this.setBossWarning('Morro: Lanetli Hayalet Kılıçları — Spinjitzu ile Saptır!');
            for (const sp of [-0.32, -0.1, 0.1, 0.32]) {
              const d = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), sp);
              this.spawnBossProjectile(
                new THREE.Vector3(morro.pos.x, morro.pos.y + 1.8, morro.pos.z),
                d,
                17,
                24,
                '#34d399'
              );
            }
          } else if (roll < 0.72) {
            // Wind Tornado Shockwave!
            this.setBossWarning('Morro: Rüzgar Kasırgası — Zıpla!');
            const mCenter = morro.pos.clone();
            this.particles.addTelegraph(mCenter, 9.5, '#10b981', 0.85, () => {
              if (this.mode !== 'temple') return;
              this.particles.spawnShockwave(mCenter, '#34d399', 1.0, 11.5, 0.55);
              this.audio.playSpinjitzu();
              if (Math.hypot(this.playerPos.x - mCenter.x, this.playerPos.z - mCenter.z) < 10.2 && this.playerPos.y < mCenter.y + 1.6) {
                this.damagePlayer(28);
              }
            });
          } else {
            // Ghost Air Dash
            this.setBossWarning('Morro: Hayalet Rüzgar Atılımı!');
            morro.dashDir.copy(dir);
            morro.actionState = 'dash';
            morro.actionTimer = 0.55;
          }
        }
      }

      morro.rig.root.position.copy(morro.pos);
      morro.rig.root.rotation.y = morro.yaw;
    }
  }

  private updateRiyuCompanion(dt: number, time: number): void {
    if (!this.riyuCompanionRig) return;

    const shouldShow =
      this.riyuRescued &&
      this.risingDragonTimer <= 0 &&
      (this.mode === 'dojo' ||
        this.mode === 'city' ||
        this.mode === 'temple' ||
        this.mode === 'temple_victory' ||
        this.mode === 'admin' ||
        this.mode === 'admin_victory' ||
        this.mode === 'tournament' ||
        this.mode === 'boss');

    this.riyuCompanionRig.root.visible = shouldShow;
    if (!shouldShow) return;

    if (this.ridingRiyu) {
      // Positioned directly beneath Wyldfyre!
      this.riyuCompanionRig.root.position.copy(this.playerPos);
      this.riyuCompanionRig.root.rotation.y = this.playerYaw;
      this.riyuCompanionRig.root.scale.setScalar(1.18);
    } else {
      // Cute floating companion following slightly behind/beside the ninja
      this.riyuCompanionRig.root.scale.setScalar(0.88);
      const targetPos = new THREE.Vector3(
        this.playerPos.x - Math.cos(this.playerYaw) * 2.1,
        this.playerPos.y + 1.45 + Math.sin(time * 3.5) * 0.25,
        this.playerPos.z + Math.sin(this.playerYaw) * 2.1
      );
      this.riyuCompanionPos.lerp(targetPos, Math.min(1, dt * 6));
      this.riyuCompanionRig.root.position.copy(this.riyuCompanionPos);
      this.riyuCompanionRig.root.rotation.y = this.playerYaw;
    }

    this.riyuCompanionRig.wings.forEach((w, idx) => {
      const side = idx === 0 ? -1 : 1;
      w.rotation.z = side * Math.sin(time * (this.ridingRiyu ? 14 : 9)) * 0.42;
    });
    this.riyuCompanionRig.tail.rotation.y = Math.sin(time * 7) * 0.28;
  }

  private updatePlayerRisingDragon(dt: number, time: number): void {
    if (this.risingDragonTimer <= 0 || !this.playerDragonRig) return;

    this.risingDragonTimer -= dt;
    this.risingDragonTickTimer -= dt;

    // Position the player's physical 3D Elemental Dragon right at the player's coordinates!
    this.playerDragonRig.root.position.set(this.playerPos.x, this.playerPos.y, this.playerPos.z);
    this.playerDragonRig.root.rotation.y = this.playerYaw;

    // Undulate serpentine dragon body segments & flap glowing wings!
    this.playerDragonRig.segments.forEach((seg, idx) => {
      seg.position.x = Math.sin(time * 13 - idx * 0.65) * 0.45;
      seg.position.y = Math.cos(time * 11 - idx * 0.55) * 0.25;
    });
    this.playerDragonRig.wings.forEach((w, idx) => {
      const side = idx % 2 === 0 ? -1 : 1;
      w.rotation.z = side * Math.sin(time * 15) * 0.5;
    });

    // Radiant dragon aura trail
    if (Math.random() < 0.85) {
      this.particles.spawn({
        pos: new THREE.Vector3(this.playerPos.x, this.playerPos.y, this.playerPos.z),
        vel: new THREE.Vector3((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 4),
        color: Math.random() > 0.5 ? this.risingDragonPrimary : this.risingDragonSecondary,
        size: 1.35,
        endSize: 0.1,
        life: 0.5,
        gravity: 0,
      });
    }

    // Continuous massive AoE dragon collision & sweep damage while flying through enemies!
    if (this.risingDragonTickTimer <= 0) {
      this.risingDragonTickTimer = 0.28;
      const tickDmg = Math.round(this.computeElementDamage() * 1.45 + this.computeMeleeDamage() * 0.7);
      if (this.mode === 'boss') {
        this.hitBossesInArea(this.playerPos, 5.4, tickDmg, true);
      } else if (this.mode === 'city') {
        this.hitCityEnemiesInArea(this.playerPos, 5.4, tickDmg, true);
      } else if (this.mode === 'temple') {
        this.hitTempleEnemiesInArea(this.playerPos, 5.4, tickDmg, true);
      } else if (this.mode === 'admin') {
        this.hitAdminEnemiesInArea(this.playerPos, 5.4, tickDmg, true);
      } else if (this.mode === 'tournament') {
        this.hitTournamentEnemiesInArea(this.playerPos, 5.4, tickDmg, true);
      } else if (this.mode === 'dojo') {
        this.hitDojoTargetsInArea(this.playerPos, 5.4, tickDmg, true);
      }
    }

    if (this.risingDragonTimer <= 0) {
      this.endRisingDragonTransform();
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
    const mainBosses = this.bossEntities.filter((b) => !b.isMinion);
    const bossHp = mainBosses.reduce((s, b) => s + b.hp, 0);
    const bossMaxHp = Math.max(1, mainBosses.reduce((s, b) => s + b.maxHp, 0));
    const bossSubUnits: BossUnitHud[] =
      this.bossEntities.length > 1
        ? this.bossEntities
            .filter((b) => b.alive || !b.isMinion)
            .slice(0, 4)
            .map((b) => ({ name: b.name, hp: b.hp, maxHp: b.maxHp }))
        : [];

    const mDef = CITY_MISSION_DEFS[Math.min(this.cityMissionIndex, CITY_MISSION_DEFS.length - 1)];
    const cityMission: CityMissionHud = {
      index: this.cityMissionIndex,
      total: CITY_MISSION_DEFS.length,
      title: mDef.title,
      objective: mDef.objective,
      progress: this.cityMissionProgress,
      target: mDef.target,
      completedAll: this.stats.cityMissionsCompleted >= CITY_MISSION_DEFS.length,
    };

    const templeProgress: TempleProgressHud = {
      stageName:
        this.templeCheckpointIdx === 0
          ? 'Tapınak Giriş Avlusu'
          : this.templeCheckpointIdx === 1
          ? 'Lazer & Çöken Köprü Parkuru'
          : 'İç Tapınak Sunağı — Morro',
      checkpointIndex: this.templeCheckpointIdx,
      eliteOnisRemaining: this.templeEnemies.filter((e) => e.alive).length,
      morroActive: Boolean(this.templeMorro && this.templeMorro.alive && this.playerPos.z < -61),
      morroHp: this.templeMorro ? Math.ceil(this.templeMorro.hp) : 0,
      morroMaxHp: this.templeMorro ? this.templeMorro.maxHp : 1550,
      riyuRescued: this.riyuRescued,
    };

    const adminStageLabels: Record<AdminPhase, { label: string; obj: string; spk: string | null; txt: string | null }> = {
      wave1: { label: 'Dalga 1/2 — Yönetim Muhafızları', obj: 'İmparatorluk Yönetim Muhafızlarını durdur!', spk: null, txt: null },
      wave2: { label: 'Dalga 2/2 — Kıdemli Çalışanlar', obj: 'Kıdemli Yönetim Çalışanlarını temizle!', spk: null, txt: null },
      mech_cutscene: {
        label: 'İMPARATORLUK SAVAŞ ROBOTU',
        obj: 'Dev Savaş Robotu devreye giriyor!',
        spk: 'YÖNETİM ÇALIŞANI',
        txt: '“Beni durduramayacaksınız! İmparatorluk Savaş Robotu tam güçte!”',
      },
      mech_boss: { label: 'Mini-Boss: Dev Robotlu Yönetim Çalışanı', obj: 'İmparatorluk Savaş Robotunu yok et!', spk: null, txt: null },
      ras_cutscene: {
        label: 'GÜÇLENMİŞ LORD RAS BASKINI!',
        obj: 'Lord Ras, Sora ve Arin’i esir aldı!',
        spk: 'GÜÇLENMİŞ LORD RAS',
        txt: '“Sora ve Arin artık benim esirim! Beni durdurabilecek tek bir gücünüz bile yok!”',
      },
      ras_boss: {
        label: 'Kritik Kurtarma Savaşı: Güçlenmiş Lord Ras',
        obj: 'Lloyd’un Nihai Birleşim Formuyla Lord Ras’ı yen ve Sora ile Arin’i kurtar!',
        spk: null,
        txt: null,
      },
      redemption_cutscene: {
        label: 'LORD RAS’IN AYDINLANMASI',
        obj: 'Sora ve Arin kurtuldu! Lord Ras takıma katılıyor!',
        spk: 'NİNJA LORD RAS',
        txt: '“Karanlık yol beni kör etti... Artık gücümü Ninjago ve takımınız için kullanacağım!”',
      },
    };
    const aMeta = adminStageLabels[this.adminPhase];
    const adminProgress: AdminProgressHud = {
      phase: this.adminPhase,
      stageLabel: aMeta.label,
      objective: aMeta.obj,
      enemiesRemaining: this.adminEnemies.filter((e) => e.alive).length,
      bossName: this.adminBoss && this.adminBoss.alive ? this.adminBoss.name : null,
      bossHp: this.adminBoss ? Math.ceil(this.adminBoss.hp) : 0,
      bossMaxHp: this.adminBoss ? this.adminBoss.maxHp : 1,
      cutsceneSpeaker: aMeta.spk,
      cutsceneText: aMeta.txt,
    };

    const lloydUltimateAvailable =
      this.mode === 'admin' &&
      this.adminPhase === 'ras_boss' &&
      this.selectedCharacterId === 'lloyd' &&
      !this.lloydUltimateUsed &&
      !this.lloydUltimateActive;

    const roundDef = TOURNAMENT_ROUNDS[Math.min(this.tournamentRoundIdx, TOURNAMENT_ROUNDS.length - 1)];
    const zilverUnit = this.tournamentPhase === 'all_out_assault' || this.tournamentPhase === 'zilver_invasion' || this.tournamentPhase === 'spirit_bomb_finale'
      ? this.tournamentEnemies[0]
      : null;
    const activeOpp = this.tournamentPhase === 'player_match' ? this.tournamentEnemies[0] : null;
    const isNight =
      this.tournamentPhase === 'night_chaos' ||
      this.tournamentPhase === 'zilver_invasion' ||
      this.tournamentPhase === 'all_out_assault' ||
      this.tournamentPhase === 'spirit_bomb_finale';

    const tournamentProgress: TournamentProgressHud = {
      roundNumber: Math.min(this.tournamentRoundIdx + 1, TOURNAMENT_ROUNDS.length + 1),
      totalRounds: TOURNAMENT_ROUNDS.length + 1,
      phase: this.tournamentPhase,
      isNight,
      title: zilverUnit ? 'BÜYÜK FİNAL: NİHAİ ZİLVER İSTİLASI!' : roundDef.title,
      subtitle: isNight ? 'Gece Kaosu — Karanlık Baskın' : 'Ruby’nin Elementler Turnuvası',
      fighterAName: this.spectatorFighterA ? this.spectatorFighterA.name : CHARACTER_MAP[this.selectedCharacterId].name,
      fighterAHp: this.spectatorFighterA ? Math.ceil(this.spectatorFighterA.hp) : Math.ceil(this.playerHp),
      fighterAMaxHp: this.spectatorFighterA ? this.spectatorFighterA.maxHp : this.playerMaxHp,
      fighterBName: this.spectatorFighterB
        ? this.spectatorFighterB.name
        : zilverUnit
        ? zilverUnit.name
        : activeOpp
        ? activeOpp.name
        : 'Gölge Suikastçıları',
      fighterBHp: this.spectatorFighterB
        ? Math.ceil(this.spectatorFighterB.hp)
        : zilverUnit
        ? Math.ceil(zilverUnit.hp)
        : activeOpp
        ? Math.ceil(activeOpp.hp)
        : this.tournamentEnemies.reduce((s, e) => s + e.hp, 0),
      fighterBMaxHp: this.spectatorFighterB
        ? this.spectatorFighterB.maxHp
        : zilverUnit
        ? zilverUnit.maxHp
        : activeOpp
        ? activeOpp.maxHp
        : Math.max(1, this.tournamentEnemies.reduce((s, e) => s + e.maxHp, 0)),
      nightEnemiesRemaining: this.tournamentEnemies.filter((e) => e.alive).length,
      cinematicSpectatorCam: this.spectatorCinematicCam,
      spiritBombCharge: this.spiritBombCharge,
      spiritBombReady:
        this.tournamentPhase === 'all_out_assault' &&
        (this.spiritBombCharge >= 100 || Boolean(zilverUnit && zilverUnit.hp <= zilverUnit.maxHp * 0.35)),
      rubyAnnouncement: this.rubyAnnouncement,
    };

    this.onHudUpdate({
      mode: this.mode,
      selectedCharacterId: this.selectedCharacterId,
      lloydForm: this.lloydForm,
      lloydTransformEnergy: this.lloydTransformEnergy,
      dragonFormActive: this.dragonFormActive,
      spiritFormActive: this.spiritFormActive,
      specialFormEnergy: this.specialFormEnergy,
      playerHp: Math.ceil(this.playerHp),
      playerMaxHp: this.playerMaxHp,
      elementalEnergy: this.elementalEnergy,
      dragonCharge: this.dragonCharge,
      comboCount: this.comboCount,
      spinjitzuActive: this.spinjitzuTimer > 0,
      dragonActive: this.risingDragonTimer > 0,
      dragonTimeLeft: Math.max(0, this.risingDragonTimer),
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
      cityMission,
      cityEndingStep: this.cityEndingStep,
      templeProgress,
      adminProgress,
      tournamentProgress,
      riyuRescued: this.riyuRescued,
      ridingRiyu: this.ridingRiyu,
      soraArinCaptured: this.soraArinCaptured,
      lloydUltimateAvailable,
      lloydUltimateActive: this.lloydUltimateActive,
      rasUnlocked: this.rasUnlocked,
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
      const avail = CHARACTERS.filter((c) => !c.unlockable || this.rasUnlocked);
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        const idx = avail.findIndex((c) => c.id === this.selectedCharacterId);
        this.selectCharacter(avail[(idx - 1 + avail.length) % avail.length].id);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        const idx = avail.findIndex((c) => c.id === this.selectedCharacterId);
        this.selectCharacter(avail[(idx + 1) % avail.length].id);
      } else if (e.code === 'KeyQ' || e.code === 'KeyT') {
        this.cycleLloydForm();
      } else if (e.code === 'KeyF') {
        this.toggleSpecialForm();
      }
      return;
    }

    if (this.isPlayableMode()) {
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
      } else if (e.code === 'KeyF') {
        this.toggleSpecialForm();
      } else if (e.code === 'KeyG') {
        this.toggleMountRiyu();
      } else if (e.code === 'KeyX') {
        if (this.mode === 'tournament') {
          this.triggerSpiritBombFinale();
        } else {
          this.activateLloydUltimate();
        }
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
    if (this.isPlayableMode()) {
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
