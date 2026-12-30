export const WORLD_WIDTH = 1600;
export const WORLD_HALF_X = WORLD_WIDTH / 2;

export type GameMode = 'title' | 'playing' | 'paused' | 'victory' | 'gameover';
export type CameraMode = 'chase' | 'wide' | 'close';
export type TimePreset = 'auto' | 'dawn' | 'noon' | 'sunset' | 'night';

export interface RiderSkin {
  id: string;
  name: string;
  title: string;
  price: number;
  swatchPrimary: string;
  swatchAccent: string;
  robeColor: number;
  vestColor: number;
  capeColor: number;
  sashColor: number;
  turbanColor: number;
  agalColor: number;
  gloveColor: number;
  skinColor: number;
  beardColor: number;
  hasPauldrons: boolean;
  hasCrownBand: boolean;
  hasCrestPlume: boolean;
  pauldronMetal: 'steel' | 'brass';
  // Gameplay stats (strictly improve with price)
  staminaDrainMult: number; // lower is better
  staminaRegenMult: number; // higher is better
  jumpBonus: number;
  coinMult: number;
  stumbleMult: number; // lower is shorter stumble
  boostExtraSec: number;
  // Display bars 1-100
  statEndurance: number;
  statControl: number;
  statLuck: number;
}

export interface HorseSkin {
  id: string;
  name: string;
  breed: string;
  price: number;
  swatchPrimary: string;
  swatchAccent: string;
  coat: {
    top: string;
    mid: string;
    light: string;
    deep: string;
    point: number;
    mane: number;
    sockColor: number;
  };
  padColor: number;
  trimColor: number;
  rollColor: number;
  coatMetalness: number;
  coatRoughness: number;
  coatClearcoat: number;
  hardwareMetal: 'brass' | 'steel';
  hasChanfron: boolean;
  hasBreastplate: boolean;
  hasWingedPad: boolean;
  scale: number;
  // Gameplay stats (strictly improve with price)
  speedBonus: number;
  accelBonus: number;
  jumpBonus: number;
  maxStamina: number;
  // Display bars 1-100
  statSpeed: number;
  statAccel: number;
  statStamina: number;
  statJump: number;
}

export const RIDER_CATALOG: readonly RiderSkin[] = [
  {
    id: 'nomad',
    name: 'البدوي الجوال',
    title: 'لباس الصحراء التقليدي',
    price: 0,
    swatchPrimary: '#1b455d',
    swatchAccent: '#dca94f',
    robeColor: 0xf3e8ce,
    vestColor: 0x1b455d,
    capeColor: 0x164a66,
    sashColor: 0xdca94f,
    turbanColor: 0xf3e8ce,
    agalColor: 0x2a1a10,
    gloveColor: 0x3a2112,
    skinColor: 0xb67e56,
    beardColor: 0x1e140e,
    hasPauldrons: false,
    hasCrownBand: false,
    hasCrestPlume: false,
    pauldronMetal: 'steel',
    staminaDrainMult: 1.0,
    staminaRegenMult: 1.0,
    jumpBonus: 0,
    coinMult: 1.0,
    stumbleMult: 1.0,
    boostExtraSec: 0,
    statEndurance: 35,
    statControl: 32,
    statLuck: 28,
  },
  {
    id: 'scout',
    name: 'كشّاف الواحة',
    title: 'توفير طاقة وقفز أعلى',
    price: 250,
    swatchPrimary: '#1d5c45',
    swatchAccent: '#e2c06b',
    robeColor: 0xede6d1,
    vestColor: 0x1d5c45,
    capeColor: 0x164e3a,
    sashColor: 0xdca94f,
    turbanColor: 0xe6f0e4,
    agalColor: 0x3a2a16,
    gloveColor: 0x2d1f14,
    skinColor: 0xaf7750,
    beardColor: 0x241710,
    hasPauldrons: false,
    hasCrownBand: false,
    hasCrestPlume: true,
    pauldronMetal: 'brass',
    staminaDrainMult: 0.86,
    staminaRegenMult: 1.18,
    jumpBonus: 1.8,
    coinMult: 1.2,
    stumbleMult: 0.88,
    boostExtraSec: 0.3,
    statEndurance: 58,
    statControl: 54,
    statLuck: 50,
  },
  {
    id: 'knight',
    name: 'فارس الرمال',
    title: 'درع فولاذي وثبات عالٍ',
    price: 600,
    swatchPrimary: '#8c1d1c',
    swatchAccent: '#d9dfe6',
    robeColor: 0x2c2725,
    vestColor: 0x8c1d1c,
    capeColor: 0x731414,
    sashColor: 0xe0b252,
    turbanColor: 0xd8c8b0,
    agalColor: 0x8b6a2c,
    gloveColor: 0x45494e,
    skinColor: 0xa8704a,
    beardColor: 0x140e0a,
    hasPauldrons: true,
    hasCrownBand: false,
    hasCrestPlume: true,
    pauldronMetal: 'steel',
    staminaDrainMult: 0.74,
    staminaRegenMult: 1.36,
    jumpBonus: 3.5,
    coinMult: 1.45,
    stumbleMult: 0.7,
    boostExtraSec: 0.6,
    statEndurance: 80,
    statControl: 78,
    statLuck: 74,
  },
  {
    id: 'prince',
    name: 'أمير الصحراء الذهبي',
    title: 'رداء ملكي ومزايا قصوى',
    price: 1150,
    swatchPrimary: '#4d1f66',
    swatchAccent: '#f5c64f',
    robeColor: 0x1b1620,
    vestColor: 0x4d1f66,
    capeColor: 0x3b1550,
    sashColor: 0xf5c64f,
    turbanColor: 0xfbf3df,
    agalColor: 0xf0be48,
    gloveColor: 0xd4a23e,
    skinColor: 0xb8815a,
    beardColor: 0x17100c,
    hasPauldrons: true,
    hasCrownBand: true,
    hasCrestPlume: true,
    pauldronMetal: 'brass',
    staminaDrainMult: 0.6,
    staminaRegenMult: 1.58,
    jumpBonus: 5.2,
    coinMult: 1.75,
    stumbleMult: 0.5,
    boostExtraSec: 1.0,
    statEndurance: 100,
    statControl: 98,
    statLuck: 100,
  },
];

