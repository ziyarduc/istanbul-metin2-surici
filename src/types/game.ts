export interface Vec2 {
  x: number;
  z: number;
}

export type ClassId = 'kabadayi' | 'golge_kurye' | 'sarnic_buyulusu' | 'muneccim';

export type WeaponStyle = 'yatagan' | 'daggers' | 'aura_sword' | 'bell_staff';

export type ZoneId =
  | 'surici'
  | 'bakirkoy_yedikule'
  | 'rumeli_vadisi'
  | 'belgrad_ormani'
  | 'yerebatan';

export interface WeaponBonus {
  /** Ortalama Zarar: 0.05..0.35 (%5-%35) */
  avgDamage: number;
  /** Kritik Vuruş Şansı: 0.03..0.10 (%3-%10) */
  critChance: number;
  /** Ekstra Max HP: +300..+1500 */
  maxHp: number;
  /** Saldırı Hızı: 0.04..0.12 (%4-%12) */
  attackSpeed: number;
  /** Beceri Hasarı (Efsun_Bec): 0.04..0.22 (%4-%22) */
  skillDamage?: number;
}

export type WeaponGlowTier = 'none' | 'silver' | 'blue' | 'gold-crimson';

export type StoneType = 'deathblow' | 'penetration' | 'monster' | 'defense' | 'haste' | 'vitality';

export interface ItemSocket {
  status: 'empty' | 'broken' | 'stone';
  stoneType?: StoneType;
  tier?: number; // 0..4
  value?: number;
}

export interface HorseState {
  unlocked: boolean;
  level: number;
  stamina: number;
  mounted: boolean;
}

export interface WeaponItem {
  id: string;
  kind: 'weapon';
  templateId:
    | 'moonlight_yatagan'
    | 'rusty_knife'
    | 'bazaar_scimitar'
    | 'shadow_daggers'
    | 'cistern_blade'
    | 'copper_bell'
    | 'medusa_yatagan'
    | 'medusa_daggers'
    | 'medusa_blade'
    | 'medusa_bell'
    | 'bosphorus_moon'
    | 'red_iron_yatagan'
    | 'black_leaf_daggers'
    | 'ancient_copper_bell';
  name: string;
  baseAtk: number;
  baseMag?: number;
  plusLevel: number;
  bonuses: WeaponBonus;
  sockets?: ItemSocket[];
  icon: string;
  classId?: ClassId;
  weaponStyle?: WeaponStyle;
  // Phase 5 Lv.30 Special Weapon fields
  isSpecialLv30?: boolean;
  /** Percentage points: -30..60 */
  innateAvgDmg?: number;
  /** Percentage points: -25..30 */
  innateSkillDmg?: number;
  /** e.g., -0.08 for Kırmızı Demir Yatağan */
  baseAttackSpeedOffset?: number;
}

export interface ArmorItem {
  id: string;
  kind: 'armor';
  templateId: 'kabadayi_coat' | 'steel_vest' | 'janissary_plate';
  name: string;
  baseDef: number;
  bonusHp: number;
  sockets?: ItemSocket[];
  icon: string;
}

export type ConsumableType =
  | 'tea'
  | 'coffee'
  | 'simit'
  | 'blessing_scroll'
  | 'efsun'
  | 'soul_stone'
  | 'hermit_advice'
  | 'stone_art_book'
  | 'archaeologist_elixir'
  | 'fishing_rod'
  | 'fish_bait'
  | 'grilled_istavrit'
  | 'grilled_lufer'
  | 'oyster'
  | 'white_pearl'
  | 'blue_pearl'
  | 'red_pearl'
  | 'guard_seal'
  | 'byzantine_tablet'
  | 'cistern_relic'
  | 'bosphorus_crystal'
  | 'market_bundle'
  | 'exp_ring'
  | 'hisar_boss_chest';

export interface ConsumableItem {
  id: string;
  kind: 'consumable';
  consumableType: ConsumableType;
  name: string;
  description: string;
  count: number;
  icon: string;
}

