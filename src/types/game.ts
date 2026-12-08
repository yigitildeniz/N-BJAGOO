export type CharacterId =
  | 'emir'
  | 'aras'
  | 'lloyd'
  | 'kai'
  | 'nya'
  | 'zane'
  | 'cole'
  | 'jay'
  | 'wu'
  | 'sora'
  | 'arin'
  | 'wyldfyre'
  | 'ras'
  | 'yigit'
  | 'selcuk'
  | 'jayou';

export type LloydFormId = 'normal' | 'golden' | 'oni' | 'golden_oni';

export type WeaponType =
  | 'dual_cyber_katanas'
  | 'elemental_spear'
  | 'dao_sword'
  | 'fire_katana'
  | 'water_trident'
  | 'ice_shurikens'
  | 'earth_scythe'
  | 'lightning_nunchucks'
  | 'bo_staff'
  | 'tech_blade'
  | 'hook_katana'
  | 'flame_gauntlets'
  | 'tiger_hammer_katana'
  | 'cyber_data_blades'
  | 'plasma_spark_daggers'
  | 'storm_glaive';

export type HeadgearType =
  | 'ninja_hood'
  | 'bamboo_hat'
  | 'tech_visor'
  | 'arin_hood'
  | 'wild_hair'
  | 'oni_mask'
  | 'golden_hood'
  | 'tiger_headband';

export interface CharacterConfig {
  id: CharacterId;
  name: string;
  title: string;
  elementName: string;
  badgeText: string;
  description: string;
  weaponName: string;
  weaponType: WeaponType;
  elementBallName: string;
  spinjitzuName: string;
  dragonName: string;
  headgear: HeadgearType;
  colors: {
    primary: string;      // Main gi / armor
    secondary: string;    // Accent sash / trims
    skin: string;         // Minifigure head/hands skin tone
    eyes: string;         // Glowing eye color
    aura: string;         // Elemental aura & Spinjitzu main
    auraSecondary: string;// Secondary energy tint
    weapon: string;       // Weapon blade/head glow
    dragonPrimary: string;
    dragonSecondary: string;
  };
  stats: {
    hp: number;       // Base HP
    attack: number;   // Base melee attack
    element: number;  // Base elemental power
    speed: number;    // Movement speed
  };
  isLloyd?: boolean;
  hasDragonForm?: boolean;
  hasSpiritForm?: boolean;
  unlockable?: boolean;
}

export interface LloydFormConfig {
  id: LloydFormId;
  name: string;
  shortName: string;
  description: string;
  attackMultiplier: number;
  elementMultiplier: number;
  speedMultiplier: number;
  drainPerSecond: number;
  colors: {
    primary: string;
    secondary: string;
    skin: string;
    eyes: string;
    aura: string;
    auraSecondary: string;
    weapon: string;
    dragonPrimary: string;
    dragonSecondary: string;
  };
  hasOniHorns: boolean;
  isGoldenOni: boolean;
}

export type BossId =
  | 'normal_oni'
  | 'beatrix'
  | 'forbidden_five'
  | 'lord_ras'
  | 'lord_garmadon'
  | 'zilver'
  | 'morro';

export interface BossConfig {
  id: BossId;
  stageNumber: number;
  name: string;
  subtitle: string;
  introQuote: string;
  defeatQuote: string;
  maxHp: number;
  damage: number;
  speed: number;
  scale: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  ambientColor: string;
  isTrio?: boolean;
  isFinalBoss?: boolean;
}

export type GameMode =
  | 'lobby'
  | 'dojo'
  | 'boss_intro'
  | 'boss'
  | 'boss_victory'
  | 'defeat'
  | 'ending'
  | 'city'
  | 'city_ending'
  | 'temple'
  | 'temple_victory'
  | 'admin'
  | 'admin_victory'
  | 'tournament'
  | 'tournament_victory';

export type TournamentPhase =
  | 'player_match'
  | 'spectator_match'
  | 'night_chaos'
  | 'zilver_invasion'
  | 'all_out_assault'
  | 'spirit_bomb_finale';