export const HORSE_CATALOG: readonly HorseSkin[] = [
  {
    id: 'bay',
    name: 'كحيلان الفجر',
    breed: 'عربي كستنائي أصيل',
    price: 0,
    swatchPrimary: '#874522',
    swatchAccent: '#8b201b',
    coat: {
      top: '#4c2612',
      mid: '#874522',
      light: '#a45a30',
      deep: '#522914',
      point: 0x22120b,
      mane: 0x150c07,
      sockColor: 0xf0e6d2,
    },
    padColor: 0x8b201b,
    trimColor: 0xdca94f,
    rollColor: 0xb5884e,
    coatMetalness: 0.05,
    coatRoughness: 0.42,
    coatClearcoat: 0.25,
    hardwareMetal: 'brass',
    hasChanfron: false,
    hasBreastplate: false,
    hasWingedPad: false,
    scale: 1.0,
    speedBonus: 0,
    accelBonus: 0,
    jumpBonus: 0,
    maxStamina: 100,
    statSpeed: 38,
    statAccel: 35,
    statStamina: 38,
    statJump: 34,
  },
  {
    id: 'midnight',
    name: 'ليل العاصفة',
    breed: 'أدهم فاحم سريع',
    price: 300,
    swatchPrimary: '#24201f',
    swatchAccent: '#1e6e78',
    coat: {
      top: '#121010',
      mid: '#262120',
      light: '#433c39',
      deep: '#0d0b0b',
      point: 0x090808,
      mane: 0x070606,
      sockColor: 0xe6edf2,
    },
    padColor: 0x164f5a,
    trimColor: 0xd9e2ec,
    rollColor: 0x455a64,
    coatMetalness: 0.08,
    coatRoughness: 0.34,
    coatClearcoat: 0.42,
    hardwareMetal: 'steel',
    hasChanfron: false,
    hasBreastplate: true,
    hasWingedPad: false,
    scale: 1.03,
    speedBonus: 6,
    accelBonus: 9,
    jumpBonus: 1.6,
    maxStamina: 120,
    statSpeed: 60,
    statAccel: 62,
    statStamina: 58,
    statJump: 54,
  },
  {
    id: 'pearl',
    name: 'ريحانة الشهباء',
    breed: 'أشهب ملكي رشيق',
    price: 700,
    swatchPrimary: '#d7d1c6',
    swatchAccent: '#234a8a',
    coat: {
      top: '#8c8379',
      mid: '#cfc8bd',
      light: '#f4f0e8',
      deep: '#8e867c',
      point: 0x524c46,
      mane: 0xede8df,
      sockColor: 0xffffff,
    },
    padColor: 0x1d3f7a,
    trimColor: 0xf2c95c,
    rollColor: 0x2c528c,
    coatMetalness: 0.06,
    coatRoughness: 0.32,
    coatClearcoat: 0.5,
    hardwareMetal: 'brass',
    hasChanfron: true,
    hasBreastplate: true,
    hasWingedPad: false,
    scale: 1.06,
    speedBonus: 12,
    accelBonus: 17,
    jumpBonus: 3.3,
    maxStamina: 142,
    statSpeed: 80,
    statAccel: 82,
    statStamina: 78,
    statJump: 76,
  },
  {
    id: 'gold_thunder',
    name: 'برق الذهب الأسطوري',
    breed: 'جواد مدرّع أسطوري',
    price: 1350,
    swatchPrimary: '#c98e2b',
    swatchAccent: '#8e1c1c',
    coat: {
      top: '#754910',
      mid: '#c48628',
      light: '#f2ca6b',
      deep: '#6e430c',
      point: 0x3b2208,
      mane: 0x9b3e12,
      sockColor: 0xfae1a0,
    },
    padColor: 0x7d161b,
    trimColor: 0xffd564,
    rollColor: 0x9e6f1e,
    coatMetalness: 0.28,
    coatRoughness: 0.28,
    coatClearcoat: 0.65,
    hardwareMetal: 'brass',
    hasChanfron: true,
    hasBreastplate: true,
    hasWingedPad: true,
    scale: 1.09,
    speedBonus: 19,
    accelBonus: 26,
    jumpBonus: 5.0,
    maxStamina: 170,
    statSpeed: 100,
    statAccel: 100,
    statStamina: 100,
    statJump: 98,
  },
];