export interface SpiritStoneItem {
  id: string;
  kind: 'stone';
  stoneType: StoneType;
  tier: number; // 0..4
  targetSlot: 'weapon' | 'armor';
  name: string;
  value: number;
  description: string;
  icon: string;
}

export interface SkillBookItem {
  id: string;
  kind: 'skill_book';
  skillId: SkillId;
  classId: ClassId;
  name: string;
  icon: string;
}

export type InventoryItem = WeaponItem | ArmorItem | ConsumableItem | SpiritStoneItem | SkillBookItem;

export type SkillId =
  // Kabadayı
  | 'bosphorus_wind'
  | 'bazaar_whirl'
  | 'triple_slash'
  | 'dash_stun'
  // Gölge Kurye (Ninja)
  | 'smoke_veil'
  | 'assassinate'
  | 'blade_spin'
  | 'poison_cloud'
  // Sarnıç Büyülüsü (Sura)
  | 'cistern_flame'
  | 'wall_shield'
  | 'finger_strike'
  | 'cistern_vortex'
  // Müneccim (Şaman)
  | 'nazar_shield'
  | 'blessing_buff'
  | 'bosphorus_roar'
  | 'lightning_incense'
  // Zırhlı At Becerileri
  | 'horse_charge'
  | 'horse_stomp';

export interface SkillDefinition {
  id: SkillId;
  classId?: ClassId;
  key: string;
  name: string;
  icon?: string;
  spCost: number;
  cooldown: number;
  description: string;
}

export interface SkillCooldownState {
  remaining: number;
  duration: number;
}

export type StatusEffectType =
  | 'bosphorus_wind'
  | 'smoke_veil'
  | 'cistern_flame'
  | 'wall_shield'
  | 'nazar_shield'
  | 'blessing_buff'
  | 'poison'
  | 'burn'
  | 'slow'
  | 'stun'
  | 'fish_speed'
  | 'fish_aspd';

export interface ActiveStatusEffect {
  type: StatusEffectType;
  name: string;
  icon: string;
  kind: 'buff' | 'debuff';
  remaining: number;
  duration: number;
  tickInterval?: number;
  tickTimer?: number;
  value?: number;
  isBossOrMetin?: boolean;
}

export interface ClassDefinition {
  id: ClassId;
  name: string;
  archetype: string;
  role: string;
  weaponLabel: string;
  weaponStyle: WeaponStyle;
  icon: string;
  accentColor: string;
  coatColor: number;
  sashColor: number;
  baseAtk: number;
  baseMag: number;
  baseDef: number;
  baseCritChance: number;
  baseAttackSpeed: number;
  maxHp: number;
  maxSp: number;
  attackRange: number;
  attackHalfAngle: number;
  isRanged: boolean;
  aoeOnThird: boolean;
  skills: SkillDefinition[];
}

export interface PlayerState {
  classId: ClassId;
  level: number;
  xp: number;
  xpToNext: number;
  hp: number;
  maxHp: number;
  sp: number;
  maxSp: number;
  baseAtk: number;
  baseMag: number;
  baseDef: number;
  baseCritChance: number;
  baseAttackSpeed: number;
  yang: number;
  equippedWeapon: WeaponItem;
  equippedArmor: ArmorItem;
  inventory: (InventoryItem | null)[];
  bosphorusWindRemaining: number;
  activeEffects: ActiveStatusEffect[];
  stealthCritReady: boolean;
  copperKeystones: number;
  hasMedusaKey: boolean;
  // Phase 4 progression fields (optional defaults handled safely on load)
  skillPoints?: number;
  skillLevels?: Partial<Record<SkillId, number>>;
  alignment?: number; // -20000..+20000
  horse?: HorseState;
  biologistStage?: number; // 0..4 (4 = all complete)
  biologistDelivered?: number;
  hermitAdviceActive?: boolean;
  archaeologistElixirActive?: boolean;
  moveSpeedBuffRemaining?: number;
  aspdFishBuffRemaining?: number;
  hereRespawnTimer?: number;
  // Phase 5 progression fields
  expRingRemaining?: number;
  activeTitle?: string;
  quests?: QuestSaveState;
  position: Vec2;
  rotationY: number;
  isDead: boolean;
  respawnTimer: number;
}