export interface TournamentProgressHud {
  roundNumber: number;
  totalRounds: number;
  phase: TournamentPhase;
  isNight: boolean;
  title: string;
  subtitle: string;
  fighterAName: string;
  fighterAHp: number;
  fighterAMaxHp: number;
  fighterBName: string;
  fighterBHp: number;
  fighterBMaxHp: number;
  nightEnemiesRemaining: number;
  cinematicSpectatorCam: boolean;
  spiritBombCharge: number; // 0..100 during all_out_assault
  spiritBombReady: boolean;
  rubyAnnouncement: string | null;
}

export type AdminPhase =
  | 'wave1'
  | 'wave2'
  | 'mech_cutscene'
  | 'mech_boss'
  | 'ras_cutscene'
  | 'ras_boss'
  | 'redemption_cutscene';

export interface AdminProgressHud {
  phase: AdminPhase;
  stageLabel: string;
  objective: string;
  enemiesRemaining: number;
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
  cutsceneSpeaker: string | null;
  cutsceneText: string | null;
}

export interface TempleProgressHud {
  stageName: string;
  checkpointIndex: number;
  eliteOnisRemaining: number;
  morroActive: boolean;
  morroHp: number;
  morroMaxHp: number;
  riyuRescued: boolean;
}

export interface CityMissionHud {
  index: number;      // 0..3
  total: number;      // 4
  title: string;
  objective: string;
  progress: number;
  target: number;
  completedAll: boolean;
}

export interface TrainingUpgrades {
  hpLevel: number;
  weaponLevel: number;
  elementLevel: number;
  chiPoints: number;
  totalTrainingHits: number;
}

export interface FloatingCallout {
  id: number;
  text: string;
  color: string;
  isBig?: boolean;
}

export interface BossUnitHud {
  name: string;
  hp: number;
  maxHp: number;
}

export interface HudState {
  mode: GameMode;
  selectedCharacterId: CharacterId;
  lloydForm: LloydFormId;
  lloydTransformEnergy: number; // 0..100
  dragonFormActive: boolean;
  spiritFormActive: boolean;
  specialFormEnergy: number;    // 0..100 for Dragon Form / Spirit Form
  playerHp: number;
  playerMaxHp: number;
  elementalEnergy: number;      // 0..100 (for Elemental Ball & Spinjitzu)
  dragonCharge: number;         // 0..100 (for Rising Dragon)
  comboCount: number;
  spinjitzuActive: boolean;
  dragonActive: boolean;
  dragonTimeLeft: number;
  cooldowns: {
    melee: number;
    ball: number;
    spinjitzu: number;
    dragon: number;
    dash: number;
  };
  upgrades: TrainingUpgrades;
  currentBossIndex: number; // 0..5
  bossName: string;
  bossSubtitle: string;
  bossQuote: string;
  bossHp: number;
  bossMaxHp: number;
  bossPhase: number;
  bossSubUnits: BossUnitHud[];
  bossTelegraphWarning: string | null;
  endingStep: 'shower' | 'wu_approach' | 'wu_dialogue' | 'summary';
  cityMission: CityMissionHud;
  cityEndingStep: 'approaching' | 'slowmo_leap' | 'flash' | 'credits';
  templeProgress: TempleProgressHud;
  adminProgress: AdminProgressHud;
  tournamentProgress: TournamentProgressHud;
  riyuRescued: boolean;
  ridingRiyu: boolean;
  soraArinCaptured: boolean;
  lloydUltimateAvailable: boolean;
  lloydUltimateActive: boolean;
  rasUnlocked: boolean;
  stats: {
    elapsedSeconds: number;
    bossesDefeated: number;
    maxCombo: number;
    projectilesDeflected: number;
    dragonsSummoned: number;
    cityMissionsCompleted: number;
  };
  muted: boolean;
  callouts: FloatingCallout[];
}
