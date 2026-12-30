import * as THREE from 'three';
import { GameAudio } from '../core/audio';
import {
  ALL_SKILLS,
  CLASS_DEFINITIONS,
  createClassStarterWeapon,
  createMedusaRewardWeapon,
  getClassSkills,
} from '../core/classes';
import {
  COMBO_MULTIPLIERS,
  FOURTH_HIT_KNOCKBACK,
  applyDamageReduction,
  applyXpGain,
  calculateDamage,
  calculateSkillDamage,
  computeKnockbackDisplacement,
  computeLifesteal,
  computeReflectDamage,
  getPlayerTotalStats,
  getXpToNextLevel,
  isBackstabAngle,
  isInConeAoE,
  rollCrit,
} from '../core/combat';
import { DungeonManager, type DungeonEvent } from '../core/dungeonManager';
import { applyStatusEffect, getMobSpeedMultiplier, tickStatusEffects } from '../core/statusEffects';
import { attemptDeliverSample, BIOLOGIST_STAGES } from '../core/biologist';
import { FishingController, openOyster } from '../core/fishing';
import { clearSave, hasSavedGame, loadGame, saveGame } from '../core/saveManager';
import {
  attemptReadSkillBook,
  attemptReadSoulStone,
  formatSkillLevel,
  getAlignmentInfo,
  getSkillMultiplier,
  getSkillRankTier,
  spendSkillPoint,
} from '../core/skillProgression';
import {
  attemptInsertStone,
  cleanBrokenSockets,
  createEmptySockets,
  createSpiritStone,
  ensureSockets,
} from '../core/sockets';
import {
  attemptUpgrade,
  createBazaarScimitar,
  createConsumable,
  createMoonlightYatagan,
  createRustyKnife,
  createStarterArmor,
  createSteelVest,
  formatWeaponName,
  genItemId,
  getRequiredPearlForTarget,
  getWeaponGlowTier,
  rollWeaponBonuses,
  SHOP_CATALOG,
  type UpgradeResult,
} from '../core/upgrade';
import {
  AI_STALL_RESTOCK_MS,
  createAiStalls,
  evaluateAiBuyerDecision,
  calculateFairPrice,
} from '../core/marketSystem';
import {
  acceptQuest,
  claimQuestReward,
  createInitialQuestState,
  recordQuestEvent,
  syncAvailableQuests,
  type QuestEvent,
} from '../core/questManager';
import {
  rollLv30InnateStats,
  rollRandomLv30Weapon,
} from '../core/specialWeapons';
import {
  INVENTORY_SLOTS,
  MAX_ACTIVE_MOBS,
  SAFE_ZONE_HALF,
  SHORELINE_Z,
  WORLD_HALF,
  type ActiveStatusEffect,
  type AiStallState,
  type BossState,
  type ChatLogEntry,
  type ClassId,
  type ConsumableItem,
  type ConsumableType,
  type FloatingText,
  type GraphicsQuality,
  type HudSnapshot,
  type InventoryItem,
  type LootDrop,
  type MarketListing,
  type MetinStoneState,
  type MinimapEntity,
  type MobState,
  type MobTemplate,
  type MobType,
  type NpcInfo,
  type PlayerStallState,
  type PlayerState,
  type ProjectileState,
  type ProjectedLootLabel,
  type ProjectedNameplate,
  type SkillBookItem,
  type SkillCooldownState,
  type SkillDefinition,
  type SkillId,
  type StoneType,
  type TargetInfo,
  type ToastMessage,
  type WeaponItem,
  type ZoneId,
  type ZoneLoadingState,
} from '../types/game';
import { IstanbulScene } from '../world/istanbulScene';
import { createCrackedGroundTexture, createMetinTexture } from '../world/textures';
import {
  CISTERN_SMITH_NPC,
  FLOOR5_SEAL_POSITIONS,
  FLOOR8_GORGON_POS,
} from '../world/yerebatanDungeon';
import { ZONE_METADATA } from '../world/zoneManager';
import { disposeObjectTree } from '../world/zones/zoneTypes';
import {
  computeMedusaPose,
  createMedusaBossState,
  MEDUSA_GAZE_HALF_ANGLE,
  MEDUSA_GAZE_RANGE,
  MEDUSA_GAZE_STUN_SEC,
  updateMedusaBossAI,
} from './bossAI';
import { MountSystem } from './mountSystem';
import {
  HitFlashPool,
  LightningBoltVfx,
  RipplePool,
  SkillVortexVfx,
  WeaponRibbonTrail,
} from './vfx';

const FIXED_DT = 1 / 60;
const MAX_DELTA = 0.05;
const PARTICLE_POOL_SIZE = 380;
const METIN_COUNT = 3;
const LOOT_PICKUP_RANGE = 5.5;
const BRAVERY_CAPE_RANGE = 28;
const HITSTOP_DURATION = 0.04;

export const SKILLS: SkillDefinition[] = ALL_SKILLS;

export const MOB_TEMPLATES: Record<MobType, MobTemplate> = {
  wolf: {
    type: 'wolf',
    name: 'Yozlaşmış Sokak Kurdu',
    level: 3,
    maxHp: 175,
    atk: 19,
    def: 7,
    speed: 4.8,
    aggroRange: 10.5,
    attackRange: 2.0,
    attackCooldown: 1.25,
    xpReward: 38,
    yangMin: 35,
    yangMax: 75,
    radius: 0.72,
    color: 0x5c4c46,
    accentColor: 0xff3b3b,
  },
  ghost_guard: {
    type: 'ghost_guard',
    name: 'Sur Muhafızı Hayaleti',
    level: 7,
    maxHp: 340,
    atk: 31,
    def: 15,
    speed: 3.6,
    aggroRange: 11.5,
    attackRange: 2.35,
    attackCooldown: 1.5,
    xpReward: 78,
    yangMin: 80,
    yangMax: 165,
    radius: 0.82,
    color: 0x4b7f8c,
    accentColor: 0x8af2ff,
  },
  dark_janissary: {
    type: 'dark_janissary',
    name: 'Karanlık Yeniçeri',
    level: 12,
    maxHp: 620,
    atk: 46,
    def: 26,
    speed: 3.1,
    aggroRange: 12.5,
    attackRange: 2.55,
    attackCooldown: 1.75,
    xpReward: 145,
    yangMin: 180,
    yangMax: 340,
    radius: 0.94,
    color: 0x3b1824,
    accentColor: 0xff8c2b,
  },
  // Yerebatan Dungeon Mobs
  drowned_soldier: {
    type: 'drowned_soldier',
    name: 'Boğulmuş Asker',
    level: 10,
    maxHp: 310,
    atk: 26,
    def: 12,
    speed: 3.5,
    aggroRange: 18,
    attackRange: 2.2,
    attackCooldown: 1.45,
    xpReward: 65,
    yangMin: 60,
    yangMax: 130,
    radius: 0.8,
    color: 0x2a5460,
    accentColor: 0x52ffe8,
  },
  cistern_officer: {
    type: 'cistern_officer',
    name: 'Sarnıç Subayı',
    level: 14,
    maxHp: 1650,
    atk: 42,
    def: 22,
    speed: 3.6,
    aggroRange: 22,
    attackRange: 2.7,
    attackCooldown: 1.5,
    xpReward: 320,
    yangMin: 350,
    yangMax: 600,
    radius: 1.15,
    color: 0x23424c,
    accentColor: 0xffb74d,
    isBoss: true,
  },
  dark_captain: {
    type: 'dark_captain',
    name: 'Karanlık Kaptan',
    level: 16,
    maxHp: 2200,
    atk: 48,
    def: 26,
    speed: 3.5,
    aggroRange: 22,
    attackRange: 2.8,
    attackCooldown: 1.45,
    xpReward: 420,
    yangMin: 450,
    yangMax: 750,
    radius: 1.2,
    color: 0x3b1838,
    accentColor: 0xff4dff,
    isBoss: true,
  },
  petrified_guard: {
    type: 'petrified_guard',
    name: 'Taşlaşmış Muhafız',
    level: 15,
    maxHp: 460,
    atk: 34,
    def: 20,
    speed: 3.2,
    aggroRange: 24,
    attackRange: 2.4,
    attackCooldown: 1.55,
    xpReward: 95,
    yangMin: 90,
    yangMax: 180,
    radius: 0.88,
    color: 0x73736e,
    accentColor: 0x76ff03,
  },
  inverted_medusa: {
    type: 'inverted_medusa',
    name: 'Ters Medusa (Boss)',
    level: 22,
    maxHp: 9200,
    atk: 64,
    def: 30,
    speed: 2.9,
    aggroRange: 40,
    attackRange: 3.4,
    attackCooldown: 1.6,
    xpReward: 1800,
    yangMin: 2000,
    yangMax: 4000,
    radius: 2.0,
    color: 0x2a4538,
    accentColor: 0x39ff14,
    isBoss: true,
  },
  // Bakırköy–Yedikule (2. Köy)
  black_wind_maniac: {
    type: 'black_wind_maniac',
    name: 'Siyah Rüzgâr Delisi',
    level: 22,
    maxHp: 980,
    atk: 62,
    def: 28,
    speed: 4.5,
    aggroRange: 13,
    attackRange: 2.3,
    attackCooldown: 1.35,
    xpReward: 260,
    yangMin: 260,
    yangMax: 480,
    radius: 0.85,
    color: 0x2b2d3c,
    accentColor: 0xff6f4a,
  },
  black_wind_archer: {
    type: 'black_wind_archer',
    name: 'Siyah Rüzgâr Okçusu',
    level: 25,
    maxHp: 880,
    atk: 72,
    def: 24,
    speed: 3.4,
    aggroRange: 17,
    attackRange: 12.5,
    attackCooldown: 2.1,
    xpReward: 310,
    yangMin: 300,
    yangMax: 560,
    radius: 0.82,
    color: 0x1e2c30,
    accentColor: 0xffcc52,
    ranged: true,
  },
  savage_infantry: {
    type: 'savage_infantry',
    name: 'Vahşi Piyade',
    level: 28,
    maxHp: 1450,
    atk: 84,
    def: 38,
    speed: 3.6,
    aggroRange: 13.5,
    attackRange: 2.55,
    attackCooldown: 1.5,
    xpReward: 410,
    yangMin: 400,
    yangMax: 720,
    radius: 0.94,
    color: 0x4b2420,
    accentColor: 0xff3b3b,
  },
  savage_kabadayi: {
    type: 'savage_kabadayi',
    name: 'Vahşi Kabadayı (Mini-Boss)',
    level: 32,
    maxHp: 5600,
    atk: 112,
    def: 46,
    speed: 3.8,
    aggroRange: 18,
    attackRange: 3.0,
    attackCooldown: 1.45,
    xpReward: 1650,
    yangMin: 2400,
    yangMax: 4200,
    radius: 1.35,
    color: 0x5c1824,
    accentColor: 0xffd24c,
    isBoss: true,
  },
  // Rumeli Hisarı Vadisi
  hisar_shadow_archer: {
    type: 'hisar_shadow_archer',
    name: 'Hisar Gölge Okçusu',
    level: 34,
    maxHp: 1680,
    atk: 102,
    def: 42,
    speed: 3.6,
    aggroRange: 18,
    attackRange: 13.5,
    attackCooldown: 2.0,
    xpReward: 560,
    yangMin: 520,
    yangMax: 920,
    radius: 0.85,
    color: 0x223845,
    accentColor: 0x76eaff,
    ranged: true,
  },
  black_hisar_janissary: {
    type: 'black_hisar_janissary',
    name: 'Siyah Hisar Yeniçerisi',
    level: 42,
    maxHp: 2450,
    atk: 128,
    def: 56,
    speed: 3.5,
    aggroRange: 15,
    attackRange: 2.65,
    attackCooldown: 1.55,
    xpReward: 840,
    yangMin: 780,
    yangMax: 1350,
    radius: 0.98,
    color: 0x1a1e2e,
    accentColor: 0xc06cff,
  },
  hisar_chieftain: {
    type: 'hisar_chieftain',
    name: 'Hisar Reisi (Boss)',
    level: 50,
    maxHp: 13500,
    atk: 165,
    def: 68,
    speed: 3.4,
    aggroRange: 24,
    attackRange: 3.3,
    attackCooldown: 1.5,
    xpReward: 4200,
    yangMin: 7500,
    yangMax: 13500,
    radius: 1.65,
    color: 0x261a38,
    accentColor: 0xffd700,
    isBoss: true,
  },
  // Belgrad Ormanı (Kızıl Orman)
  red_ghost_willow: {
    type: 'red_ghost_willow',
    name: 'Kızıl Hayalet Söğüt',
    level: 62,
    maxHp: 3900,
    atk: 185,
    def: 76,
    speed: 3.5,
    aggroRange: 15,
    attackRange: 2.8,
    attackCooldown: 1.6,
    xpReward: 1450,
    yangMin: 1400,
    yangMax: 2400,
    radius: 1.15,
    color: 0x6b281c,
    accentColor: 0xff8a4c,
  },
  corrupted_dryad: {
    type: 'corrupted_dryad',
    name: 'Yozlaşmış Orman Dryadı',
    level: 68,
    maxHp: 4600,
    atk: 215,
    def: 84,
    speed: 4.1,
    aggroRange: 16,
    attackRange: 2.7,
    attackCooldown: 1.45,
    xpReward: 1850,
    yangMin: 1800,
    yangMax: 3100,
    radius: 1.0,
    color: 0x7c1d2e,
    accentColor: 0xff5252,
  },
  red_evil_tree: {
    type: 'red_evil_tree',
    name: 'Kızıl Kötü Ağaç',
    level: 75,
    maxHp: 6800,
    atk: 260,
    def: 98,
    speed: 3.0,
    aggroRange: 16,
    attackRange: 3.2,
    attackCooldown: 1.75,
    xpReward: 2650,
    yangMin: 2800,
    yangMax: 4800,
    radius: 1.38,
    color: 0x421a14,
    accentColor: 0xff2b2b,
  },
};

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
  gravity: number;
}

interface PendingStrike {
  delay: number;
  comboMult: number;
  range: number;
  halfAngle: number;
  isHeavy: boolean;
  knockback: number;
  stunDuration?: number;
  useUnifiedSkill?: boolean;
  primaryPower?: number;
  armorPen?: number;
  bonusCrit?: number;
}

export type ShowcaseAnimId =
  | 'idle'
  | 'walk'
  | 'run'
  | 'hit'
  | 'death'
  | 'combo_1'
  | 'combo_2'
  | 'combo_3'
  | 'combo_4'
  | 'combo_full'
  | 'skill_1'
  | 'skill_2'
  | 'skill_3'
  | 'skill_4'
  | 'mount_idle'
  | 'mount_gallop'
  | 'mount_charge'
  | 'mount_stomp'
  | 'blacksmith'
  | 'fishing'
  | 'level_up';

export type ShowcaseCameraPreset = 'closeup' | 'front' | 'side' | 'back' | 'shoulder';

export interface ShowcasePlayOptions {
  loop?: boolean;
  speed?: number;
  reset?: boolean;
}

export interface ShowcaseState {
  active: boolean;
  animId: ShowcaseAnimId;
  classId: ClassId;
  weaponPlus: number;
  speed: number;
  paused: boolean;
  loop: boolean;
  progress: number;
  duration: number;
  cameraPreset: ShowcaseCameraPreset;
}

interface PlayerRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  capePivot: THREE.Group;
  capeLowerPivot: THREE.Group;
  coatMat: THREE.MeshStandardMaterial;
  sashMat: THREE.MeshStandardMaterial;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  weaponGroupRight: THREE.Group;
  weaponGroupLeft: THREE.Group;
  bladeMat: THREE.MeshStandardMaterial;
  auraMesh: THREE.Mesh;
  nazarRing: THREE.Mesh;
  swingArc: THREE.Mesh;
  beamMesh: THREE.Mesh;
  levelPillar: THREE.Mesh;
  weaponLight: THREE.PointLight;
  anvilGroup: THREE.Group;
  smithHammerGroup: THREE.Group;
  fishingRodGroup: THREE.Group;
  showcasePedestal: THREE.Group;
  showcaseLight: THREE.PointLight;
}

interface MobVisual {
  group: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  hpFill: THREE.Mesh;
  stunRing: THREE.Mesh;
  leftLeg?: THREE.Object3D;
  rightLeg?: THREE.Object3D;
  torso?: THREE.Object3D;
  head?: THREE.Object3D;
  weapon?: THREE.Object3D;
  tail?: THREE.Object3D;
  coil?: THREE.Object3D;
  crownSpikes?: THREE.Object3D[];
  eyeMats?: THREE.MeshBasicMaterial[];
  attackAnimTimer?: number;
}

interface MetinVisual {
  group: THREE.Group;
  crystal: THREE.Mesh;
  crystalMat: THREE.MeshStandardMaterial;
  swirlRing: THREE.Mesh;
  swirlRing2: THREE.Mesh;
  shards: THREE.Mesh[];
  glowLight: THREE.PointLight;
  trueHintRing?: THREE.Mesh;
}

interface LootVisual {
  group: THREE.Group;
  core: THREE.Mesh;
}

interface ProjectileVisual {
  mesh: THREE.Mesh;
}

declare global {
  interface Window {
    __METIN2_GAME__?: {
      getSnapshot: () => HudSnapshot;
      setClass: (classId: ClassId) => void;
      enterDungeon: () => void;
      exitDungeon: () => void;
      skipFloor: () => void;
      teleportPlayer: (x: number, z: number) => void;
      spawnWaveTest: () => void;
      grantTestResources: () => void;
    };
  }
}

export class GameEngine {
  public readonly world: IstanbulScene;
  public readonly audio: GameAudio;
  public readonly dungeon = new DungeonManager();

  private readonly onSnapshot: (snapshot: HudSnapshot) => void;
  private readonly onNpcInteract?: (npc: NpcInfo) => void;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private accumulator = 0;
  private snapshotTimer = 0;
  private fpsFrames = 0;
  private fpsTimer = 0;
  private currentFps = 60;
  private elapsed = 0;

  private zone: ZoneId = 'surici';
  private player: PlayerState;
  private readonly playerRig: PlayerRig;
  private inputKeys = new Set<string>();
  private attackHeld = false;
  private uiBlocked = false;

  // Combat state
  private comboStep = 0;
  private attackCooldown = 0;
  private comboResetTimer = 0;
  private hitstopTimer = 0;
  private swingAnimTimer = 0;
  private whirlAnimTimer = 0;
  private dashTimer = 0;
  private dashDirX = 0;
  private dashDirZ = 0;
  private dashSpeed = 24;
  private dashMultiHit = false;
  private dashHitIds = new Set<string>();
  private beamTimer = 0;
  private levelPillarTimer = 0;
  private shockwaveRing: THREE.Mesh;
  private shockwaveRing2: THREE.Mesh;
  private shockwaveTimer = 0;
  private waterStepTimer = 0;
  private pendingStrikes: PendingStrike[] = [];

  // Boss Telegraph Cone Mesh (Ters Medusa Taş Bakış)
  private readonly telegraphGroup = new THREE.Group();
  private readonly telegraphOutline: THREE.Mesh;
  private readonly telegraphFill: THREE.Mesh;
  private medusaBoss: BossState | null = null;

  private skillCooldowns: Record<SkillId, SkillCooldownState>;

  // Entities
  private mobs: MobState[] = [];
  private mobVisuals = new Map<string, MobVisual>();
  private metins: MetinStoneState[] = [];
  private metinVisuals = new Map<string, MetinVisual>();
  private lootDrops: LootDrop[] = [];
  private lootVisuals = new Map<string, LootVisual>();
  private projectiles: ProjectileState[] = [];
  private projectileVisuals = new Map<string, ProjectileVisual>();
  private metinRespawnTimers: number[] = [];
  private packRespawnTimer = 0;

  // Saved overworld position when entering Yerebatan
  private savedOverworldPos = { x: 0, z: -10 };

  // Floating feedback & stats
  private floatingTexts: FloatingText[] = [];
  private toasts: ToastMessage[] = [];
  private lastTargetId: string | null = null;
  private lastTargetKind: 'mob' | 'metin' | 'boss' | null = null;
  private kills = 0;
  private metinsDestroyed = 0;
  private idCounter = 1;

  private readonly metinTex: THREE.CanvasTexture;
  private readonly crackedGroundTex: THREE.CanvasTexture;
  private readonly particleMesh: THREE.InstancedMesh;
  private readonly particles: Particle[] = [];
  private readonly ribbonTrail: WeaponRibbonTrail;
  private readonly leftRibbonTrail: WeaponRibbonTrail;
  private readonly hitFlashPool: HitFlashPool;
  private readonly ripplePool: RipplePool;
  private readonly lightningVfx: LightningBoltVfx;
  private readonly vortexVfx: SkillVortexVfx;
  public readonly mountSystem = new MountSystem();
  public readonly fishingCtrl = new FishingController();
  public readonly loadedFromSave: boolean;
  public onOpenPlayerStall?: () => void;
  private chatLog: ChatLogEntry[] = [];
  private autoSaveTimer = 0;
  private horseChargeCd = 0;
  private horseStompCd = 0;
  private hitFlinchTimer = 0;
  private deathAnimTimer = 0;
  private activeSkillAnimId: SkillId | null = null;
  private activeSkillAnimTimer = 0;
  private activeSkillAnimDuration = 0.6;
  private lastComboPlayed = 0;
  private medusaVortexTimer = 0;
  private footstepDustTimer = 0;
  private showcaseBurstFlag = false;
  private showcaseBurstFlag2 = false;
  private showcaseBurstFlag3 = false;

  // 3D Animation Showcase state
  private showcaseActive = false;
  private showcaseAnimId: ShowcaseAnimId = 'idle';
  private showcaseClassId: ClassId = 'kabadayi';
  private showcaseWeaponPlus = 9;
  private showcaseSpeed = 1.0;
  private showcasePaused = false;
  private showcaseLoop = true;
  private showcaseTime = 0;
  private showcaseCameraPreset: ShowcaseCameraPreset = 'closeup';
  private showcaseYaw = 0.52;
  private showcasePitch = 0.24;
  private showcaseDistance = 6.2;
  private showcaseTargetYaw = 0.52;
  private showcaseTargetPitch = 0.24;
  private showcaseTargetDistance = 6.2;
  private showcaseSavedState: {
    classId: ClassId;
    weaponPlus: number;
    position: { x: number; z: number };
    rotationY: number;
    mounted: boolean;
    fishingActive: boolean;
    bodyVisible: boolean;
    stallVisible: boolean;
    isDead: boolean;
    uiBlocked: boolean;
  } | null = null;

  private readonly tempHilt = new THREE.Vector3();
  private readonly tempTip = new THREE.Vector3();
  private readonly tempLeftHilt = new THREE.Vector3();
  private readonly tempLeftTip = new THREE.Vector3();
  private readonly dummy = new THREE.Object3D();
  private readonly tempColor = new THREE.Color();

  // Phase 5 Multi-Zone, Market, & Quest states
  private lastOverworldZone: ZoneId = 'surici';
  private loadingOverlay: ZoneLoadingState | null = null;
  private loadingTimer = 0;
  private bossRespawnTimers: Array<{ type: MobType; x: number; z: number; remaining: number }> = [];
  private playerStall: PlayerStallState = {
    active: false,
    title: 'Suriçi Ucuz Pazar',
    listings: [],
    earnedYang: 0,
    speedMultiplier: 1,
    lastBubble: null,
  };
  private playerStallMesh: THREE.Group;
  private aiStalls: AiStallState[] = createAiStalls();
  private aiShopperMeshes: Array<{ group: THREE.Group; angle: number; dist: number; phase: number }> = [];
  private aiBuyerTimer = 3.5;

  constructor(
    container: HTMLElement,
    onSnapshot: (snapshot: HudSnapshot) => void,
    onNpcInteract?: (npc: NpcInfo) => void,
  ) {
    this.onSnapshot = onSnapshot;
    this.onNpcInteract = onNpcInteract;
    this.world = new IstanbulScene(container);
    this.audio = new GameAudio();
    this.ribbonTrail = new WeaponRibbonTrail(this.world.scene);
    this.leftRibbonTrail = new WeaponRibbonTrail(this.world.scene);
    this.hitFlashPool = new HitFlashPool(this.world.scene, 14);
    this.ripplePool = new RipplePool(this.world.scene, 18);
    this.lightningVfx = new LightningBoltVfx(this.world.scene);
    this.vortexVfx = new SkillVortexVfx(this.world.scene);

    this.metinTex = createMetinTexture();
    this.crackedGroundTex = createCrackedGroundTexture();

    this.skillCooldowns = this.createEmptyCooldowns();
    const saved = loadGame();
    if (saved) {
      this.player = saved.player;
      this.kills = saved.kills;
      this.metinsDestroyed = saved.metinsDestroyed;
      this.world.setGraphicsQuality(saved.graphicsQuality);
      this.zone = saved.currentZone ?? 'surici';
      this.lastOverworldZone = this.zone === 'yerebatan' ? 'surici' : this.zone;
      this.loadedFromSave = true;
    } else {
      this.player = this.createInitialPlayerState('kabadayi');
      this.loadedFromSave = false;
    }
    if (!this.player.quests) {
      this.player.quests = createInitialQuestState();
    }
    this.player.quests = syncAvailableQuests(
      this.player.quests,
      this.player.level,
      this.hasAnyLv30Weapon(),
    );

    this.playerRig = this.buildPlayerRig();
    this.playerRig.root.add(this.mountSystem.group);
    this.mountSystem.setMounted(Boolean(this.player.horse?.mounted));
    this.playerStallMesh = this.buildPlayerStallMesh();
    this.playerStallMesh.visible = false;
    this.playerRig.root.add(this.playerStallMesh);
    this.world.scene.add(this.playerRig.root);
    this.applyClassVisuals(this.player.classId);
    this.updateWeaponVisual();

    // Expanding shockwave rings (Martı Simidi & Medusa Vortex)
    this.shockwaveRing = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 1.0, 40),
      new THREE.MeshBasicMaterial({
        color: 0xffd24c,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    this.shockwaveRing.rotation.x = -Math.PI / 2;
    this.shockwaveRing.position.y = 0.25;
    this.world.scene.add(this.shockwaveRing);

    this.shockwaveRing2 = this.shockwaveRing.clone();
    this.shockwaveRing2.material = (this.shockwaveRing.material as THREE.MeshBasicMaterial).clone();
    this.world.scene.add(this.shockwaveRing2);

    // Boss Telegraph Cone (60 deg, 12m length)
    this.telegraphGroup.visible = false;
    const coneGeo = new THREE.CircleGeometry(
      MEDUSA_GAZE_RANGE,
      28,
      Math.PI / 2 - MEDUSA_GAZE_HALF_ANGLE,
      MEDUSA_GAZE_HALF_ANGLE * 2,
    );
    this.telegraphOutline = new THREE.Mesh(
      coneGeo,
      new THREE.MeshBasicMaterial({
        color: 0x39ff14,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.telegraphOutline.rotation.x = -Math.PI / 2;
    this.telegraphOutline.position.y = 0.12;
    this.telegraphGroup.add(this.telegraphOutline);

    this.telegraphFill = new THREE.Mesh(
      coneGeo.clone(),
      new THREE.MeshBasicMaterial({
        color: 0xff2b2b,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.telegraphFill.rotation.x = -Math.PI / 2;
    this.telegraphFill.position.y = 0.14;
    this.telegraphGroup.add(this.telegraphFill);
    this.world.scene.add(this.telegraphGroup);

    // InstancedMesh particle pool
    const pGeo = new THREE.OctahedronGeometry(0.14, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, PARTICLE_POOL_SIZE);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    this.world.scene.add(this.particleMesh);

    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        scale: 0,
        color: new THREE.Color(0xffffff),
        gravity: 0,
      });
      this.dummy.position.set(0, -100, 0);
      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.dummy.matrix);
      this.particleMesh.setColorAt(i, this.tempColor.setHex(0xffffff));
    }

    if (this.zone !== 'surici' && this.zone !== 'yerebatan') {
      this.world.setZone(this.zone);
    }
    this.spawnZoneEntities(this.zone);

    window.__METIN2_GAME__ = {
      getSnapshot: () => this.buildSnapshot(),
      setClass: (cid) => this.setPlayerClass(cid),
      enterDungeon: () => this.enterYerebatan(),
      exitDungeon: () => this.exitYerebatan(),
      skipFloor: () => this.devSkipFloor(),
      teleportPlayer: (x: number, z: number) => {
        this.player.position.x = x;
        this.player.position.z = z;
        this.playerRig.root.position.set(x, 0, z);
        this.emitSnapshot();
      },
      spawnWaveTest: () => {
        const m = this.metins[0];
        if (m) {
          this.damageMetin(m, Math.ceil(m.maxHp * 0.27), true);
          this.emitSnapshot();
        }
      },
      grantTestResources: () => {
        this.player.yang += 20000;
        this.addConsumable('blessing_scroll', 3);
        this.addConsumable('efsun', 3);
        this.pushToast('Test kaynakları eklendi (+20.000 Yang, Kutsama, Efsun).', 'info');
        this.emitSnapshot();
      },
    };

    this.pushToast('Suriçi Meydanına hoş geldin! Sınıfını seç, Demirciye uğra veya Yerebatan Sarnıcı’na in!', 'info');
    this.emitSnapshot();
  }

  private createEmptyCooldowns(): Record<SkillId, SkillCooldownState> {
    const map = {} as Record<SkillId, SkillCooldownState>;
    for (const s of ALL_SKILLS) {
      map[s.id] = { remaining: 0, duration: s.cooldown };
    }
    return map;
  }

  private createInitialPlayerState(classId: ClassId): PlayerState {
    const def = CLASS_DEFINITIONS[classId];
    const starterWeapon = createClassStarterWeapon(classId, 0);
    const starterArmor = createStarterArmor();
    const inventory: (InventoryItem | null)[] = new Array(INVENTORY_SLOTS).fill(null);

    inventory[0] = createConsumable('tea', 10);
    inventory[1] = createConsumable('coffee', 10);
    inventory[2] = createConsumable('simit', 6);
    inventory[3] = createConsumable('blessing_scroll', 2);
    inventory[4] = createConsumable('efsun', 3);
    inventory[5] = createMoonlightYatagan(0, rollWeaponBonuses());
    inventory[6] = createSteelVest();
    inventory[7] = createSpiritStone('deathblow', 1);
    inventory[8] = createConsumable('stone_art_book', 1);
    inventory[9] = createConsumable('hermit_advice', 1);
    inventory[10] = createConsumable('oyster', 2);
    inventory[11] = createConsumable('fishing_rod', 1);
    inventory[12] = createConsumable('fish_bait', 10);
    inventory[13] = createConsumable('market_bundle', 1);

    const skillLevels: Partial<Record<SkillId, number>> = {};
    for (const s of def.skills) skillLevels[s.id] = 1;

    const base: PlayerState = {
      classId,
      level: 1,
      xp: 0,
      xpToNext: getXpToNextLevel(1),
      hp: 1000,
      maxHp: def.maxHp,
      sp: def.maxSp,
      maxSp: def.maxSp,
      baseAtk: def.baseAtk,
      baseMag: def.baseMag,
      baseDef: def.baseDef,
      baseCritChance: def.baseCritChance,
      baseAttackSpeed: def.baseAttackSpeed,
      yang: 3500,
      equippedWeapon: { ...starterWeapon, sockets: createEmptySockets() },
      equippedArmor: { ...starterArmor, sockets: createEmptySockets() },
      inventory,
      bosphorusWindRemaining: 0,
      activeEffects: [],
      stealthCritReady: false,
      copperKeystones: 0,
      hasMedusaKey: false,
      skillPoints: 4,
      skillLevels,
      alignment: 1500,
      horse: { unlocked: false, level: 1, stamina: 100, mounted: false },
      biologistStage: 0,
      biologistDelivered: 0,
      hermitAdviceActive: false,
      archaeologistElixirActive: false,
      moveSpeedBuffRemaining: 0,
      aspdFishBuffRemaining: 0,
      hereRespawnTimer: 0,
      expRingRemaining: 0,
      quests: createInitialQuestState(),
      position: { x: 0, z: 12 },
      rotationY: Math.PI,
      isDead: false,
      respawnTimer: 0,
    };

    const stats = getPlayerTotalStats(base);
    base.hp = stats.maxHp;
    return base;
  }

  public setPlayerClass(classId: ClassId): void {
    const def = CLASS_DEFINITIONS[classId];
    this.player.classId = classId;
    const lvOffset = this.player.level - 1;
    this.player.baseAtk = def.baseAtk + lvOffset * 6;
    this.player.baseMag = def.baseMag + lvOffset * 4;
    this.player.baseDef = def.baseDef + lvOffset * 3;
    this.player.baseCritChance = def.baseCritChance;
    this.player.baseAttackSpeed = def.baseAttackSpeed;
    this.player.maxHp = def.maxHp + lvOffset * 100;
    this.player.maxSp = def.maxSp + lvOffset * 25;
    this.player.equippedWeapon = createClassStarterWeapon(classId, 0);
    if (!this.player.equippedWeapon.sockets) {
      this.player.equippedWeapon.sockets = createEmptySockets();
    }
    this.player.skillLevels = {};
    for (const s of getClassSkills(classId)) {
      this.player.skillLevels[s.id] = 1;
    }
    this.player.activeEffects = [];
    this.player.bosphorusWindRemaining = 0;
    this.player.stealthCritReady = false;
    this.skillCooldowns = this.createEmptyCooldowns();
    this.comboStep = 0;

    const stats = getPlayerTotalStats(this.player);
    this.player.hp = stats.maxHp;
    this.player.sp = stats.maxSp;

    this.applyClassVisuals(classId);
    this.updateWeaponVisual();
    this.emitParticles(this.player.position.x, 1.4, this.player.position.z, 26, new THREE.Color(def.accentColor).getHex(), 5.5, 1.2);
    this.pushToast(`${def.icon} ${def.name} (${def.archetype}) sınıfına geçildi! Başlangıç silahı: +0 ${this.player.equippedWeapon.name}`, 'success');
    this.emitSnapshot();
  }

  private buildPlayerRig(): PlayerRig {
    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    const torsoPivot = new THREE.Group();
    torsoPivot.position.y = 0.82;
    bodyPivot.add(torsoPivot);

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xdfb084, roughness: 0.62 });
    const coatMat = new THREE.MeshStandardMaterial({ color: 0x1e2b3c, roughness: 0.68, metalness: 0.12, transparent: true, opacity: 1 });
    const sashMat = new THREE.MeshStandardMaterial({ color: 0xa62626, roughness: 0.58, metalness: 0.18, transparent: true, opacity: 1 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x241f1c, roughness: 0.8 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x181310, roughness: 0.52, metalness: 0.25 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd9b048, roughness: 0.26, metalness: 0.86 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x181210, roughness: 0.85 });

    // Pelvis / hip sash base
    const sash = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.2, 0.48), sashMat);
    sash.position.y = 0.04;
    sash.castShadow = true;
    torsoPivot.add(sash);