export interface ComputedPlayerStats {
  atk: number;
  mag: number;
  def: number;
  maxHp: number;
  maxSp: number;
  critChance: number;
  avgDmgBonus: number;
  skillDmgBonus: number;
  attackSpeed: number;
  moveSpeed?: number;
  pierceChance?: number;
  monsterDmgBonus?: number;
  itemDropBonus?: number;
  weaponDamage: number;
  weaponGlow: WeaponGlowTier;
  buffActive: boolean;
  lifestealPct: number;
  reflectPct: number;
  damageReductionPct: number;
  isStealthed: boolean;
  stealthCritReady: boolean;
  isStunned: boolean;
}

export type MobType =
  | 'wolf'
  | 'ghost_guard'
  | 'dark_janissary'
  | 'drowned_soldier'
  | 'cistern_officer'
  | 'dark_captain'
  | 'petrified_guard'
  | 'inverted_medusa'
  // Bakırköy-Yedikule (2. Köy)
  | 'black_wind_maniac'
  | 'black_wind_archer'
  | 'savage_infantry'
  | 'savage_kabadayi'
  // Rumeli Hisarı Vadisi
  | 'hisar_shadow_archer'
  | 'black_hisar_janissary'
  | 'hisar_chieftain'
  // Belgrad Ormanı (Kızıl Orman)
  | 'red_ghost_willow'
  | 'corrupted_dryad'
  | 'red_evil_tree';

export interface MobTemplate {
  type: MobType;
  name: string;
  level: number;
  maxHp: number;
  atk: number;
  def: number;
  speed: number;
  aggroRange: number;
  attackRange: number;
  attackCooldown: number;
  xpReward: number;
  yangMin: number;
  yangMax: number;
  radius: number;
  color: number;
  accentColor: number;
  isBoss?: boolean;
  ranged?: boolean;
}

export interface MobState {
  id: string;
  packId: string;
  type: MobType;
  name: string;
  level: number;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  speed: number;
  radius: number;
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  rotationY: number;
  aggro: boolean;
  aggroTargetMetinId?: string;
  attackCooldown: number;
  attackTimer: number;
  stunTimer: number;
  hitFlashTimer: number;
  knockbackVx: number;
  knockbackVz: number;
  patrolTimer: number;
  patrolAngle: number;
  animPhase: number;
  isFromMetinWave: boolean;
  isBoss?: boolean;
  activeEffects: ActiveStatusEffect[];
}

export interface MetinStoneState {
  id: string;
  name: string;
  level: number;
  hp: number;
  maxHp: number;
  def: number;
  x: number;
  z: number;
  radius: number;
  triggeredThresholds: number[];
  hitFlashTimer: number;
  xpReward: number;
  yangMin: number;
  yangMax: number;
  rotation: number;
  variant?:
    | 'normal'
    | 'threshold'
    | 'echo'
    | 'mirage_true'
    | 'mirage_fake'
    | 'depth'
    | 'jealousy'
    | 'shadow'
    | 'red_root'
    | 'ancient_aqueduct';
  activeEffects?: ActiveStatusEffect[];
}

export interface ProjectileState {
  id: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  speed: number;
  damageMult: number;
  isAoe: boolean;
  aoeRadius: number;
  age: number;
  maxAge: number;
  color: number;
  fromEnemy?: boolean;
  damage?: number;
}

export type LootDropKind = 'yang' | 'item' | 'chest' | 'keystone' | 'medusa_key' | 'medusa_chest';

export interface LootDrop {
  id: string;
  kind: LootDropKind;
  label: string;
  x: number;
  z: number;
  yangAmount?: number;
  item?: InventoryItem;
  age: number;
  ttl: number;
  color: string;
}

export interface FloatingText {
  id: string;
  text: string;
  x: number;
  y: number;
  z: number;
  screenX: number;
  screenY: number;
  visible: boolean;
  color: string;
  isCrit: boolean;
  isHeal?: boolean;
  isSystem?: boolean;
  age: number;
  duration: number;
}