export interface StageConfig {
  id: number; // 0, 1, 2
  number: number; // 1, 2, 3
  name: string;
  subtitle: string;
  length: number; // distance from start Z to finish Z
  hillAmp: number; // height of repeating hills/plateaus
  hillPeriod: number; // spacing between repeating hills
  stormBaseSpeed: number;
  stormMaxSpeed: number;
  stormStartGap: number;
  defaultDayT: number; // dawn / sunset / night
  fogColor: number;
  stormColor: number;
  rewardCoins: number;
  checkpointCount: number;
  hurdleCount: number;
  boostCount: number;
}

export const STAGES: readonly StageConfig[] = [
  {
    id: 0,
    number: 1,
    name: 'وادي الفجر',
    subtitle: 'هضاب ذهبية متتالية مع عاصفة تقترب',
    length: 1400,
    hillAmp: 15,
    hillPeriod: 240,
    stormBaseSpeed: 28,
    stormMaxSpeed: 40,
    stormStartGap: 180,
    defaultDayT: 0.06,
    fogColor: 0xdcb486,
    stormColor: 0xb8723c,
    rewardCoins: 160,
    checkpointCount: 4,
    hurdleCount: 6,
    boostCount: 7,
  },
  {
    id: 1,
    number: 2,
    name: 'هضاب الغروب',
    subtitle: 'تلال حمراء شاهقة وعاصفة أسرع',
    length: 1750,
    hillAmp: 22,
    hillPeriod: 220,
    stormBaseSpeed: 33,
    stormMaxSpeed: 47,
    stormStartGap: 165,
    defaultDayT: 0.455,
    fogColor: 0xc97b4c,
    stormColor: 0x9c4d28,
    rewardCoins: 280,
    checkpointCount: 5,
    hurdleCount: 9,
    boostCount: 9,
  },
  {
    id: 2,
    number: 3,
    name: 'ليلة الهبوب',
    subtitle: 'هضاب شاهقة تحت القمر وبرق داخل العاصفة',
    length: 2100,
    hillAmp: 28,
    hillPeriod: 210,
    stormBaseSpeed: 37,
    stormMaxSpeed: 52,
    stormStartGap: 155,
    defaultDayT: 0.72,
    fogColor: 0x182336,
    stormColor: 0x6b3a22,
    rewardCoins: 420,
    checkpointCount: 6,
    hurdleCount: 12,
    boostCount: 11,
  },
];

export interface OasisData {
  x: number;
  z: number;
  r: number;
}

export interface CanyonData {
  x: number;
  z: number;
  rx: number;
  rz: number;
  rot: number;
  height: number;
  seed: number;
}

export interface CheckpointData {
  x: number;
  z: number;
  rot: number;
  index: number;
}

export interface HurdleData {
  x: number;
  z: number;
  w: number;
  rot: number;
}

export interface BoostData {
  id: number;
  x: number;
  z: number;
  collected: boolean;
}

export interface MinimapEntity {
  x: number;
  z: number;
  kind: 'oasis' | 'checkpoint' | 'boost' | 'finish' | 'start';
}

export interface HudSnapshot {
  mode: GameMode;
  stageIndex: number;
  stageNumber: number;
  stageName: string;
  stageLength: number;
  stamina: number;
  maxStamina: number;
  speedKmh: number;
  gaitLabel: string;
  progressPct: number;
  distanceLeftM: number;
  stormGapM: number;
  stormDanger: number;
  timeLabel: string;
  timePreset: TimePreset;
  cameraMode: CameraMode;
  muted: boolean;
  inOasis: boolean;
  boosting: boolean;
  lookingBack: boolean;
  airborne: boolean;
  slopeLabel: string;
  playerX: number;
  playerZ: number;
  playerA: number;
  stormZ: number;
  startZ: number;
  finishZ: number;
  minimapEntities: MinimapEntity[];
  toast: { id: number; text: string; tone: 'info' | 'warn' | 'gold' } | null;
  elapsedSec: number;
  bestTimes: Record<number, number>;
  coins: number;
  runCoins: number;
  ownedRiders: string[];
  ownedHorses: string[];
  selectedRiderId: string;
  selectedHorseId: string;
  garageOpen: boolean;
  speedLineAlpha: number;
  stormEdgeAlpha: number;
  hitShakeFlash: number;
  lightningFlash: number;
  checkpointReached: number;
  checkpointTotal: number;
}

export interface ControlInput {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  sprint: boolean;
  jump: boolean;
  lookBack: boolean;
  touchMode?: boolean;
  touchActive?: boolean;
  touchSteer?: number; // -1 (left) to +1 (right)
  touchThrottle?: number; // 0 to 1
}