    const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.08), goldMat);
    beltBuckle.position.set(0, 0.04, 0.25);
    torsoPivot.add(beltBuckle);

    // Sculpted upper torso (wider chest, tapered waist)
    const waist = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.34, 0.4), coatMat);
    waist.position.y = 0.26;
    waist.castShadow = true;
    torsoPivot.add(waist);

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.54, 0.46), coatMat);
    chest.position.y = 0.62;
    chest.castShadow = true;
    torsoPivot.add(chest);

    // Crossed Ottoman leather/gold chest baldric & lapel trim
    const chestTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.54, 0.06), goldMat);
    chestTrimL.position.set(-0.18, 0.62, 0.24);
    chestTrimL.rotation.z = -0.18;
    torsoPivot.add(chestTrimL);

    const chestTrimR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.54, 0.06), goldMat);
    chestTrimR.position.set(0.18, 0.62, 0.24);
    chestTrimR.rotation.z = 0.18;
    torsoPivot.add(chestTrimR);

    // Articulated Flowing Cape / Kaftan Scarf (2-segment secondary motion)
    const capePivot = new THREE.Group();
    capePivot.position.set(0, 0.86, -0.24);
    torsoPivot.add(capePivot);

    const capeUpper = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.56, 0.08), sashMat);
    capeUpper.position.set(0, -0.28, -0.02);
    capeUpper.castShadow = true;
    capePivot.add(capeUpper);

    const capeLowerPivot = new THREE.Group();
    capeLowerPivot.position.set(0, -0.56, -0.02);
    capePivot.add(capeLowerPivot);

    const capeLower = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.56, 0.06), sashMat);
    capeLower.position.set(0, -0.28, 0);
    capeLower.castShadow = true;
    capeLowerPivot.add(capeLower);

    const capeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.08, 0.08), goldMat);
    capeTrim.position.set(0, -0.54, 0);
    capeLowerPivot.add(capeTrim);

    // Articulated Head Pivot
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.96, 0);
    torsoPivot.add(headPivot);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.14, 8), skinMat);
    neck.position.y = 0.02;
    headPivot.add(neck);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.46, 0.44), skinMat);
    head.position.y = 0.28;
    head.castShadow = true;
    headPivot.add(head);

    // Expressive eyes & brow ridge
    for (const ex of [-0.11, 0.11]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.045, 0.04), hairMat);
      eye.position.set(ex, 0.31, 0.22);
      headPivot.add(eye);
    }

    // Hair & headband/sash wrap
    const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.14, 0.48), hairMat);
    hairTop.position.set(0, 0.48, -0.02);
    headPivot.add(hairTop);

    const headband = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.11, 0.49), sashMat);
    headband.position.y = 0.42;
    headPivot.add(headband);

    const bandCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), goldMat);
    bandCrest.scale.set(0.9, 1.1, 0.5);
    bandCrest.position.set(0, 0.42, 0.26);
    headPivot.add(bandCrest);

    const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.08), hairMat);
    mustache.position.set(0, 0.19, 0.24);
    headPivot.add(mustache);

    // Articulated Legs with knee cuff & armored boots
    const buildLeg = (x: number): THREE.Group => {
      const leg = new THREE.Group();
      leg.position.set(x, 0.8, 0);
      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.44, 0.28), pantsMat);
      thigh.position.y = -0.22;
      thigh.castShadow = true;
      leg.add(thigh);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.38, 0.31), bootMat);
      boot.position.set(0, -0.61, 0.02);
      boot.castShadow = true;
      leg.add(boot);
      const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.07, 0.32), goldMat);
      cuff.position.set(0, -0.44, 0.02);
      leg.add(cuff);
      return leg;
    };
    const leftLeg = buildLeg(-0.2);
    const rightLeg = buildLeg(0.2);
    bodyPivot.add(leftLeg, rightLeg);

    // Articulated Arms with shoulder pauldrons & wrist bracers
    const buildArm = (x: number): THREE.Group => {
      const arm = new THREE.Group();
      arm.position.set(x, 0.8, 0);
      const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.34), goldMat);
      pauldron.position.set(x > 0 ? 0.04 : -0.04, 0.04, 0);
      pauldron.rotation.z = x > 0 ? -0.18 : 0.18;
      pauldron.castShadow = true;
      arm.add(pauldron);
      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.48, 0.23), coatMat);
      sleeve.position.y = -0.24;
      sleeve.castShadow = true;
      arm.add(sleeve);
      const bracer = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.22, 0.25), bootMat);
      bracer.position.y = -0.5;
      arm.add(bracer);
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.18), skinMat);
      hand.position.y = -0.64;
      arm.add(hand);
      return arm;
    };

    const leftArm = buildArm(-0.52);
    const weaponGroupLeft = new THREE.Group();
    leftArm.add(weaponGroupLeft);
    torsoPivot.add(leftArm);

    const rightArm = buildArm(0.52);
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0xd9e1e8,
      emissive: 0x000000,
      emissiveIntensity: 0,
      metalness: 0.9,
      roughness: 0.18,
    });
    const weaponGroupRight = new THREE.Group();
    rightArm.add(weaponGroupRight);

    // Blacksmith Hammer Prop (shown only during blacksmith showcase animation)
    const smithHammerGroup = new THREE.Group();
    smithHammerGroup.visible = false;
    const hHandle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.042, 0.85, 6),
      new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.82 }),
    );
    hHandle.position.set(0, -0.62, 0.36);
    hHandle.rotation.x = Math.PI * 0.48;
    smithHammerGroup.add(hHandle);
    const hHead = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.22, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x454c54, metalness: 0.88, roughness: 0.28 }),
    );
    hHead.position.set(0, -0.6, 0.78);
    hHead.rotation.x = Math.PI * 0.48;
    smithHammerGroup.add(hHead);
    rightArm.add(smithHammerGroup);

    // Fishing Rod Prop (shown during fishing mode or showcase)
    const fishingRodGroup = new THREE.Group();
    fishingRodGroup.visible = false;
    const rodPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.038, 2.85, 6),
      new THREE.MeshStandardMaterial({ color: 0x8b6233, roughness: 0.65 }),
    );
    rodPole.position.set(0, -0.18, 1.32);
    rodPole.rotation.x = Math.PI * 0.38;
    fishingRodGroup.add(rodPole);
    const rodLine = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 1.5, 4),
      new THREE.MeshBasicMaterial({ color: 0xebf5fb, transparent: true, opacity: 0.72 }),
    );
    rodLine.position.set(0, -0.45, 2.68);
    fishingRodGroup.add(rodLine);
    const bobber = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff3b30 }),
    );
    bobber.position.set(0, -1.2, 2.68);
    fishingRodGroup.add(bobber);
    rightArm.add(fishingRodGroup);

    const weaponLight = new THREE.PointLight(0xffffff, 0, 6.5);
    weaponLight.position.set(0, -0.5, 1.25);
    rightArm.add(weaponLight);

    torsoPivot.add(rightArm);

    // Blacksmith Anvil Prop (shown only during blacksmith showcase animation)
    const anvilGroup = new THREE.Group();
    anvilGroup.visible = false;
    anvilGroup.position.set(0, 0, 1.32);
    const anvilMat = new THREE.MeshStandardMaterial({ color: 0x2c3238, metalness: 0.85, roughness: 0.38 });
    const stump = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.48, 0.56, 8),
      new THREE.MeshStandardMaterial({ color: 0x4d331d, roughness: 0.92 }),
    );
    stump.position.y = 0.28;
    stump.castShadow = true;
    anvilGroup.add(stump);
    const anvilBase = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.38), anvilMat);
    anvilBase.position.y = 0.62;
    anvilGroup.add(anvilBase);
    const anvilBody = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.24, 0.3), anvilMat);
    anvilBody.position.y = 0.78;
    anvilBody.castShadow = true;
    anvilGroup.add(anvilBody);
    const anvilHorn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.38, 6), anvilMat);
    anvilHorn.rotation.z = Math.PI / 2;
    anvilHorn.position.set(-0.54, 0.78, 0);
    anvilGroup.add(anvilHorn);
    const hotIngot = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.08, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xff4500, emissiveIntensity: 2.2 }),
    );
    hotIngot.position.y = 0.94;
    anvilGroup.add(hotIngot);
    root.add(anvilGroup);

    // Subtle Showcase Golden Pedestal Ring + Rim Light
    const showcasePedestal = new THREE.Group();
    showcasePedestal.visible = false;
    const pedOuter = new THREE.Mesh(
      new THREE.RingGeometry(1.55, 1.72, 48),
      new THREE.MeshBasicMaterial({
        color: 0xf5c869,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.68,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    pedOuter.rotation.x = -Math.PI / 2;
    pedOuter.position.y = 0.06;
    showcasePedestal.add(pedOuter);
    const pedInner = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.02, 36),
      new THREE.MeshBasicMaterial({
        color: 0xffe49c,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    pedInner.rotation.x = -Math.PI / 2;
    pedInner.position.y = 0.07;
    showcasePedestal.add(pedInner);
    root.add(showcasePedestal);

    const showcaseLight = new THREE.PointLight(0xffe0a6, 0, 12, 1.4);
    showcaseLight.position.set(1.8, 3.2, 2.5);
    root.add(showcaseLight);

    // Generic Buff Aura Ring
    const auraMesh = new THREE.Mesh(
      new THREE.TorusGeometry(1.12, 0.08, 8, 28),
      new THREE.MeshBasicMaterial({
        color: 0x4cc9ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    auraMesh.rotation.x = Math.PI / 2;
    auraMesh.position.y = 0.85;
    root.add(auraMesh);

    // Müneccim Nazar Kalkanı rotating ring
    const nazarRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.48, 0.11, 8, 28),
      new THREE.MeshBasicMaterial({
        color: 0x26f2ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    nazarRing.position.y = 1.42;
    root.add(nazarRing);

    // Legacy sword slash arc mesh (kept hidden in favor of 14-sample ribbon trail)
    const swingArc = new THREE.Mesh(
      new THREE.RingGeometry(1.4, 3.0, 22, 1, -Math.PI / 3, (Math.PI * 2) / 3),
      new THREE.MeshBasicMaterial({
        color: 0xffd27a,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    swingArc.rotation.x = -Math.PI / 2;
    swingArc.position.y = 1.15;
    root.add(swingArc);

    // Sarnıç Büyülüsü Parmak Darbesi piercing beam
    const beamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.46, 5.9, 12),
      new THREE.MeshBasicMaterial({
        color: 0xe040fb,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    beamMesh.rotation.x = Math.PI / 2;
    beamMesh.position.set(0, 0.45, 3.2);
    torsoPivot.add(beamMesh);

    // Level-up golden light pillar
    const levelPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 2.2, 18, 18, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffe066,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    levelPillar.position.y = 9;
    root.add(levelPillar);

    root.position.set(this.player.position.x, 0, this.player.position.z);
    return {
      root,
      bodyPivot,
      torsoPivot,
      headPivot,
      capePivot,
      capeLowerPivot,
      coatMat,
      sashMat,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      weaponGroupRight,
      weaponGroupLeft,
      bladeMat,
      auraMesh,
      nazarRing,
      swingArc,
      beamMesh,
      levelPillar,
      weaponLight,
      anvilGroup,
      smithHammerGroup,
      fishingRodGroup,
      showcasePedestal,
      showcaseLight,
    };
  }

  private applyClassVisuals(classId: ClassId): void {
    const def = CLASS_DEFINITIONS[classId];
    this.playerRig.coatMat.color.setHex(def.coatColor);
    this.playerRig.sashMat.color.setHex(def.sashColor);

    // Rebuild procedural weapon meshes dynamically
    this.playerRig.weaponGroupRight.clear();
    this.playerRig.weaponGroupLeft.clear();
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a443, metalness: 0.85, roughness: 0.25 });

    if (def.weaponStyle === 'daggers') {
      // Twin shadow daggers
      const buildDagger = () => {
        const g = new THREE.Group();
        const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.22, 6), goldMat);
        hilt.position.set(0, -0.62, 0.12);
        hilt.rotation.x = Math.PI * 0.45;
        g.add(hilt);
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.11, 0.92), this.playerRig.bladeMat);
        blade.position.set(0, -0.58, 0.62);
        g.add(blade);
        return g;
      };
      this.playerRig.weaponGroupRight.add(buildDagger());
      this.playerRig.weaponGroupLeft.add(buildDagger());
    } else if (def.weaponStyle === 'aura_sword') {
      // Single-handed cistern sword + floating arcane orb
      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.34, 6), goldMat);
      hilt.position.set(0, -0.62, 0.14);
      hilt.rotation.x = Math.PI * 0.42;
      this.playerRig.weaponGroupRight.add(hilt);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.15, 1.56), this.playerRig.bladeMat);
      blade.position.set(0, -0.56, 0.96);
      this.playerRig.weaponGroupRight.add(blade);
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.18, 0),
        new THREE.MeshBasicMaterial({ color: 0xd84cff }),
      );
      orb.position.set(0, -0.55, 0.18);
      this.playerRig.weaponGroupLeft.add(orb);
    } else if (def.weaponStyle === 'bell_staff') {
      // Copper ceremonial bell staff
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 1.9, 8),
        new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.7 }),
      );
      shaft.position.set(0, -0.45, 0.72);
      shaft.rotation.x = Math.PI * 0.42;
      this.playerRig.weaponGroupRight.add(shaft);
      const bell = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.38, 10), goldMat);
      bell.position.set(0, -0.25, 1.56);
      bell.rotation.x = -Math.PI * 0.1;
      this.playerRig.weaponGroupRight.add(bell);
      const crystal = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0x48c9b0 }),
      );
      crystal.position.set(0, -0.25, 1.72);
      this.playerRig.weaponGroupRight.add(crystal);
    } else {
      // Kabadayı Dolunay Yatağanı
      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.32, 6), goldMat);
      hilt.position.set(0, -0.62, 0.14);
      hilt.rotation.x = Math.PI * 0.42;
      this.playerRig.weaponGroupRight.add(hilt);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 1.68), this.playerRig.bladeMat);
      blade.position.set(0, -0.56, 1.02);
      blade.rotation.x = -0.14;
      blade.castShadow = true;
      this.playerRig.weaponGroupRight.add(blade);
    }
  }

  private buildPlayerStallMesh(): THREE.Group {
    const grp = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b472a, roughness: 0.88 });
    const rugMat = new THREE.MeshStandardMaterial({ color: 0x8a2822, roughness: 0.94 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xa63a28, roughness: 0.86 });

    const base = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.98, 1.45), woodMat);
    base.position.y = 0.49;
    base.castShadow = true;
    base.receiveShadow = true;
    grp.add(base);

    const rug = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 1.25), rugMat);
    rug.position.y = 1.01;
    grp.add(rug);

    for (const sx of [-1.2, 1.2]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.4, 6), woodMat);
      post.position.set(sx, 1.2, 0.56);
      grp.add(post);
    }

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.14, 1.9), canopyMat);
    canopy.position.set(0, 2.42, 0.1);
    canopy.rotation.x = 0.18;
    canopy.castShadow = true;
    grp.add(canopy);

    const lantern = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshStandardMaterial({ color: 0xffe49c, emissive: 0xffb300, emissiveIntensity: 2.0 }),
    );
    lantern.position.set(1.2, 2.05, 0.65);
    grp.add(lantern);

    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.42, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0xd49b00, emissiveIntensity: 1.0 }),
    );
    sign.position.set(0, 2.82, 0.3);
    grp.add(sign);

    return grp;
  }

  private updateWeaponVisual(): void {
    const wpn = this.player.equippedWeapon;
    const tier = getWeaponGlowTier(wpn.plusLevel);
    const isLv30 = Boolean(wpn.isSpecialLv30);
    const mat = this.playerRig.bladeMat;
    const wpnScale = isLv30 ? (wpn.plusLevel >= 9 ? 1.32 : 1.18) : 1.0;
    this.playerRig.weaponGroupRight.scale.setScalar(wpnScale);
    this.playerRig.weaponGroupLeft.scale.setScalar(wpnScale);

    if (tier === 'gold-crimson') {
      mat.color.setHex(isLv30 ? 0xffe082 : 0xffd270);
      mat.emissive.setHex(isLv30 ? 0xff2b18 : 0xff4518);
      mat.emissiveIntensity = isLv30 ? 2.45 : 1.8;
      this.playerRig.weaponLight.color.setHex(isLv30 ? 0xffa726 : 0xff8c22);
      this.playerRig.weaponLight.intensity = isLv30 ? 3.4 : 2.6;
    } else if (tier === 'blue') {
      mat.color.setHex(0x9be2ff);
      mat.emissive.setHex(0x2288ff);
      mat.emissiveIntensity = isLv30 ? 1.75 : 1.35;
      this.playerRig.weaponLight.color.setHex(0x45aaff);
      this.playerRig.weaponLight.intensity = isLv30 ? 2.5 : 2.0;
    } else if (tier === 'silver') {
      mat.color.setHex(0xf2f7ff);
      mat.emissive.setHex(0x9eb8db);
      mat.emissiveIntensity = isLv30 ? 1.15 : 0.85;
      this.playerRig.weaponLight.color.setHex(0xcce0ff);
      this.playerRig.weaponLight.intensity = 1.5;
    } else {
      const def = CLASS_DEFINITIONS[this.player.classId];
      mat.color.setHex(isLv30 ? 0xffe9b0 : def.weaponStyle === 'aura_sword' ? 0xd2b4de : 0xd9e1e8);
      mat.emissive.setHex(isLv30 ? 0x6b4f10 : def.weaponStyle === 'aura_sword' ? 0x5b2c6f : 0x000000);
      mat.emissiveIntensity = isLv30 ? 0.55 : def.weaponStyle === 'aura_sword' ? 0.55 : 0;
      this.playerRig.weaponLight.intensity = isLv30 ? 1.0 : def.weaponStyle === 'aura_sword' ? 0.9 : 0;
    }
  }

  // ---- Overworld & Multi-Zone Spawning ----

  private clearAllDynamicEntities(): void {
    for (const v of this.mobVisuals.values()) {
      this.world.scene.remove(v.group);
      disposeObjectTree(v.group);
    }
    this.mobVisuals.clear();
    this.mobs = [];
    for (const v of this.metinVisuals.values()) {
      this.world.scene.remove(v.group);
      disposeObjectTree(v.group);
    }
    this.metinVisuals.clear();
    this.metins = [];
    for (const v of this.lootVisuals.values()) {
      this.world.scene.remove(v.group);
      disposeObjectTree(v.group);
    }
    this.lootVisuals.clear();
    this.lootDrops = [];
    for (const v of this.projectileVisuals.values()) {
      this.world.scene.remove(v.mesh);
      disposeObjectTree(v.mesh);
    }
    this.projectileVisuals.clear();
    this.projectiles = [];
    this.metinRespawnTimers = [];
    this.bossRespawnTimers = [];
    this.medusaBoss = null;
    this.telegraphGroup.visible = false;
    this.lastTargetId = null;
    this.lastTargetKind = null;
  }

  private spawnZoneEntities(zone: ZoneId): void {
    if (zone === 'yerebatan') {
      this.clearAllDynamicEntities();
      return;
    }
    if (zone === 'surici') {
      this.spawnInitialOverworldEntities();
      return;
    }
    this.clearAllDynamicEntities();

    if (zone === 'bakirkoy_yedikule') {
      const packs: Array<{ type: MobType; x: number; z: number; count: number }> = [
        { type: 'black_wind_maniac', x: -38, z: 36, count: 3 },
        { type: 'black_wind_maniac', x: 38, z: 38, count: 3 },
        { type: 'black_wind_archer', x: -50, z: 12, count: 3 },
        { type: 'black_wind_archer', x: 52, z: 14, count: 3 },
        { type: 'savage_infantry', x: -46, z: -42, count: 3 },
        { type: 'savage_infantry', x: 46, z: -42, count: 3 },
        { type: 'savage_infantry', x: 0, z: -56, count: 3 },
        { type: 'black_wind_maniac', x: 18, z: 62, count: 3 },
      ];
      for (const p of packs) this.spawnMobPack(p.type, p.x, p.z, p.count, false);
      // 2 fixed Vahşi Kabadayı Mini-Bosses (90s respawn)
      this.spawnMobPack('savage_kabadayi', -62, 54, 1, true);
      this.spawnMobPack('savage_kabadayi', 64, -18, 1, true);
      this.spawnMetinStone(-28, -64, 'jealousy', 'Kıskançlık Fay Metini');
      this.spawnMetinStone(58, 52, 'jealousy', 'Kıskançlık Fay Metini');
    } else if (zone === 'rumeli_vadisi') {
      const packs: Array<{ type: MobType; x: number; z: number; count: number }> = [
        { type: 'hisar_shadow_archer', x: -72, z: 10, count: 3 },
        { type: 'hisar_shadow_archer', x: 72, z: 10, count: 3 },
        { type: 'hisar_shadow_archer', x: 0, z: -76, count: 3 },
        // 4-mob dense janissary packs ideal for mounted Simit farming
        { type: 'black_hisar_janissary', x: -68, z: -6, count: 4 },
        { type: 'black_hisar_janissary', x: 68, z: -6, count: 4 },
        { type: 'black_hisar_janissary', x: -12, z: -12, count: 4 },
        { type: 'black_hisar_janissary', x: 12, z: 12, count: 4 },
        { type: 'black_hisar_janissary', x: 0, z: -84, count: 4 },
      ];
      for (const p of packs) this.spawnMobPack(p.type, p.x, p.z, p.count, false);
      // Boss Hisar Reisi inside center fortress (120s respawn)
      this.spawnMobPack('hisar_chieftain', 0, -4, 1, true);
      this.spawnMetinStone(-78, 12, 'shadow', 'Gölge Fay Metini');
      this.spawnMetinStone(78, 12, 'shadow', 'Gölge Fay Metini');
    } else if (zone === 'belgrad_ormani') {
      const packs: Array<{ type: MobType; x: number; z: number; count: number }> = [
        { type: 'red_ghost_willow', x: -32, z: 42, count: 3 },
        { type: 'red_ghost_willow', x: 34, z: 38, count: 3 },
        { type: 'corrupted_dryad', x: -42, z: 4, count: 3 },
        { type: 'corrupted_dryad', x: 40, z: 0, count: 3 },
        { type: 'red_evil_tree', x: -24, z: -48, count: 3 },
        { type: 'red_evil_tree', x: 26, z: -52, count: 3 },
      ];
      for (const p of packs) this.spawnMobPack(p.type, p.x, p.z, p.count, false);
      this.spawnMetinStone(-38, -28, 'red_root', 'Kızıl Kök Metini');
      this.spawnMetinStone(36, -24, 'red_root', 'Kızıl Kök Metini');
      this.spawnMetinStone(0, -68, 'ancient_aqueduct', 'Kadim Kemer Metini');
    }
  }

  private spawnInitialOverworldEntities(): void {
    this.clearAllDynamicEntities();
    const packSpecs: Array<{ type: MobType; x: number; z: number }> = [
      { type: 'wolf', x: -34, z: 22 },
      { type: 'wolf', x: 34, z: 26 },
      { type: 'wolf', x: -16, z: 42 },
      { type: 'wolf', x: 18, z: 45 },
      { type: 'ghost_guard', x: -46, z: -12 },
      { type: 'ghost_guard', x: 46, z: -8 },
      { type: 'ghost_guard', x: 0, z: -42 },
      { type: 'dark_janissary', x: -48, z: 50 },
      { type: 'dark_janissary', x: 48, z: 52 },
      { type: 'dark_janissary', x: 0, z: -56 },
    ];
    for (const p of packSpecs) {
      this.spawnMobPack(p.type, p.x, p.z, 3, false);
    }
    this.spawnMetinStone(-38, 42, 'normal');
    this.spawnMetinStone(38, 40, 'normal');
    this.spawnMetinStone(22, -46, 'normal');
  }

  public travelToZone(targetZone: ZoneId): boolean {
    if (targetZone === 'yerebatan') {
      this.enterYerebatan();
      return true;
    }
    if (this.playerStall.active) {
      this.pushToast('Önce pazar tezgâhını kapatmalısın!', 'warning');
      return false;
    }
    const meta = ZONE_METADATA[targetZone];
    if (targetZone === this.zone) {
      this.pushToast(`Zaten ${meta.name} bölgesindesin.`, 'info');
      return false;
    }
    if (meta.travelCost > 0 && this.player.yang < meta.travelCost) {
      this.pushToast(`Yetersiz Yang! ${meta.name} bileti: ${meta.travelCost.toLocaleString('tr-TR')} Yang.`, 'danger');
      return false;
    }
    if (meta.travelCost > 0) this.player.yang -= meta.travelCost;

    // Close fishing if active
    this.fishingCtrl.active = false;
    this.loadingOverlay = {
      active: true,
      title: meta.name,
      subtitle: meta.levelRange,
      tip: meta.tip,
    };
    this.loadingTimer = 0.6;

    if (this.zone === 'yerebatan') this.dungeon.exit();
    this.zone = targetZone;
    this.lastOverworldZone = targetZone;
    this.world.setZone(targetZone);
    this.player.position.x = meta.spawn.x;
    this.player.position.z = meta.spawn.z;
    this.spawnZoneEntities(targetZone);

    // Restock AI bazaar stalls when returning to Suriçi
    if (targetZone === 'surici') {
      this.aiStalls = createAiStalls();
    }

    this.dispatchQuestEvent({ type: 'visit_zone', zone: targetZone });
    this.pushToast(`⛴️ ${meta.name} bölgesine ulaşıldı.`, 'success');
    this.manualSave(true);
    this.emitSnapshot();
    return true;
  }

  public enterYerebatan(): void {
    if (this.playerStall.active) {
      this.pushToast('Önce pazar tezgâhını kapatmalısın!', 'warning');
      return;
    }
    this.savedOverworldPos = { ...this.player.position };
    if (this.zone !== 'yerebatan') this.lastOverworldZone = this.zone;
    this.zone = 'yerebatan';
    this.world.setZone('yerebatan', 1);
    const evs = this.dungeon.enter();
    this.handleDungeonEvents(evs);
    this.emitSnapshot();
  }

  public exitYerebatan(): void {
    this.dungeon.exit();
    const backZone = this.lastOverworldZone === 'yerebatan' ? 'surici' : this.lastOverworldZone;
    this.zone = backZone;
    this.world.setZone(backZone);
    const meta = ZONE_METADATA[backZone];
    this.player.position.x = backZone === 'surici' ? this.savedOverworldPos.x : meta.spawn.x;
    this.player.position.z = backZone === 'surici' ? this.savedOverworldPos.z : meta.spawn.z;
    this.player.copperKeystones = 0;
    this.player.hasMedusaKey = false;
    this.spawnZoneEntities(backZone);
    this.pushToast(`${meta.name} bölgesine döndün.`, 'info');
    this.emitSnapshot();
  }

  public devSkipFloor(): void {
    if (this.zone !== 'yerebatan' || !this.dungeon.active) return;
    const evs = this.dungeon.skipToNextFloor();
    this.handleDungeonEvents(evs);
    this.emitSnapshot();
  }

  public descendFromFloor6(): void {
    const evs = this.dungeon.descendFromFloor6();
    this.handleDungeonEvents(evs);
    this.emitSnapshot();
  }

  private handleDungeonEvents(events: DungeonEvent[]): void {
    for (const ev of events) {
      if (ev.message) {
        this.pushToast(ev.message, ev.type === 'failed' ? 'danger' : ev.type === 'spawn_cistern_smith' ? 'success' : 'info');
      }
      switch (ev.type) {
        case 'floor_started':
          this.audio.playDungeonGong();
          this.setupDungeonFloor(ev.floor);
          break;
        case 'spawn_mirage_metins':
          this.spawnFloor4Mirages(ev.trueMirageIndex ?? 0);
          break;
        case 'spawn_fake_mirage_mobs':
          this.spawnMobPack('drowned_soldier', ev.x ?? 0, ev.z ?? 0, 3, true, true);
          break;
        case 'spawn_seal_wave': {
          this.spawnMobPack('drowned_soldier', (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16, 4, true, true);
          this.dungeon.floor5WaveAlive += 4;
          break;
        }
        case 'drop_keystone':
          this.player.copperKeystones = this.dungeon.copperKeystones;
          this.spawnLootDrop('keystone', ev.x ?? 0, ev.z ?? 0, 'Bakır Kilit Taşı', '#ffd24c');
          break;
        case 'spawn_cistern_smith':
          this.world.cistern.setFloorState(6, 0, true, false);
          this.emitParticles(CISTERN_SMITH_NPC.x, 1.5, CISTERN_SMITH_NPC.z, 35, 0x45e6ff, 6.5, 1.3);
          break;
        case 'drop_chest':
          this.spawnLootDrop('chest', ev.x ?? 0, ev.z ?? 0, 'Eski Sarnıç Sandığı (Z/Tıkla)', '#ffd84d');
          break;
        case 'drop_medusa_key':
          this.player.hasMedusaKey = true;
          this.world.cistern.setFloorState(8, 0, false, true);
          this.spawnLootDrop('medusa_key', ev.x ?? 0, ev.z ?? 0, 'Medusa Anahtarı', '#62ff9b');
          break;
        case 'spawn_gorgon_wave':
          this.spawnMobPack('petrified_guard', (Math.random() - 0.5) * 18, -4 + (Math.random() - 0.5) * 10, 4, true, true);
          this.dungeon.floor8WaveAlive += 4;
          break;
        case 'drop_medusa_chest':
          this.spawnLootDrop('medusa_chest', ev.x ?? 0, ev.z ?? -10, 'Medusa Sandığı (Aç!)', '#39ff14');
          break;
        default:
          break;
      }
    }
  }

  private setupDungeonFloor(floor: number): void {
    this.clearAllDynamicEntities();
    this.player.position.x = 0;
    this.player.position.z = 14;
    this.player.rotationY = Math.PI;
    this.world.setZone('yerebatan', floor);
    this.world.cistern.setFloorState(floor, this.dungeon.sealsOpened, this.dungeon.cisternSmithSpawned, this.dungeon.hasMedusaKey);

    switch (floor) {
      case 1:
        this.spawnMetinStone(0, -6, 'threshold', 'Eşik Fay Metini');
        break;
      case 2:
        this.spawnMobPack('drowned_soldier', -12, -8, 6, true, false);
        this.spawnMobPack('drowned_soldier', 12, -8, 6, true, false);
        this.spawnMobPack('drowned_soldier', 0, 2, 6, true, false);
        break;
      case 3:
        this.spawnMobPack('drowned_soldier', -12, -4, 6, true, false);
        this.spawnMobPack('drowned_soldier', 12, -4, 6, true, false);
        this.spawnSingleMob('cistern_officer', 0, -14, true, false);
        break;
      case 4:
        this.spawnMetinStone(0, -4, 'echo', 'Yankı Metini');
        break;
      case 5:
        this.spawnMobPack('drowned_soldier', 0, -2, 4, true, true);
        this.dungeon.floor5WaveAlive = 4;
        break;
      case 6:
        this.spawnMobPack('drowned_soldier', -10, -2, 4, true, false);
        this.spawnMobPack('drowned_soldier', 10, -2, 4, true, false);
        this.spawnSingleMob('dark_captain', 0, -12, true, false);
        break;
      case 7:
        this.spawnMetinStone(-10, -6, 'depth', 'Derinlik Metini');
        this.spawnMetinStone(10, -6, 'depth', 'Derinlik Metini');
        this.spawnMetinStone(0, -16, 'depth', 'Derinlik Metini');
        this.spawnMetinStone(0, 6, 'depth', 'Derinlik Metini');
        break;
      case 8:
        this.spawnMobPack('petrified_guard', -10, -4, 4, true, true);
        this.spawnMobPack('petrified_guard', 10, -4, 4, true, true);
        this.dungeon.floor8WaveAlive = 8;
        break;
      case 9: {
        const bossMob = this.spawnSingleMob('inverted_medusa', 0, -10, true, true);
        this.medusaBoss = createMedusaBossState(bossMob.id);
        this.lastTargetId = bossMob.id;
        this.lastTargetKind = 'boss';
        break;
      }
      default:
        break;
    }
  }

  private spawnFloor4Mirages(trueIndex: number): void {
    const positions: Array<[number, number]> = [
      [-14, -12],
      [0, -16],
      [14, -12],
      [-14, 4],
      [0, 6],
      [14, 4],
    ];
    positions.forEach(([mx, mz], i) => {
      const isTrue = i === trueIndex;
      this.spawnMetinStone(mx, mz, isTrue ? 'mirage_true' : 'mirage_fake', 'Serap Metini');
    });
  }

  private ensureMobCapacity(needed: number): void {
    if (this.zone === 'yerebatan') return; // Dungeon floor caps are managed by floor waves
    while (this.mobs.length + needed > MAX_ACTIVE_MOBS) {
      let evictIdx = -1;
      let bestDistSq = -1;
      for (let i = 0; i < this.mobs.length; i++) {
        const m = this.mobs[i];
        if (!m.aggro && !m.isFromMetinWave) {
          const dSq = (m.x - this.player.position.x) ** 2 + (m.z - this.player.position.z) ** 2;
          if (dSq > bestDistSq) {
            bestDistSq = dSq;
            evictIdx = i;
          }
        }
      }
      if (evictIdx === -1) evictIdx = this.mobs.findIndex((m) => !m.aggro);
      if (evictIdx === -1) break;
      this.removeMobAtIndex(evictIdx);
    }
  }

  private spawnSingleMob(
    type: MobType,
    x: number,
    z: number,
    isFromMetinWave: boolean,
    aggroImmediate: boolean,
  ): MobState {
    const tpl = MOB_TEMPLATES[type];
    const clamped = this.world.clampWorldPosition(x, z, tpl.radius);
    const mob: MobState = {
      id: `mob_${this.idCounter++}`,
      packId: `pack_${this.idCounter++}`,
      type,
      name: tpl.name,
      level: tpl.level,
      hp: tpl.maxHp,
      maxHp: tpl.maxHp,
      atk: tpl.atk,
      def: tpl.def,
      speed: tpl.speed,
      radius: tpl.radius,
      x: clamped.x,
      z: clamped.z,
      homeX: clamped.x,
      homeZ: clamped.z,
      rotationY: 0,
      aggro: aggroImmediate,
      attackCooldown: tpl.attackCooldown,
      attackTimer: 0.6,
      stunTimer: 0,
      hitFlashTimer: 0,
      knockbackVx: 0,
      knockbackVz: 0,
      patrolTimer: 2,
      patrolAngle: Math.random() * Math.PI * 2,
      animPhase: Math.random() * Math.PI * 2,
      isFromMetinWave,
      isBoss: tpl.isBoss,
      activeEffects: [],
    };
    this.mobs.push(mob);
    const vis = this.createMobVisual(mob);
    this.mobVisuals.set(mob.id, vis);
    this.world.scene.add(vis.group);
    return mob;
  }

  private spawnMobPack(
    type: MobType,
    centerX: number,
    centerZ: number,
    count: number,
    isFromMetinWave: boolean,
    aggroImmediate = false,
  ): void {
    this.ensureMobCapacity(count);
    const tpl = MOB_TEMPLATES[type];
    const packId = `pack_${this.idCounter++}`;

    for (let i = 0; i < count; i++) {
      if (this.zone === 'surici' && this.mobs.length >= MAX_ACTIVE_MOBS) break;
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const dist = isFromMetinWave ? 2.8 + Math.random() * 2.2 : 1.8 + Math.random() * 2.0;
      let mx = centerX + Math.cos(angle) * dist;
      let mz = centerZ + Math.sin(angle) * dist;
      if (this.zone === 'surici' && Math.abs(mx) <= SAFE_ZONE_HALF + 2 && Math.abs(mz) <= SAFE_ZONE_HALF + 2) {
        mz = SAFE_ZONE_HALF + 6 + Math.random() * 4;
      }
      const clamped = this.world.clampWorldPosition(mx, mz, tpl.radius);
      const mob: MobState = {
        id: `mob_${this.idCounter++}`,
        packId,
        type,
        name: tpl.name,
        level: tpl.level,
        hp: tpl.maxHp,
        maxHp: tpl.maxHp,
        atk: tpl.atk,
        def: tpl.def,
        speed: tpl.speed,
        radius: tpl.radius,
        x: clamped.x,
        z: clamped.z,
        homeX: clamped.x,
        homeZ: clamped.z,
        rotationY: Math.random() * Math.PI * 2,
        aggro: aggroImmediate,
        attackCooldown: tpl.attackCooldown,
        attackTimer: 0.4 + Math.random() * 0.5,
        stunTimer: 0,
        hitFlashTimer: 0,
        knockbackVx: 0,
        knockbackVz: 0,
        patrolTimer: 1 + Math.random() * 3,
        patrolAngle: Math.random() * Math.PI * 2,
        animPhase: Math.random() * Math.PI * 2,
        isFromMetinWave,
        isBoss: tpl.isBoss,
        activeEffects: [],
      };
      this.mobs.push(mob);
      const visual = this.createMobVisual(mob);
      this.mobVisuals.set(mob.id, visual);
      this.world.scene.add(visual.group);
    }
  }

  private createMobVisual(mob: MobState): MobVisual {
    const tpl = MOB_TEMPLATES[mob.type];
    const group = new THREE.Group();
    group.position.set(mob.x, 0, mob.z);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: tpl.color,
      roughness: 0.72,
      metalness: mob.type === 'dark_janissary' || mob.type === 'petrified_guard' ? 0.35 : 0.1,
    });
    const eyeMat = new THREE.MeshBasicMaterial({ color: tpl.accentColor });
    const eyeMats: THREE.MeshBasicMaterial[] = [eyeMat];

    let leftLeg: THREE.Object3D | undefined;
    let rightLeg: THREE.Object3D | undefined;
    let torsoObj: THREE.Object3D | undefined;
    let headObj: THREE.Object3D | undefined;
    let weaponObj: THREE.Object3D | undefined;
    let tailObj: THREE.Object3D | undefined;
    let coilObj: THREE.Object3D | undefined;
    let crownSpikes: THREE.Object3D[] | undefined;

    if (mob.type === 'inverted_medusa') {
      // Monumental Final Boss: Ters Medusa with animated coil, torso sway, inverted head & serpent crown
      const coil = new THREE.Mesh(
        new THREE.TorusGeometry(1.35, 0.44, 10, 22),
        new THREE.MeshStandardMaterial({ color: 0x1a3326, roughness: 0.48, metalness: 0.2 }),
      );
      coil.rotation.x = Math.PI / 2;
      coil.position.y = 0.55;
      group.add(coil);
      coilObj = coil;

      const torsoGroup = new THREE.Group();
      torsoGroup.position.y = 0.65;
      group.add(torsoGroup);
      torsoObj = torsoGroup;

      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.38, 3.1, 12), bodyMat);
      torso.position.y = 1.45;
      torso.castShadow = true;
      torsoGroup.add(torso);

      const headGroup = new THREE.Group();
      headGroup.position.y = 3.75;
      headGroup.rotation.z = Math.PI; // Inverted head motif!
      torsoGroup.add(headGroup);
      headObj = headGroup;

      const head = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 1.65, 1.5),
        new THREE.MeshStandardMaterial({ color: 0xaab0a4, roughness: 0.56 }),
      );
      headGroup.add(head);

      for (const ex of [-0.36, 0.36]) {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.16), eyeMat);
        eye.position.set(ex, 0.22, 0.78);
        headGroup.add(eye);
      }

      const crownMat = new THREE.MeshStandardMaterial({
        color: 0x39ff14,
        emissive: 0x0b5e18,
        emissiveIntensity: 1.0,
      });
      crownSpikes = [];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const s = new THREE.Mesh(new THREE.ConeGeometry(0.19, 1.25, 6), crownMat);
        s.position.set(Math.cos(a) * 0.92, -0.75 + (i % 2) * 0.25, Math.sin(a) * 0.92);
        s.rotation.z = Math.cos(a) * 0.65;
        s.rotation.x = -Math.sin(a) * 0.65;
        s.userData.baseAngle = a;
        headGroup.add(s);
        crownSpikes.push(s);
      }
    } else if (mob.type === 'wolf') {
      const torsoGroup = new THREE.Group();
      torsoGroup.position.y = 0.62;
      group.add(torsoGroup);
      torsoObj = torsoGroup;

      const body = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.55, 1.15), bodyMat);
      body.castShadow = true;
      torsoGroup.add(body);
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 0.16, 0.62);
      torsoGroup.add(headGroup);
      headObj = headGroup;

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.52), bodyMat);
      head.position.z = 0.12;
      headGroup.add(head);
      for (const sx of [-0.14, 0.14]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 4), bodyMat);
        ear.position.set(sx, 0.28, 0.02);
        headGroup.add(ear);
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.05), eyeMat);
        eye.position.set(sx, 0.04, 0.39);
        headGroup.add(eye);
      }
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.54), bodyMat);
      tail.position.set(0, 0.12, -0.78);
      tail.rotation.x = 0.45;
      torsoGroup.add(tail);
      tailObj = tail;
    } else if (mob.type === 'ghost_guard' || mob.type === 'drowned_soldier') {
      bodyMat.transparent = true;
      bodyMat.opacity = 0.88;
      bodyMat.emissive.setHex(mob.type === 'drowned_soldier' ? 0x0d4f4f : 0x164a58);
      bodyMat.emissiveIntensity = 0.55;
      const torsoGroup = new THREE.Group();
      group.add(torsoGroup);
      torsoObj = torsoGroup;

      const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 1.65, 8), bodyMat);
      robe.position.y = 1.05;
      robe.castShadow = true;
      torsoGroup.add(robe);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), bodyMat);
      head.position.y = 2.15;
      torsoGroup.add(head);
      headObj = head;
      const helm = new THREE.Mesh(
        new THREE.ConeGeometry(0.34, 0.52, 8),
        new THREE.MeshStandardMaterial({ color: 0x3b474f, metalness: 0.7 }),
      );
      helm.position.y = 2.55;
      torsoGroup.add(helm);
      const halberd = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, 2.5, 6),
        new THREE.MeshStandardMaterial({ color: 0x90a4ae, metalness: 0.8 }),
      );
      halberd.position.set(0.58, 1.4, 0.2);
      halberd.rotation.x = 0.25;
      torsoGroup.add(halberd);
      weaponObj = halberd;
      for (const sx of [-0.11, 0.11]) {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.06), eyeMat);
        eye.position.set(sx, 2.16, 0.29);
        torsoGroup.add(eye);
      }
    } else {
      // Dark Janissary / Cistern Officer / Dark Captain / Petrified Guard / Zone mobs
      const scale = mob.isBoss ? 1.38 : 1.0;
      const torsoGroup = new THREE.Group();
      torsoGroup.position.y = 0.85 * scale;
      group.add(torsoGroup);
      torsoObj = torsoGroup;

      const torso = new THREE.Mesh(new THREE.BoxGeometry(1.05 * scale, 1.25 * scale, 0.68 * scale), bodyMat);
      torso.position.y = 0.58 * scale;
      torso.castShadow = true;
      torsoGroup.add(torso);
      const head = new THREE.Mesh(
        new THREE.BoxGeometry(0.52 * scale, 0.54 * scale, 0.52 * scale),
        new THREE.MeshStandardMaterial({ color: mob.type === 'petrified_guard' ? 0x8f8e88 : 0x9e7d6c }),
      );
      head.position.y = 1.48 * scale;
      torsoGroup.add(head);
      headObj = head;
      const bork = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28 * scale, 0.34 * scale, 0.62 * scale, 8),
        new THREE.MeshStandardMaterial({ color: 0x1a0c12 }),
      );
      bork.position.y = 2.02 * scale;
      torsoGroup.add(bork);
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.12 * scale, 0.2 * scale, 2.1 * scale),
        new THREE.MeshStandardMaterial({ color: tpl.accentColor, emissive: tpl.accentColor, emissiveIntensity: 0.7 }),
      );
      blade.position.set(0.68 * scale, 0.54 * scale, 0.92 * scale);
      torsoGroup.add(blade);
      weaponObj = blade;
      const lLeg = new THREE.Mesh(new THREE.BoxGeometry(0.32 * scale, 0.85 * scale, 0.32 * scale), bodyMat);
      lLeg.position.set(-0.26 * scale, 0.42 * scale, 0);
      group.add(lLeg);
      leftLeg = lLeg;
      const rLeg = new THREE.Mesh(new THREE.BoxGeometry(0.32 * scale, 0.85 * scale, 0.32 * scale), bodyMat);
      rLeg.position.set(0.26 * scale, 0.42 * scale, 0);
      group.add(rLeg);
      rightLeg = rLeg;
    }

    const barY = mob.type === 'inverted_medusa' ? 6.1 : mob.type === 'wolf' ? 1.55 : mob.isBoss ? 4.4 : 3.35;
    const barW = mob.type === 'inverted_medusa' ? 2.6 : 1.3;
    const hpBg = new THREE.Mesh(
      new THREE.PlaneGeometry(barW, 0.17),
      new THREE.MeshBasicMaterial({ color: 0x140d0a, side: THREE.DoubleSide }),
    );
    hpBg.position.y = barY;
    hpBg.name = 'hpBar';
    hpBg.visible = false; // Replaced by crisp HTML MMO overhead nameplates
    group.add(hpBg);

    const hpFill = new THREE.Mesh(
      new THREE.PlaneGeometry(barW - 0.08, 0.11),
      new THREE.MeshBasicMaterial({ color: mob.isBoss ? 0xffb300 : 0xd93829, side: THREE.DoubleSide }),
    );
    hpFill.position.set(0, 0, 0.01);
    hpBg.add(hpFill);

    const stunRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.06, 6, 16),
      new THREE.MeshBasicMaterial({ color: 0xffe45e, transparent: true, opacity: 0 }),
    );
    stunRing.rotation.x = Math.PI / 2;
    stunRing.position.y = barY - 0.35;
    group.add(stunRing);

    return {
      group,
      bodyMat,
      hpFill,
      stunRing,
      leftLeg,
      rightLeg,
      torso: torsoObj,
      head: headObj,
      weapon: weaponObj,
      tail: tailObj,
      coil: coilObj,
      crownSpikes,
      eyeMats,
      attackAnimTimer: 0,
    };
  }

  private spawnMetinStone(
    preferredX?: number,
    preferredZ?: number,
    variant: MetinStoneState['variant'] = 'normal',
    customName?: string,
  ): void {
    let x = preferredX ?? 0;
    let z = preferredZ ?? 0;
    if (preferredX === undefined || preferredZ === undefined) {
      for (let attempt = 0; attempt < 25; attempt++) {
        const angle = Math.random() * Math.PI * 2;
        const r = 34 + Math.random() * 44;
        const tx = Math.cos(angle) * r;
        const tz = Math.sin(angle) * r;
        if (Math.abs(tx) < SAFE_ZONE_HALF + 8 && Math.abs(tz) < SAFE_ZONE_HALF + 8) continue;
        if (tz > SHORELINE_Z - 10) continue;
        if (!this.metins.some((m) => Math.hypot(m.x - tx, m.z - tz) < 22)) {
          x = tx;
          z = tz;
          break;
        }
      }
    }

    const isMirage = variant === 'mirage_true' || variant === 'mirage_fake';
    const metinCfg =
      variant === 'jealousy'
        ? { lv: 35, hp: 5200, def: 28, xp: 1400, yMin: 2200, yMax: 3800, em: 0x3b82f6, name: 'Kıskançlık Fay Metini' }
        : variant === 'shadow'
          ? { lv: 45, hp: 7400, def: 38, xp: 2400, yMin: 3600, yMax: 5800, em: 0x7c3aed, name: 'Gölge Fay Metini' }
          : variant === 'red_root'
            ? { lv: 75, hp: 13500, def: 58, xp: 5200, yMin: 7500, yMax: 12000, em: 0xdc2626, name: 'Kızıl Kök Metini' }
            : variant === 'ancient_aqueduct'
              ? { lv: 85, hp: 19500, def: 68, xp: 8500, yMin: 12000, yMax: 19500, em: 0xf59e0b, name: 'Kadim Kemer Metini' }
              : {
                  lv: variant === 'normal' ? 10 : 12,
                  hp: isMirage ? 1150 : variant === 'threshold' ? 1400 : variant === 'depth' ? 1300 : 2600,
                  def: 14,
                  xp: isMirage ? 180 : 420,
                  yMin: isMirage ? 250 : 950,
                  yMax: isMirage ? 450 : 1650,
                  em: variant === 'mirage_true' ? 0x1aa8b8 : 0x9c164c,
                  name: variant === 'normal' ? 'Fay Metini (Lv.10)' : 'Sarnıç Metini',
                };
    const metin: MetinStoneState = {
      id: `metin_${this.idCounter++}`,
      name: customName ?? metinCfg.name,
      level: metinCfg.lv,
      hp: metinCfg.hp,
      maxHp: metinCfg.hp,
      def: metinCfg.def,
      x,
      z,
      radius: 1.9,
      triggeredThresholds: [],
      hitFlashTimer: 0,
      xpReward: metinCfg.xp,
      yangMin: metinCfg.yMin,
      yangMax: metinCfg.yMax,
      rotation: Math.random() * Math.PI * 2,
      variant,
      activeEffects: [],
    };
    this.metins.push(metin);

    const group = new THREE.Group();
    const gy = this.world.getGroundHeight(x, z);
    group.position.set(x, gy, z);

    const decal = new THREE.Mesh(
      new THREE.PlaneGeometry(8.5, 8.5),
      new THREE.MeshBasicMaterial({
        map: this.crackedGroundTex,
        transparent: true,
        depthWrite: false,
      }),
    );
    decal.rotation.x = -Math.PI / 2;
    decal.position.y = 0.08;
    group.add(decal);

    const crystalMat = new THREE.MeshStandardMaterial({
      map: this.metinTex,
      emissive: metinCfg.em,
      emissiveIntensity: 1.45,
      roughness: 0.45,
      metalness: 0.25,
    });
    const crystal = new THREE.Mesh(new THREE.DodecahedronGeometry(2.05, 0), crystalMat);
    crystal.scale.set(0.95, 1.85, 0.95);
    crystal.position.y = 2.4;
    crystal.castShadow = true;
    group.add(crystal);

    const swirlRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.8, 0.14, 8, 28),
      new THREE.MeshBasicMaterial({
        color: variant === 'mirage_true' ? 0x26f2ff : metinCfg.em === 0x3b82f6 ? 0x60a5fa : metinCfg.em === 0xf59e0b ? 0xfbbf24 : 0xd938ff,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
      }),
    );
    swirlRing.rotation.x = Math.PI / 2;
    swirlRing.position.y = 2.0;
    group.add(swirlRing);

    const swirlRing2 = new THREE.Mesh(
      new THREE.TorusGeometry(3.25, 0.08, 8, 32),
      new THREE.MeshBasicMaterial({
        color: variant === 'mirage_true' ? 0x80ffff : 0xff5ca8,
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    swirlRing2.rotation.x = Math.PI / 2 + 0.45;
    swirlRing2.position.y = 2.35;
    group.add(swirlRing2);

    // Orbiting glowing crystal shard fragments
    const shards: THREE.Mesh[] = [];
    const shardGeo = new THREE.OctahedronGeometry(0.42, 0);
    const shardMat = new THREE.MeshStandardMaterial({
      color: metinCfg.em,
      emissive: metinCfg.em,
      emissiveIntensity: 1.5,
      roughness: 0.3,
      metalness: 0.4,
    });
    for (let s = 0; s < 4; s++) {
      const shard = new THREE.Mesh(shardGeo, shardMat);
      shard.scale.set(0.65, 1.45, 0.65);
      const a = (s / 4) * Math.PI * 2;
      shard.position.set(Math.cos(a) * 2.95, 2.2 + (s % 2) * 0.9, Math.sin(a) * 2.95);
      group.add(shard);
      shards.push(shard);
    }

    let trueHintRing: THREE.Mesh | undefined;
    if (variant === 'mirage_true') {
      trueHintRing = new THREE.Mesh(
        new THREE.RingGeometry(2.9, 3.6, 28),
        new THREE.MeshBasicMaterial({
          color: 0x26ffe6,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.82,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      trueHintRing.rotation.x = -Math.PI / 2;
      trueHintRing.position.y = 0.14;
      group.add(trueHintRing);
    }

    const glowLight = new THREE.PointLight(variant === 'mirage_true' ? 0x26ffe6 : 0xff2e86, 3.2, 20, 1.4);
    glowLight.position.set(0, 3.2, 0);
    group.add(glowLight);

    this.world.scene.add(group);
    this.metinVisuals.set(metin.id, { group, crystal, crystalMat, swirlRing, swirlRing2, shards, glowLight, trueHintRing });
  }

  private removeMobAtIndex(idx: number): void {
    const mob = this.mobs[idx];
    const vis = this.mobVisuals.get(mob.id);
    if (vis) {
      this.world.scene.remove(vis.group);
      this.mobVisuals.delete(mob.id);
    }
    if (this.lastTargetId === mob.id) {
      this.lastTargetId = null;
      this.lastTargetKind = null;
    }
    this.mobs.splice(idx, 1);
  }

  private spawnLootDrop(
    kind: LootDrop['kind'],
    x: number,
    z: number,
    label: string,
    color: string,
    yangAmount?: number,
    item?: InventoryItem,
  ): void {
    const jx = x + (Math.random() - 0.5) * 1.8;
    const jz = z + (Math.random() - 0.5) * 1.8;
    const clamped = this.world.clampWorldPosition(jx, jz, 0.4);
    const drop: LootDrop = {
      id: `loot_${this.idCounter++}`,
      kind,
      label,
      x: clamped.x,
      z: clamped.z,
      yangAmount,
      item,
      age: 0,
      ttl: 90,
      color,
    };
    this.lootDrops.push(drop);

    const group = new THREE.Group();
    group.position.set(drop.x, this.world.getGroundHeight(drop.x, drop.z) + 0.4, drop.z);
    const isChest = kind === 'chest' || kind === 'medusa_chest';
    const geo = isChest
      ? new THREE.BoxGeometry(0.9, 0.65, 0.7)
      : kind === 'yang'
        ? new THREE.OctahedronGeometry(0.28, 0)
        : new THREE.BoxGeometry(0.42, 0.38, 0.42);
    const hex = kind === 'medusa_chest' ? 0x39ff14 : kind === 'chest' ? 0xffc107 : kind === 'yang' ? 0xffd24c : 0x52d1ff;
    const core = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: isChest ? 0.55 : 0.75,
        metalness: 0.55,
        roughness: 0.25,
      }),
    );
    group.add(core);
    this.world.scene.add(group);
    this.lootVisuals.set(drop.id, { group, core });
  }

  private emitParticles(
    x: number,
    y: number,
    z: number,
    count: number,
    colorHex: number,
    speed = 4.5,
    scale = 1.0,
    gravity = -8,
    maxLife = 0.55,
  ): void {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.x = x;
        p.y = y;
        p.z = z;
        const a = Math.random() * Math.PI * 2;
        const spd = speed * (0.4 + Math.random() * 0.8);
        p.vx = Math.cos(a) * spd;
        p.vy = (0.3 + Math.random() * 1.1) * speed * 0.55;
        p.vz = Math.sin(a) * spd;
        p.life = 0;
        p.maxLife = maxLife * (0.7 + Math.random() * 0.6);
        p.scale = scale * (0.7 + Math.random() * 0.6);
        p.color.setHex(colorHex);
        p.gravity = gravity;
        spawned++;
      }
    }
  }

  private addFloatingText(
    text: string,
    x: number,
    y: number,
    z: number,
    color: string,
    options: { isCrit?: boolean; isHeal?: boolean; isSystem?: boolean; duration?: number } = {},
  ): void {
    this.floatingTexts.push({
      id: `ft_${this.idCounter++}`,
      text,
      x: x + (Math.random() - 0.5) * 0.6,
      y,
      z: z + (Math.random() - 0.5) * 0.6,
      screenX: 0,
      screenY: 0,
      visible: true,
      color,
      isCrit: options.isCrit ?? false,
      isHeal: options.isHeal,
      isSystem: options.isSystem,
      age: 0,
      duration: options.duration ?? (options.isCrit ? 1.15 : 0.85),
    });
  }

  public pushChatLog(text: string, tone: ChatLogEntry['tone'] = 'system'): void {
    const now = new Date();
    const timestamp = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    this.chatLog.push({
      id: `log_${this.idCounter++}`,
      text,
      tone,
      timestamp,
    });
    if (this.chatLog.length > 40) {
      this.chatLog.shift();
    }
  }

  private pushToast(text: string, tone: ToastMessage['tone'] = 'info'): void {
    this.toasts.push({
      id: `toast_${this.idCounter++}`,
      text,
      tone,
      createdAt: performance.now(),
    });
    if (this.toasts.length > 4) this.toasts.shift();
    this.pushChatLog(text, tone === 'info' ? 'system' : tone);
  }

  public isInSafeZone(x = this.player.position.x, z = this.player.position.z): boolean {
    if (this.zone === 'yerebatan') return false;
    if (this.zone === 'surici') {
      return Math.abs(x) <= SAFE_ZONE_HALF && Math.abs(z) <= SAFE_ZONE_HALF;
    }
    const meta = ZONE_METADATA[this.zone];
    return Math.hypot(x - meta.safeCenter.x, z - meta.safeCenter.z) <= meta.safeRadius;
  }

  public getNearbyNpc(): NpcInfo | null {
    if (this.zone === 'yerebatan') {
      if (this.dungeon.floor === 6 && this.dungeon.cisternSmithSpawned) {
        const d = Math.hypot(
          this.player.position.x - CISTERN_SMITH_NPC.x,
          this.player.position.z - CISTERN_SMITH_NPC.z,
        );
        if (d <= CISTERN_SMITH_NPC.interactRadius) return CISTERN_SMITH_NPC;
      }
      return null;
    }

    let best: NpcInfo | null = null;
    let bestDist = Infinity;
    for (const npc of this.world.getActiveNpcs()) {
      const d = Math.hypot(this.player.position.x - npc.x, this.player.position.z - npc.z);
      if (d <= npc.interactRadius && d < bestDist) {
        best = npc;
        bestDist = d;
      }
    }
    return best;
  }

  public getNearbyDungeonPrompt(): HudSnapshot['nearbyDungeonPrompt'] {
    if (this.zone !== 'yerebatan') return null;

    if (this.dungeon.floor === 5 && this.dungeon.copperKeystones > 0) {
      for (let i = 0; i < FLOOR5_SEAL_POSITIONS.length; i++) {
        if (i < this.dungeon.sealsOpened) continue;
        const [sx, sz] = FLOOR5_SEAL_POSITIONS[i];
        if (Math.hypot(this.player.position.x - sx, this.player.position.z - sz) < 5.0) {
          return { label: 'Antik Su Mührünü Aç', action: 'seal', id: `seal_${i}` };
        }
      }
    }

    if (this.dungeon.floor === 8 && this.dungeon.hasMedusaKey) {
      if (Math.hypot(this.player.position.x - FLOOR8_GORGON_POS[0], this.player.position.z - FLOOR8_GORGON_POS[1]) < 6.0) {
        return { label: 'Medusa Anahtarını Gorgon Sütununa Tak', action: 'gorgon', id: 'gorgon_pillar' };
      }
    }

    const chest = this.lootDrops.find(
      (d) =>
        (d.kind === 'chest' || d.kind === 'medusa_chest') &&
        Math.hypot(d.x - this.player.position.x, d.z - this.player.position.z) <= LOOT_PICKUP_RANGE + 1.0,
    );
    if (chest) {
      return {
        label: chest.kind === 'medusa_chest' ? 'Medusa Sandığını Aç!' : 'Eski Sarnıç Sandığını Aç',
        action: chest.kind === 'medusa_chest' ? 'medusa_chest' : 'chest',
        id: chest.id,
      };
    }

    return null;
  }

  // ---- Input ----

  public setUiBlocked(blocked: boolean): void {
    this.uiBlocked = blocked;
    if (blocked) {
      this.inputKeys.clear();
      this.attackHeld = false;
    }
  }

  public setKeyDown(code: string, key: string): void {
    this.audio.unlock();
    const k = key.toLowerCase();
    if (this.uiBlocked) return;

    this.inputKeys.add(code);
    const activeSkills = getClassSkills(this.player.classId);

    if (code === 'Space') {
      if (this.fishingCtrl.active) {
        const res = this.fishingCtrl.pressSpace();
        if (res.action === 'cast') {
          if (!this.consumeOne('fish_bait')) {
            this.fishingCtrl.phase = 'idle';
            this.pushToast('Solucan/Hamur kalmadı! Balıkçıdan al.', 'warning');
          } else {
            this.audio.playWaterSplash();
            this.pushChatLog(res.message, 'fish');
          }
        } else if (res.action === 'caught' && res.catchResult) {
          this.addConsumable(res.catchResult.itemType, 1);
          this.audio.playLootPickup();
          this.pushToast(res.message, 'success');
          this.pushChatLog(res.message, 'fish');
        } else if (res.message) {
          this.pushToast(res.message, 'warning');
        }
        this.emitSnapshot();
        return;
      }
      this.attackHeld = true;
    } else if (code === 'KeyH' || k === 'h') {
      this.toggleMount();
    } else if (code === 'F5') {
      this.toggleFishingMode();
    } else if (k === '5') {
      this.triggerHorseCharge();
    } else if (k === '6') {
      this.triggerHorseStomp();
    } else if (k === '1' && activeSkills[0]) {
      this.triggerSkill(activeSkills[0].id);
    } else if (k === '2' && activeSkills[1]) {
      this.triggerSkill(activeSkills[1].id);
    } else if (k === '3' && activeSkills[2]) {
      this.triggerSkill(activeSkills[2].id);
    } else if (k === '4' && activeSkills[3]) {
      this.triggerSkill(activeSkills[3].id);
    } else if (code === 'KeyQ' || k === 'q') {
      this.useConsumable('tea');
    } else if (code === 'KeyF' || k === 'f') {
      this.useConsumable('coffee');
    } else if (code === 'KeyE' || k === 'e') {
      if (!this.tryInteractContext()) {
        this.useConsumable('coffee');
      }
    } else if (code === 'KeyR' || k === 'r') {
      this.useBraveryCape();
    } else if (code === 'KeyZ' || k === 'z') {
      this.pickupNearbyLoot();
    } else if (code === 'F9' && import.meta.env.DEV && this.zone === 'yerebatan') {
      this.devSkipFloor();
    }
  }

  public tryInteractContext(): boolean {
    const prompt = this.getNearbyDungeonPrompt();
    if (prompt) {
      if (prompt.action === 'seal') {
        const evs = this.dungeon.tryOpenSeal();
        this.player.copperKeystones = this.dungeon.copperKeystones;
        this.world.cistern.setFloorState(5, this.dungeon.sealsOpened, false, false);
        this.audio.playDungeonGong();
        this.pushToast(`Mühür açıldı! (${this.dungeon.sealsOpened}/${this.dungeon.totalSeals})`, 'success');
        this.handleDungeonEvents(evs);
        this.emitSnapshot();
        return true;
      }
      if (prompt.action === 'gorgon') {
        const evs = this.dungeon.tryInsertMedusaKey();
        this.player.hasMedusaKey = false;
        this.audio.playDungeonGong();
        this.handleDungeonEvents(evs);
        this.emitSnapshot();
        return true;
      }
      if (prompt.action === 'chest' || prompt.action === 'medusa_chest') {
        this.pickupNearbyLoot();
        return true;
      }
    }

    const npc = this.getNearbyNpc();
    if (npc && this.onNpcInteract) {
      this.onNpcInteract(npc);
      return true;
    }
    return false;
  }

  public setKeyUp(code: string): void {
    this.inputKeys.delete(code);
    if (code === 'Space') this.attackHeld = false;
  }

  public setMouseAttack(held: boolean): void {
    this.audio.unlock();
    if (this.uiBlocked) {
      this.attackHeld = false;
      return;
    }
    this.attackHeld = held;
  }

  // ---- Combat & All 16 Class Skills ----

  private consumeStealthBonusIfReady(): number {
    if (this.player.stealthCritReady) {
      this.player.stealthCritReady = false;
      this.player.activeEffects = this.player.activeEffects.filter((e) => e.type !== 'smoke_veil');
      return 1.8;
    }
    return 1.0;
  }

  private performBasicAttack(): void {
    const classDef = CLASS_DEFINITIONS[this.player.classId];
    const stats = getPlayerTotalStats(this.player);
    const step = this.comboStep;
    const mult = COMBO_MULTIPLIERS[step];
    const isFourth = step === 3;

    this.lastComboPlayed = step;
    this.swingAnimTimer = isFourth ? 0.34 : 0.26;
    this.attackCooldown = Math.max(0.18, (isFourth ? 0.44 : 0.32) / stats.attackSpeed);
    this.comboResetTimer = 1.05;

    if (classDef.isRanged) {
      // Müneccim: 3-shot ranged energy projectile, 3rd shot triggers 2.0m mini-AoE
      const isThirdAoe = step === 2;
      this.audio.playBellShot(isThirdAoe);
      const yaw = this.player.rotationY;
      const dx = Math.sin(yaw);
      const dz = Math.cos(yaw);
      const proj: ProjectileState = {
        id: `proj_${this.idCounter++}`,
        x: this.player.position.x + dx * 0.9,
        y: 1.35,
        z: this.player.position.z + dz * 0.9,
        vx: dx,
        vz: dz,
        speed: 19,
        damageMult: isThirdAoe ? 1.28 : 1.0,
        isAoe: isThirdAoe,
        aoeRadius: 2.0,
        age: 0,
        maxAge: classDef.attackRange / 19 + 0.15,
        color: isThirdAoe ? 0xffd24c : 0x48c9b0,
      };
      this.projectiles.push(proj);
      const mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(isThirdAoe ? 0.34 : 0.22, 0),
        new THREE.MeshBasicMaterial({ color: proj.color }),
      );
      mesh.position.set(proj.x, proj.y, proj.z);
      this.world.scene.add(mesh);
      this.projectileVisuals.set(proj.id, { mesh });
      this.comboStep = (step + 1) % 3;
      return;
    }

    const mounted = Boolean(this.player.horse?.mounted);
    if (mounted) {
      this.audio.playSwordSwing(step);
      this.swingAnimTimer = 0.18;
      this.attackCooldown = Math.max(0.16, 0.28 / (stats.attackSpeed * 1.25));
      this.comboResetTimer = 0.95;
      const hits = this.executeConeStrike(
        mult * 1.08,
        3.9,
        step === 2 ? Math.PI : Math.PI / 2, // 180° / 360° mounted sweep
        step === 2,
        0, // Zero knockback so Metins & packs stay locked!
        0,
        false,
        stats.atk,
        stats.pierceChance ?? 0,
        0,
        true,
      );
      if (hits > 0) {
        this.world.triggerCameraShake(0.12, 0.06);
      }
      this.comboStep = (step + 1) % 3;
      return;
    }

    this.audio.playSwordSwing(step);
    const swingMat = this.playerRig.swingArc.material as THREE.MeshBasicMaterial;
    swingMat.color.setHex(
      stats.isStealthed
        ? 0x58d68d
        : this.player.classId === 'sarnic_buyulusu'
          ? 0xd84cff
          : isFourth
            ? 0xff922b
            : 0xffe08a,
    );
    swingMat.opacity = 0.85;
    this.playerRig.swingArc.rotation.z = step % 2 === 0 ? 0 : Math.PI;
    this.playerRig.swingArc.scale.setScalar(isFourth ? 1.18 : 1.0);

    const stealthMult = this.consumeStealthBonusIfReady();
    const hits = this.executeConeStrike(
      mult * stealthMult,
      classDef.attackRange,
      classDef.attackHalfAngle,
      isFourth,
      isFourth ? FOURTH_HIT_KNOCKBACK : 0,
      0,
      false,
      stats.atk,
      0,
      0,
      true,
    );

    if (hits > 0 && !isFourth) {
      this.hitstopTimer = HITSTOP_DURATION;
      this.world.triggerCameraShake(0.14, 0.08);
    } else if (hits > 0 && isFourth) {
      this.world.triggerCameraShake(0.28, 0.16);
    }

    this.comboStep = (step + 1) % 4;
  }

  private executeConeStrike(
    comboMult: number,
    range: number,
    halfAngle: number,
    isHeavy: boolean,
    knockbackDist: number,
    stunDuration = 0,
    useUnifiedSkill = false,
    primaryPowerOverride?: number,
    armorPen = 0,
    bonusCrit = 0,
    applyLifesteal = false,
  ): number {
    const stats = getPlayerTotalStats(this.player);
    const fwd = {
      x: Math.sin(this.player.rotationY),
      z: Math.cos(this.player.rotationY),
    };
    let hitCount = 0;

    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const mob = this.mobs[i];
      if (!isInConeAoE(this.player.position, fwd, mob, range, halfAngle, mob.radius)) continue;
      hitCount++;
      const isCrit = rollCrit(stats.critChance + bonusCrit);
      const dmg = useUnifiedSkill
        ? calculateSkillDamage({
            primaryPower: primaryPowerOverride ?? stats.atk,
            skillMult: comboMult,
            skillBonus: stats.skillDmgBonus,
            targetDef: mob.def,
            armorPen,
            isCrit,
          })
        : calculateDamage({
            atk: primaryPowerOverride ?? stats.atk,
            def: mob.def,
            avgDmgBonus: stats.avgDmgBonus,
            comboMult,
            isCrit,
          });
      this.damageMob(mob, i, dmg, isCrit, isHeavy, knockbackDist, stunDuration);
      if (applyLifesteal && stats.lifestealPct > 0) {
        const heal = computeLifesteal(dmg, stats.lifestealPct);
        this.player.hp = Math.min(stats.maxHp, this.player.hp + heal);
      }
    }

    for (let i = this.metins.length - 1; i >= 0; i--) {
      const metin = this.metins[i];
      if (!isInConeAoE(this.player.position, fwd, metin, range, halfAngle, metin.radius)) continue;
      hitCount++;
      const isCrit = rollCrit(stats.critChance + bonusCrit);
      const dmg = useUnifiedSkill
        ? calculateSkillDamage({
            primaryPower: primaryPowerOverride ?? stats.atk,
            skillMult: comboMult,
            skillBonus: stats.skillDmgBonus,
            targetDef: metin.def,
            armorPen,
            isCrit,
          })
        : calculateDamage({
            atk: primaryPowerOverride ?? stats.atk,
            def: metin.def,
            avgDmgBonus: stats.avgDmgBonus,
            comboMult,
            isCrit,
          });
      this.damageMetin(metin, dmg, isCrit);
    }

    return hitCount;
  }

  private damageMob(
    mob: MobState,
    index: number,
    dmg: number,
    isCrit: boolean,
    isHeavy: boolean,
    knockbackDist: number,
    stunDuration = 0,
  ): void {
    mob.hp -= dmg;
    mob.hitFlashTimer = 0.14;
    this.lastTargetId = mob.id;
    this.lastTargetKind = mob.isBoss ? 'boss' : 'mob';

    for (const mate of this.mobs) {
      if (mate.packId === mob.packId) mate.aggro = true;
    }

    if (stunDuration > 0 && !mob.isBoss) {
      mob.stunTimer = Math.max(mob.stunTimer, stunDuration);
      mob.activeEffects = applyStatusEffect(mob.activeEffects, {
        type: 'stun',
        name: 'Sersem',
        icon: '⚡',
        kind: 'debuff',
        remaining: stunDuration,
        duration: stunDuration,
      });
    } else if (stunDuration > 0 && mob.isBoss) {
      mob.stunTimer = Math.max(mob.stunTimer, stunDuration * 0.45);
    }

    if (knockbackDist > 0 && !mob.isBoss) {
      const disp = computeKnockbackDisplacement(this.player.position, mob, knockbackDist);
      mob.knockbackVx = disp.x * 5.2;
      mob.knockbackVz = disp.z * 5.2;
    }

    this.audio.playHit(isCrit, isHeavy);
    this.hitFlashPool.spawn(
      mob.x,
      this.world.getGroundHeight(mob.x, mob.z) + (mob.type === 'inverted_medusa' ? 3.2 : 1.25),
      mob.z,
      isCrit ? 0xffc83b : isHeavy ? 0xff922b : 0xffe4b5,
      isCrit ? 1.55 : isHeavy ? 1.2 : 0.85,
      isCrit ? 0.24 : 0.16,
    );
    this.emitParticles(mob.x, 1.1, mob.z, isCrit ? 12 : 6, isCrit ? 0xffc83b : 0xff4d4d, isCrit ? 5.8 : 3.8, isCrit ? 1.1 : 0.8);
    this.addFloatingText(
      isCrit ? `${dmg}!` : `${dmg}`,
      mob.x,
      mob.type === 'inverted_medusa' ? 5.2 : mob.type === 'wolf' ? 1.65 : 2.75,
      mob.z,
      isCrit ? '#ffc928' : '#ffffff',
      { isCrit },
    );

    if (mob.hp <= 0) {
      this.handleMobDeath(mob, index);
    }
  }

  private handleMobDeath(mob: MobState, index: number): void {
    const tpl = MOB_TEMPLATES[mob.type];
    this.kills++;
    this.emitParticles(mob.x, 1.0, mob.z, mob.isBoss ? 48 : 18, tpl.accentColor, mob.isBoss ? 9 : 5.2, 1.25, -6, 0.85);
    this.grantXp(tpl.xpReward, mob.x, mob.z);

    // Alignment gain on mob kill
    this.player.alignment = Math.min(20000, (this.player.alignment ?? 0) + (mob.isBoss ? 120 : 22));
    this.pushChatLog(`+${tpl.xpReward} XP kazanıldı.`, 'xp');

    if (this.zone === 'yerebatan') {
      if (Math.random() < 0.32) {
        this.spawnLootDrop('item', mob.x, mob.z, 'Sarnıç Kalıntısı', '#4dd0e1', undefined, createConsumable('cistern_relic', 1));
      }
      const evs = this.dungeon.onMobKilled(mob.type, mob.isFromMetinWave, mob.x, mob.z);
      this.handleDungeonEvents(evs);
    } else {
      const dropBoost = 1 + getAlignmentInfo(this.player.alignment ?? 0).itemDropBonus;
      const yang = tpl.yangMin + Math.floor(Math.random() * (tpl.yangMax - tpl.yangMin + 1));
      this.spawnLootDrop('yang', mob.x, mob.z, `${yang} Yang`, '#ffd84d', yang);
      const roll = Math.random();
      if (mob.type === 'savage_kabadayi') {
        this.bossRespawnTimers.push({ type: 'savage_kabadayi', x: mob.homeX, z: mob.homeZ, remaining: 90 });
        if (Math.random() < 0.45 * dropBoost) {
          const lv30 = rollRandomLv30Weapon(this.player.classId, 0);
          this.spawnLootDrop('item', mob.x, mob.z, lv30.name, '#ffd24c', undefined, lv30);
          this.pushToast(`✨ ${lv30.name} (30 Lv Özel Silah) düştü!`, 'success');
        }
        this.spawnLootDrop('item', mob.x, mob.z, 'Kutsama Kağıdı', '#ffe066', undefined, createConsumable('blessing_scroll', 1));
      } else if (mob.type === 'hisar_chieftain') {
        this.bossRespawnTimers.push({ type: 'hisar_chieftain', x: mob.homeX, z: mob.homeZ, remaining: 120 });
        this.spawnLootDrop('item', mob.x, mob.z, 'Hisar Reisi Sandığı', '#ffd700', undefined, createConsumable('hisar_boss_chest', 1));
        this.spawnLootDrop('item', mob.x, mob.z, 'Ruh Taşı', '#e040fb', undefined, createConsumable('soul_stone', 1));
        this.pushToast('👑 Hisar Reisi yenildi! Sandık ve Ruh Taşı düştü!', 'success');
      } else if (mob.type === 'hisar_shadow_archer' && Math.random() < 0.15 * dropBoost) {
        const lv30 = rollRandomLv30Weapon('golge_kurye', 0);
        this.spawnLootDrop('item', mob.x, mob.z, lv30.name, '#76eaff', undefined, lv30);
      } else if (mob.type === 'ghost_guard' && roll < 0.38 * dropBoost) {
        this.spawnLootDrop('item', mob.x, mob.z, 'Sur Muhafızı Mührü', '#80deea', undefined, createConsumable('guard_seal', 1));
      } else if (mob.type === 'dark_janissary' && roll < 0.36 * dropBoost) {
        this.spawnLootDrop('item', mob.x, mob.z, 'Bizans Yazıtı', '#ffe082', undefined, createConsumable('byzantine_tablet', 1));
      } else if (roll < 0.14 * dropBoost) {
        this.spawnLootDrop('item', mob.x, mob.z, 'Demli Çay', '#ff7b7b', undefined, createConsumable('tea', 2));
      } else if (roll < 0.24 * dropBoost) {
        this.spawnLootDrop('item', mob.x, mob.z, 'Türk Kahvesi', '#7ec8ff', undefined, createConsumable('coffee', 2));
      } else if (roll < 0.3 * dropBoost && mob.type !== 'wolf') {
        this.spawnLootDrop('item', mob.x, mob.z, 'Martı Simidi', '#ffd27a', undefined, createConsumable('simit', 1));
      } else if (roll < 0.335 * dropBoost && mob.type === 'dark_janissary') {
        this.spawnLootDrop('item', mob.x, mob.z, 'Efsun Nesnesi', '#d38bff', undefined, createConsumable('efsun', 1));
      } else if (roll < 0.36 * dropBoost && mob.type === 'dark_janissary') {
        this.spawnLootDrop('item', mob.x, mob.z, 'Dolunay Yatağanı', '#88f0ff', undefined, createMoonlightYatagan(0, rollWeaponBonuses()));
      }
    }

    this.dispatchQuestEvent({ type: 'kill_mob', mobType: mob.type });
    if (mob.type === 'inverted_medusa') {
      this.dispatchQuestEvent({ type: 'kill_medusa' });
      this.medusaBoss = null;
      this.telegraphGroup.visible = false;
    }

    this.removeMobAtIndex(index);
  }

  private damageMetin(metin: MetinStoneState, dmg: number, isCrit: boolean): void {
    metin.hp -= dmg;
    metin.hitFlashTimer = 0.14;
    this.lastTargetId = metin.id;
    this.lastTargetKind = 'metin';

    this.audio.playHit(isCrit, true);
    const mgy = this.world.getGroundHeight(metin.x, metin.z);
    this.hitFlashPool.spawn(metin.x, mgy + 2.2, metin.z, isCrit ? 0xffb703 : 0xd84cff, isCrit ? 1.65 : 1.1, 0.22);
    this.emitParticles(metin.x, mgy + 2.2, metin.z, isCrit ? 14 : 8, 0xd84cff, 5.2, 1.15);
    this.addFloatingText(isCrit ? `${dmg}!` : `${dmg}`, metin.x, 4.4, metin.z, isCrit ? '#ffb703' : '#f4d3ff', { isCrit });

    const spawnsWaves =
      !metin.variant ||
      metin.variant === 'normal' ||
      metin.variant === 'jealousy' ||
      metin.variant === 'shadow' ||
      metin.variant === 'red_root' ||
      metin.variant === 'ancient_aqueduct';
    if (spawnsWaves) {
      const hpPct = Math.max(0, metin.hp / metin.maxHp);
      for (const t of [0.75, 0.5, 0.25]) {
        if (hpPct <= t && !metin.triggeredThresholds.includes(t)) {
          metin.triggeredThresholds.push(t);
          this.audio.playMetinCrack();
          this.world.triggerCameraShake(0.32, 0.24);
          this.ripplePool.spawn(metin.x, mgy + 0.16, metin.z, 0xff2f6d, 7.5, 0.72, 0.85);
          this.hitFlashPool.spawn(metin.x, mgy + 2.4, metin.z, 0xff2f6d, 2.4, 0.35);
          this.emitParticles(metin.x, mgy + 2.4, metin.z, 26, 0xff2f6d, 7.5, 1.4, -7, 0.8);
          const waveType: MobType =
            metin.variant === 'jealousy'
              ? t === 0.25 ? 'savage_infantry' : 'black_wind_maniac'
              : metin.variant === 'shadow'
                ? t === 0.25 ? 'black_hisar_janissary' : 'hisar_shadow_archer'
                : metin.variant === 'red_root' || metin.variant === 'ancient_aqueduct'
                  ? t === 0.25 ? 'red_evil_tree' : 'corrupted_dryad'
                  : t === 0.25 ? 'dark_janissary' : t === 0.5 ? 'ghost_guard' : 'wolf';
          this.spawnMobPack(waveType, metin.x, metin.z, 4, true, true);
          this.pushToast(`${metin.name} %${Math.round(t * 100)}! 4 düşmanlık dalga belirdi!`, 'warning');
        }
      }
    }

    if (metin.hp <= 0) {
      this.handleMetinDestroyed(metin);
    }
  }

  private handleMetinDestroyed(metin: MetinStoneState): void {
    const idx = this.metins.findIndex((m) => m.id === metin.id);
    if (idx === -1) return;

    this.metinsDestroyed++;
    this.player.alignment = Math.min(20000, (this.player.alignment ?? 0) + 180);
    this.audio.playMetinExplode();
    this.world.triggerCameraShake(0.55, 0.42);
    const mgy = this.world.getGroundHeight(metin.x, metin.z);
    this.hitFlashPool.spawn(metin.x, mgy + 2.4, metin.z, 0xff3b7f, 3.6, 0.45);
    this.ripplePool.spawn(metin.x, mgy + 0.18, metin.z, 0xff3b7f, 12.0, 0.9, 0.92);
    this.ripplePool.spawn(metin.x, mgy + 0.28, metin.z, 0xffd24c, 8.2, 0.72, 0.85);
    this.emitParticles(metin.x, mgy + 2.2, metin.z, 68, 0xff3b7f, 11.5, 1.85, -8, 1.2);
    this.emitParticles(metin.x, mgy + 2.6, metin.z, 26, 0xffd24c, 9.0, 1.35, -7, 1.0);
    this.grantXp(metin.xpReward, metin.x, metin.z);

    const vis = this.metinVisuals.get(metin.id);
    if (vis) {
      this.world.scene.remove(vis.group);
      disposeObjectTree(vis.group);
      this.metinVisuals.delete(metin.id);
    }
    if (this.lastTargetId === metin.id) {
      this.lastTargetId = null;
      this.lastTargetKind = null;
    }
    this.metins.splice(idx, 1);

    this.dispatchQuestEvent({ type: 'kill_metin', variant: metin.variant ?? 'normal' });

    if (this.zone === 'yerebatan') {
      const dv =
        metin.variant === 'threshold' ||
        metin.variant === 'echo' ||
        metin.variant === 'mirage_true' ||
        metin.variant === 'mirage_fake' ||
        metin.variant === 'depth'
          ? metin.variant
          : 'normal';
      const evs = this.dungeon.onMetinDestroyed(dv, metin.x, metin.z);
      this.handleDungeonEvents(evs);
    } else {
      const yang = metin.yangMin + Math.floor(Math.random() * (metin.yangMax - metin.yangMin + 1));
      this.spawnLootDrop('yang', metin.x, metin.z, `${yang} Yang`, '#ffd84d', yang);
      this.spawnLootDrop('item', metin.x, metin.z, 'Kutsama Kağıdı', '#ffe066', undefined, createConsumable('blessing_scroll', 1));
      this.spawnLootDrop('item', metin.x, metin.z, 'Efsun Nesnesi', '#d38bff', undefined, createConsumable('efsun', 1));
      this.spawnLootDrop('item', metin.x, metin.z, 'Boğaz Kristali', '#4dd0e1', undefined, createConsumable('bosphorus_crystal', 1));

      // Drop class-matched Skill Book (BK)
      const skills = getClassSkills(this.player.classId);
      const bkSkill = skills[Math.floor(Math.random() * skills.length)];
      const bkItem: SkillBookItem = {
        id: genItemId('bk'),
        kind: 'skill_book',
        skillId: bkSkill.id,
        classId: this.player.classId,
        name: `${bkSkill.name} Beceri Kitabı`,
        icon: '📕',
      };
      this.spawnLootDrop('item', metin.x, metin.z, bkItem.name, '#ff8a65', undefined, bkItem);

      // Drop random +0..+4 Spirit Stone
      const stoneTypes: StoneType[] = ['deathblow', 'penetration', 'monster', 'defense', 'haste', 'vitality'];
      const st = createSpiritStone(stoneTypes[Math.floor(Math.random() * stoneTypes.length)], Math.floor(Math.random() * 5));
      this.spawnLootDrop('item', metin.x, metin.z, st.name, '#80d8ff', undefined, st);

      if (metin.variant === 'ancient_aqueduct') {
        this.spawnLootDrop('item', metin.x, metin.z, 'Ruh Taşı', '#e040fb', undefined, createConsumable('soul_stone', 1));
        this.spawnLootDrop('item', metin.x, metin.z, 'Tecrübe Yüzüğü', '#ffd54f', undefined, createConsumable('exp_ring', 1));
        const hiWpn = rollRandomLv30Weapon(this.player.classId, Math.random() < 0.5 ? 5 : 6);
        this.spawnLootDrop('item', metin.x, metin.z, `+${hiWpn.plusLevel} ${hiWpn.name}`, '#ffd24c', undefined, hiWpn);
        this.spawnLootDrop('item', metin.x, metin.z, 'Galata Çelik Zırhı', '#90caf9', undefined, createSteelVest());
      } else if (Math.random() < 0.48) {
        this.spawnLootDrop('item', metin.x, metin.z, 'Ruh Taşı', '#e040fb', undefined, createConsumable('soul_stone', 1));
      }
      if (Math.random() < 0.55) {
        this.spawnLootDrop('item', metin.x, metin.z, 'Suriçi Şemşiri', '#6ce5ff', undefined, createBazaarScimitar(0));
      }
      if (this.zone === 'surici') this.metinRespawnTimers.push(14);
      this.pushToast(`${metin.name} kırıldı! Değerli ganimetler düştü.`, 'success');
    }
  }

  private grantXp(amount: number, x: number, z: number): void {
    const mult = (this.player.expRingRemaining ?? 0) > 0 ? 1.5 : 1.0;
    const res = applyXpGain(this.player.level, this.player.xp, Math.round(amount * mult));
    this.player.level = res.level;
    this.player.xp = res.xp;
    this.player.xpToNext = res.xpToNext;

    if (res.levelsGained > 0) {
      this.player.maxHp += res.bonusMaxHp;
      this.player.maxSp += res.bonusMaxSp;
      this.player.baseAtk += res.bonusAtk;
      this.player.baseDef += res.bonusDef;
      this.player.baseMag += res.bonusMag;
      this.player.skillPoints = (this.player.skillPoints ?? 0) + res.levelsGained;
      if (this.player.quests) {
        this.player.quests = syncAvailableQuests(this.player.quests, this.player.level, this.hasAnyLv30Weapon());
      }
      const stats = getPlayerTotalStats(this.player);
      this.player.hp = stats.maxHp;
      this.player.sp = stats.maxSp;
      this.levelPillarTimer = 2.0;
      this.audio.playLevelUp();
      this.emitParticles(this.player.position.x, 1.4, this.player.position.z, 44, 0xffe066, 7.5, 1.45, -3, 1.1);
      this.addFloatingText(`SEVİYE ${res.level}!`, x, 3.2, z, '#ffe066', { isCrit: true, isSystem: true, duration: 1.8 });
      this.pushToast(`Tebrikler! Seviye ${res.level} oldun (+${res.levelsGained} Beceri Puanı).`, 'success');
      this.manualSave(true);
    }
  }

  public triggerSkill(skillId: SkillId): void {
    if (this.player.isDead) return;
    const def = ALL_SKILLS.find((s) => s.id === skillId);
    if (!def) return;
    const cd = this.skillCooldowns[skillId];
    if (cd.remaining > 0) {
      if (cd.remaining > 0.08) {
        this.pushToast(`${def.name} beklemede (${cd.remaining.toFixed(1)}s).`, 'warning');
      }
      return;
    }
    if (this.player.sp < def.spCost) {
      this.pushToast(`Yetersiz SP! ${def.name} için ${def.spCost} SP gerekli.`, 'danger');
      return;
    }

    const stats = getPlayerTotalStats(this.player);
    this.player.sp -= def.spCost;
    cd.remaining = def.cooldown;
    cd.duration = def.cooldown;
    this.audio.playSkill(skillId);

    // Phase 4 Skill Evolution VFX & Audio Scaling (M1+, G1+, P)
    const skLvl = this.player.skillLevels?.[skillId] ?? 1;
    const skTier = getSkillRankTier(skLvl);
    const skMult = getSkillMultiplier(skLvl);
    if (skTier === 'master') {
      this.emitParticles(this.player.position.x, 1.3, this.player.position.z, 10, 0xffe08a, 5.2, 1.15);
    } else if (skTier === 'grand') {
      this.shockwaveTimer = 0.55;
      this.shockwaveRing.position.set(this.player.position.x, this.world.getGroundHeight(this.player.position.x, this.player.position.z) + 0.22, this.player.position.z);
      (this.shockwaveRing.material as THREE.MeshBasicMaterial).color.setHex(0xffb74d);
      this.emitParticles(this.player.position.x, 1.3, this.player.position.z, 18, 0xff922b, 6.2, 1.3);
    } else if (skTier === 'perfect') {
      this.audio.playPerfectSkillBass();
      this.shockwaveTimer = 0.7;
      this.shockwaveRing.position.set(this.player.position.x, this.world.getGroundHeight(this.player.position.x, this.player.position.z) + 0.22, this.player.position.z);
      (this.shockwaveRing.material as THREE.MeshBasicMaterial).color.setHex(0xffd24c);
      this.emitParticles(this.player.position.x, 1.5, this.player.position.z, 34, 0xff2b2b, 8.2, 1.55, -2, 0.85);
      this.emitParticles(this.player.position.x, 1.5, this.player.position.z, 22, 0x38bdf8, 7.6, 1.45, -1, 0.85);
    }
    if (skMult > 1.0 && (skillId === 'bazaar_whirl' || skillId === 'bosphorus_roar')) {
      this.addFloatingText(`${formatSkillLevel(skLvl)} ×${skMult.toFixed(2)}`, this.player.position.x, 3.0, this.player.position.z, '#ffd24c', { duration: 0.75 });
    }

    this.activeSkillAnimId = skillId;
    this.activeSkillAnimDuration = skillId === 'bazaar_whirl' || skillId === 'blade_spin' || skillId === 'cistern_vortex' ? 0.65 : 0.58;
    this.activeSkillAnimTimer = this.activeSkillAnimDuration;
    const pgy = this.world.getGroundHeight(this.player.position.x, this.player.position.z);

    switch (skillId) {
      // ---- KABADAYI ----
      case 'bosphorus_wind':
        this.player.bosphorusWindRemaining = 30;
        this.player.activeEffects = applyStatusEffect(this.player.activeEffects, {
          type: 'bosphorus_wind',
          name: 'Boğaz Rüzgârı',
          icon: '🌬️',
          kind: 'buff',
          remaining: 30,
          duration: 30,
        });
        this.vortexVfx.trigger(this.player.position.x, pgy, this.player.position.z, 0x4cc9ff, 1.0, 0.72);
        this.ripplePool.spawn(this.player.position.x, pgy + 0.16, this.player.position.z, 0x4cc9ff, 4.8, 0.65, 0.8);
        this.emitParticles(this.player.position.x, pgy + 1.3, this.player.position.z, 32, 0x4cc9ff, 6.2, 1.25, -2, 0.9);
        this.pushToast('Boğaz Rüzgârı aktif! 30 sn +%35 ATK.', 'info');
        break;
      case 'bazaar_whirl':
        this.whirlAnimTimer = 0.56;
        this.world.triggerCameraShake(0.32, 0.22);
        this.vortexVfx.trigger(this.player.position.x, pgy, this.player.position.z, 0xffaa33, 1.25, 0.6);
        this.ripplePool.spawn(this.player.position.x, pgy + 0.16, this.player.position.z, 0xff922b, 5.4, 0.55, 0.88);
        this.emitParticles(this.player.position.x, pgy + 1.2, this.player.position.z, 36, 0xffaa33, 8.0, 1.3, -4, 0.65);
        this.executeConeStrike(2.15 * skMult, 4.5, Math.PI, true, 1.8, 0, true, stats.atk);
        break;
      case 'triple_slash':
        this.pendingStrikes.push(
          { delay: 0.0, comboMult: 1.05 * skMult, range: 3.7, halfAngle: Math.PI / 2.6, isHeavy: false, knockback: 0, useUnifiedSkill: true, primaryPower: stats.atk },
          { delay: 0.11, comboMult: 1.15 * skMult, range: 3.8, halfAngle: Math.PI / 2.6, isHeavy: false, knockback: 0, useUnifiedSkill: true, primaryPower: stats.atk },
          { delay: 0.22, comboMult: 1.35 * skMult, range: 4.0, halfAngle: Math.PI / 2.4, isHeavy: true, knockback: 1.4, useUnifiedSkill: true, primaryPower: stats.atk },
        );
        break;
      case 'dash_stun':
        this.dashTimer = 0.24;
        this.dashSpeed = 24;
        this.dashMultiHit = false;
        this.dashDirX = Math.sin(this.player.rotationY);
        this.dashDirZ = Math.cos(this.player.rotationY);
        this.dashHitIds.clear();
        this.emitParticles(this.player.position.x, 0.8, this.player.position.z, 18, 0x62f2ff, 4.5, 1.0);
        break;

      // ---- GÖLGE KURYE ----
      case 'smoke_veil':
        this.player.stealthCritReady = true;
        this.player.activeEffects = applyStatusEffect(this.player.activeEffects, {
          type: 'smoke_veil',
          name: 'Sis Perdesi',
          icon: '💨',
          kind: 'buff',
          remaining: 8,
          duration: 8,
        });
        for (const m of this.mobs) m.aggro = false;
        this.emitParticles(this.player.position.x, 1.2, this.player.position.z, 38, 0x58d68d, 5.2, 1.4, -1, 0.85);
        this.pushToast('Sis Perdesi! 8 sn görünmezlik ve ilk vuruş 1.8x!', 'info');
        break;
      case 'assassinate': {
        // Find nearest mob or Metin within 10m and teleport 1.5m behind it
        let nearestMob: MobState | null = null;
        let nearestIdx = -1;
        let bestDist = 11.0;
        this.mobs.forEach((m, idx) => {
          const d = Math.hypot(m.x - this.player.position.x, m.z - this.player.position.z);
          if (d < bestDist) {
            bestDist = d;
            nearestMob = m;
            nearestIdx = idx;
          }
        });
        const stealthMult = this.consumeStealthBonusIfReady();
        if (nearestMob) {
          const tgt = nearestMob as MobState;
          const bx = tgt.x - Math.sin(tgt.rotationY) * 1.5;
          const bz = tgt.z - Math.cos(tgt.rotationY) * 1.5;
          const clamped = this.world.clampWorldPosition(bx, bz, 0.65);
          this.player.position.x = clamped.x;
          this.player.position.z = clamped.z;
          this.player.rotationY = Math.atan2(tgt.x - clamped.x, tgt.z - clamped.z);
          const backBonus = isBackstabAngle(this.player.position, tgt, tgt.rotationY, 75) ? 1.4 : 1.0;
          const isCrit = rollCrit(stats.critChance);
          const dmg = calculateSkillDamage({
            primaryPower: stats.atk,
            skillMult: 2.6 * skMult * backBonus * stealthMult,
            skillBonus: stats.skillDmgBonus,
            targetDef: tgt.def,
            armorPen: 0.25,
            isCrit,
          });
          this.emitParticles(tgt.x, 1.2, tgt.z, 26, 0xff2b4f, 6.2, 1.2);
          if (backBonus > 1) {
            this.addFloatingText('SIRT DARBESİ!', tgt.x, 3.2, tgt.z, '#58d68d', { isSystem: true, duration: 0.9 });
          }
          this.damageMob(tgt, nearestIdx, dmg, isCrit, true, 0.8);
        } else {
          this.executeConeStrike(2.6 * skMult * stealthMult, 3.6, Math.PI / 2.2, true, 0.8, 0, true, stats.atk, 0.25);
        }
        break;
      }
      case 'blade_spin':
        this.dashTimer = 0.28;
        this.dashSpeed = 18;
        this.dashMultiHit = true;
        this.whirlAnimTimer = 0.45;
        this.dashDirX = Math.sin(this.player.rotationY);
        this.dashDirZ = Math.cos(this.player.rotationY);
        this.dashHitIds.clear();
        this.pendingStrikes.push(
          { delay: 0.0, comboMult: 0.95 * skMult, range: 3.6, halfAngle: Math.PI, isHeavy: false, knockback: 0, useUnifiedSkill: true, primaryPower: stats.atk },
          { delay: 0.14, comboMult: 0.95 * skMult, range: 3.6, halfAngle: Math.PI, isHeavy: false, knockback: 0, useUnifiedSkill: true, primaryPower: stats.atk },
          { delay: 0.28, comboMult: 0.95 * skMult, range: 3.8, halfAngle: Math.PI, isHeavy: true, knockback: 1.0, useUnifiedSkill: true, primaryPower: stats.atk },
        );
        break;
      case 'poison_cloud': {
        this.emitParticles(this.player.position.x + Math.sin(this.player.rotationY) * 2.2, 1.1, this.player.position.z + Math.cos(this.player.rotationY) * 2.2, 42, 0x39ff14, 6.2, 1.4, -1, 0.9);
        const fwd = { x: Math.sin(this.player.rotationY), z: Math.cos(this.player.rotationY) };
        for (let i = this.mobs.length - 1; i >= 0; i--) {
          const m = this.mobs[i];
          if (!isInConeAoE(this.player.position, fwd, m, 4.5, Math.PI / 2.6, m.radius)) continue;
          const isCrit = rollCrit(stats.critChance);
          const dmg = calculateSkillDamage({ primaryPower: stats.atk, skillMult: 1.4 * skMult, skillBonus: stats.skillDmgBonus, targetDef: m.def, isCrit });
          m.activeEffects = applyStatusEffect(m.activeEffects, {
            type: 'poison',
            name: 'Zehir',
            icon: '☠️',
            kind: 'debuff',
            remaining: 10,
            duration: 10,
            tickInterval: 2.0,
            isBossOrMetin: Boolean(m.isBoss),
          });
          this.damageMob(m, i, dmg, isCrit, false, 0);
        }
        for (let i = this.metins.length - 1; i >= 0; i--) {
          const mt = this.metins[i];
          if (!isInConeAoE(this.player.position, fwd, mt, 4.5, Math.PI / 2.6, mt.radius)) continue;
          const dmg = calculateSkillDamage({ primaryPower: stats.atk, skillMult: 1.4 * skMult, skillBonus: stats.skillDmgBonus, targetDef: mt.def, isCrit: false });
          mt.activeEffects = applyStatusEffect(mt.activeEffects ?? [], {
            type: 'poison',
            name: 'Zehir',
            icon: '☠️',
            kind: 'debuff',
            remaining: 10,
            duration: 10,
            tickInterval: 2.0,
            isBossOrMetin: true,
          });
          this.damageMetin(mt, dmg, false);
        }
        break;
      }

      // ---- SARNIÇ BÜYÜLÜSÜ ----
      case 'cistern_flame':
        this.player.activeEffects = applyStatusEffect(this.player.activeEffects, {
          type: 'cistern_flame',
          name: 'Sarnıç Alevi',
          icon: '🔥',
          kind: 'buff',
          remaining: 35,
          duration: 35,
          value: stats.mag,
        });
        this.emitParticles(this.player.position.x, 1.3, this.player.position.z, 34, 0xd84cff, 6.2, 1.25, -2, 0.9);
        this.pushToast(`Sarnıç Alevi aktif! +${Math.round(stats.mag * 0.4)} ATK ve %12 can çalma.`, 'info');
        break;
      case 'wall_shield':
        this.player.activeEffects = applyStatusEffect(this.player.activeEffects, {
          type: 'wall_shield',
          name: 'Sur Kalkanı',
          icon: '🛡️',
          kind: 'buff',
          remaining: 35,
          duration: 35,
        });
        this.emitParticles(this.player.position.x, 1.3, this.player.position.z, 30, 0x9b59b6, 5.2, 1.2);
        this.pushToast('Sur Kalkanı aktif! +%35 DEF ve %15 hasar yansıtma.', 'info');
        break;
      case 'finger_strike': {
        this.beamTimer = 0.34;
        const hybridPower = stats.atk * 0.5 + stats.mag * 0.65;
        this.emitParticles(this.player.position.x + Math.sin(this.player.rotationY) * 3.0, 1.3, this.player.position.z + Math.cos(this.player.rotationY) * 3.0, 28, 0xe040fb, 6.5, 1.25);
        this.executeConeStrike(2.3 * skMult, 5.5, 0.38, true, 1.5, 0, true, hybridPower, 0.5, 0.2);
        break;
      }
      case 'cistern_vortex': {
        const hybridPower = stats.atk * 0.45 + stats.mag * 0.65;
        this.whirlAnimTimer = 0.56;
        this.vortexVfx.trigger(this.player.position.x, pgy, this.player.position.z, 0x9b59b6, 1.35, 0.7);
        this.ripplePool.spawn(this.player.position.x, pgy + 0.16, this.player.position.z, 0xd84cff, 5.8, 0.65, 0.85);
        this.emitParticles(this.player.position.x, pgy + 1.2, this.player.position.z, 40, 0x8e44ad, 8.5, 1.4, -3, 0.8);
        for (let i = this.mobs.length - 1; i >= 0; i--) {
          const m = this.mobs[i];
          if (Math.hypot(m.x - this.player.position.x, m.z - this.player.position.z) <= 5.0 + m.radius) {
            m.activeEffects = applyStatusEffect(m.activeEffects, {
              type: 'slow',
              name: 'Yavaş',
              icon: '❄️',
              kind: 'debuff',
              remaining: 4,
              duration: 4,
              value: 0.25,
            });
            const isCrit = rollCrit(stats.critChance);
            const dmg = calculateSkillDamage({ primaryPower: hybridPower, skillMult: 2.1 * skMult, skillBonus: stats.skillDmgBonus, targetDef: m.def, isCrit });
            this.damageMob(m, i, dmg, isCrit, true, 0.9);
          }
        }
        break;
      }

      // ---- MÜNECCİM ----
      case 'nazar_shield':
        this.player.activeEffects = applyStatusEffect(this.player.activeEffects, {
          type: 'nazar_shield',
          name: 'Nazar Kalkanı',
          icon: '🧿',
          kind: 'buff',
          remaining: 45,
          duration: 45,
        });
        this.ripplePool.spawn(this.player.position.x, pgy + 0.16, this.player.position.z, 0x26f2ff, 4.2, 0.65, 0.85);
        this.emitParticles(this.player.position.x, pgy + 1.4, this.player.position.z, 32, 0x26f2ff, 5.2, 1.2);
        this.pushToast('Nazar Kalkanı aktif! 45 sn alınan hasar -%28.', 'info');
        break;
      case 'blessing_buff':
        this.player.activeEffects = applyStatusEffect(this.player.activeEffects, {
          type: 'blessing_buff',
          name: 'Bereket',
          icon: '✨',
          kind: 'buff',
          remaining: 45,
          duration: 45,
        });
        this.vortexVfx.trigger(this.player.position.x, pgy, this.player.position.z, 0xffe066, 0.95, 0.72);
        this.emitParticles(this.player.position.x, pgy + 1.4, this.player.position.z, 32, 0xffe066, 5.5, 1.2);
        this.pushToast('Bereket aktif! +%22 Kritik ve +%12 Saldırı Hızı.', 'info');
        break;
      case 'bosphorus_roar': {
        this.shockwaveTimer = 0.68;
        this.shockwaveRing.position.set(this.player.position.x, pgy + 0.25, this.player.position.z);
        (this.shockwaveRing.material as THREE.MeshBasicMaterial).color.setHex(0xff6b1a);
        this.vortexVfx.trigger(this.player.position.x, pgy, this.player.position.z, 0xff6b1a, 1.4, 0.7);
        this.emitParticles(this.player.position.x, pgy + 1.2, this.player.position.z, 46, 0xff5722, 9.2, 1.4, -3, 0.85);
        for (let i = this.mobs.length - 1; i >= 0; i--) {
          const m = this.mobs[i];
          if (Math.hypot(m.x - this.player.position.x, m.z - this.player.position.z) <= 6.0 + m.radius) {
            m.activeEffects = applyStatusEffect(m.activeEffects, {
              type: 'burn',
              name: 'Yanma',
              icon: '🔥',
              kind: 'debuff',
              remaining: 6,
              duration: 6,
              tickInterval: 1.0,
              value: stats.mag,
            });
            const isCrit = rollCrit(stats.critChance);
            const dmg = calculateSkillDamage({ primaryPower: stats.mag, skillMult: 2.2 * skMult, skillBonus: stats.skillDmgBonus, targetDef: m.def, isCrit });
            this.damageMob(m, i, dmg, isCrit, true, 1.2);
          }
        }
        break;
      }
      case 'lightning_incense': {
        const heal = Math.round(stats.maxHp * 0.22);
        this.player.hp = Math.min(stats.maxHp, this.player.hp + heal);
        this.addFloatingText(`+${heal} HP`, this.player.position.x, 2.8, this.player.position.z, '#58d68d', { isHeal: true });
        const tx = this.player.position.x + Math.sin(this.player.rotationY) * 4.5;
        const tz = this.player.position.z + Math.cos(this.player.rotationY) * 4.5;
        const tgy = this.world.getGroundHeight(tx, tz);
        this.lightningVfx.trigger(tx, tgy, tz, 13.5, 0.48);
        this.hitFlashPool.spawn(tx, tgy + 0.8, tz, 0x76eaff, 2.6, 0.35);
        this.ripplePool.spawn(tx, tgy + 0.16, tz, 0x38bdf8, 5.2, 0.62, 0.9);
        this.emitParticles(tx, tgy + 3.0, tz, 42, 0x76eaff, 7.5, 1.45, -14, 0.7);
        this.world.triggerCameraShake(0.3, 0.2);
        for (let i = this.mobs.length - 1; i >= 0; i--) {
          const m = this.mobs[i];
          if (Math.hypot(m.x - tx, m.z - tz) <= 3.5 + m.radius) {
            const isCrit = rollCrit(stats.critChance);
            const dmg = calculateSkillDamage({ primaryPower: stats.mag, skillMult: 1.9 * skMult, skillBonus: stats.skillDmgBonus, targetDef: m.def, isCrit });
            this.damageMob(m, i, dmg, isCrit, true, 0, 1.5);
          }
        }
        break;
      }
    }

    this.emitSnapshot();
  }

  // ---- Consumables & Loot ----

  public getConsumableCount(type: ConsumableType): number {
    let total = 0;
    for (const slot of this.player.inventory) {
      if (slot && slot.kind === 'consumable' && slot.consumableType === type) total += slot.count;
    }
    return total;
  }

  private addConsumable(type: ConsumableType, amount: number): boolean {
    const existing = this.player.inventory.find(
      (i): i is ConsumableItem => i !== null && i.kind === 'consumable' && i.consumableType === type,
    );
    if (existing) {
      existing.count += amount;
      return true;
    }
    const emptyIdx = this.player.inventory.findIndex((s) => s === null);
    if (emptyIdx === -1) return false;
    this.player.inventory[emptyIdx] = createConsumable(type, amount);
    return true;
  }

  private consumeOne(type: ConsumableType): boolean {
    const idx = this.player.inventory.findIndex(
      (i) => i !== null && i.kind === 'consumable' && i.consumableType === type && i.count > 0,
    );
    if (idx === -1) return false;
    const item = this.player.inventory[idx] as ConsumableItem;
    item.count -= 1;
    if (item.count <= 0) this.player.inventory[idx] = null;
    return true;
  }

  private addItemToInventory(item: InventoryItem): boolean {
    if (item.kind === 'consumable') return this.addConsumable(item.consumableType, item.count);
    const emptyIdx = this.player.inventory.findIndex((s) => s === null);
    if (emptyIdx === -1) {
      this.pushToast('Envanter dolu!', 'warning');
      return false;
    }
    this.player.inventory[emptyIdx] = item;
    return true;
  }

  public useConsumable(type: ConsumableType): void {
    if (this.player.isDead) return;
    if (type === 'simit') {
      this.useBraveryCape();
      return;
    }
    const stats = getPlayerTotalStats(this.player);
    if (type === 'tea') {
      if (!this.consumeOne('tea')) {
        this.pushToast('Demli Çay kalmadı!', 'warning');
        return;
      }
      const heal = Math.round(stats.maxHp * 0.3);
      this.player.hp = Math.min(stats.maxHp, this.player.hp + heal);
      this.audio.playPotion();
      this.addFloatingText(`+${heal} HP`, this.player.position.x, 2.7, this.player.position.z, '#ff6b6b', { isHeal: true });
    } else if (type === 'coffee') {
      if (!this.consumeOne('coffee')) {
        this.pushToast('Türk Kahvesi kalmadı!', 'warning');
        return;
      }
      const restore = Math.round(stats.maxSp * 0.35);
      this.player.sp = Math.min(stats.maxSp, this.player.sp + restore);
      this.audio.playPotion();
      this.addFloatingText(`+${restore} SP`, this.player.position.x, 2.7, this.player.position.z, '#52c7ff', { isHeal: true });
    }
    this.emitSnapshot();
  }

  public useBraveryCape(): void {
    if (this.player.isDead) return;
    if (!this.consumeOne('simit')) {
      this.pushToast('Martı Simidi kalmadı!', 'warning');
      return;
    }
    this.audio.playBraveryCape();
    this.shockwaveTimer = 0.72;
    this.shockwaveRing.position.set(
      this.player.position.x,
      this.world.getGroundHeight(this.player.position.x, this.player.position.z) + 0.25,
      this.player.position.z,
    );
    (this.shockwaveRing.material as THREE.MeshBasicMaterial).color.setHex(0xffd24c);
    this.world.triggerCameraShake(0.24, 0.18);

    let pulled = 0;
    for (const mob of this.mobs) {
      if (Math.hypot(mob.x - this.player.position.x, mob.z - this.player.position.z) <= BRAVERY_CAPE_RANGE) {
        mob.aggro = true;
        pulled++;
      }
    }
    this.emitParticles(this.player.position.x, 1.1, this.player.position.z, 30, 0xffd24c, 9.5, 1.2, -3, 0.75);
    this.pushToast(`Martı Simidi atıldı! ${pulled} düşman sana çekildi.`, 'info');
    this.emitSnapshot();
  }

  public pickupNearbyLoot(): void {
    let pickedCount = 0;
    for (let i = this.lootDrops.length - 1; i >= 0; i--) {
      const drop = this.lootDrops[i];
      if (Math.hypot(drop.x - this.player.position.x, drop.z - this.player.position.z) > LOOT_PICKUP_RANGE + 0.8) {
        continue;
      }

      if (drop.kind === 'yang' && drop.yangAmount) {
        this.player.yang += drop.yangAmount;
        this.addFloatingText(`+${drop.yangAmount} Yang`, drop.x, 1.5, drop.z, '#ffd84d', { isHeal: true });
      } else if (drop.kind === 'chest') {
        const res = this.dungeon.openOldChest();
        if (res.foundMap) {
          this.pushToast('Gerçek Ters Su Haritası çıktı! Kat 8 açılıyor!', 'success');
          this.handleDungeonEvents(res.events);
        } else {
          this.player.yang += 600;
          this.pushToast(`Sandıktan 600 Yang çıktı (${this.dungeon.chestsOpened}/4 pity).`, 'info');
        }
      } else if (drop.kind === 'medusa_chest') {
        const reward = this.dungeon.openMedusaChest(this.player.classId);
        const wpn = createMedusaRewardWeapon(this.player.classId);
        this.addItemToInventory(wpn);
        this.addConsumable('blessing_scroll', reward.blessingCount);
        this.addConsumable('efsun', reward.efsunCount);
        this.player.yang += reward.yang;
        this.audio.playLevelUp();
        this.pushToast('Medusa Sandığı açıldı! Zafer senin!', 'success');
      } else if (drop.kind === 'keystone' || drop.kind === 'medusa_key') {
        this.addFloatingText(drop.label, drop.x, 1.7, drop.z, drop.color, { isHeal: true });
      } else if (drop.item) {
        if (!this.addItemToInventory(drop.item)) continue;
        this.addFloatingText(drop.label, drop.x, 1.7, drop.z, drop.color, { isHeal: true });
      }

      const vis = this.lootVisuals.get(drop.id);
      if (vis) {
        this.world.scene.remove(vis.group);
        this.lootVisuals.delete(drop.id);
      }
      this.lootDrops.splice(i, 1);
      pickedCount++;
    }
    if (pickedCount > 0) {
      this.audio.playLootPickup();
      this.emitSnapshot();
    }
  }

  // ---- Inventory, Shop & Blacksmith (Normal + Floor 6 Cistern) ----

  public equipItem(slotIndex: number): void {
    const item = this.player.inventory[slotIndex];
    if (!item) return;
    if (item.kind === 'weapon') {
      const prev = this.player.equippedWeapon;
      this.player.equippedWeapon = { ...item, sockets: ensureSockets(item) };
      this.player.inventory[slotIndex] = prev;
      this.updateWeaponVisual();
      this.pushToast(`${formatWeaponName(item)} kuşanıldı.`, 'info');
    } else if (item.kind === 'armor') {
      const prev = this.player.equippedArmor;
      this.player.equippedArmor = { ...item, sockets: ensureSockets(item) };
      this.player.inventory[slotIndex] = prev;
      this.pushToast(`${item.name} kuşanıldı.`, 'info');
    } else if (item.kind === 'stone') {
      this.insertStoneIntoItem(slotIndex, item.targetSlot);
      return;
    } else if (item.kind === 'skill_book') {
      this.readSkillBook(slotIndex);
      return;
    } else if (item.kind === 'consumable') {
      const t = item.consumableType;
      if (t === 'tea' || t === 'coffee' || t === 'simit') {
        this.useConsumable(t);
      } else if (t === 'efsun') {
        this.rerollWeaponEfsun(this.player.equippedWeapon.id);
      } else if (t === 'oyster') {
        this.openOysterItem();
      } else if (t === 'grilled_istavrit') {
        if (this.consumeOne('grilled_istavrit')) {
          this.player.moveSpeedBuffRemaining = 300;
          this.player.activeEffects = applyStatusEffect(this.player.activeEffects, {
            type: 'fish_speed',
            name: 'İstavrit Hızı',
            icon: '🐟',
            kind: 'buff',
            remaining: 300,
            duration: 300,
          });
          this.pushToast('Izgara İstavrit yendi! 5 dk +%15 Hareket Hızı.', 'success');
        }
      } else if (t === 'grilled_lufer') {
        if (this.consumeOne('grilled_lufer')) {
          this.player.aspdFishBuffRemaining = 300;
          this.player.activeEffects = applyStatusEffect(this.player.activeEffects, {
            type: 'fish_aspd',
            name: 'Lüfer Çevikliği',
            icon: '🐠',
            kind: 'buff',
            remaining: 300,
            duration: 300,
          });
          this.pushToast('Izgara Lüfer yendi! 5 dk +%15 Saldırı Hızı.', 'success');
        }
      } else if (t === 'hermit_advice') {
        if (this.consumeOne('hermit_advice')) {
          this.player.hermitAdviceActive = true;
          this.pushToast('Münzevi Tavsiyesi aktif! Sonraki BK okuma şansı %100.', 'success');
        }
      } else if (t === 'archaeologist_elixir') {
        if (this.consumeOne('archaeologist_elixir')) {
          this.player.archaeologistElixirActive = true;
          this.pushToast('Arkeolog İksiri aktif! Sonraki teslim şansı %100.', 'success');
        }
      } else if (t === 'stone_art_book') {
        this.cleanItemBrokenSockets('weapon');
      } else if (t === 'fishing_rod') {
        this.toggleFishingMode();
      } else if (t === 'soul_stone') {
        const skills = getClassSkills(this.player.classId);
        const targetSkill = skills.find((s) => (this.player.skillLevels?.[s.id] ?? 1) >= 28 && (this.player.skillLevels?.[s.id] ?? 1) < 38) ?? skills[0];
        this.readSoulStone(targetSkill.id);
      } else if (t === 'market_bundle') {
        if (this.zone !== 'surici' || !this.isInSafeZone()) {
          this.pushToast('Pazar tezgâhı yalnızca Suriçi Güvenli Bölgesinde kurulabilir!', 'warning');
        } else {
          this.onOpenPlayerStall?.();
        }
      } else if (t === 'exp_ring') {
        if (this.consumeOne('exp_ring')) {
          this.player.expRingRemaining = 600;
          this.pushToast('💍 Tecrübe Yüzüğü aktif! 10 dk boyunca +%50 XP.', 'success');
        }
      } else if (t === 'hisar_boss_chest') {
        if (this.consumeOne('hisar_boss_chest')) {
          this.addConsumable('soul_stone', 1);
          const pearls: ConsumableType[] = ['white_pearl', 'blue_pearl', 'red_pearl'];
          const p = pearls[Math.floor(Math.random() * pearls.length)];
          this.addConsumable(p, 1);
          const lv30 = rollRandomLv30Weapon(this.player.classId, 2);
          const empty = this.player.inventory.findIndex((s) => s === null);
          if (empty !== -1) this.player.inventory[empty] = lv30;
          this.player.yang += 20000;
          this.audio.playLevelUp();
          this.pushToast(`🧰 Hisar Reisi Sandığı açıldı! +20.000 Yang, Ruh Taşı, İnci ve +2 ${lv30.name}!`, 'success');
          this.dispatchQuestEvent({ type: 'own_lv30' });
        }
      }
      this.emitSnapshot();
      return;
    }
    this.dispatchQuestEvent({ type: 'own_lv30' });
    const stats = getPlayerTotalStats(this.player);
    this.player.hp = Math.min(this.player.hp, stats.maxHp);
    this.emitSnapshot();
  }

  public buyShopItem(consumableType: ConsumableType): boolean {
    const listing = SHOP_CATALOG.find((c) => c.consumableType === consumableType);
    if (!listing) return false;
    if (this.player.yang < listing.price) {
      this.pushToast(`Yetersiz Yang! ${listing.price} Yang gerekli.`, 'danger');
      return false;
    }
    if (!this.addConsumable(consumableType, listing.quantity)) {
      this.pushToast('Envanterde boş yer yok!', 'warning');
      return false;
    }
    this.player.yang -= listing.price;
    this.audio.playLootPickup();
    this.pushToast(`${listing.quantity}x ${listing.name} satın alındı.`, 'success');
    this.emitSnapshot();
    return true;
  }

  public rerollWeaponEfsun(weaponId: string): boolean {
    let target: WeaponItem | null = null;
    if (this.player.equippedWeapon.id === weaponId) {
      target = this.player.equippedWeapon;
    } else {
      const found = this.player.inventory.find((i): i is WeaponItem => i !== null && i.kind === 'weapon' && i.id === weaponId);
      if (found) target = found;
    }
    if (!target) return false;
    if (!this.consumeOne('efsun')) {
      this.pushToast('Efsun Nesnesi yok!', 'warning');
      return false;
    }
    target.bonuses = rollWeaponBonuses();
    let innateNote = '';
    if (target.isSpecialLv30) {
      const rolled = rollLv30InnateStats();
      target.innateAvgDmg = rolled.innateAvgDmg;
      target.innateSkillDmg = rolled.innateSkillDmg;
      innateNote = ` [Ort: ${rolled.innateAvgDmg >= 0 ? '+' : ''}${rolled.innateAvgDmg}% / Bec: ${rolled.innateSkillDmg >= 0 ? '+' : ''}${rolled.innateSkillDmg}%]`;
    }
    this.audio.playUpgradeSuccess();
    const stats = getPlayerTotalStats(this.player);
    this.player.hp = Math.min(this.player.hp, stats.maxHp);
    this.pushToast(`${formatWeaponName(target)} bonusları yenilendi!${innateNote}`, 'success');
    this.manualSave(true);
    this.emitSnapshot();
    return true;
  }

  // ---- Phase 4 Public APIs ----

  public unlockHorse(): boolean {
    if (!this.player.horse) this.player.horse = { unlocked: false, level: 1, stamina: 100, mounted: false };
    if (this.player.horse.unlocked) return true;
    const canFree = this.player.level >= 5;
    if (!canFree && this.player.yang < 2000) {
      this.pushToast('Zırhlı At için Lv.5 veya 2.000 Yang gerekli!', 'danger');
      return false;
    }
    if (!canFree) this.player.yang -= 2000;
    this.player.horse.unlocked = true;
    this.audio.playHorseCharge();
    this.pushToast('Osmanlı Küheylanı (Zırhlı At) açıldı! H tuşu ile bin/in.', 'success');
    this.manualSave(true);
    this.emitSnapshot();
    return true;
  }

  public toggleMount(): void {
    if (!this.player.horse?.unlocked) {
      this.pushToast('Önce Meydandaki Seyis’ten Zırhlı At edinmelisin!', 'warning');
      return;
    }
    if (this.fishingCtrl.active) {
      this.fishingCtrl.active = false;
    }
    this.player.horse.mounted = !this.player.horse.mounted;
    this.mountSystem.setMounted(this.player.horse.mounted);
    this.audio.playHorseCharge();
    this.pushToast(this.player.horse.mounted ? 'Osmanlı Küheylanına bindin! (+%45 Hız, +%15 DEF)' : 'Attan indin.', 'info');
    this.emitSnapshot();
  }

  public triggerHorseCharge(): void {
    if (!this.player.horse?.mounted || this.player.isDead) {
      this.pushToast('At Üstü Vuruş için ata binmiş olmalısın (H).', 'warning');
      return;
    }
    if (this.horseChargeCd > 0) {
      this.pushToast(`At Üstü Vuruş beklemede (${this.horseChargeCd.toFixed(1)}s).`, 'warning');
      return;
    }
    this.horseChargeCd = 10;
    this.audio.playHorseCharge();
    this.mountSystem.triggerCharge(0.45);
    this.dashTimer = 0.3;
    this.dashSpeed = 27;
    this.dashMultiHit = false;
    this.dashDirX = Math.sin(this.player.rotationY);
    this.dashDirZ = Math.cos(this.player.rotationY);
    this.dashHitIds.clear();
    this.ripplePool.spawn(
      this.player.position.x,
      this.world.getGroundHeight(this.player.position.x, this.player.position.z) + 0.16,
      this.player.position.z,
      0xffd24c,
      3.5,
      0.45,
      0.8,
    );
    this.pushToast('At Üstü Vuruş!', 'info');
    this.emitSnapshot();
  }

  public triggerHorseStomp(): void {
    if (!this.player.horse?.mounted || this.player.isDead) {
      this.pushToast('Güç Dalgası için ata binmiş olmalısın (H).', 'warning');
      return;
    }
    if (this.horseStompCd > 0) {
      this.pushToast(`Güç Dalgası beklemede (${this.horseStompCd.toFixed(1)}s).`, 'warning');
      return;
    }
    this.horseStompCd = 14;
    this.audio.playHorseStomp();
    this.mountSystem.triggerRear();
    const gy = this.world.getGroundHeight(this.player.position.x, this.player.position.z);
    this.shockwaveTimer = 0.65;
    this.shockwaveRing.position.set(this.player.position.x, gy + 0.25, this.player.position.z);
    (this.shockwaveRing.material as THREE.MeshBasicMaterial).color.setHex(0xffb74d);
    this.ripplePool.spawn(this.player.position.x, gy + 0.16, this.player.position.z, 0xffd24c, 5.8, 0.68, 0.88);
    this.vortexVfx.trigger(this.player.position.x, gy, this.player.position.z, 0xffb74d, 1.2, 0.62);
    const stats = getPlayerTotalStats(this.player);
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const m = this.mobs[i];
      if (Math.hypot(m.x - this.player.position.x, m.z - this.player.position.z) <= 5.0 + m.radius) {
        const isCrit = rollCrit(stats.critChance);
        const dmg = calculateSkillDamage({ primaryPower: stats.atk, skillMult: 2.0, skillBonus: stats.skillDmgBonus, targetDef: m.def, isCrit });
        this.damageMob(m, i, dmg, isCrit, true, 3.0);
      }
    }
    this.pushToast('Güç Dalgası! Çevredeki düşmanlar savruldu.', 'success');
    this.emitSnapshot();
  }

  public spendSkillPointOnSkill(skillId: SkillId): void {
    const pts = this.player.skillPoints ?? 0;
    if (pts <= 0) {
      this.pushToast('Dağıtılacak Beceri Puanı yok! Seviye atla.', 'warning');
      return;
    }
    if (!this.player.skillLevels) this.player.skillLevels = {};
    const cur = this.player.skillLevels[skillId] ?? 1;
    const res = spendSkillPoint(cur);
    if (!res.canSpend) {
      this.pushToast('Master (M1+) beceriler yalnızca BK veya Ruh Taşı ile geliştirilir!', 'warning');
      return;
    }
    this.player.skillPoints = pts - 1;
    this.player.skillLevels[skillId] = res.newLevel;
    this.audio.playUpgradeSuccess();
    this.pushToast(`Beceri ${formatSkillLevel(res.newLevel)} oldu!${res.reachedMaster ? ' Artık Beceri Kitabı okuyabilirsin!' : ''}`, 'success');
    this.manualSave(true);
    this.emitSnapshot();
  }

  public readSkillBook(slotIndex: number): void {
    const item = this.player.inventory[slotIndex];
    if (!item || item.kind !== 'skill_book') return;
    if (!this.player.skillLevels) this.player.skillLevels = {};
    const cur = this.player.skillLevels[item.skillId] ?? 1;
    const res = attemptReadSkillBook(cur, Boolean(this.player.hermitAdviceActive));
    if (res.consumed) {
      this.player.inventory[slotIndex] = null;
      this.player.hermitAdviceActive = false;
    }
    if (res.success) {
      this.player.skillLevels[item.skillId] = res.newLevel;
      this.audio.playUpgradeSuccess();
      this.pushToast(res.message, 'success');
      this.manualSave(true);
    } else {
      this.audio.playUpgradeFail(false);
      this.pushToast(res.message, res.consumed ? 'danger' : 'warning');
    }
    this.emitSnapshot();
  }

  public readSoulStone(skillId: SkillId): void {
    if (!this.player.skillLevels) this.player.skillLevels = {};
    const cur = this.player.skillLevels[skillId] ?? 1;
    if (this.getConsumableCount('soul_stone') <= 0) {
      this.pushToast('Envanterde Ruh Taşı yok! Fay Metinlerinden düşür.', 'warning');
      return;
    }
    const res = attemptReadSoulStone(cur, this.player.alignment ?? 0);
    if (!res.consumed) {
      this.pushToast(res.message, 'warning');
      return;
    }
    this.consumeOne('soul_stone');
    this.player.alignment = Math.max(-20000, (this.player.alignment ?? 0) + res.alignmentDelta);
    if (res.success) {
      this.player.skillLevels[skillId] = res.newLevel;
      this.audio.playPerfectSkillBass();
      this.pushToast(res.message, 'success');
      this.manualSave(true);
    } else {
      this.audio.playUpgradeFail(true);
      this.pushToast(res.message, 'danger');
    }
    this.emitSnapshot();
  }

  public insertStoneIntoItem(stoneSlotIndex: number, target: 'weapon' | 'armor'): void {
    const item = this.player.inventory[stoneSlotIndex];
    if (!item || item.kind !== 'stone') return;
    if (item.targetSlot !== target) {
      this.pushToast(`Bu taş yalnızca ${item.targetSlot === 'weapon' ? 'Silah' : 'Zırh'} yuvasına takılır!`, 'warning');
      return;
    }
    const gear = target === 'weapon' ? this.player.equippedWeapon : this.player.equippedArmor;
    const res = attemptInsertStone(gear.sockets, item);
    if (res.message.includes('Boş zihin taşı')) {
      this.pushToast(res.message, 'warning');
      return;
    }
    gear.sockets = res.sockets;
    this.player.inventory[stoneSlotIndex] = null;
    if (res.success) {
      this.audio.playUpgradeSuccess();
      this.pushToast(res.message, 'success');
    } else {
      this.audio.playUpgradeFail(true);
      this.pushToast(res.message, 'danger');
    }
    this.manualSave(true);
    this.emitSnapshot();
  }

  public cleanItemBrokenSockets(target: 'weapon' | 'armor'): void {
    const gear = target === 'weapon' ? this.player.equippedWeapon : this.player.equippedArmor;
    const check = cleanBrokenSockets(gear.sockets);
    if (check.cleanedCount === 0) {
      this.pushToast('Bu eşyada kırık taş parçası yok.', 'info');
      return;
    }
    if (!this.consumeOne('stone_art_book')) {
      this.pushToast('Taş Sanatı Kitabı yok! Köşe Bakkalından al.', 'warning');
      return;
    }
    gear.sockets = check.sockets;
    this.audio.playUpgradeSuccess();
    this.pushToast(`${check.cleanedCount} kırık taş temizlendi, yuvalar yeniden açıldı!`, 'success');
    this.manualSave(true);
    this.emitSnapshot();
  }

  public deliverBiologistSample(): void {
    const stage = this.player.biologistStage ?? 0;
    const delivered = this.player.biologistDelivered ?? 0;
    if (stage >= BIOLOGIST_STAGES.length) {
      this.pushToast('Tüm Suriçi Arkeoloğu görevlerini tamamladın!', 'info');
      return;
    }
    const def = BIOLOGIST_STAGES[stage];
    if (!this.consumeOne(def.itemType)) {
      this.pushToast(`${def.itemName} yok! Kaynak: ${def.sourceLabel}`, 'warning');
      return;
    }
    const res = attemptDeliverSample(stage, delivered, Boolean(this.player.archaeologistElixirActive));
    this.player.archaeologistElixirActive = false;
    this.player.biologistStage = res.newStage;
    this.player.biologistDelivered = res.newDelivered;
    if (res.accepted) {
      this.audio.playUpgradeSuccess();
      this.pushChatLog(res.message, 'biologist');
      this.pushToast(res.message, 'success');
      this.manualSave(true);
    } else {
      this.audio.playUpgradeFail(false);
      this.pushChatLog(res.message, 'biologist');
      this.pushToast(res.message, 'warning');
    }
    this.emitSnapshot();
  }

  public toggleFishingMode(): void {
    if (this.player.horse?.mounted) {
      this.player.horse.mounted = false;
      this.mountSystem.setMounted(false);
    }
    const nearWater = this.zone === 'surici' && this.player.position.z >= 72;
    const res = this.fishingCtrl.toggle(nearWater);
    this.pushToast(res.message, res.ok ? 'info' : 'warning');
    this.emitSnapshot();
  }

  public openOysterItem(): void {
    if (!this.consumeOne('oyster')) {
      this.pushToast('Envanterde İstiridye yok!', 'warning');
      return;
    }
    const res = openOyster();
    if (res.itemType) {
      this.addConsumable(res.itemType, 1);
      this.audio.playUpgradeSuccess();
      this.pushToast(res.label, 'success');
      this.pushChatLog(res.label, 'loot');
    } else {
      this.pushToast(res.label, 'warning');
      this.pushChatLog(res.label, 'fish');
    }
    this.manualSave(true);
    this.emitSnapshot();
  }

  public manualSave(silent = false): void {
    const ok = saveGame(
      this.player,
      this.kills,
      this.metinsDestroyed,
      this.world.getGraphicsQuality(),
      this.zone,
    );
    if (!silent) {
      this.pushToast(ok ? 'Oyun kaydedildi (v5).' : 'Kayıt başarısız.', ok ? 'success' : 'danger');
      this.emitSnapshot();
    }
  }

  public resetSave(): void {
    clearSave();
    this.player = this.createInitialPlayerState(this.player.classId);
    this.kills = 0;
    this.metinsDestroyed = 0;
    this.zone = 'surici';
    this.lastOverworldZone = 'surici';
    this.world.setZone('surici');
    this.closePlayerStall();
    this.mountSystem.setMounted(false);
    this.fishingCtrl.active = false;
    this.applyClassVisuals(this.player.classId);
    this.updateWeaponVisual();
    this.spawnZoneEntities('surici');
    this.pushToast('Kayıt sıfırlandı ve yeni macera başlatıldı.', 'warning');
    this.emitSnapshot();
  }

  // ---- Phase 5 Market & Quest Public APIs ----

  public hasAnyLv30Weapon(): boolean {
    if (this.player.equippedWeapon.isSpecialLv30) return true;
    return this.player.inventory.some((i) => i !== null && i.kind === 'weapon' && Boolean(i.isSpecialLv30));
  }

  public dispatchQuestEvent(ev: QuestEvent): void {
    if (!this.player.quests) this.player.quests = createInitialQuestState();
    const res = recordQuestEvent(this.player.quests, ev);
    this.player.quests = syncAvailableQuests(res.state, this.player.level, this.hasAnyLv30Weapon());
    for (const title of res.newlyReadyTitles) {
      this.audio.playLevelUp();
      this.pushChatLog(`📜 Görev tamamlandı: "${title}" — Ödülünü almak için sol parşömene tıkla!`, 'quest');
      this.pushToast(`📜 Görev hazır: ${title}`, 'success');
    }
  }

  public acceptQuestById(questId: string, choiceIndex = 0): void {
    if (!this.player.quests) this.player.quests = createInitialQuestState();
    this.player.quests = acceptQuest(this.player.quests, questId, choiceIndex, this.hasAnyLv30Weapon());
    this.pushChatLog('📜 Yeni görev kabul edildi!', 'quest');
    this.manualSave(true);
    this.emitSnapshot();
  }

  public claimQuestById(questId: string): void {
    if (!this.player.quests) return;
    const { state, claimed } = claimQuestReward(this.player.quests, questId);
    if (!claimed) return;
    this.player.quests = state;

    if (claimed.reward.yang > 0) this.player.yang += claimed.reward.yang;
    if (claimed.reward.xpPct) {
      this.grantXp(Math.round(this.player.xpToNext * claimed.reward.xpPct), this.player.position.x, this.player.position.z);
    }
    if (claimed.reward.items) {
      for (const it of claimed.reward.items) this.addConsumable(it.type, it.count);
    }
    if (claimed.reward.randomPearl) {
      const p: ConsumableType = Math.random() < 0.5 ? 'white_pearl' : 'blue_pearl';
      this.addConsumable(p, 1);
    }
    if (claimed.reward.randomBk) {
      const skills = getClassSkills(this.player.classId);
      const sk = skills[Math.floor(Math.random() * skills.length)];
      const empty = this.player.inventory.findIndex((s) => s === null);
      if (empty !== -1) {
        this.player.inventory[empty] = {
          id: genItemId('qbk'),
          kind: 'skill_book',
          skillId: sk.id,
          classId: this.player.classId,
          name: `${sk.name} Beceri Kitabı`,
          icon: '📕',
        };
      }
    }
    if (claimed.reward.title) {
      this.player.activeTitle = claimed.reward.title;
      this.pushToast(`👑 Kalıcı Unvan Kazanıldı: ${claimed.reward.title}!`, 'success');
    }

    this.audio.playLevelUp();
    this.pushChatLog(`📜 "${claimed.title}" ödülü alındı (+${claimed.reward.yang.toLocaleString('tr-TR')} Yang)!`, 'quest');
    this.manualSave(true);
    this.emitSnapshot();
  }

  public openPlayerStall(title: string, draft: Array<{ invIndex: number; price: number }>): boolean {
    if (this.zone !== 'surici' || !this.isInSafeZone()) {
      this.pushToast('Pazar tezgâhı yalnızca Suriçi Güvenli Bölgesinde kurulabilir!', 'warning');
      return false;
    }
    if (draft.length === 0) {
      this.pushToast('Tezgâha en az 1 eşya eklemelisin!', 'warning');
      return false;
    }
    if (!this.consumeOne('market_bundle')) {
      this.pushToast('Kapalıçarşı Bohçası gerekiyor! (Köşe Bakkalı: 500 Yang)', 'warning');
      return false;
    }
    const listings: MarketListing[] = [];
    for (const entry of draft) {
      const it = this.player.inventory[entry.invIndex];
      if (!it) continue;
      listings.push({
        id: genItemId('pst'),
        item: it,
        price: Math.max(50, Math.floor(entry.price)),
        slotIndex: listings.length,
        sold: false,
      });
      this.player.inventory[entry.invIndex] = null;
    }
    if (listings.length === 0) return false;

    this.playerStall = {
      active: true,
      title: title.trim() || 'Suriçi Ucuz Pazar',
      listings,
      earnedYang: 0,
      speedMultiplier: 1,
      lastBubble: null,
    };
    this.playerStallMesh.visible = true;
    this.playerRig.bodyPivot.visible = false;
    if (this.player.horse?.mounted) {
      this.player.horse.mounted = false;
      this.mountSystem.setMounted(false);
    }
    this.spawnAiShoppers();
    this.aiBuyerTimer = 3.0;
    this.pushChatLog(`🧺 "${this.playerStall.title}" tezgâhı kuruldu! AI müşteriler geliyor...`, 'market');
    this.emitSnapshot();
    return true;
  }

  public closePlayerStall(): void {
    if (!this.playerStall.active) return;
    let returned = 0;
    for (const l of this.playerStall.listings) {
      if (!l.sold) {
        const empty = this.player.inventory.findIndex((s) => s === null);
        if (empty !== -1) {
          this.player.inventory[empty] = l.item;
          returned++;
        }
      }
    }
    const earned = this.playerStall.earnedYang;
    this.playerStall = {
      active: false,
      title: this.playerStall.title,
      listings: [],
      earnedYang: 0,
      speedMultiplier: 1,
      lastBubble: null,
    };
    this.playerStallMesh.visible = false;
    this.playerRig.bodyPivot.visible = true;
    this.clearAiShoppers();
    this.pushChatLog(`🧺 Pazar kapatıldı. Kazanç: ${earned.toLocaleString('tr-TR')} Yang (${returned} eşya iade edildi).`, 'market');
    this.manualSave(true);
    this.emitSnapshot();
  }

  public toggleStallSpeed(): void {
    if (!this.playerStall.active) return;
    this.playerStall.speedMultiplier = this.playerStall.speedMultiplier === 1 ? 5 : 1;
    this.pushToast(
      this.playerStall.speedMultiplier === 5
        ? '⚡ Pazar Hızlandırıldı (5x AI alıcı hızı)!'
        : 'Pazar normal hıza döndü (1x).',
      'info',
    );
    this.emitSnapshot();
  }

  public getAiStall(id: NpcInfo['id']): AiStallState | null {
    return this.aiStalls.find((s) => s.id === id) ?? null;
  }

  public buyFromAiStall(stallId: NpcInfo['id'], listingId: string): boolean {
    const stall = this.aiStalls.find((s) => s.id === stallId);
    if (!stall) return false;
    const listing = stall.listings.find((l) => l.id === listingId && !l.sold);
    if (!listing) return false;
    if (this.player.yang < listing.price) {
      this.pushToast(`Yetersiz Yang! ${listing.price.toLocaleString('tr-TR')} Yang gerekli.`, 'danger');
      return false;
    }
    const empty = this.player.inventory.findIndex((s) => s === null);
    if (empty === -1) {
      this.pushToast('Envanterde boş yer yok!', 'warning');
      return false;
    }
    this.player.yang -= listing.price;
    this.player.inventory[empty] = listing.item;
    listing.sold = true;
    this.audio.playLootPickup();
    this.pushChatLog(`🛒 "${stall.title}" tezgâhından ${listing.item.name} (${listing.price.toLocaleString('tr-TR')} Yang) satın aldın.`, 'market');
    if (listing.item.kind === 'weapon' && listing.item.isSpecialLv30) {
      this.dispatchQuestEvent({ type: 'own_lv30' });
    }
    this.manualSave(true);
    this.emitSnapshot();
    return true;
  }

  private spawnAiShoppers(): void {
    this.clearAiShoppers();
    const colors = [0x2a547a, 0x7a3430, 0x3b6842, 0x6b5328];
    for (let i = 0; i < 4; i++) {
      const grp = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 1.15, 0.42),
        new THREE.MeshStandardMaterial({ color: colors[i], roughness: 0.85 }),
      );
      body.position.y = 0.85;
      grp.add(body);
      const head = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.42, 0.42),
        new THREE.MeshStandardMaterial({ color: 0xd4a47e, roughness: 0.78 }),
      );
      head.position.y = 1.68;
      grp.add(head);
      this.world.scene.add(grp);
      this.aiShopperMeshes.push({
        group: grp,
        angle: (i / 4) * Math.PI * 2,
        dist: 4.0 + Math.random() * 5.0,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  private clearAiShoppers(): void {
    for (const s of this.aiShopperMeshes) {
      this.world.scene.remove(s.group);
      disposeObjectTree(s.group);
    }
    this.aiShopperMeshes = [];
  }

  private updateMarketSimulation(dt: number): void {
    const now = Date.now();
    if (this.zone === 'surici' && this.aiStalls.length > 0 && now - this.aiStalls[0].lastRestockAt > AI_STALL_RESTOCK_MS) {
      this.aiStalls = createAiStalls(now);
      this.pushChatLog('🏪 Suriçi AI pazar tezgâhlarının stokları yenilendi!', 'market');
    }
    if (!this.playerStall.active) return;

    if (this.playerStall.lastBubble && now > this.playerStall.lastBubble.expiresAt) {
      this.playerStall.lastBubble = null;
    }

    const mult = this.playerStall.speedMultiplier;
    const px = this.player.position.x;
    const pz = this.player.position.z;
    for (const s of this.aiShopperMeshes) {
      s.angle += dt * 0.45 * mult;
      s.phase += dt * 3.0 * mult;
      const targetR = 2.6 + Math.sin(s.phase * 0.4) * 1.4;
      s.dist += (targetR - s.dist) * Math.min(1, dt * 2);
      const sx = px + Math.cos(s.angle) * s.dist;
      const sz = pz + Math.sin(s.angle) * s.dist;
      const sy = this.world.getGroundHeight(sx, sz);
      s.group.position.set(sx, sy + Math.abs(Math.sin(s.phase)) * 0.08, sz);
      s.group.rotation.y = Math.atan2(px - sx, pz - sz);
    }

    this.aiBuyerTimer -= dt * mult;
    if (this.aiBuyerTimer <= 0) {
      this.aiBuyerTimer = 6.5 + Math.random() * 5.0;
      const unsold = this.playerStall.listings.filter((l) => !l.sold);
      if (unsold.length === 0) return;
      const pick = unsold[Math.floor(Math.random() * unsold.length)];
      const fair = calculateFairPrice(pick.item);
      const dec = evaluateAiBuyerDecision(pick.price, fair);
      if (dec.action === 'buy') {
        pick.sold = true;
        pick.buyerName = dec.buyerName;
        this.player.yang += pick.price;
        this.playerStall.earnedYang += pick.price;
        this.audio.playLootPickup();
        const itemLabel = pick.item.kind === 'weapon' ? formatWeaponName(pick.item) : pick.item.name;
        this.pushChatLog(
          `💰 ${dec.buyerName} adlı oyuncu ${itemLabel} eşyanı ${pick.price.toLocaleString('tr-TR')} Yang'a satın aldı!`,
          'market',
        );
        this.pushToast(`${dec.buyerName}: ${itemLabel} satıldı! (+${pick.price.toLocaleString('tr-TR')} Yang)`, 'success');
      } else if (dec.action === 'too_expensive' && dec.bubble) {
        this.playerStall.lastBubble = {
          speaker: dec.buyerName,
          text: dec.bubble,
          expiresAt: now + 4500,
        };
        this.pushChatLog(`💬 ${dec.buyerName}: "${dec.bubble}"`, 'warning');
      }
    }
  }

  public respawnHere(): void {
    if (!this.player.isDead) return;
    if ((this.player.hereRespawnTimer ?? 0) > 0) {
      this.pushToast(`Burada doğmak için ${Math.ceil(this.player.hereRespawnTimer ?? 0)} sn bekle.`, 'warning');
      return;
    }
    const stats = getPlayerTotalStats(this.player);
    this.player.isDead = false;
    this.player.hp = Math.max(1, Math.round(stats.maxHp * 0.35));
    this.player.sp = Math.round(stats.maxSp * 0.5);
    this.playerRig.bodyPivot.rotation.z = 0;
    this.pushToast('Olduğun yerde yeniden doğdun (%35 HP).', 'info');
    this.emitSnapshot();
  }

  public respawnInCity(): void {
    if (!this.player.isDead) return;
    const stats = getPlayerTotalStats(this.player);
    this.player.isDead = false;
    this.player.hp = stats.maxHp;
    this.player.sp = stats.maxSp;
    this.playerRig.bodyPivot.rotation.z = 0;
    if (this.zone === 'yerebatan') {
      this.exitYerebatan();
    } else {
      const meta = ZONE_METADATA[this.zone];
      this.player.position.x = meta.spawn.x;
      this.player.position.z = meta.spawn.z;
      this.pushToast(`${meta.name} güvenli noktasında doğdun (%100 HP).`, 'info');
    }
    this.emitSnapshot();
  }

  public upgradeWeaponAtBlacksmith(
    weaponId: string,
    useBlessingScroll: boolean,
    isCisternSmith = false,
    usePearlBoost = false,
  ): UpgradeResult | null {
    if (isCisternSmith && this.dungeon.cisternSmithUsed) {
      this.pushToast('Sarnıç Usta Demircisinin ücretsiz hakkı zaten kullanıldı!', 'warning');
      return null;
    }

    const isEquipped = this.player.equippedWeapon.id === weaponId;
    const invIdx = isEquipped
      ? -1
      : this.player.inventory.findIndex((i) => i !== null && i.kind === 'weapon' && i.id === weaponId);
    const weapon = isEquipped
      ? this.player.equippedWeapon
      : invIdx >= 0
        ? (this.player.inventory[invIdx] as WeaponItem)
        : null;
    if (!weapon) return null;
    if (weapon.plusLevel >= 9) {
      this.pushToast('Silah zaten +9 seviyesinde!', 'info');
      return null;
    }

    const targetPlus = weapon.plusLevel + 1;
    const reqPearl = getRequiredPearlForTarget(targetPlus);
    let pearlConsumed = false;
    if (usePearlBoost && reqPearl) {
      if (!this.consumeOne(reqPearl)) {
        this.pushToast('Gerekli İnci envanterde yok! İstiridye aç.', 'warning');
        return null;
      }
      pearlConsumed = true;
    }

    const opts = {
      bonusRate: isCisternSmith ? 0.1 : 0,
      freeCost: isCisternSmith,
      pearlBoost: pearlConsumed,
    };
    const preview = attemptUpgrade(weapon, false, () => 0, opts);
    if (!isCisternSmith && this.player.yang < preview.cost) {
      this.pushToast(`Yetersiz Yang! ${preview.cost} Yang gerekli.`, 'danger');
      return null;
    }

    let actuallyUsedScroll = false;
    if (useBlessingScroll) {
      if (!this.consumeOne('blessing_scroll')) {
        this.pushToast('Kutsama Kağıdı yok!', 'warning');
        return null;
      }
      actuallyUsedScroll = true;
    }

    if (!isCisternSmith) {
      this.player.yang -= preview.cost;
    } else {
      this.dungeon.markCisternSmithUsed();
    }

    const result = attemptUpgrade(weapon, actuallyUsedScroll, Math.random, opts);
    if (result.success) {
      weapon.plusLevel = result.newPlusLevel;
      this.audio.playUpgradeSuccess();
      this.emitParticles(this.player.position.x, 1.8, this.player.position.z, 28, 0xffd24c, 6.2, 1.25);
      this.pushToast(result.message, 'success');
    } else if (result.broken) {
      this.audio.playUpgradeFail(true);
      this.emitParticles(this.player.position.x, 1.6, this.player.position.z, 22, 0xff3b3b, 6.0, 1.0);
      if (isEquipped) {
        const backupIdx = this.player.inventory.findIndex((i) => i !== null && i.kind === 'weapon');
        if (backupIdx >= 0) {
          this.player.equippedWeapon = this.player.inventory[backupIdx] as WeaponItem;
          this.player.inventory[backupIdx] = null;
          this.pushToast(`${result.message} Yedek silah kuşanıldı.`, 'danger');
        } else {
          this.player.equippedWeapon = createRustyKnife();
          this.pushToast(`${result.message} Acil durum "+0 Paslı Bıçak" verildi.`, 'danger');
        }
      } else if (invIdx >= 0) {
        this.player.inventory[invIdx] = null;
        this.pushToast(result.message, 'danger');
      }
    } else {
      weapon.plusLevel = result.newPlusLevel;
      this.audio.playUpgradeFail(false);
      this.pushToast(result.message, 'warning');
    }

    this.updateWeaponVisual();
    this.manualSave(true);
    this.emitSnapshot();
    return result;
  }

  public getAllWeapons(): Array<{ weapon: WeaponItem; equipped: boolean }> {
    const list: Array<{ weapon: WeaponItem; equipped: boolean }> = [
      { weapon: this.player.equippedWeapon, equipped: true },
    ];
    for (const slot of this.player.inventory) {
      if (slot && slot.kind === 'weapon') list.push({ weapon: slot, equipped: false });
    }
    return list;
  }

  // ---- Main Loop ----

  public start(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(MAX_DELTA, Math.max(0, rawDt));

      this.fpsFrames++;
      this.fpsTimer += rawDt;
      if (this.fpsTimer >= 0.5) {
        this.currentFps = Math.round(this.fpsFrames / this.fpsTimer);
        this.fpsFrames = 0;
        this.fpsTimer = 0;
      }

      this.accumulator += dt;
      while (this.accumulator >= FIXED_DT) {
        this.fixedUpdate(FIXED_DT);
        this.accumulator -= FIXED_DT;
      }

      this.world.render();

      this.snapshotTimer += dt;
      if (this.snapshotTimer >= 0.065) {
        this.snapshotTimer = 0;
        this.emitSnapshot();
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private fixedUpdate(dt: number): void {
    this.elapsed += dt;
    const nowMs = performance.now();
    this.toasts = this.toasts.filter((t) => nowMs - t.createdAt < 4200);

    // Isolated 3D Animation Showcase Mode: zero damage/SP/loot/mob ticks/autosave mutations
    if (this.showcaseActive) {
      this.updateShowcase(dt);
      return;
    }

    // Tick DungeonManager
    if (this.zone === 'yerebatan' && this.dungeon.active) {
      const evs = this.dungeon.tick(dt);
      if (evs.length > 0) this.handleDungeonEvents(evs);
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.world.update(dt * 0.25, this.player.position.x, this.player.position.z);
      this.hitFlashPool.update(dt * 0.35, this.world.camera);
      return;
    }

    // Cooldowns & status effects on player
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.comboResetTimer = Math.max(0, this.comboResetTimer - dt);
    if (this.comboResetTimer <= 0) this.comboStep = 0;
    this.player.bosphorusWindRemaining = Math.max(0, this.player.bosphorusWindRemaining - dt);
    this.horseChargeCd = Math.max(0, this.horseChargeCd - dt);
    this.horseStompCd = Math.max(0, this.horseStompCd - dt);
    if ((this.player.moveSpeedBuffRemaining ?? 0) > 0) {
      this.player.moveSpeedBuffRemaining = Math.max(0, (this.player.moveSpeedBuffRemaining ?? 0) - dt);
    }
    if ((this.player.aspdFishBuffRemaining ?? 0) > 0) {
      this.player.aspdFishBuffRemaining = Math.max(0, (this.player.aspdFishBuffRemaining ?? 0) - dt);
    }
    this.autoSaveTimer += dt;
    if (this.autoSaveTimer >= 15) {
      this.autoSaveTimer = 0;
      this.manualSave(true);
    }
    if (this.loadingTimer > 0) {
      this.loadingTimer = Math.max(0, this.loadingTimer - dt);
      if (this.loadingTimer <= 0) {
        this.loadingOverlay = null;
      }
    }
    if ((this.player.expRingRemaining ?? 0) > 0) {
      this.player.expRingRemaining = Math.max(0, (this.player.expRingRemaining ?? 0) - dt);
    }
    for (let i = this.bossRespawnTimers.length - 1; i >= 0; i--) {
      this.bossRespawnTimers[i].remaining -= dt;
      if (this.bossRespawnTimers[i].remaining <= 0) {
        const b = this.bossRespawnTimers.splice(i, 1)[0];
        this.spawnMobPack(b.type, b.x, b.z, 1, true);
        this.pushToast(`⚠️ ${MOB_TEMPLATES[b.type].name} yeniden belirdi!`, 'warning');
      }
    }
    this.updateMarketSimulation(dt);
    if (this.fishingCtrl.active) {
      const fEv = this.fishingCtrl.tick(dt);
      if (fEv === 'bite_started') {
        this.audio.playFishingBite();
        this.pushToast('BALIK VURDU! Hemen Space bas!', 'success');
      } else if (fEv === 'missed') {
        this.pushToast('Balık kaçtı...', 'warning');
      }
    }
    (Object.keys(this.skillCooldowns) as SkillId[]).forEach((id) => {
      this.skillCooldowns[id].remaining = Math.max(0, this.skillCooldowns[id].remaining - dt);
    });

    const pStatsPre = getPlayerTotalStats(this.player);
    const pTick = tickStatusEffects(this.player.activeEffects, dt, pStatsPre.maxHp);
    this.player.activeEffects = pTick.effects;
    if (!this.player.activeEffects.some((e) => e.type === 'smoke_veil')) {
      this.player.stealthCritReady = false;
    }

    // Pending multi-hit strikes
    for (let i = this.pendingStrikes.length - 1; i >= 0; i--) {
      const s = this.pendingStrikes[i];
      s.delay -= dt;
      if (s.delay <= 0) {
        this.swingAnimTimer = 0.16;
        const swingMat = this.playerRig.swingArc.material as THREE.MeshBasicMaterial;
        swingMat.color.setHex(0xffc94c);
        swingMat.opacity = 0.9;
        this.playerRig.swingArc.rotation.z = i % 2 === 0 ? 0 : Math.PI;
        this.executeConeStrike(
          s.comboMult,
          s.range,
          s.halfAngle,
          s.isHeavy,
          s.knockback,
          s.stunDuration ?? 0,
          s.useUnifiedSkill,
          s.primaryPower,
          s.armorPen,
          s.bonusCrit,
        );
        this.pendingStrikes.splice(i, 1);
      }
    }

    // Player death (classic "Burada Başla / Şehirde Başla" modal handles respawn)
    if (this.player.isDead) {
      if ((this.player.hereRespawnTimer ?? 0) > 0) {
        this.player.hereRespawnTimer = Math.max(0, (this.player.hereRespawnTimer ?? 0) - dt);
      }
      this.deathAnimTimer = Math.min(1.4, this.deathAnimTimer + dt);
      this.applyDeathPose(Math.min(1, this.deathAnimTimer / 1.15));
      this.updateParticles(dt);
      this.hitFlashPool.update(dt, this.world.camera);
      this.ripplePool.update(dt);
      this.lightningVfx.update(dt);
      this.vortexVfx.update(dt);
      this.world.update(dt, this.player.position.x, this.player.position.z);
      return;
    } else {
      this.deathAnimTimer = 0;
    }

    const stats = getPlayerTotalStats(this.player);
    if (this.isInSafeZone()) {
      this.player.hp = Math.min(stats.maxHp, this.player.hp + stats.maxHp * 0.04 * dt);
      this.player.sp = Math.min(stats.maxSp, this.player.sp + stats.maxSp * 0.08 * dt);
    } else {
      this.player.sp = Math.min(stats.maxSp, this.player.sp + 2.8 * dt);
    }

    // Movement (disabled while stunned by Medusa Stone Gaze or while Player Stall is open)
    let moveFwd = 0;
    let moveRight = 0;
    if (!stats.isStunned && !this.playerStall.active) {
      if (this.inputKeys.has('KeyW') || this.inputKeys.has('ArrowUp')) moveFwd += 1;
      if (this.inputKeys.has('KeyS') || this.inputKeys.has('ArrowDown')) moveFwd -= 1;
      if (this.inputKeys.has('KeyD') || this.inputKeys.has('ArrowRight')) moveRight += 1;
      if (this.inputKeys.has('KeyA') || this.inputKeys.has('ArrowLeft')) moveRight -= 1;
    }
    const moving = moveFwd !== 0 || moveRight !== 0;

    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      const next = this.world.clampWorldPosition(
        this.player.position.x + this.dashDirX * this.dashSpeed * dt,
        this.player.position.z + this.dashDirZ * this.dashSpeed * dt,
        0.65,
      );
      this.player.position.x = next.x;
      this.player.position.z = next.z;
      this.emitParticles(this.player.position.x, 0.9, this.player.position.z, 2, this.dashMultiHit ? 0x58d68d : 0x6ce5ff, 2.5, 0.7);
      if (!this.dashMultiHit) {
        for (let i = this.mobs.length - 1; i >= 0; i--) {
          const m = this.mobs[i];
          if (this.dashHitIds.has(m.id)) continue;
          if (Math.hypot(m.x - this.player.position.x, m.z - this.player.position.z) <= m.radius + 2.0) {
            this.dashHitIds.add(m.id);
            const isCrit = rollCrit(stats.critChance);
            const dmg = calculateSkillDamage({ primaryPower: stats.atk, skillMult: 1.35, skillBonus: stats.skillDmgBonus, targetDef: m.def, isCrit });
            this.damageMob(m, i, dmg, isCrit, true, 1.0, 1.5);
          }
        }
      }
    } else if (moving) {
      const len = Math.hypot(moveFwd, moveRight);
      moveFwd /= len;
      moveRight /= len;
      const yaw = this.world.getCameraYaw();
      const dx = -Math.sin(yaw) * moveFwd + Math.cos(yaw) * moveRight;
      const dz = -Math.cos(yaw) * moveFwd - Math.sin(yaw) * moveRight;
      const speed = 8.4 * (stats.moveSpeed ?? 1.0);
      const next = this.world.clampWorldPosition(
        this.player.position.x + dx * speed * dt,
        this.player.position.z + dz * speed * dt,
        0.65,
      );
      this.player.position.x = next.x;
      this.player.position.z = next.z;
      this.player.rotationY = Math.atan2(dx, dz);

      const pyStep = this.world.getGroundHeight(this.player.position.x, this.player.position.z);
      if (this.zone === 'yerebatan') {
        this.waterStepTimer -= dt;
        if (this.waterStepTimer <= 0) {
          this.waterStepTimer = 0.24;
          this.audio.playWaterSplash();
          this.ripplePool.spawn(this.player.position.x, pyStep + 0.08, this.player.position.z, 0x7de2ff, 1.35, 0.55, 0.65);
          this.emitParticles(this.player.position.x, pyStep + 0.1, this.player.position.z, 5, 0x7de2ff, 2.4, 0.45, -5, 0.35);
        }
      } else {
        this.footstepDustTimer -= dt;
        if (this.footstepDustTimer <= 0) {
          this.footstepDustTimer = this.player.horse?.mounted ? 0.16 : 0.28;
          this.emitParticles(
            this.player.position.x - dx * 0.3,
            pyStep + 0.08,
            this.player.position.z - dz * 0.3,
            this.player.horse?.mounted ? 4 : 2,
            0xc8b28e,
            this.player.horse?.mounted ? 2.4 : 1.3,
            this.player.horse?.mounted ? 0.58 : 0.4,
            -1.5,
            0.38,
          );
        }
      }
    }

    if (this.attackHeld && !stats.isStunned && !this.playerStall.active && this.attackCooldown <= 0 && this.dashTimer <= 0) {
      this.performBasicAttack();
    }

    this.updateProjectiles(dt);
    this.updatePlayerRigVisual(dt, moving, stats.isStealthed);
    this.updateMobs(dt, stats);
    this.updateMetins(dt);

    // Overworld respawns
    if (this.zone === 'surici') {
      for (let i = this.metinRespawnTimers.length - 1; i >= 0; i--) {
        this.metinRespawnTimers[i] -= dt;
        if (this.metinRespawnTimers[i] <= 0) {
          this.metinRespawnTimers.splice(i, 1);
          if (this.metins.length < METIN_COUNT) this.spawnMetinStone();
        }
      }
      this.packRespawnTimer += dt;
      if (this.packRespawnTimer >= 12) {
        this.packRespawnTimer = 0;
        if (this.mobs.length < 24) {
          const types: MobType[] = ['wolf', 'ghost_guard', 'dark_janissary'];
          const chosen = types[Math.floor(Math.random() * types.length)];
          const a = Math.random() * Math.PI * 2;
          const r = 38 + Math.random() * 28;
          this.spawnMobPack(chosen, Math.cos(a) * r, Math.min(SHORELINE_Z - 12, Math.sin(a) * r), 3, false);
        }
      }
    }

    // Loot animation & expiry
    for (let i = this.lootDrops.length - 1; i >= 0; i--) {
      const drop = this.lootDrops[i];
      drop.age += dt;
      const vis = this.lootVisuals.get(drop.id);
      if (vis) {
        vis.core.rotation.y += dt * (drop.kind === 'chest' || drop.kind === 'medusa_chest' ? 0.9 : 2.4);
        vis.group.position.y =
          this.world.getGroundHeight(drop.x, drop.z) + 0.36 + Math.sin(this.elapsed * 3.8 + i) * 0.1;
      }
      if (drop.age >= drop.ttl) {
        if (vis) {
          this.world.scene.remove(vis.group);
          this.lootVisuals.delete(drop.id);
        }
        this.lootDrops.splice(i, 1);
      }
    }

    // Shockwave rings
    if (this.shockwaveTimer > 0) {
      this.shockwaveTimer = Math.max(0, this.shockwaveTimer - dt);
      const t = 1 - this.shockwaveTimer / 0.72;
      this.shockwaveRing.scale.setScalar(1 + t * 18);
      (this.shockwaveRing.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
      this.shockwaveRing2.scale.setScalar(1 + t * 11);
      (this.shockwaveRing2.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.65;
    } else {
      (this.shockwaveRing.material as THREE.MeshBasicMaterial).opacity = 0;
      (this.shockwaveRing2.material as THREE.MeshBasicMaterial).opacity = 0;
    }

    // Floating texts
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.age += dt;
      ft.y += dt * (ft.isCrit ? 1.85 : 1.35);
      if (ft.age >= ft.duration) this.floatingTexts.splice(i, 1);
    }

    this.updateParticles(dt);
    this.hitFlashPool.update(dt, this.world.camera);
    this.ripplePool.update(dt);
    this.lightningVfx.update(dt);
    this.vortexVfx.follow(
      this.player.position.x,
      this.world.getGroundHeight(this.player.position.x, this.player.position.z),
      this.player.position.z,
    );
    this.vortexVfx.update(dt);
    this.world.update(dt, this.player.position.x, this.player.position.z);
  }

  private updateProjectiles(dt: number): void {
    const stats = getPlayerTotalStats(this.player);
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age += dt;
      p.x += p.vx * p.speed * dt;
      p.z += p.vz * p.speed * dt;
      const vis = this.projectileVisuals.get(p.id);
      if (vis) {
        vis.mesh.position.set(p.x, p.y, p.z);
        vis.mesh.rotation.y += dt * 10;
      }

      let hit = false;
      if (p.fromEnemy) {
        if (Math.hypot(this.player.position.x - p.x, this.player.position.z - p.z) <= 0.85) {
          hit = true;
          if (!this.isInSafeZone() && !this.player.isDead) {
            const dmg = applyDamageReduction(p.damage ?? 12, stats.damageReductionPct);
            this.player.hp = Math.max(0, this.player.hp - dmg);
            this.hitFlinchTimer = 0.24;
            this.addFloatingText(`-${dmg}`, this.player.position.x, 2.5, this.player.position.z, '#ff5555');
            this.world.triggerCameraShake(0.09, 0.05);
            if (this.player.hp <= 0 && !this.player.isDead) {
              this.player.isDead = true;
              this.player.hereRespawnTimer = 10;
              this.pushToast('Yere düştün! "Burada Başla" veya "Şehirde Başla" seç.', 'danger');
            }
          }
        }
      } else {
        for (let mi = this.mobs.length - 1; mi >= 0; mi--) {
          const m = this.mobs[mi];
          if (Math.hypot(m.x - p.x, m.z - p.z) <= m.radius + 0.65) {
            hit = true;
            if (p.isAoe) {
              this.emitParticles(p.x, 1.2, p.z, 22, 0xffd24c, 5.5, 1.15);
              for (let ai = this.mobs.length - 1; ai >= 0; ai--) {
                const am = this.mobs[ai];
                if (Math.hypot(am.x - p.x, am.z - p.z) <= p.aoeRadius + am.radius) {
                  const isCrit = rollCrit(stats.critChance);
                  const dmg = calculateDamage({ atk: stats.mag, def: am.def, avgDmgBonus: stats.avgDmgBonus, comboMult: p.damageMult, isCrit });
                  this.damageMob(am, ai, dmg, isCrit, true, 0.4);
                }
              }
            } else {
              const isCrit = rollCrit(stats.critChance);
              const dmg = calculateDamage({ atk: stats.mag, def: m.def, avgDmgBonus: stats.avgDmgBonus, comboMult: p.damageMult, isCrit });
              this.damageMob(m, mi, dmg, isCrit, false, 0);
            }
            break;
          }
        }

        if (!hit) {
          for (let mti = this.metins.length - 1; mti >= 0; mti--) {
            const mt = this.metins[mti];
            if (Math.hypot(mt.x - p.x, mt.z - p.z) <= mt.radius + 0.5) {
              hit = true;
              const isCrit = rollCrit(stats.critChance);
              const dmg = calculateDamage({ atk: stats.mag, def: mt.def, avgDmgBonus: stats.avgDmgBonus, comboMult: p.damageMult, isCrit });
              this.damageMetin(mt, dmg, isCrit);
              break;
            }
          }
        }
      }

      if (hit || p.age >= p.maxAge) {
        if (vis) {
          this.world.scene.remove(vis.mesh);
          disposeObjectTree(vis.mesh);
          this.projectileVisuals.delete(p.id);
        }
        this.projectiles.splice(i, 1);
      }
    }
  }

  // ---- 3D Animation Showcase Public API ----

  private getShowcaseDuration(animId: ShowcaseAnimId): number {
    switch (animId) {
      case 'idle':
      case 'mount_idle':
        return 2.6;
      case 'walk':
        return 1.05;
      case 'run':
        return 0.68;
      case 'hit':
        return 0.58;
      case 'death':
        return 1.45;
      case 'combo_1':
      case 'combo_2':
      case 'combo_3':
        return 0.58;
      case 'combo_4':
        return 0.78;
      case 'combo_full':
        return 2.35;
      case 'skill_1':
      case 'skill_2':
      case 'skill_3':
      case 'skill_4':
        return 1.15;
      case 'mount_gallop':
        return 0.72;
      case 'mount_charge':
        return 0.95;
      case 'mount_stomp':
        return 1.15;
      case 'blacksmith':
        return 1.05;
      case 'fishing':
        return 2.8;
      case 'level_up':
        return 2.0;
      default:
        return 1.6;
    }
  }

  public setShowcaseMode(enabled: boolean): void {
    if (enabled === this.showcaseActive) return;

    if (enabled) {
      this.showcaseSavedState = {
        classId: this.player.classId,
        weaponPlus: this.player.equippedWeapon.plusLevel,
        position: { x: this.player.position.x, z: this.player.position.z },
        rotationY: this.player.rotationY,
        mounted: Boolean(this.player.horse?.mounted),
        fishingActive: this.fishingCtrl.active,
        bodyVisible: this.playerRig.bodyPivot.visible,
        stallVisible: this.playerStallMesh.visible,
        isDead: this.player.isDead,
        uiBlocked: this.uiBlocked,
      };
      this.showcaseActive = true;
      this.showcaseClassId = this.player.classId;
      this.showcaseWeaponPlus = Math.max(0, Math.min(9, this.player.equippedWeapon.plusLevel));
      this.showcaseTime = 0;
      this.showcasePaused = false;
      this.showcaseBurstFlag = false;
      this.showcaseBurstFlag2 = false;
      this.showcaseBurstFlag3 = false;
      this.inputKeys.clear();
      this.attackHeld = false;
      this.playerRig.bodyPivot.visible = true;
      this.playerStallMesh.visible = false;
      this.playerRig.showcasePedestal.visible = true;
      this.playerRig.showcaseLight.intensity = 2.4;
      this.ribbonTrail.clear();
      this.leftRibbonTrail.clear();
      this.setShowcaseCameraPreset(this.showcaseCameraPreset);
      this.showcaseYaw = this.showcaseTargetYaw;
      this.showcasePitch = this.showcaseTargetPitch;
      this.showcaseDistance = this.showcaseTargetDistance;
      this.applyShowcaseProps(this.showcaseAnimId);
      this.emitSnapshot();
    } else {
      this.showcaseActive = false;
      this.playerRig.showcasePedestal.visible = false;
      this.playerRig.showcaseLight.intensity = 0;
      this.playerRig.anvilGroup.visible = false;
      this.playerRig.smithHammerGroup.visible = false;
      this.playerRig.fishingRodGroup.visible = false;
      this.playerRig.weaponGroupRight.visible = true;
      this.playerRig.weaponGroupLeft.visible = true;
      this.playerRig.coatMat.opacity = 1.0;
      this.playerRig.sashMat.opacity = 1.0;
      (this.playerRig.beamMesh.material as THREE.MeshBasicMaterial).opacity = 0;
      (this.playerRig.auraMesh.material as THREE.MeshBasicMaterial).opacity = 0;
      (this.playerRig.nazarRing.material as THREE.MeshBasicMaterial).opacity = 0;
      (this.playerRig.levelPillar.material as THREE.MeshBasicMaterial).opacity = 0;
      this.ribbonTrail.clear();
      this.leftRibbonTrail.clear();
      this.resetPlayerRigTransforms();

      if (this.showcaseSavedState) {
        const s = this.showcaseSavedState;
        this.showcaseSavedState = null;
        if (this.player.classId !== s.classId) {
          this.player.classId = s.classId;
          this.applyClassVisuals(s.classId);
        }
        this.player.equippedWeapon.plusLevel = s.weaponPlus;
        this.updateWeaponVisual();
        this.player.position.x = s.position.x;
        this.player.position.z = s.position.z;
        this.player.rotationY = s.rotationY;
        if (this.player.horse) this.player.horse.mounted = s.mounted;
        this.mountSystem.setMounted(s.mounted);
        this.fishingCtrl.active = s.fishingActive;
        this.playerRig.bodyPivot.visible = s.bodyVisible;
        this.playerStallMesh.visible = s.stallVisible;
        this.player.isDead = s.isDead;
        this.uiBlocked = s.uiBlocked;
      }
      this.emitSnapshot();
    }
  }

  public playShowcaseAnimation(animId: ShowcaseAnimId, options?: ShowcasePlayOptions): void {
    this.showcaseAnimId = animId;
    if (options?.loop !== undefined) this.showcaseLoop = options.loop;
    if (options?.speed !== undefined) this.showcaseSpeed = Math.max(0.1, Math.min(3.0, options.speed));
    if (options?.reset !== false) {
      this.showcaseTime = 0;
      this.showcaseBurstFlag = false;
      this.showcaseBurstFlag2 = false;
      this.showcaseBurstFlag3 = false;
      this.ribbonTrail.clear();
      this.leftRibbonTrail.clear();
    }
    this.showcasePaused = false;
    this.applyShowcaseProps(animId);

    const isMountAnim = animId.startsWith('mount_');
    this.mountSystem.setMounted(isMountAnim);
    if (animId === 'mount_stomp') {
      this.mountSystem.triggerRear(this.getShowcaseDuration('mount_stomp') * 0.85);
    } else if (animId === 'mount_charge') {
      this.mountSystem.triggerCharge(this.getShowcaseDuration('mount_charge') * 0.85);
    } else if (isMountAnim) {
      this.mountSystem.resetPose();
    }
  }

  public setShowcaseSpeed(speed: number): void {
    this.showcaseSpeed = Math.max(0.1, Math.min(3.0, speed));
  }

  public setShowcasePaused(paused: boolean): void {
    this.showcasePaused = paused;
  }

  public setShowcaseLoop(loop: boolean): void {
    this.showcaseLoop = loop;
  }

  public setShowcaseWeaponPlus(plus: number): void {
    const clamped = Math.max(0, Math.min(9, Math.round(plus)));
    this.showcaseWeaponPlus = clamped;
    if (this.showcaseActive) {
      this.player.equippedWeapon.plusLevel = clamped;
      this.updateWeaponVisual();
    }
  }

  public setShowcaseClass(classId: ClassId): void {
    this.showcaseClassId = classId;
    if (this.showcaseActive) {
      this.player.classId = classId;
      this.applyClassVisuals(classId);
      this.updateWeaponVisual();
      this.ribbonTrail.clear();
      this.leftRibbonTrail.clear();
    }
  }

  public setShowcaseCameraPreset(preset: ShowcaseCameraPreset): void {
    this.showcaseCameraPreset = preset;
    switch (preset) {
      case 'closeup':
        this.showcaseTargetYaw = 0.52;
        this.showcaseTargetPitch = 0.2;
        this.showcaseTargetDistance = 5.0;
        break;
      case 'front':
        this.showcaseTargetYaw = 0;
        this.showcaseTargetPitch = 0.16;
        this.showcaseTargetDistance = 6.2;
        break;
      case 'side':
        this.showcaseTargetYaw = Math.PI / 2;
        this.showcaseTargetPitch = 0.18;
        this.showcaseTargetDistance = 6.4;
        break;
      case 'back':
        this.showcaseTargetYaw = Math.PI;
        this.showcaseTargetPitch = 0.22;
        this.showcaseTargetDistance = 6.4;
        break;
      case 'shoulder':
        this.showcaseTargetYaw = Math.PI - 0.35;
        this.showcaseTargetPitch = 0.14;
        this.showcaseTargetDistance = 3.8;
        break;
    }
  }

  public orbitShowcaseCamera(deltaX: number, deltaY: number): void {
    this.showcaseTargetYaw -= deltaX * 0.008;
    this.showcaseTargetPitch = Math.max(-0.08, Math.min(1.05, this.showcaseTargetPitch + deltaY * 0.006));
  }

  public zoomShowcaseCamera(deltaY: number): void {
    this.showcaseTargetDistance = Math.max(2.6, Math.min(12.5, this.showcaseTargetDistance + deltaY * 0.0065));
  }

  public getShowcaseState(): ShowcaseState {
    const duration = this.getShowcaseDuration(this.showcaseAnimId);
    const progress = duration > 0 ? Math.max(0, Math.min(1, this.showcaseTime / duration)) : 0;
    return {
      active: this.showcaseActive,
      animId: this.showcaseAnimId,
      classId: this.showcaseClassId,
      weaponPlus: this.showcaseWeaponPlus,
      speed: this.showcaseSpeed,
      paused: this.showcasePaused,
      loop: this.showcaseLoop,
      progress,
      duration,
      cameraPreset: this.showcaseCameraPreset,
    };
  }

  private applyShowcaseProps(animId: ShowcaseAnimId): void {
    const isSmith = animId === 'blacksmith';
    const isFish = animId === 'fishing';
    this.playerRig.anvilGroup.visible = isSmith;
    this.playerRig.smithHammerGroup.visible = isSmith;
    this.playerRig.fishingRodGroup.visible = isFish;
    this.playerRig.weaponGroupRight.visible = !isSmith && !isFish;
    this.playerRig.weaponGroupLeft.visible = !isSmith && !isFish;
  }

  private resetPlayerRigTransforms(): void {
    const rig = this.playerRig;
    rig.bodyPivot.position.set(0, 0, 0);
    rig.bodyPivot.rotation.set(0, this.player.rotationY, 0);
    rig.torsoPivot.position.set(0, 0.82, 0);
    rig.torsoPivot.rotation.set(0, 0, 0);
    rig.headPivot.rotation.set(0, 0, 0);
    rig.capePivot.rotation.set(0, 0, 0);
    rig.capeLowerPivot.rotation.set(0, 0, 0);
    rig.leftArm.rotation.set(0, 0, 0);
    rig.rightArm.rotation.set(0, 0, 0);
    rig.leftLeg.rotation.set(0, 0, 0);
    rig.rightLeg.rotation.set(0, 0, 0);
  }

  private applyDeathPose(t: number): void {
    const rig = this.playerRig;
    const ease = 1 - Math.pow(1 - t, 2.4);
    const kneeDrop = Math.min(1, t / 0.45);
    const fallBack = Math.max(0, (t - 0.35) / 0.65);

    rig.bodyPivot.position.y = -kneeDrop * 0.16 - fallBack * 0.34;
    rig.bodyPivot.rotation.x = -fallBack * (Math.PI * 0.46);
    rig.bodyPivot.rotation.z = ease * 0.24;
    rig.torsoPivot.rotation.x = kneeDrop * 0.28 - fallBack * 0.18;
    rig.headPivot.rotation.x = -kneeDrop * 0.25 + fallBack * 0.35;
    rig.leftArm.rotation.x = -0.35 - fallBack * 0.85;
    rig.leftArm.rotation.z = -0.25 - fallBack * 0.65;
    rig.rightArm.rotation.x = -0.25 - fallBack * 0.6;
    rig.rightArm.rotation.z = 0.25 + fallBack * 0.72;
    rig.leftLeg.rotation.x = kneeDrop * 0.65 * (1 - fallBack * 0.7);
    rig.rightLeg.rotation.x = -kneeDrop * 0.45 * (1 - fallBack * 0.7);
    rig.capePivot.rotation.x = 0.2 + fallBack * 0.35;
    rig.capeLowerPivot.rotation.x = -0.15;
  }

  private updateShowcase(dt: number): void {
    const rig = this.playerRig;
    const duration = this.getShowcaseDuration(this.showcaseAnimId);
    const effDt = this.showcasePaused ? 0 : dt * this.showcaseSpeed;

    if (!this.showcasePaused) {
      this.showcaseTime += effDt;
      if (this.showcaseTime >= duration) {
        if (this.showcaseLoop) {
          this.showcaseTime %= duration;
          this.showcaseBurstFlag = false;
          this.showcaseBurstFlag2 = false;
          this.showcaseBurstFlag3 = false;
          if (this.showcaseAnimId === 'mount_stomp') this.mountSystem.triggerRear(duration * 0.85);
          if (this.showcaseAnimId === 'mount_charge') this.mountSystem.triggerCharge(duration * 0.85);
        } else {
          this.showcaseTime = duration;
          this.showcasePaused = true;
        }
      }
    }

    const t = duration > 0 ? Math.min(1, this.showcaseTime / duration) : 0;
    const px = this.player.position.x;
    const pz = this.player.position.z;
    const py = this.world.getGroundHeight(px, pz);
    const showcaseFacing = 0; // Face +Z cleanly for predictable Front/Side/Back presets
    rig.root.position.set(px, py, pz);
    rig.bodyPivot.rotation.set(0, showcaseFacing, 0);
    rig.torsoPivot.rotation.set(0, 0, 0);
    rig.torsoPivot.position.set(0, 0.82, 0);
    rig.headPivot.rotation.set(0, 0, 0);
    rig.leftArm.rotation.set(0, 0, 0);
    rig.rightArm.rotation.set(0, 0, 0);
    rig.leftLeg.rotation.set(0, 0, 0);
    rig.rightLeg.rotation.set(0, 0, 0);
    rig.coatMat.opacity = 1.0;
    rig.sashMat.opacity = 1.0;
    (rig.beamMesh.material as THREE.MeshBasicMaterial).opacity = 0;
    (rig.auraMesh.material as THREE.MeshBasicMaterial).opacity = 0;
    (rig.nazarRing.material as THREE.MeshBasicMaterial).opacity = 0;
    (rig.levelPillar.material as THREE.MeshBasicMaterial).opacity = 0;
    (rig.swingArc.material as THREE.MeshBasicMaterial).opacity = 0;

    // Gentle pedestal rotation shimmer
    rig.showcasePedestal.rotation.y += dt * 0.32;

    const isMount = this.showcaseAnimId.startsWith('mount_');
    this.mountSystem.setMounted(isMount);
    if (isMount) {
      const movingMount = this.showcaseAnimId === 'mount_gallop' || this.showcaseAnimId === 'mount_charge';
      if (!this.showcasePaused) this.mountSystem.update(effDt, movingMount);
      rig.bodyPivot.position.y = this.mountSystem.getRiderSeatOffsetY();
      rig.bodyPivot.rotation.x = this.mountSystem.getRiderPitchOffset();
      rig.leftLeg.rotation.x = -0.68;
      rig.leftLeg.rotation.z = -0.22;
      rig.rightLeg.rotation.x = -0.68;
      rig.rightLeg.rotation.z = 0.22;
      rig.leftArm.rotation.x = -0.42;
      rig.leftArm.rotation.z = -0.14;
      if (movingMount && this.mountSystem.consumeHoofStep()) {
        this.emitParticles(px, py + 0.1, pz - 0.5, 6, 0xd4be98, 2.8, 0.55, -2.2, 0.42);
      }
    } else {
      rig.bodyPivot.position.y = 0;
      rig.bodyPivot.rotation.x = 0;
    }

    let emitRightTrail = false;
    let emitLeftTrail = false;
    const cls = this.showcaseClassId;
    const accentHex = cls === 'golge_kurye' ? 0x58d68d : cls === 'sarnic_buyulusu' ? 0xd84cff : cls === 'muneccim' ? 0x48c9b0 : 0xffaa33;

    const p = this.showcaseTime;
    switch (this.showcaseAnimId) {
      case 'idle': {
        this.applyIdlePose(p * 2.4, cls);
        break;
      }
      case 'walk': {
        this.applyLocomotionPose(t * Math.PI * 2, false);
        break;
      }
      case 'run': {
        this.applyLocomotionPose(t * Math.PI * 2, true);
        if (!this.showcasePaused && (Math.abs(t - 0.25) < 0.04 || Math.abs(t - 0.75) < 0.04)) {
          this.emitParticles(px, py + 0.08, pz - 0.3, 2, 0xc8b28e, 1.4, 0.42, -1.5, 0.35);
        }
        break;
      }
      case 'hit': {
        const flinch = Math.sin(t * Math.PI);
        rig.torsoPivot.rotation.x = -flinch * 0.42;
        rig.torsoPivot.rotation.z = Math.sin(t * Math.PI * 2) * 0.12;
        rig.headPivot.rotation.x = -flinch * 0.32;
        rig.leftArm.rotation.z = -0.35 - flinch * 0.55;
        rig.rightArm.rotation.z = 0.35 + flinch * 0.55;
        rig.capePivot.rotation.x = 0.45 * flinch;
        if (!this.showcaseBurstFlag && t >= 0.08) {
          this.showcaseBurstFlag = true;
          this.hitFlashPool.spawn(px, py + 1.45, pz + 0.35, 0xff4d4d, 1.35, 0.26);
          this.emitParticles(px, py + 1.45, pz + 0.35, 10, 0xff5555, 4.2, 0.75, -5, 0.45);
        }
        break;
      }
      case 'death': {
        this.applyDeathPose(t);
        if (!this.showcaseBurstFlag && t >= 0.85) {
          this.showcaseBurstFlag = true;
          this.emitParticles(px, py + 0.12, pz, 12, 0xb8a382, 2.8, 0.6, -2, 0.55);
        }
        break;
      }
      case 'combo_1':
      case 'combo_2':
      case 'combo_3':
      case 'combo_4': {
        const stepIdx = this.showcaseAnimId === 'combo_1' ? 0 : this.showcaseAnimId === 'combo_2' ? 1 : this.showcaseAnimId === 'combo_3' ? 2 : 3;
        const r = this.applyComboStrikePose(stepIdx, t, cls);
        emitRightTrail = r.rightTrail;
        emitLeftTrail = r.leftTrail;
        if (!this.showcaseBurstFlag && t >= (stepIdx === 3 ? 0.52 : 0.45)) {
          this.showcaseBurstFlag = true;
          this.hitFlashPool.spawn(px + 0.3, py + 1.35, pz + 1.55, stepIdx === 3 ? 0xff922b : accentHex, stepIdx === 3 ? 1.8 : 1.15, 0.25);
          if (stepIdx === 3) {
            this.ripplePool.spawn(px, py + 0.12, pz + 0.6, 0xff922b, 4.2, 0.58, 0.85);
            this.emitParticles(px, py + 1.1, pz + 1.3, 18, 0xffaa33, 6.2, 1.0, -5, 0.5);
          }
        }
        break;
      }
      case 'combo_full': {
        const seg = t * 4;
        const idx = Math.min(3, Math.floor(seg));
        const localT = seg - idx;
        const r = this.applyComboStrikePose(idx, localT, cls);
        emitRightTrail = r.rightTrail;
        emitLeftTrail = r.leftTrail;
        if (idx === 1 && !this.showcaseBurstFlag && localT >= 0.45) {
          this.showcaseBurstFlag = true;
          this.hitFlashPool.spawn(px - 0.2, py + 1.3, pz + 1.4, accentHex, 1.1, 0.2);
        }
        if (idx === 2 && !this.showcaseBurstFlag2 && localT >= 0.45) {
          this.showcaseBurstFlag2 = true;
          this.hitFlashPool.spawn(px + 0.15, py + 1.5, pz + 1.5, accentHex, 1.25, 0.22);
        }
        if (idx === 3 && !this.showcaseBurstFlag3 && localT >= 0.52) {
          this.showcaseBurstFlag3 = true;
          this.hitFlashPool.spawn(px, py + 1.35, pz + 1.65, 0xff922b, 1.9, 0.28);
          this.ripplePool.spawn(px, py + 0.12, pz + 0.6, 0xff922b, 4.6, 0.6, 0.88);
          this.emitParticles(px, py + 1.1, pz + 1.3, 20, 0xffaa33, 6.5, 1.05, -5, 0.52);
        }
        break;
      }
      case 'skill_1':
      case 'skill_2':
      case 'skill_3':
      case 'skill_4': {
        const slotIdx = Number(this.showcaseAnimId.slice(-1)) - 1;
        const sk = getClassSkills(cls)[slotIdx];
        if (sk) {
          const sr = this.applySkillPose(sk.id, t, px, py, pz);
          emitRightTrail = sr.rightTrail;
          emitLeftTrail = sr.leftTrail;
        }
        break;
      }
      case 'mount_idle': {
        rig.torsoPivot.rotation.x = Math.sin(p * 2.2) * 0.03;
        rig.headPivot.rotation.y = Math.sin(p * 1.1) * 0.12;
        rig.rightArm.rotation.x = -0.35 + Math.sin(p * 2.2) * 0.04;
        rig.rightArm.rotation.z = 0.22;
        rig.capePivot.rotation.x = 0.18 + Math.sin(p * 2.2) * 0.04;
        rig.capeLowerPivot.rotation.x = 0.12;
        break;
      }
      case 'mount_gallop': {
        const g = t * Math.PI * 2;
        rig.torsoPivot.rotation.x = 0.26 + Math.sin(g) * 0.05;
        rig.rightArm.rotation.x = -0.45;
        rig.rightArm.rotation.z = 0.48;
        rig.capePivot.rotation.x = 0.92 + Math.sin(g * 2) * 0.16;
        rig.capeLowerPivot.rotation.x = 0.32 + Math.cos(g * 2) * 0.2;
        break;
      }
      case 'mount_charge': {
        const lunge = Math.sin(t * Math.PI);
        rig.torsoPivot.rotation.x = 0.35 + lunge * 0.2;
        rig.torsoPivot.rotation.y = -0.22 * lunge;
        rig.rightArm.rotation.x = -1.25 * lunge - 0.35;
        rig.rightArm.rotation.y = -0.35 + t * 0.7;
        rig.capePivot.rotation.x = 1.15;
        rig.capeLowerPivot.rotation.x = 0.42;
        emitRightTrail = t > 0.18 && t < 0.85;
        if (!this.showcaseBurstFlag && t >= 0.42) {
          this.showcaseBurstFlag = true;
          this.ripplePool.spawn(px, py + 0.14, pz + 0.8, 0xffd24c, 4.4, 0.55, 0.85);
          this.hitFlashPool.spawn(px, py + 2.2, pz + 2.1, 0xffd24c, 1.85, 0.26);
        }
        break;
      }
      case 'mount_stomp': {
        const rear = Math.sin(t * Math.PI);
        rig.torsoPivot.rotation.x = -0.18 * rear;
        rig.rightArm.rotation.x = -2.35 * rear;
        rig.rightArm.rotation.z = 0.28;
        rig.capePivot.rotation.x = 0.55 + rear * 0.55;
        rig.capeLowerPivot.rotation.x = 0.25;
        emitRightTrail = rear > 0.35;
        if (!this.showcaseBurstFlag && t >= 0.72) {
          this.showcaseBurstFlag = true;
          this.ripplePool.spawn(px, py + 0.15, pz, 0xffb74d, 5.8, 0.65, 0.9);
          this.vortexVfx.trigger(px, py, pz, 0xffb74d, 1.15, 0.55);
          this.emitParticles(px, py + 0.3, pz, 24, 0xffb74d, 6.8, 1.0, -4, 0.55);
        }
        break;
      }
      case 'blacksmith': {
        // Rhythmic raise -> forceful slam onto anvil ingot -> recoil
        let strikeAngle: number;
        if (t < 0.48) {
          const u = t / 0.48;
          strikeAngle = -0.5 - Math.sin((u * Math.PI) / 2) * 1.95;
          rig.torsoPivot.rotation.x = -0.14 * u;
        } else if (t < 0.64) {
          const u = (t - 0.48) / 0.16;
          strikeAngle = -2.45 + u * 2.15;
          rig.torsoPivot.rotation.x = -0.14 + u * 0.38;
        } else {
          const u = (t - 0.64) / 0.36;
          strikeAngle = -0.3 - u * 0.2;
          rig.torsoPivot.rotation.x = 0.24 * (1 - u);
        }
        rig.rightArm.rotation.x = strikeAngle;
        rig.leftArm.rotation.x = -0.68;
        rig.leftArm.rotation.y = 0.28;
        rig.headPivot.rotation.x = 0.22;
        rig.capePivot.rotation.x = 0.16 + Math.max(0, rig.torsoPivot.rotation.x * 0.4);
        if (!this.showcaseBurstFlag && t >= 0.62) {
          this.showcaseBurstFlag = true;
          this.hitFlashPool.spawn(px, py + 0.98, pz + 1.32, 0xffb347, 1.25, 0.2);
          this.emitParticles(px, py + 0.96, pz + 1.32, 22, 0xffae2b, 5.8, 0.62, -9.5, 0.48);
          this.emitParticles(px, py + 0.96, pz + 1.32, 10, 0xffffff, 4.4, 0.38, -8.5, 0.35);
        }
        break;
      }
      case 'fishing': {
        // 3-phase cycle: cast -> patient bob -> energetic catch tug
        if (t < 0.24) {
          const u = t / 0.24;
          rig.rightArm.rotation.x = u < 0.45 ? -1.45 * (u / 0.45) : -1.45 + ((u - 0.45) / 0.55) * 1.1;
          rig.torsoPivot.rotation.x = u < 0.45 ? -0.16 : 0.12;
        } else if (t < 0.78) {
          const sway = Math.sin(p * 3.8);
          rig.rightArm.rotation.x = -0.35 + sway * 0.08;
          rig.leftArm.rotation.x = -0.45;
          rig.leftArm.rotation.y = 0.25;
          rig.headPivot.rotation.x = 0.14;
          if (!this.showcaseBurstFlag && t >= 0.28) {
            this.showcaseBurstFlag = true;
            this.ripplePool.spawn(px, py + 0.08, pz + 2.68, 0x7de2ff, 1.8, 0.85, 0.72);
            this.emitParticles(px, py + 0.15, pz + 2.68, 8, 0x80e8ff, 2.5, 0.45, -6, 0.45);
          }
        } else {
          const u = (t - 0.78) / 0.22;
          const yank = Math.sin(u * Math.PI);
          rig.rightArm.rotation.x = -0.35 - yank * 1.05;
          rig.torsoPivot.rotation.x = -yank * 0.28;
          rig.leftArm.rotation.x = -0.65 - yank * 0.35;
          if (!this.showcaseBurstFlag2 && t >= 0.84) {
            this.showcaseBurstFlag2 = true;
            this.ripplePool.spawn(px, py + 0.1, pz + 2.68, 0x99f2ff, 2.6, 0.7, 0.85);
            this.emitParticles(px, py + 0.25, pz + 2.68, 16, 0x80e8ff, 4.8, 0.55, -8, 0.55);
          }
        }
        rig.capePivot.rotation.x = 0.12 + Math.sin(p * 2.5) * 0.05;
        break;
      }
      case 'level_up': {
        const rise = Math.sin(t * Math.PI);
        rig.torsoPivot.rotation.x = -0.14 * rise;
        rig.headPivot.rotation.x = -0.26 * rise;
        rig.leftArm.rotation.z = -1.65 * rise;
        rig.leftArm.rotation.x = -0.55 * rise;
        rig.rightArm.rotation.z = 1.65 * rise;
        rig.rightArm.rotation.x = -0.55 * rise;
        rig.capePivot.rotation.x = 0.45 * rise;
        (rig.levelPillar.material as THREE.MeshBasicMaterial).opacity = (1 - Math.abs(t - 0.35) * 1.2) * 0.62;
        rig.levelPillar.rotation.y += effDt * 4.2;
        if (!this.showcaseBurstFlag && t >= 0.06) {
          this.showcaseBurstFlag = true;
          this.vortexVfx.trigger(px, py, pz, 0xffe066, 1.3, 1.45);
          this.ripplePool.spawn(px, py + 0.14, pz, 0xffe066, 6.2, 0.9, 0.92);
          this.emitParticles(px, py + 1.2, pz, 40, 0xffe066, 7.2, 1.15, 2.4, 1.15);
        }
        break;
      }
    }

    this.driveWeaponTrails(effDt, emitRightTrail, emitLeftTrail, accentHex);
    this.emitWeaponGlowParticles(px, py, pz, this.showcaseWeaponPlus, dt);

    // Tick VFX helpers cleanly in showcase
    this.updateParticles(dt);
    this.hitFlashPool.update(dt, this.world.camera);
    this.ripplePool.update(dt);
    this.lightningVfx.update(dt);
    this.vortexVfx.follow(px, py, pz);
    this.vortexVfx.update(dt);

    // Update ambient world without fighting camera
    this.world.update(dt * 0.65, px, pz);

    // Smooth Showcase close-up orbit camera framing
    const damp = 1 - Math.exp(-dt * 10);
    this.showcaseYaw += (this.showcaseTargetYaw - this.showcaseYaw) * damp;
    this.showcasePitch += (this.showcaseTargetPitch - this.showcasePitch) * damp;
    this.showcaseDistance += (this.showcaseTargetDistance - this.showcaseDistance) * damp;

    const lookY = py + (isMount ? 1.85 : 1.18);
    const dist = this.showcaseDistance + (isMount ? 1.5 : 0);
    const horiz = Math.cos(this.showcasePitch) * dist;
    const vert = Math.sin(this.showcasePitch) * dist;
    const camX = px + Math.sin(this.showcaseYaw) * horiz;
    const camY = Math.max(py + 0.55, lookY + vert);
    const camZ = pz + Math.cos(this.showcaseYaw) * horiz;
    this.world.camera.position.set(camX, camY, camZ);
    this.world.camera.lookAt(px, lookY, pz);
  }

  private applyIdlePose(phase: number, cls: ClassId): void {
    const rig = this.playerRig;
    const breath = Math.sin(phase);
    rig.torsoPivot.position.y = 0.82 + breath * 0.022;
    rig.torsoPivot.rotation.x = 0.03 + breath * 0.015;
    rig.headPivot.rotation.y = Math.sin(phase * 0.45) * 0.14;
    rig.headPivot.rotation.x = breath * 0.02;
    rig.capePivot.rotation.x = 0.1 + breath * 0.04;
    rig.capeLowerPivot.rotation.x = 0.08 + Math.sin(phase - 0.8) * 0.07;

    if (cls === 'golge_kurye') {
      // Crouched twin-dagger assassin poise
      rig.torsoPivot.position.y -= 0.06;
      rig.torsoPivot.rotation.x = 0.14;
      rig.leftArm.rotation.set(-0.55, 0.25, -0.32);
      rig.rightArm.rotation.set(-0.35, -0.2, 0.28);
    } else if (cls === 'sarnic_buyulusu') {
      // Arcane orb raised left hand, blade guarded right
      rig.leftArm.rotation.set(-0.68 + breath * 0.05, 0.2, -0.22);
      rig.rightArm.rotation.set(-0.28 + breath * 0.04, -0.1, 0.16);
    } else if (cls === 'muneccim') {
      // Serene upright ceremonial bell-staff poise
      rig.leftArm.rotation.set(-0.28, 0.12, -0.18);
      rig.rightArm.rotation.set(-0.42 + breath * 0.04, 0, 0.12);
    } else {
      // Kabadayı confident warrior stance
      rig.leftArm.rotation.set(-0.18, 0.08, -0.15);
      rig.rightArm.rotation.set(-0.32 + breath * 0.04, 0.1, 0.2);
    }
  }

  private applyLocomotionPose(phase: number, isRun: boolean): void {
    const rig = this.playerRig;
    const stride = isRun ? 0.88 : 0.56;
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    rig.bodyPivot.position.y = Math.abs(c) * (isRun ? 0.11 : 0.055);
    rig.torsoPivot.rotation.x = isRun ? 0.26 : 0.1;
    rig.torsoPivot.rotation.y = -s * (isRun ? 0.22 : 0.12);
    rig.headPivot.rotation.x = isRun ? -0.16 : -0.06;
    rig.headPivot.rotation.y = s * 0.08;
    rig.leftLeg.rotation.x = s * stride;
    rig.rightLeg.rotation.x = -s * stride;
    rig.leftArm.rotation.x = -s * stride * 0.78;
    rig.rightArm.rotation.x = s * stride * 0.65 - (isRun ? 0.22 : 0.12);
    rig.capePivot.rotation.x = (isRun ? 0.78 : 0.3) + Math.abs(s) * (isRun ? 0.24 : 0.1);
    rig.capeLowerPivot.rotation.x = (isRun ? 0.35 : 0.12) + Math.sin(phase * 2 - 0.6) * 0.16;
  }

  private applyComboStrikePose(
    step: number,
    t: number,
    cls: ClassId,
  ): { rightTrail: boolean; leftTrail: boolean } {
    const rig = this.playerRig;
    const isTwin = cls === 'golge_kurye';
    if (step === 0) {
      // Right-to-left diagonal slash with anticipation & hip whip
      const swing = t < 0.24 ? -t / 0.24 : -1 + ((t - 0.24) / 0.5) * 2.15;
      const k = Math.max(-1, Math.min(1.15, swing));
      rig.torsoPivot.rotation.y = -0.58 * k;
      rig.torsoPivot.rotation.x = 0.12 * Math.max(0, k);
      rig.rightArm.rotation.x = -1.1 + Math.sin(Math.min(1, t) * Math.PI) * 1.1;
      rig.rightArm.rotation.y = -1.25 * k;
      rig.rightArm.rotation.z = 0.45 - t * 0.6;
      rig.leftArm.rotation.x = -0.4;
      rig.capePivot.rotation.x = 0.28 + Math.abs(k) * 0.32;
      return { rightTrail: t > 0.18 && t < 0.85, leftTrail: false };
    }
    if (step === 1) {
      // Left-to-right cross cut (dual dagger slash for Gölge Kurye)
      const swing = t < 0.22 ? t / 0.22 : 1 - ((t - 0.22) / 0.52) * 2.2;
      const k = Math.max(-1.2, Math.min(1, swing));
      rig.torsoPivot.rotation.y = 0.62 * k;
      rig.torsoPivot.rotation.x = 0.14;
      rig.rightArm.rotation.x = -0.95 + t * 0.45;
      rig.rightArm.rotation.y = 1.3 * k;
      rig.leftArm.rotation.x = isTwin ? -1.05 + t * 0.5 : -0.6;
      rig.leftArm.rotation.y = isTwin ? -1.2 * k : 0.3;
      rig.capePivot.rotation.x = 0.32 + Math.abs(k) * 0.35;
      return { rightTrail: t > 0.16 && t < 0.85, leftTrail: isTwin && t > 0.16 && t < 0.85 };
    }
    if (step === 2) {
      // Rising uppercut / forward lunge thrust
      const thrust = Math.sin(t * Math.PI);
      rig.torsoPivot.rotation.x = 0.22 * thrust;
      rig.torsoPivot.rotation.y = -0.25 + t * 0.55;
      rig.rightArm.rotation.x = -1.45 * thrust - 0.2;
      rig.rightArm.rotation.y = -0.2;
      rig.leftArm.rotation.x = isTwin ? -1.25 * thrust : -0.35;
      rig.rightLeg.rotation.x = -0.38 * thrust;
      rig.leftLeg.rotation.x = 0.38 * thrust;
      rig.capePivot.rotation.x = 0.42 + thrust * 0.4;
      return { rightTrail: t > 0.14 && t < 0.86, leftTrail: isTwin && t > 0.14 && t < 0.86 };
    }
    // Combo 4: dramatic leaping overhead finisher slam!
    const jump = Math.sin(Math.min(1, t / 0.72) * Math.PI);
    rig.bodyPivot.position.y = jump * 0.62;
    rig.bodyPivot.rotation.y = Math.min(1, t / 0.55) * Math.PI * 2;
    rig.torsoPivot.rotation.x = t < 0.38 ? -0.32 : 0.38 * Math.sin(((t - 0.38) / 0.62) * Math.PI);
    rig.rightArm.rotation.x = t < 0.38 ? -2.45 : -2.45 + ((t - 0.38) / 0.28) * 3.1;
    rig.leftArm.rotation.x = isTwin ? rig.rightArm.rotation.x : -0.85;
    rig.capePivot.rotation.x = 0.55 + jump * 0.55;
    rig.capeLowerPivot.rotation.x = 0.28;
    return { rightTrail: t > 0.12 && t < 0.88, leftTrail: isTwin && t > 0.12 && t < 0.88 };
  }

  private applySkillPose(
    skillId: SkillId,
    t: number,
    px: number,
    py: number,
    pz: number,
  ): { rightTrail: boolean; leftTrail: boolean } {
    const rig = this.playerRig;
    const arc = Math.sin(t * Math.PI);

    switch (skillId) {
      case 'bosphorus_wind':
        rig.rightArm.rotation.x = -2.25 * arc;
        rig.leftArm.rotation.z = -0.85 * arc;
        rig.torsoPivot.rotation.x = -0.15 * arc;
        rig.headPivot.rotation.x = -0.25 * arc;
        rig.capePivot.rotation.x = 0.5 + arc * 0.45;
        (rig.auraMesh.material as THREE.MeshBasicMaterial).color.setHex(0x4cc9ff);
        (rig.auraMesh.material as THREE.MeshBasicMaterial).opacity = arc * 0.85;
        rig.auraMesh.scale.setScalar(0.9 + t * 0.7);
        if (!this.showcaseBurstFlag && t >= 0.15) {
          this.showcaseBurstFlag = true;
          this.vortexVfx.trigger(px, py, pz, 0x4cc9ff, 1.1, 0.85);
          this.ripplePool.spawn(px, py + 0.14, pz, 0x4cc9ff, 4.8, 0.7, 0.85);
          this.emitParticles(px, py + 1.2, pz, 28, 0x4cc9ff, 5.5, 1.0, 1.2, 0.85);
        }
        return { rightTrail: arc > 0.3, leftTrail: false };

      case 'bazaar_whirl':
      case 'blade_spin':
      case 'cistern_vortex': {
        const col = skillId === 'blade_spin' ? 0x58d68d : skillId === 'cistern_vortex' ? 0x9b59b6 : 0xffaa33;
        rig.bodyPivot.rotation.y = t * Math.PI * 6;
        rig.torsoPivot.rotation.x = 0.18;
        rig.rightArm.rotation.set(-0.35, -1.0, 1.25);
        rig.leftArm.rotation.set(-0.35, 1.0, -1.25);
        rig.capePivot.rotation.x = 1.05;
        rig.capeLowerPivot.rotation.x = 0.35;
        if (!this.showcaseBurstFlag && t >= 0.08) {
          this.showcaseBurstFlag = true;
          this.vortexVfx.trigger(px, py, pz, col, 1.35, 0.9);
          this.ripplePool.spawn(px, py + 0.14, pz, col, 5.4, 0.72, 0.88);
          this.emitParticles(px, py + 1.2, pz, 32, col, 7.2, 1.05, -2.5, 0.7);
        }
        return { rightTrail: true, leftTrail: skillId === 'blade_spin' };
      }

      case 'triple_slash': {
        const sub = t * 3;
        const i = Math.min(2, Math.floor(sub));
        const lt = sub - i;
        const r = this.applyComboStrikePose(i, lt, 'kabadayi');
        if (i === 0 && !this.showcaseBurstFlag && lt > 0.45) {
          this.showcaseBurstFlag = true;
          this.hitFlashPool.spawn(px, py + 1.3, pz + 1.5, 0xffd27a, 1.2, 0.22);
        }
        if (i === 1 && !this.showcaseBurstFlag2 && lt > 0.45) {
          this.showcaseBurstFlag2 = true;
          this.hitFlashPool.spawn(px, py + 1.3, pz + 1.6, 0xffaa33, 1.35, 0.22);
        }
        if (i === 2 && !this.showcaseBurstFlag3 && lt > 0.45) {
          this.showcaseBurstFlag3 = true;
          this.hitFlashPool.spawn(px, py + 1.4, pz + 1.8, 0xff7722, 1.8, 0.28);
          this.ripplePool.spawn(px, py + 0.14, pz + 0.9, 0xff922b, 3.8, 0.55, 0.85);
        }
        return r;
      }

      case 'dash_stun': {
        rig.torsoPivot.rotation.x = 0.42 * arc;
        rig.rightArm.rotation.x = -1.2 * arc;
        rig.leftArm.rotation.x = 0.4 * arc;
        rig.bodyPivot.position.z = Math.sin(t * Math.PI) * 1.1;
        rig.capePivot.rotation.x = 1.1 * arc;
        if (!this.showcaseBurstFlag && t >= 0.48) {
          this.showcaseBurstFlag = true;
          this.ripplePool.spawn(px, py + 0.14, pz + 1.1, 0x62f2ff, 4.4, 0.55, 0.85);
          this.hitFlashPool.spawn(px, py + 1.2, pz + 1.7, 0x62f2ff, 1.8, 0.26);
          this.emitParticles(px, py + 0.9, pz + 1.1, 20, 0x62f2ff, 5.2, 0.9, -3, 0.55);
        }
        return { rightTrail: arc > 0.25, leftTrail: false };
      }

      case 'smoke_veil': {
        rig.torsoPivot.position.y = 0.82 - 0.18 * arc;
        rig.torsoPivot.rotation.x = 0.28 * arc;
        rig.leftArm.rotation.set(-0.9 * arc, 0.5, -0.1);
        rig.rightArm.rotation.set(-0.9 * arc, -0.5, 0.1);
        rig.coatMat.opacity = 1.0 - 0.65 * arc;
        rig.sashMat.opacity = 1.0 - 0.65 * arc;
        if (!this.showcaseBurstFlag && t >= 0.2) {
          this.showcaseBurstFlag = true;
          this.emitParticles(px, py + 1.0, pz, 36, 0x58d68d, 4.2, 1.25, 0.8, 0.85);
        }
        return { rightTrail: false, leftTrail: false };
      }

      case 'assassinate': {
        const leap = Math.sin(Math.min(1, t / 0.6) * Math.PI);
        rig.bodyPivot.position.y = leap * 0.45;
        rig.bodyPivot.position.z = t < 0.4 ? -0.45 * (t / 0.4) : 1.05 * Math.sin(((t - 0.4) / 0.6) * Math.PI);
        rig.torsoPivot.rotation.x = 0.36;
        rig.rightArm.rotation.x = -1.55 + Math.max(0, t - 0.35) * 2.2;
        rig.leftArm.rotation.x = -1.35 + Math.max(0, t - 0.35) * 1.9;
        rig.capePivot.rotation.x = 0.95;
        if (!this.showcaseBurstFlag && t >= 0.52) {
          this.showcaseBurstFlag = true;
          this.hitFlashPool.spawn(px, py + 1.35, pz + 1.65, 0xff2b4f, 2.1, 0.3);
          this.emitParticles(px, py + 1.3, pz + 1.6, 26, 0xff2b4f, 6.4, 1.0, -4, 0.58);
        }
        return { rightTrail: t > 0.25 && t < 0.88, leftTrail: t > 0.25 && t < 0.88 };
      }

      case 'poison_cloud': {
        rig.torsoPivot.rotation.y = -0.5 + arc * 1.0;
        rig.rightArm.rotation.set(-0.95, -0.7 + arc * 1.4, 0.2);
        rig.leftArm.rotation.set(-0.7, 0.4, -0.2);
        if (!this.showcaseBurstFlag && t >= 0.32) {
          this.showcaseBurstFlag = true;
          this.emitParticles(px, py + 1.05, pz + 1.9, 44, 0x39ff14, 5.4, 1.35, 0.4, 0.95);
          this.ripplePool.spawn(px, py + 0.14, pz + 1.6, 0x39ff14, 4.2, 0.72, 0.78);
        }
        return { rightTrail: arc > 0.25, leftTrail: false };
      }

      case 'cistern_flame':
        rig.rightArm.rotation.x = -2.3 * arc;
        rig.leftArm.rotation.x = -1.2 * arc;
        rig.torsoPivot.rotation.x = -0.14 * arc;
        (rig.auraMesh.material as THREE.MeshBasicMaterial).color.setHex(0xd84cff);
        (rig.auraMesh.material as THREE.MeshBasicMaterial).opacity = arc * 0.9;
        if (!this.showcaseBurstFlag && t >= 0.18) {
          this.showcaseBurstFlag = true;
          this.vortexVfx.trigger(px, py, pz, 0xd84cff, 1.15, 0.85);
          this.emitParticles(px, py + 1.25, pz, 30, 0xd84cff, 5.8, 1.1, 1.8, 0.82);
        }
        return { rightTrail: arc > 0.3, leftTrail: false };

      case 'wall_shield':
        rig.rightArm.rotation.set(-1.1 * arc, -0.65 * arc, 0.1);
        rig.leftArm.rotation.set(-1.1 * arc, 0.65 * arc, -0.1);
        (rig.auraMesh.material as THREE.MeshBasicMaterial).color.setHex(0x9b59b6);
        (rig.auraMesh.material as THREE.MeshBasicMaterial).opacity = arc * 0.9;
        if (!this.showcaseBurstFlag && t >= 0.22) {
          this.showcaseBurstFlag = true;
          this.ripplePool.spawn(px, py + 0.15, pz, 0x9b59b6, 4.6, 0.75, 0.85);
        }
        return { rightTrail: false, leftTrail: false };

      case 'finger_strike':
        rig.torsoPivot.rotation.x = 0.2 * arc;
        rig.rightArm.rotation.set(-1.55 * arc, 0, 0);
        rig.leftArm.rotation.set(-1.1 * arc, 0.3, 0);
        (rig.beamMesh.material as THREE.MeshBasicMaterial).opacity = t > 0.22 && t < 0.82 ? Math.sin(((t - 0.22) / 0.6) * Math.PI) * 0.9 : 0;
        if (!this.showcaseBurstFlag && t >= 0.25) {
          this.showcaseBurstFlag = true;
          this.hitFlashPool.spawn(px, py + 1.3, pz + 2.8, 0xe040fb, 2.2, 0.35);
          this.emitParticles(px, py + 1.25, pz + 3.0, 28, 0xe040fb, 6.0, 1.05, -2, 0.65);
        }
        return { rightTrail: arc > 0.25, leftTrail: false };

      case 'nazar_shield':
        rig.leftArm.rotation.set(-1.45 * arc, 0, -0.55 * arc);
        rig.rightArm.rotation.set(-1.45 * arc, 0, 0.55 * arc);
        (rig.nazarRing.material as THREE.MeshBasicMaterial).opacity = arc * 0.9;
        rig.nazarRing.rotation.y += 0.12;
        rig.nazarRing.rotation.x = Math.sin(t * Math.PI * 2) * 0.45;
        if (!this.showcaseBurstFlag && t >= 0.2) {
          this.showcaseBurstFlag = true;
          this.ripplePool.spawn(px, py + 0.15, pz, 0x26f2ff, 4.4, 0.72, 0.85);
          this.emitParticles(px, py + 1.4, pz, 26, 0x26f2ff, 4.8, 1.0, 1.2, 0.78);
        }
        return { rightTrail: false, leftTrail: false };

      case 'blessing_buff':
        rig.leftArm.rotation.set(-0.7 * arc, 0, -1.25 * arc);
        rig.rightArm.rotation.set(-0.7 * arc, 0, 1.25 * arc);
        rig.headPivot.rotation.x = -0.22 * arc;
        if (!this.showcaseBurstFlag && t >= 0.18) {
          this.showcaseBurstFlag = true;
          this.vortexVfx.trigger(px, py, pz, 0xffe066, 1.05, 0.88);
          this.emitParticles(px, py + 1.4, pz, 30, 0xffe066, 5.2, 1.05, 1.8, 0.85);
        }
        return { rightTrail: false, leftTrail: false };

      case 'bosphorus_roar':
        rig.rightArm.rotation.x = -2.2 * arc;
        rig.rightArm.rotation.z = Math.sin(t * Math.PI * 8) * 0.22;
        rig.torsoPivot.rotation.x = -0.15 * arc;
        if (!this.showcaseBurstFlag && t >= 0.35) {
          this.showcaseBurstFlag = true;
          this.vortexVfx.trigger(px, py, pz, 0xff6b1a, 1.45, 0.82);
          this.ripplePool.spawn(px, py + 0.16, pz, 0xff6b1a, 6.2, 0.78, 0.9);
          this.emitParticles(px, py + 1.2, pz, 38, 0xff5722, 8.2, 1.25, -2.5, 0.78);
        }
        return { rightTrail: arc > 0.3, leftTrail: false };

      case 'lightning_incense':
        rig.rightArm.rotation.x = -2.35 * arc;
        rig.leftArm.rotation.z = -0.6 * arc;
        rig.headPivot.rotation.x = -0.24 * arc;
        if (!this.showcaseBurstFlag && t >= 0.36) {
          this.showcaseBurstFlag = true;
          const tz = pz + 3.6;
          this.lightningVfx.trigger(px, py, tz, 13.0, 0.52);
          this.hitFlashPool.spawn(px, py + 0.8, tz, 0x76eaff, 2.5, 0.36);
          this.ripplePool.spawn(px, py + 0.16, tz, 0x38bdf8, 5.2, 0.68, 0.9);
          this.emitParticles(px, py + 2.4, tz, 34, 0x76eaff, 6.8, 1.15, -12, 0.65);
          this.emitParticles(px, py + 1.2, pz, 14, 0x58d68d, 3.2, 0.85, 2.2, 0.7);
        }
        return { rightTrail: arc > 0.25, leftTrail: false };

      default:
        return { rightTrail: false, leftTrail: false };
    }
  }

  private driveWeaponTrails(dt: number, emitRight: boolean, emitLeft: boolean, fallbackHex: number): void {
    const rig = this.playerRig;
    if (emitRight || emitLeft) {
      rig.root.updateMatrixWorld(true);
      const plus = this.showcaseActive ? this.showcaseWeaponPlus : this.player.equippedWeapon.plusLevel;
      const tier = getWeaponGlowTier(plus);
      const trailHex =
        tier === 'gold-crimson'
          ? 0xffa726
          : tier === 'blue'
            ? 0x38bdf8
            : tier === 'silver'
              ? 0xe2e8f0
              : fallbackHex;
      const coreHex = tier === 'gold-crimson' ? 0xfff8dc : 0xffffff;
      if (emitRight) {
        this.tempHilt.set(0, -0.55, 0.22);
        this.tempTip.set(0, -0.45, 2.02);
        rig.rightArm.localToWorld(this.tempHilt);
        rig.rightArm.localToWorld(this.tempTip);
        this.ribbonTrail.setColor(trailHex, coreHex);
        this.ribbonTrail.record(this.tempHilt, this.tempTip);
      }
      if (emitLeft) {
        this.tempLeftHilt.set(0, -0.55, 0.18);
        this.tempLeftTip.set(0, -0.48, 1.32);
        rig.leftArm.localToWorld(this.tempLeftHilt);
        rig.leftArm.localToWorld(this.tempLeftTip);
        this.leftRibbonTrail.setColor(trailHex, coreHex);
        this.leftRibbonTrail.record(this.tempLeftHilt, this.tempLeftTip);
      }
    }
    this.ribbonTrail.update(dt, emitRight);
    this.leftRibbonTrail.update(dt, emitLeft);
  }

  private emitWeaponGlowParticles(px: number, py: number, pz: number, plusLevel: number, _dt: number): void {
    const glowTier = getWeaponGlowTier(plusLevel);
    if (glowTier === 'none') return;
    const rot = this.showcaseActive ? this.playerRig.bodyPivot.rotation.y : this.player.rotationY;
    const wx = px + Math.sin(rot + 0.52) * 0.95;
    const wz = pz + Math.cos(rot + 0.52) * 0.95;
    if (glowTier === 'gold-crimson' && Math.random() < 0.78) {
      const col = Math.random() > 0.38 ? 0xffb703 : 0xff2b2b;
      this.emitParticles(wx, py + 1.1 + Math.random() * 0.65, wz, 1, col, 1.5, 1.0, 2.9, 0.68);
    } else if (glowTier === 'blue' && Math.random() < 0.56) {
      this.emitParticles(wx, py + 1.08 + Math.random() * 0.48, wz, 1, 0x38bdf8, 1.15, 0.85, 1.7, 0.62);
    } else if (glowTier === 'silver' && Math.random() < 0.36) {
      this.emitParticles(wx, py + 1.15 + Math.random() * 0.4, wz, 1, 0xf1f5f9, 1.55, 0.6, 0.9, 0.46);
    }
  }

  private updatePlayerRigVisual(dt: number, moving: boolean, isStealthed: boolean): void {
    const rig = this.playerRig;
    const py = this.world.getGroundHeight(this.player.position.x, this.player.position.z);
    rig.root.position.set(this.player.position.x, py, this.player.position.z);
    rig.bodyPivot.rotation.set(0, this.player.rotationY, 0);
    rig.torsoPivot.position.set(0, 0.82, 0);
    rig.torsoPivot.rotation.set(0, 0, 0);
    rig.headPivot.rotation.set(0, 0, 0);
    rig.leftArm.rotation.set(0, 0, 0);
    rig.rightArm.rotation.set(0, 0, 0);
    rig.leftLeg.rotation.set(0, 0, 0);
    rig.rightLeg.rotation.set(0, 0, 0);

    // Show fishing rod prop during live fishing mode
    rig.fishingRodGroup.visible = this.fishingCtrl.active;
    rig.weaponGroupRight.visible = !this.fishingCtrl.active;

    // Armored Horse (Osmanlı Küheylanı) mount visual & rider seat elevation
    this.mountSystem.update(dt, moving);
    const isMounted = Boolean(this.player.horse?.mounted);
    if (isMounted) {
      rig.bodyPivot.position.y = this.mountSystem.getRiderSeatOffsetY();
      rig.bodyPivot.rotation.x = this.mountSystem.getRiderPitchOffset();
      rig.leftLeg.rotation.x = -0.68;
      rig.leftLeg.rotation.z = -0.22;
      rig.rightLeg.rotation.x = -0.68;
      rig.rightLeg.rotation.z = 0.22;
      rig.leftArm.rotation.x = -0.35;
      rig.capePivot.rotation.x = moving ? 0.85 : 0.16;
      if (moving && this.mountSystem.consumeHoofStep()) {
        this.emitParticles(this.player.position.x, py + 0.1, this.player.position.z, 5, 0xd4be98, 2.4, 0.55, -2.2, 0.38);
      }
    } else {
      rig.bodyPivot.position.y = 0;
    }

    // Semi-transparency during Gölge Kurye stealth
    rig.coatMat.opacity = isStealthed ? 0.36 : 1.0;
    rig.sashMat.opacity = isStealthed ? 0.36 : 1.0;

    let emitRightTrail = false;
    let emitLeftTrail = false;

    if (this.activeSkillAnimTimer > 0 && this.activeSkillAnimId) {
      this.activeSkillAnimTimer = Math.max(0, this.activeSkillAnimTimer - dt);
      const t = 1 - this.activeSkillAnimTimer / this.activeSkillAnimDuration;
      const arc = Math.sin(t * Math.PI);
      if (this.activeSkillAnimId === 'bazaar_whirl' || this.activeSkillAnimId === 'blade_spin' || this.activeSkillAnimId === 'cistern_vortex') {
        rig.bodyPivot.rotation.y = this.player.rotationY + t * Math.PI * 5;
        rig.rightArm.rotation.set(-0.35, -1.0, 1.25);
        rig.leftArm.rotation.set(-0.35, 1.0, -1.25);
        rig.capePivot.rotation.x = 1.05;
        emitRightTrail = true;
        emitLeftTrail = this.activeSkillAnimId === 'blade_spin';
      } else if (this.activeSkillAnimId === 'finger_strike') {
        rig.torsoPivot.rotation.x = 0.2 * arc;
        rig.rightArm.rotation.set(-1.55 * arc, 0, 0);
        emitRightTrail = true;
      } else if (this.activeSkillAnimId === 'lightning_incense' || this.activeSkillAnimId === 'bosphorus_roar' || this.activeSkillAnimId === 'bosphorus_wind' || this.activeSkillAnimId === 'cistern_flame') {
        rig.rightArm.rotation.x = -2.25 * arc;
        rig.torsoPivot.rotation.x = -0.14 * arc;
        emitRightTrail = true;
      } else {
        rig.rightArm.rotation.x = -1.35 * arc;
        emitRightTrail = true;
      }
      if (this.activeSkillAnimTimer <= 0) this.activeSkillAnimId = null;
    } else if (this.whirlAnimTimer > 0) {
      this.whirlAnimTimer = Math.max(0, this.whirlAnimTimer - dt);
      rig.bodyPivot.rotation.y = this.player.rotationY + (1 - this.whirlAnimTimer / 0.56) * Math.PI * 5;
      rig.rightArm.rotation.set(-0.35, -1.0, 1.25);
      rig.capePivot.rotation.x = 1.0;
      emitRightTrail = true;
    } else if (this.swingAnimTimer > 0) {
      this.swingAnimTimer = Math.max(0, this.swingAnimTimer - dt);
      const dur = this.lastComboPlayed === 3 ? 0.34 : 0.26;
      const t = 1 - this.swingAnimTimer / dur;
      const res = this.applyComboStrikePose(this.lastComboPlayed, t, this.player.classId);
      emitRightTrail = res.rightTrail;
      emitLeftTrail = res.leftTrail;
    } else if (this.fishingCtrl.active) {
      const sway = Math.sin(this.elapsed * 3.5);
      rig.rightArm.rotation.x = -0.35 + sway * 0.08;
      rig.leftArm.rotation.x = -0.45;
      rig.headPivot.rotation.x = 0.14;
      rig.capePivot.rotation.x = 0.12 + sway * 0.04;
    } else if (!isMounted && moving) {
      this.applyLocomotionPose(this.elapsed * 12.2, true);
    } else if (!isMounted) {
      this.applyIdlePose(this.elapsed * 2.4, this.player.classId);
    }

    // Expressive hit flinch overlay
    if (this.hitFlinchTimer > 0) {
      this.hitFlinchTimer = Math.max(0, this.hitFlinchTimer - dt);
      const f = Math.sin((this.hitFlinchTimer / 0.24) * Math.PI);
      rig.torsoPivot.rotation.x -= f * 0.32;
      rig.headPivot.rotation.x -= f * 0.22;
    }

    // Hide flat legacy RingGeometry swing arc; drive dynamic 14-sample dual-core ribbon trail instead
    (rig.swingArc.material as THREE.MeshBasicMaterial).opacity = 0;
    const fallbackHex = isStealthed
      ? 0x58d68d
      : this.player.classId === 'sarnic_buyulusu'
        ? 0xd84cff
        : this.lastComboPlayed === 3
          ? 0xff922b
          : 0xffe08a;
    this.driveWeaponTrails(dt, emitRightTrail, emitLeftTrail, fallbackHex);

    const beamMat = rig.beamMesh.material as THREE.MeshBasicMaterial;
    if (this.beamTimer > 0) {
      this.beamTimer = Math.max(0, this.beamTimer - dt);
      beamMat.opacity = (this.beamTimer / 0.34) * 0.85;
    } else {
      beamMat.opacity = 0;
    }

    this.emitWeaponGlowParticles(this.player.position.x, py, this.player.position.z, this.player.equippedWeapon.plusLevel, dt);

    // Aura ring for Boğaz Rüzgârı / Sarnıç Alevi / Sur Kalkanı / Bereket
    const auraMat = rig.auraMesh.material as THREE.MeshBasicMaterial;
    const hasFlame = this.player.activeEffects.some((e) => e.type === 'cistern_flame');
    const hasWind = this.player.bosphorusWindRemaining > 0;
    if (hasFlame || hasWind || this.player.activeEffects.some((e) => e.kind === 'buff')) {
      auraMat.color.setHex(hasFlame ? 0xd84cff : hasWind ? 0x4cc9ff : 0xffe066);
      auraMat.opacity = 0.5 + Math.sin(this.elapsed * 8) * 0.15;
    } else {
      auraMat.opacity = 0;
    }

    // Nazar Kalkanı rotating turquoise ring
    const nazarMat = rig.nazarRing.material as THREE.MeshBasicMaterial;
    if (this.player.activeEffects.some((e) => e.type === 'nazar_shield')) {
      nazarMat.opacity = 0.72;
      rig.nazarRing.rotation.y += dt * 3.2;
      rig.nazarRing.rotation.x = Math.sin(this.elapsed * 2.2) * 0.5;
    } else {
      nazarMat.opacity = 0;
    }

    const pillarMat = rig.levelPillar.material as THREE.MeshBasicMaterial;
    if (this.levelPillarTimer > 0) {
      this.levelPillarTimer = Math.max(0, this.levelPillarTimer - dt);
      pillarMat.opacity = (this.levelPillarTimer / 2.0) * 0.55;
      rig.levelPillar.rotation.y += dt * 3.5;
    } else {
      pillarMat.opacity = 0;
    }
  }

  private updateMobs(dt: number, playerStats: ReturnType<typeof getPlayerTotalStats>): void {
    const px = this.player.position.x;
    const pz = this.player.position.z;
    const playerSafe = this.isInSafeZone(px, pz);

    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const mob = this.mobs[i];
      const tpl = MOB_TEMPLATES[mob.type];
      const vis = this.mobVisuals.get(mob.id);

      mob.hitFlashTimer = Math.max(0, mob.hitFlashTimer - dt);
      mob.stunTimer = Math.max(0, mob.stunTimer - dt);

      // Tick DoTs (Poison & Burn)
      const tickRes = tickStatusEffects(mob.activeEffects, dt, mob.maxHp);
      mob.activeEffects = tickRes.effects;
      let diedToDot = false;
      for (const evt of tickRes.ticks) {
        mob.hp -= evt.damage;
        this.addFloatingText(evt.label, mob.x, mob.isBoss ? 4.6 : 2.3, mob.z, evt.type === 'poison' ? '#58ff58' : '#ff7b29');
        if (mob.hp <= 0) {
          this.handleMobDeath(mob, i);
          diedToDot = true;
          break;
        }
      }
      if (diedToDot) continue;

      // Medusa Final Boss AI
      if (mob.type === 'inverted_medusa' && this.medusaBoss) {
        const bRes = updateMedusaBossAI(this.medusaBoss, mob, this.player.position, dt);
        if (bRes.startGazeWarning) {
          this.audio.playBossTelegraph();
          this.pushToast('Ters Medusa: TAŞ BAKIŞ! Kırmızı-yeşil koniden kaç!', 'danger');
        }
        if (bRes.telegraph.active) {
          this.telegraphGroup.visible = true;
          this.telegraphGroup.position.set(bRes.telegraph.x, 0, bRes.telegraph.z);
          this.telegraphGroup.rotation.y = bRes.telegraph.angle;
          this.telegraphFill.scale.setScalar(Math.max(0.05, bRes.telegraph.progress));
        } else {
          this.telegraphGroup.visible = false;
        }
        if (bRes.fireGazeImpact) {
          this.world.triggerCameraShake(0.45, 0.28);
          this.emitParticles(mob.x + Math.sin(this.medusaBoss.gazeLockedAngle) * 5, 1.5, mob.z + Math.cos(this.medusaBoss.gazeLockedAngle) * 5, 36, 0x39ff14, 7.5, 1.4);
          if (bRes.gazeHitPlayer && !playerStats.isStealthed) {
            const rawDmg = 130;
            const dmg = applyDamageReduction(rawDmg, playerStats.damageReductionPct);
            this.player.hp = Math.max(0, this.player.hp - dmg);
            this.hitFlinchTimer = 0.34;
            this.player.activeEffects = applyStatusEffect(this.player.activeEffects, {
              type: 'stun',
              name: 'Taşlaşma',
              icon: '🗿',
              kind: 'debuff',
              remaining: MEDUSA_GAZE_STUN_SEC,
              duration: MEDUSA_GAZE_STUN_SEC,
            });
            this.addFloatingText(`TAŞ BAKIŞ -${dmg}!`, px, 2.9, pz, '#39ff14', { isCrit: true });
            if (this.player.hp <= 0 && !this.player.isDead) {
              this.player.isDead = true;
              this.player.hereRespawnTimer = 10;
              this.pushToast('Yere düştün! "Burada Başla" veya "Şehirde Başla" seç.', 'danger');
            }
          }
        }
        if (bRes.triggerVortex) {
          this.medusaVortexTimer = 0.85;
          this.shockwaveTimer = 0.72;
          this.shockwaveRing.position.set(mob.x, 0.25, mob.z);
          this.shockwaveRing2.position.set(mob.x, 0.25, mob.z);
          (this.shockwaveRing.material as THREE.MeshBasicMaterial).color.setHex(0x39ff14);
          (this.shockwaveRing2.material as THREE.MeshBasicMaterial).color.setHex(0xd84cff);
          this.vortexVfx.trigger(mob.x, this.world.getGroundHeight(mob.x, mob.z), mob.z, 0x39ff14, 2.2, 0.85);
          this.spawnMobPack('petrified_guard', mob.x, mob.z, 4, true, true);
          this.pushToast(`Sarnıç Girdabı! Medusa 4 Taşlaşmış Muhafız çağırdı!`, 'warning');
        }
      }

      if (Math.abs(mob.knockbackVx) > 0.05 || Math.abs(mob.knockbackVz) > 0.05) {
        const next = this.world.clampWorldPosition(mob.x + mob.knockbackVx * dt, mob.z + mob.knockbackVz * dt, mob.radius);
        mob.x = next.x;
        mob.z = next.z;
        mob.knockbackVx *= Math.exp(-dt * 9);
        mob.knockbackVz *= Math.exp(-dt * 9);
      }

      const dx = px - mob.x;
      const dz = pz - mob.z;
      const dist = Math.hypot(dx, dz);
      const speedMult = getMobSpeedMultiplier(mob.activeEffects);

      if (speedMult > 0 && !(mob.type === 'inverted_medusa' && this.medusaBoss?.gazeCharging)) {
        if (playerSafe || playerStats.isStealthed) {
          mob.aggro = false;
        } else if (dist <= tpl.aggroRange) {
          mob.aggro = true;
        } else if (dist > 34 && !mob.isFromMetinWave && this.zone === 'surici') {
          mob.aggro = false;
        }

        if (mob.aggro && !playerSafe && !playerStats.isStealthed) {
          mob.rotationY = Math.atan2(dx, dz);
          if (dist > tpl.attackRange) {
            const nx = mob.x + (dx / (dist || 1)) * mob.speed * speedMult * dt;
            const nz = mob.z + (dz / (dist || 1)) * mob.speed * speedMult * dt;
            if (this.zone === 'yerebatan' || !this.isInSafeZone(nx, nz)) {
              const clamped = this.world.clampWorldPosition(nx, nz, mob.radius);
              mob.x = clamped.x;
              mob.z = clamped.z;
            }
          } else {
            mob.attackTimer -= dt;
            if (mob.attackTimer <= 0) {
              mob.attackTimer = mob.attackCooldown;
              if (tpl.ranged) {
                const ndx = dx / (dist || 1);
                const ndz = dz / (dist || 1);
                const baseDmg = Math.max(1, Math.round(mob.atk - playerStats.def * 0.48));
                const projId = `earr_${this.idCounter++}`;
                const py = this.world.getGroundHeight(mob.x, mob.z) + 1.3;
                this.projectiles.push({
                  id: projId,
                  x: mob.x + ndx * 0.7,
                  y: py,
                  z: mob.z + ndz * 0.7,
                  vx: ndx,
                  vz: ndz,
                  speed: 19,
                  damageMult: 1,
                  isAoe: false,
                  aoeRadius: 0,
                  age: 0,
                  maxAge: 1.4,
                  color: tpl.accentColor,
                  fromEnemy: true,
                  damage: baseDmg,
                });
                const mesh = new THREE.Mesh(
                  new THREE.ConeGeometry(0.14, 0.75, 5),
                  new THREE.MeshBasicMaterial({ color: tpl.accentColor }),
                );
                mesh.rotation.x = Math.PI / 2;
                mesh.rotation.z = -Math.atan2(ndx, ndz);
                mesh.position.set(mob.x + ndx * 0.7, py, mob.z + ndz * 0.7);
                this.world.scene.add(mesh);
                this.projectileVisuals.set(projId, { mesh });
              } else {
                const baseDmg = Math.max(1, Math.round(mob.atk - playerStats.def * 0.52));
                const mobDmg = applyDamageReduction(baseDmg, playerStats.damageReductionPct);
                this.player.hp = Math.max(0, this.player.hp - mobDmg);
                this.hitFlinchTimer = 0.24;
                this.addFloatingText(`-${mobDmg}`, px, 2.5, pz, '#ff5555');
                this.world.triggerCameraShake(0.1, 0.06);

                // Sur Kalkanı %15 damage reflect
                if (playerStats.reflectPct > 0) {
                  const ref = computeReflectDamage(baseDmg, playerStats.reflectPct);
                  mob.hp -= ref;
                  this.addFloatingText(`Yansıma ${ref}`, mob.x, 2.1, mob.z, '#d38bff');
                  if (mob.hp <= 0) {
                    this.handleMobDeath(mob, i);
                    continue;
                  }
                }

                if (this.player.hp <= 0 && !this.player.isDead) {
                  this.player.isDead = true;
                  this.player.hereRespawnTimer = 10;
                  this.pushToast('Yere düştün! "Burada Başla" veya "Şehirde Başla" seç.', 'danger');
                }
              }
            }
          }
        } else if (this.zone === 'surici') {
          mob.patrolTimer -= dt;
          if (mob.patrolTimer <= 0) {
            mob.patrolTimer = 2 + Math.random() * 3;
            mob.patrolAngle = Math.random() * Math.PI * 2;
          }
          const nx = mob.x + Math.cos(mob.patrolAngle) * 1.15 * speedMult * dt;
          const nz = mob.z + Math.sin(mob.patrolAngle) * 1.15 * speedMult * dt;
          if (Math.hypot(nx - mob.homeX, nz - mob.homeZ) > 9) {
            mob.patrolAngle = Math.atan2(mob.homeZ - mob.z, mob.homeX - mob.x);
          } else if (!(Math.abs(nx) <= SAFE_ZONE_HALF + 2 && Math.abs(nz) <= SAFE_ZONE_HALF + 2)) {
            mob.x = Math.max(-WORLD_HALF + 10, Math.min(WORLD_HALF - 10, nx));
            mob.z = Math.max(-WORLD_HALF + 10, Math.min(SHORELINE_Z - 6, nz));
            mob.rotationY = Math.atan2(Math.cos(mob.patrolAngle), Math.sin(mob.patrolAngle));
          }
        }
      }

      if (vis) {
        const my = this.world.getGroundHeight(mob.x, mob.z);
        vis.group.position.set(mob.x, my, mob.z);
        vis.group.rotation.y = mob.rotationY;
        const hpRatio = Math.max(0.01, mob.hp / mob.maxHp);
        vis.hpFill.scale.x = hpRatio;
        const hpBar = vis.group.getObjectByName('hpBar');
        if (hpBar) hpBar.lookAt(this.world.camera.position);
        (vis.stunRing.material as THREE.MeshBasicMaterial).opacity = mob.stunTimer > 0 ? 0.95 : 0;
        vis.stunRing.rotation.z += dt * 4;
        if (mob.hitFlashTimer > 0) {
          vis.bodyMat.emissive.setHex(0xffffff);
          vis.bodyMat.emissiveIntensity = 0.72;
        } else {
          vis.bodyMat.emissive.setHex(mob.type === 'ghost_guard' ? 0x164a58 : mob.type === 'drowned_soldier' ? 0x0d4f4f : 0x000000);
          vis.bodyMat.emissiveIntensity = mob.type === 'ghost_guard' || mob.type === 'drowned_soldier' ? 0.55 : 0;
        }

        // Trigger brief attack lunge visual right after attackTimer resets
        if (mob.attackTimer > mob.attackCooldown - 0.12 && (vis.attackAnimTimer ?? 0) <= 0) {
          vis.attackAnimTimer = 0.28;
        }
        if ((vis.attackAnimTimer ?? 0) > 0) {
          vis.attackAnimTimer = Math.max(0, (vis.attackAnimTimer ?? 0) - dt);
        }
        const atkT = (vis.attackAnimTimer ?? 0) > 0 ? Math.sin(((vis.attackAnimTimer ?? 0) / 0.28) * Math.PI) : 0;
        const flinch = mob.hitFlashTimer > 0 ? Math.sin((mob.hitFlashTimer / 0.14) * Math.PI) : 0;

        if (mob.type === 'inverted_medusa') {
          if (this.medusaVortexTimer > 0) this.medusaVortexTimer = Math.max(0, this.medusaVortexTimer - dt);
          const pose = computeMedusaPose(this.medusaBoss, this.elapsed, this.medusaVortexTimer);
          if (vis.coil) {
            vis.coil.rotation.z += dt * pose.coilSpinSpeed;
          }
          if (vis.torso) {
            vis.torso.position.y = 0.65 + pose.torsoBobY;
            vis.torso.rotation.x = pose.torsoTiltX - flinch * 0.12;
            vis.torso.rotation.z = pose.torsoTiltZ;
          }
          if (vis.head) {
            vis.head.rotation.x = pose.headTiltX;
            vis.head.rotation.z = pose.headTiltZ;
            vis.head.scale.setScalar(pose.headScale);
          }
          if (vis.crownSpikes) {
            vis.crownSpikes.forEach((s, idx) => {
              const ba = (s.userData.baseAngle as number) ?? (idx / 8) * Math.PI * 2;
              const pulse = Math.sin(this.elapsed * 4.5 + idx * 0.8) * 0.12;
              const spread = 0.65 + pose.crownSpread + pulse;
              s.rotation.z = Math.cos(ba) * spread;
              s.rotation.x = -Math.sin(ba) * spread;
            });
          }
          if (vis.eyeMats) {
            for (const em of vis.eyeMats) {
              em.color.setHex(pose.phase === 'gaze_charge' ? 0xff453a : 0x39ff14).multiplyScalar(pose.eyeIntensity * 0.65);
            }
          }
        } else if (mob.type === 'wolf') {
          if (vis.torso) {
            const hop = mob.stunTimer <= 0 && mob.aggro ? Math.abs(Math.sin(this.elapsed * 11 + mob.animPhase)) * 0.12 : Math.sin(this.elapsed * 3.2 + mob.animPhase) * 0.03;
            vis.torso.position.y = 0.62 + hop;
            vis.torso.rotation.x = atkT * 0.35 - flinch * 0.25;
          }
          if (vis.head) {
            vis.head.rotation.x = -atkT * 0.25 + Math.sin(this.elapsed * 2.5 + mob.animPhase) * 0.06;
          }
          if (vis.tail) {
            vis.tail.rotation.y = Math.sin(this.elapsed * (mob.aggro ? 14 : 6) + mob.animPhase) * 0.4;
          }
        } else {
          if (vis.torso) {
            const breath = Math.sin(this.elapsed * 2.8 + mob.animPhase) * 0.035;
            vis.torso.rotation.x = atkT * 0.34 - flinch * 0.28 + breath;
            vis.torso.rotation.z = flinch * 0.16;
          }
          if (vis.weapon) {
            vis.weapon.rotation.x = (mob.type === 'ghost_guard' || mob.type === 'drowned_soldier' ? 0.25 : 0) - atkT * 0.95;
          }
          if (vis.leftLeg && vis.rightLeg) {
            const speed = mob.aggro ? 10 : 5.5;
            const swing = mob.stunTimer <= 0 ? Math.sin(this.elapsed * speed + mob.animPhase) * (mob.aggro ? 0.5 : 0.28) : 0;
            vis.leftLeg.rotation.x = swing;
            vis.rightLeg.rotation.x = -swing;
          }
        }
      }
    }
  }

  private updateMetins(dt: number): void {
    for (let i = this.metins.length - 1; i >= 0; i--) {
      const metin = this.metins[i];
      metin.hitFlashTimer = Math.max(0, metin.hitFlashTimer - dt);
      const hpPct = Math.max(0, metin.hp / Math.max(1, metin.maxHp));
      const urgency = 1 + (1 - hpPct) * 1.4;
      metin.rotation += dt * 0.55 * urgency;

      // Tick Poison DoT on Metins
      if (metin.activeEffects && metin.activeEffects.length > 0) {
        const res = tickStatusEffects(metin.activeEffects, dt, metin.maxHp);
        metin.activeEffects = res.effects;
        let dead = false;
        for (const evt of res.ticks) {
          metin.hp -= evt.damage;
          this.addFloatingText(evt.label, metin.x, this.world.getGroundHeight(metin.x, metin.z) + 4.2, metin.z, '#58ff58');
          if (metin.hp <= 0) {
            this.handleMetinDestroyed(metin);
            dead = true;
            break;
          }
        }
        if (dead) continue;
      }

      const vis = this.metinVisuals.get(metin.id);
      if (vis) {
        const tremor = metin.hitFlashTimer > 0 ? (Math.random() - 0.5) * 0.14 : 0;
        vis.crystal.rotation.y = metin.rotation;
        vis.crystal.position.set(
          tremor,
          2.4 + Math.sin(this.elapsed * (2.1 * urgency) + metin.x) * 0.18,
          tremor,
        );
        vis.swirlRing.rotation.z += dt * 2.2 * urgency;
        vis.swirlRing2.rotation.z -= dt * 1.8 * urgency;
        vis.swirlRing2.rotation.y = Math.sin(this.elapsed * 0.9 + metin.z) * 0.35;

        // Orbiting glowing crystal shard fragments
        vis.shards.forEach((sh, si) => {
          const a = metin.rotation * 1.35 + (si / vis.shards.length) * Math.PI * 2;
          const rad = 2.85 + Math.sin(this.elapsed * 2.6 + si) * 0.25 + (1 - hpPct) * 0.45;
          sh.position.set(
            Math.cos(a) * rad,
            2.15 + Math.sin(this.elapsed * 3.1 + si * 1.5) * 0.55 + (si % 2) * 0.65,
            Math.sin(a) * rad,
          );
          sh.rotation.y = -a;
          sh.rotation.x = Math.sin(this.elapsed * 2 + si) * 0.35;
        });

        const pulse = Math.sin(this.elapsed * (5.0 * urgency)) * 0.5 + 0.5;
        vis.glowLight.intensity = 2.6 + (1 - hpPct) * 1.6 + pulse * 0.95;
        if (vis.trueHintRing) {
          (vis.trueHintRing.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(this.elapsed * 4.5) * 0.3;
        }
        if (metin.hitFlashTimer > 0) {
          vis.crystalMat.emissive.setHex(0xffffff);
          vis.crystalMat.emissiveIntensity = 2.1;
        } else {
          const baseEm =
            metin.variant === 'mirage_true'
              ? 0x1aa8b8
              : metin.variant === 'jealousy'
                ? 0x3b82f6
                : metin.variant === 'shadow'
                  ? 0x7c3aed
                  : metin.variant === 'ancient_aqueduct'
                    ? 0xf59e0b
                    : 0x9c164c;
          vis.crystalMat.emissive.setHex(baseEm);
          vis.crystalMat.emissiveIntensity = 1.35 + (1 - hpPct) * 0.9 + pulse * 0.45;
        }
      }
      if (Math.random() < 0.32 * urgency) {
        const a = Math.random() * Math.PI * 2;
        const r = 1.6 + Math.random() * 1.6;
        const mgy = this.world.getGroundHeight(metin.x, metin.z);
        this.emitParticles(metin.x + Math.cos(a) * r, mgy + 0.45 + Math.random() * 2.5, metin.z + Math.sin(a) * r, 1, metin.variant === 'mirage_true' ? 0x26ffe6 : Math.random() > 0.5 ? 0xff2b6d : 0xb84cff, 1.4, 0.9, 2.2, 0.8);
      }
    }
  }

  private updateParticles(dt: number): void {
    let anyChanged = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyChanged = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        this.dummy.position.set(0, -100, 0);
        this.dummy.scale.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const s = p.scale * (1 - p.life / p.maxLife);
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.scale.set(s, s, s);
      this.dummy.rotation.set(p.life * 6, p.life * 4, 0);
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.dummy.matrix);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (anyChanged) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private buildSnapshot(): HudSnapshot {
    const stats = getPlayerTotalStats(this.player);
    const floatingTexts = this.floatingTexts.map((ft) => {
      const proj = this.world.projectToScreen(ft.x, ft.y, ft.z);
      return { ...ft, screenX: proj.x, screenY: proj.y, visible: proj.visible };
    });

    const lootLabels: ProjectedLootLabel[] = [];
    for (const drop of this.lootDrops) {
      const dist = Math.hypot(drop.x - this.player.position.x, drop.z - this.player.position.z);
      if (dist > 34) continue;
      const proj = this.world.projectToScreen(drop.x, this.world.getGroundHeight(drop.x, drop.z) + 1.15, drop.z);
      if (proj.visible) {
        lootLabels.push({
          id: drop.id,
          label: drop.label,
          screenX: proj.x,
          screenY: proj.y,
          visible: true,
          color: drop.color,
          isNearby: dist <= LOOT_PICKUP_RANGE + 0.8,
          kind: drop.kind,
        });
      }
    }

    // Classic MMO overhead nameplates (dark translucent backing, Lv, name, crisp HP bar)
    const nameplates: ProjectedNameplate[] = [];
    const npcsToShow =
      this.zone === 'yerebatan'
        ? this.dungeon.floor === 6 && this.dungeon.cisternSmithSpawned
          ? [CISTERN_SMITH_NPC]
          : []
        : this.world.getActiveNpcs();
    for (const npc of npcsToShow) {
      const dist = Math.hypot(npc.x - this.player.position.x, npc.z - this.player.position.z);
      if (dist > 28) continue;
      const ny = this.world.getGroundHeight(npc.x, npc.z) + 3.45;
      const proj = this.world.projectToScreen(npc.x, ny, npc.z);
      if (proj.visible) {
        nameplates.push({
          id: `np_npc_${npc.id}`,
          kind: 'npc',
          name: npc.name,
          subLabel: npc.title,
          screenX: proj.x,
          screenY: proj.y,
          visible: true,
        });
      }
    }
    for (const mob of this.mobs) {
      if (mob.type === 'inverted_medusa') continue; // Has top-center Boss HP bar
      const dist = Math.hypot(mob.x - this.player.position.x, mob.z - this.player.position.z);
      if (dist > 30) continue;
      const hOffset = mob.type === 'wolf' ? 1.65 : mob.isBoss ? 4.4 : 3.35;
      const proj = this.world.projectToScreen(mob.x, this.world.getGroundHeight(mob.x, mob.z) + hOffset, mob.z);
      if (proj.visible) {
        nameplates.push({
          id: `np_${mob.id}`,
          kind: mob.isBoss ? 'boss' : 'mob',
          name: mob.name,
          level: mob.level,
          hpPct: Math.max(0, Math.min(100, (mob.hp / mob.maxHp) * 100)),
          screenX: proj.x,
          screenY: proj.y,
          visible: true,
          isAggro: mob.aggro,
        });
      }
    }
    for (const mt of this.metins) {
      const dist = Math.hypot(mt.x - this.player.position.x, mt.z - this.player.position.z);
      if (dist > 42) continue;
      const proj = this.world.projectToScreen(mt.x, this.world.getGroundHeight(mt.x, mt.z) + 4.95, mt.z);
      if (proj.visible) {
        nameplates.push({
          id: `np_${mt.id}`,
          kind: 'metin',
          name: mt.name,
          level: mt.level,
          hpPct: Math.max(0, Math.min(100, (mt.hp / mt.maxHp) * 100)),
          screenX: proj.x,
          screenY: proj.y,
          visible: true,
        });
      }
    }

    const minimapEntities: MinimapEntity[] = [];
    if (this.zone === 'yerebatan') {
      if (this.dungeon.floor === 5) {
        FLOOR5_SEAL_POSITIONS.forEach(([x, z]) => minimapEntities.push({ x, z, kind: 'seal' }));
      }
      if (this.dungeon.floor === 6 && this.dungeon.cisternSmithSpawned) {
        minimapEntities.push({ x: CISTERN_SMITH_NPC.x, z: CISTERN_SMITH_NPC.z, kind: 'npc' });
      }
      if (this.dungeon.floor === 8) {
        minimapEntities.push({ x: FLOOR8_GORGON_POS[0], z: FLOOR8_GORGON_POS[1], kind: 'gorgon' });
      }
    } else {
      for (const npc of this.world.getActiveNpcs()) {
        minimapEntities.push({ x: npc.x, z: npc.z, kind: 'npc', label: npc.name });
      }
    }
    for (const mob of this.mobs) {
      minimapEntities.push({ x: mob.x, z: mob.z, kind: mob.isBoss ? 'boss' : 'mob', aggro: mob.aggro });
    }
    for (const metin of this.metins) {
      minimapEntities.push({ x: metin.x, z: metin.z, kind: 'metin', label: metin.name });
    }

    let target: TargetInfo | null = null;
    let targetEffects: ActiveStatusEffect[] = [];
    if (this.lastTargetId && (this.lastTargetKind === 'mob' || this.lastTargetKind === 'boss')) {
      const m = this.mobs.find((x) => x.id === this.lastTargetId);
      if (m) {
        targetEffects = [...m.activeEffects];
        target = { id: m.id, kind: m.isBoss ? 'boss' : 'mob', name: m.name, level: m.level, hp: m.hp, maxHp: m.maxHp, stunned: m.stunTimer > 0, effects: targetEffects };
      }
    } else if (this.lastTargetId && this.lastTargetKind === 'metin') {
      const mt = this.metins.find((x) => x.id === this.lastTargetId);
      if (mt) {
        targetEffects = [...(mt.activeEffects ?? [])];
        target = { id: mt.id, kind: 'metin', name: mt.name, level: mt.level, hp: mt.hp, maxHp: mt.maxHp, effects: targetEffects };
      }
    }

    const medusaMob = this.mobs.find((m) => m.type === 'inverted_medusa');
    const bossTarget: TargetInfo | null = medusaMob
      ? { id: medusaMob.id, kind: 'boss', name: medusaMob.name, level: medusaMob.level, hp: medusaMob.hp, maxHp: medusaMob.maxHp, effects: [...medusaMob.activeEffects] }
      : null;

    return {
      player: {
        ...this.player,
        position: { ...this.player.position },
        inventory: [...this.player.inventory],
        activeEffects: [...this.player.activeEffects],
        skillLevels: { ...(this.player.skillLevels ?? {}) },
        horse: this.player.horse ? { ...this.player.horse } : undefined,
        equippedWeapon: {
          ...this.player.equippedWeapon,
          bonuses: { ...this.player.equippedWeapon.bonuses },
          sockets: this.player.equippedWeapon.sockets ? this.player.equippedWeapon.sockets.map((s) => ({ ...s })) : undefined,
        },
        equippedArmor: {
          ...this.player.equippedArmor,
          sockets: this.player.equippedArmor.sockets ? this.player.equippedArmor.sockets.map((s) => ({ ...s })) : undefined,
        },
      },
      classId: this.player.classId,
      activeSkills: getClassSkills(this.player.classId),
      stats,
      skillCooldowns: { ...this.skillCooldowns },
      consumableCounts: {
        tea: this.getConsumableCount('tea'),
        coffee: this.getConsumableCount('coffee'),
        simit: this.getConsumableCount('simit'),
        blessing_scroll: this.getConsumableCount('blessing_scroll'),
        efsun: this.getConsumableCount('efsun'),
        soul_stone: this.getConsumableCount('soul_stone'),
        hermit_advice: this.getConsumableCount('hermit_advice'),
        stone_art_book: this.getConsumableCount('stone_art_book'),
        archaeologist_elixir: this.getConsumableCount('archaeologist_elixir'),
        fishing_rod: this.getConsumableCount('fishing_rod'),
        fish_bait: this.getConsumableCount('fish_bait'),
        grilled_istavrit: this.getConsumableCount('grilled_istavrit'),
        grilled_lufer: this.getConsumableCount('grilled_lufer'),
        oyster: this.getConsumableCount('oyster'),
        white_pearl: this.getConsumableCount('white_pearl'),
        blue_pearl: this.getConsumableCount('blue_pearl'),
        red_pearl: this.getConsumableCount('red_pearl'),
        guard_seal: this.getConsumableCount('guard_seal'),
        byzantine_tablet: this.getConsumableCount('byzantine_tablet'),
        cistern_relic: this.getConsumableCount('cistern_relic'),
        bosphorus_crystal: this.getConsumableCount('bosphorus_crystal'),
        market_bundle: this.getConsumableCount('market_bundle'),
        exp_ring: this.getConsumableCount('exp_ring'),
        hisar_boss_chest: this.getConsumableCount('hisar_boss_chest'),
      },
      playerEffects: [...this.player.activeEffects],
      targetEffects,
      nearbyNpc: this.getNearbyNpc(),
      nearbyDungeonPrompt: this.getNearbyDungeonPrompt(),
      target,
      bossTarget,
      floatingTexts,
      lootLabels,
      nameplates,
      minimapEntities,
      activeMobCount: this.mobs.length,
      activeMetinCount: this.metins.length,
      comboStep: this.comboStep,
      inSafeZone: this.isInSafeZone(),
      zone: this.zone,
      zoneTitle: ZONE_METADATA[this.zone].name,
      zoneHalfSize: ZONE_METADATA[this.zone].halfSize,
      loadingOverlay: this.loadingOverlay,
      dungeon: this.zone === 'yerebatan' ? this.dungeon.toSnapshot() : null,
      cisternSmithAvailable: this.dungeon.floor === 6 && this.dungeon.cisternSmithSpawned && !this.dungeon.cisternSmithUsed,
      graphicsQuality: this.world.getGraphicsQuality(),
      alignmentInfo: getAlignmentInfo(this.player.alignment ?? 0),
      fishing: {
        active: this.fishingCtrl.active,
        phase: this.fishingCtrl.phase,
        nearWater: this.zone === 'surici' && this.player.position.z >= 72,
        lastCatch: this.fishingCtrl.lastCatch,
      },
      chatLog: [...this.chatLog],
      hasSavedGame: hasSavedGame(),
      horseCooldowns: { charge: this.horseChargeCd, stomp: this.horseStompCd },
      playerStall: {
        ...this.playerStall,
        listings: this.playerStall.listings.map((l) => ({ ...l })),
      },
      aiStalls: this.aiStalls,
      quests: this.player.quests?.entries ?? [],
      fps: this.currentFps,
      timeOfDay: this.world.getTimeOfDay(),
      muted: this.audio.isMuted(),
      kills: this.kills,
      metinsDestroyed: this.metinsDestroyed,
      toasts: [...this.toasts],
    };
  }

  public setGraphicsQuality(quality: GraphicsQuality): void {
    this.world.setGraphicsQuality(quality);
    const label = quality === 'low' ? 'Düşük' : quality === 'medium' ? 'Orta' : 'Yüksek';
    this.pushToast(`Grafik Kalitesi: ${label}`, 'info');
    this.emitSnapshot();
  }

  public cycleGraphicsQuality(): GraphicsQuality {
    const cur = this.world.getGraphicsQuality();
    const next: GraphicsQuality = cur === 'high' ? 'medium' : cur === 'medium' ? 'low' : 'high';
    this.setGraphicsQuality(next);
    return next;
  }

  private emitSnapshot(): void {
    this.onSnapshot(this.buildSnapshot());
  }

  public dispose(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.clearAiShoppers();
    this.clearAllDynamicEntities();
    this.ribbonTrail.dispose();
    this.leftRibbonTrail.dispose();
    this.hitFlashPool.dispose();
    this.ripplePool.dispose();
    this.lightningVfx.dispose();
    this.vortexVfx.dispose();
    this.metinTex.dispose();
    this.crackedGroundTex.dispose();
    this.world.dispose();
    delete window.__METIN2_GAME__;
  }
}