export interface ProjectedLootLabel {
  id: string;
  label: string;
  screenX: number;
  screenY: number;
  visible: boolean;
  color: string;
  isNearby: boolean;
  kind?: LootDropKind;
}

export type NpcType =
  | 'blacksmith'
  | 'shopkeeper'
  | 'cistern_keeper'
  | 'cistern_blacksmith'
  | 'stable_boy'
  | 'archaeologist'
  | 'fisherman'
  | 'ferry_captain'
  | 'ai_stall_1'
  | 'ai_stall_2'
  | 'ai_stall_3'
  | 'ai_stall_4'
  | 'ai_stall_5';

export interface NpcInfo {
  id: NpcType;
  name: string;
  title: string;
  x: number;
  z: number;
  interactRadius: number;
  zone?: ZoneId;
}

export type ActiveModal =
  | 'none'
  | 'inventory'
  | 'blacksmith'
  | 'cistern_blacksmith'
  | 'shop'
  | 'class_select'
  | 'dungeon_gate'
  | 'skills'
  | 'stable'
  | 'archaeologist'
  | 'fisherman'
  | 'ferry'
  | 'player_stall'
  | 'ai_stall';

export type TimeOfDay = 'sunset' | 'night';

export interface ChatLogEntry {
  id: string;
  text: string;
  tone: 'system' | 'loot' | 'yang' | 'xp' | 'success' | 'warning' | 'danger' | 'fish' | 'biologist' | 'market' | 'quest';
  timestamp: string;
}

export interface MarketListing {
  id: string;
  item: InventoryItem;
  price: number;
  slotIndex: number;
  sold?: boolean;
  buyerName?: string;
}

export interface PlayerStallState {
  active: boolean;
  title: string;
  listings: MarketListing[];
  earnedYang: number;
  speedMultiplier: 1 | 5;
  lastBubble?: { text: string; speaker: string; expiresAt: number } | null;
}

export interface AiStallState {
  id: NpcType;
  title: string;
  x: number;
  z: number;
  listings: MarketListing[];
  lastRestockAt: number;
}

export type QuestKind = 'main' | 'hunt';
export type QuestStatus = 'available' | 'active' | 'ready' | 'completed';

export interface QuestObjective {
  id: string;
  label: string;
  kind: 'kill_mob' | 'kill_metin' | 'visit_zone' | 'own_lv30' | 'kill_medusa';
  targetType?: string;
  current: number;
  required: number;
}

export interface QuestReward {
  yang: number;
  xpPct?: number;
  items?: Array<{ type: ConsumableType; count: number }>;
  randomBk?: boolean;
  randomPearl?: boolean;
  title?: string;
}

export interface QuestHuntChoice {
  label: string;
  mobType: MobType;
  required: number;
}

export interface QuestEntry {
  id: string;
  kind: QuestKind;
  title: string;
  npcName: string;
  minLevel: number;
  storyText: string;
  status: QuestStatus;
  objectives: QuestObjective[];
  reward: QuestReward;
  huntChoices?: [QuestHuntChoice, QuestHuntChoice];
  chosenIndex?: number;
}

export interface QuestSaveState {
  entries: QuestEntry[];
  unlockedHuntBrackets: number[];
}

export interface ZoneLoadingState {
  active: boolean;
  title: string;
  subtitle: string;
  tip: string;
}

export type FishingPhase = 'idle' | 'waiting' | 'biting';

export interface FishingSnapshot {
  active: boolean;
  phase: FishingPhase;
  nearWater: boolean;
  lastCatch: string | null;
}

export interface AlignmentInfo {
  rank: string;
  color: string;
  itemDropBonus: number;
}

export interface MinimapEntity {
  x: number;
  z: number;
  kind: 'npc' | 'mob' | 'metin' | 'loot' | 'seal' | 'gorgon' | 'boss';
  aggro?: boolean;
  label?: string;
}

export interface TargetInfo {
  id: string;
  kind: 'mob' | 'metin' | 'boss';
  name: string;
  level: number;
  hp: number;
  maxHp: number;
  stunned?: boolean;
  effects?: ActiveStatusEffect[];
}

export interface ShopItemListing {
  consumableType: ConsumableType;
  name: string;
  description: string;
  price: number;
  icon: string;
  quantity: number;
  category?: 'general' | 'fisherman';
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'info' | 'success' | 'warning' | 'danger';
  createdAt: number;
}

export interface BossTelegraph {
  active: boolean;
  x: number;
  z: number;
  angle: number;
  range: number;
  halfAngleRad: number;
  progress: number;
}

export interface BossState {
  mobId: string;
  gazeCooldown: number;
  gazeCharging: boolean;
  gazeChargeTimer: number;
  gazeLockedAngle: number;
  triggeredVortexThresholds: number[];
}

export interface DungeonPropInfo {
  id: string;
  kind: 'seal' | 'gorgon_pillar';
  name: string;
  x: number;
  z: number;
  opened: boolean;
}

export interface DungeonVictoryReward {
  weaponName: string;
  weaponPlus: number;
  blessingCount: number;
  efsunCount: number;
  yang: number;
}

export interface DungeonSnapshot {
  active: boolean;
  floor: number;
  maxFloors: number;
  floorName: string;
  objectiveText: string;
  hintText: string | null;
  timeRemaining: number | null;
  transitionTimer: number;
  transitionBanner: string | null;
  sealsOpened: number;
  totalSeals: number;
  copperKeystones: number;
  chestsOpened: number;
  hasTrueMap: boolean;
  medusaKills: number;
  hasMedusaKey: boolean;
  cisternSmithSpawned: boolean;
  cisternSmithUsed: boolean;
  failed: boolean;
  victory: boolean;
  victoryReward: DungeonVictoryReward | null;
}

export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface ProjectedNameplate {
  id: string;
  kind: 'mob' | 'metin' | 'npc' | 'boss';
  name: string;
  subLabel?: string;
  level?: number;
  hpPct?: number;
  screenX: number;
  screenY: number;
  visible: boolean;
  isAggro?: boolean;
}

export interface HudSnapshot {
  player: PlayerState;
  classId: ClassId;
  activeSkills: SkillDefinition[];
  stats: ComputedPlayerStats;
  skillCooldowns: Record<SkillId, SkillCooldownState>;
  consumableCounts: Record<ConsumableType, number>;
  playerEffects: ActiveStatusEffect[];
  targetEffects: ActiveStatusEffect[];
  nearbyNpc: NpcInfo | null;
  nearbyDungeonPrompt: { label: string; action: 'seal' | 'gorgon' | 'chest' | 'medusa_chest'; id: string } | null;
  target: TargetInfo | null;
  bossTarget: TargetInfo | null;
  floatingTexts: FloatingText[];
  lootLabels: ProjectedLootLabel[];
  nameplates: ProjectedNameplate[];
  minimapEntities: MinimapEntity[];
  activeMobCount: number;
  activeMetinCount: number;
  comboStep: number;
  inSafeZone: boolean;
  zone: ZoneId;
  zoneTitle?: string;
  zoneHalfSize?: number;
  loadingOverlay?: ZoneLoadingState | null;
  dungeon: DungeonSnapshot | null;
  cisternSmithAvailable: boolean;
  graphicsQuality: GraphicsQuality;
  alignmentInfo?: AlignmentInfo;
  fishing?: FishingSnapshot;
  chatLog?: ChatLogEntry[];
  hasSavedGame?: boolean;
  horseCooldowns?: { charge: number; stomp: number };
  playerStall?: PlayerStallState;
  aiStalls?: AiStallState[];
  quests?: QuestEntry[];
  fps: number;
  timeOfDay: TimeOfDay;
  muted: boolean;
  kills: number;
  metinsDestroyed: number;
  toasts: ToastMessage[];
}

export const WORLD_SIZE = 220;
export const WORLD_HALF = WORLD_SIZE / 2;
export const SAFE_ZONE_HALF = 25;
export const SHORELINE_Z = 82;
export const MAX_ACTIVE_MOBS = 45;
export const INVENTORY_SLOTS = 24;
export const CISTERN_SIZE = 64;
export const CISTERN_HALF = CISTERN_SIZE / 2;
