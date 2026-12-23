export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'defeat';

export type ResourceType = 'food' | 'leaf' | 'resin' | 'clay';

export type BuildingType = 'chamber' | 'granary' | 'nursery' | 'fungus' | 'guard';

export type WeatherType = 'clear' | 'cloudy' | 'rain' | 'storm' | 'fog' | 'sunset';

export type CameraPreset = 'follow' | 'macro' | 'overview';

export type EnemyType = 'beetle' | 'spider' | 'bug';

export type AntRole = 'queen' | 'worker' | 'soldier';

export interface Resources {
  food: number;
  leaf: number;
  resin: number;
  clay: number;
  water: number;
}

export interface BuildingBlueprint {
  type: BuildingType;
  key: string;
  name: string;
  shortRole: string;
  cost: Partial<Resources>;
  radius: number;
  maxSlope: number;
  minNestDist: number;
  maxNestDist: number;
  popBonus: number;
  storageBonus: number;
  defenseBonus: number;
  accentColor: string;
}

export interface BuildingInstance {
  id: string;
  type: BuildingType;
  x: number;
  y: number;
  z: number;
  rotation: number;
  builtAt: number;
  hp: number;
  maxHp: number;
}

export interface ResourceNodeData {
  id: string;
  type: ResourceType;
  x: number;
  y: number;
  z: number;
  amount: number;
  maxAmount: number;
  scale: number;
  respawnTimer: number;
}

export interface WeatherPreset {
  type: WeatherType;
  label: string;
  skyTop: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunElevation: number;
  sunAzimuth: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rainIntensity: number;
  windStrength: number;
  cloudOpacity: number;
  cloudColor: number;
  wetness: number;
  antSpeedMult: number;
  fungusMult: number;
  waterGainRate: number;
  visibilityLabel: string;
}

export interface ColonyTier {
  level: number;
  name: string;
  requiredStructures: number;
  requiredAnts: number;
  requiredFood: number;
}

export interface MinimapEntity {
  x: number;
  z: number;
  kind: 'nest' | 'building' | 'food' | 'leaf' | 'resin' | 'clay' | 'enemy' | 'beacon';
}

export interface HudSnapshot {
  phase: GamePhase;
  resources: Resources;
  storageCap: number;
  workers: number;
  soldiers: number;
  popCap: number;
  playerHp: number;
  playerMaxHp: number;
  playerStamina: number;
  playerCarrying: ResourceType | null;
  nestHp: number;
  nestMaxHp: number;
  buildings: number;
  buildingCounts: Record<BuildingType, number>;
  selectedBuild: BuildingType | null;
  buildValid: boolean;
  buildReason: string;
  weather: WeatherType;
  weatherAuto: boolean;
  weatherLabel: string;
  dayNumber: number;
  dayTimeLabel: string;
  dayProgress: number; // 0..1
  temperatureC: number;
  tierLevel: number;
  tierName: string;
  nextTierProgress: number; // 0..1
  enemiesAlive: number;
  enemiesDefeated: number;
  totalGathered: number;
  activeBeacon: boolean;
  cameraPreset: CameraPreset;
  muted: boolean;
  nearbyPrompt: string | null;
  toast: string | null;
  playerPos: { x: number; z: number; yaw: number };
  minimapEntities: MinimapEntity[];
  bestScore: number;
  score: number;
  playTimeSec: number;
}

export interface SaveData {
  version: number;
  resources: Resources;
  workers: number;
  soldiers: number;
  buildings: Array<Pick<BuildingInstance, 'type' | 'x' | 'z' | 'rotation' | 'hp'>>;
  dayNumber: number;
  dayProgress: number;
  weather: WeatherType;
  enemiesDefeated: number;
  totalGathered: number;
  bestScore: number;
  playTimeSec: number;
}

export const WORLD_PLAY_RADIUS = 88;
export const WORLD_TOTAL_SIZE = 270;
export const NEST_X = 0;
export const NEST_Z = 0;
export const NEST_CORE_RADIUS = 6.8;

export const WORKER_COST: Partial<Resources> = { food: 18, water: 6 };
export const SOLDIER_COST: Partial<Resources> = { food: 26, resin: 8, water: 8 };

export const BUILDING_BLUEPRINTS: Record<BuildingType, BuildingBlueprint> = {
  chamber: {
    type: 'chamber',
    key: '1',
    name: 'Камера',
    shortRole: '+6 лимит · +120 вместимость',
    cost: { clay: 18, leaf: 10 },
    radius: 3.1,
    maxSlope: 0.45,
    minNestDist: 9.2,
    maxNestDist: 44,
    popBonus: 6,
    storageBonus: 120,
    defenseBonus: 0,
    accentColor: '#c9884f',
  },
  granary: {
    type: 'granary',
    key: '2',
    name: 'Хранилище',
    shortRole: '+260 склад · сохранность еды',
    cost: { clay: 22, food: 12, resin: 6 },
    radius: 3.4,
    maxSlope: 0.4,
    minNestDist: 9.5,
    maxNestDist: 46,
    popBonus: 2,
    storageBonus: 260,
    defenseBonus: 0,
    accentColor: '#e0a94c',
  },
  nursery: {
    type: 'nursery',
    key: '3',
    name: 'Инкубатор',
    shortRole: '+8 лимит · авто-вывод рабочих',
    cost: { clay: 26, leaf: 18, resin: 10 },
    radius: 3.6,
    maxSlope: 0.4,
    minNestDist: 10,
    maxNestDist: 44,
    popBonus: 8,
    storageBonus: 60,
    defenseBonus: 0,
    accentColor: '#d97268',
  },
  fungus: {
    type: 'fungus',
    key: '4',
    name: 'Грибная ферма',
    shortRole: 'Листья -> еда (быстрее в дождь)',
    cost: { leaf: 26, clay: 16, water: 12 },
    radius: 3.5,
    maxSlope: 0.42,
    minNestDist: 10,
    maxNestDist: 48,
    popBonus: 2,
    storageBonus: 80,
    defenseBonus: 0,
    accentColor: '#76b569',
  },
  guard: {
    type: 'guard',
    key: '5',
    name: 'Сторожевой пост',
    shortRole: 'Охрана колонии · +2 солдата',
    cost: { clay: 30, resin: 18, leaf: 10 },
    radius: 3.0,
    maxSlope: 0.48,
    minNestDist: 12,
    maxNestDist: 56,
    popBonus: 4,
    storageBonus: 40,
    defenseBonus: 1,
    accentColor: '#b85c48',
  },
};

export const BUILDING_ORDER: BuildingType[] = ['chamber', 'granary', 'nursery', 'fungus', 'guard'];

export const WEATHER_PRESETS: Record<WeatherType, WeatherPreset> = {
  clear: {
    type: 'clear',
    label: 'Ясно',
    skyTop: 0x1e5c9c,
    skyHorizon: 0xb7d6ea,
    fogColor: 0xb2cccf,
    fogDensity: 0.0044,
    sunColor: 0xffe8c2,
    sunIntensity: 3.15,
    sunElevation: 0.68,
    sunAzimuth: 0.85,
    hemiSky: 0x89bce8,
    hemiGround: 0x3b2c1d,
    hemiIntensity: 0.56,
    rainIntensity: 0,
    windStrength: 0.35,
    cloudOpacity: 0.44,
    cloudColor: 0xfbf8f2,
    wetness: 0.0,
    antSpeedMult: 1.08,
    fungusMult: 0.9,
    waterGainRate: 0.2,
    visibilityLabel: 'Высокая',
  },
  cloudy: {
    type: 'cloudy',
    label: 'Пасмурно',
    skyTop: 0x4f6172,
    skyHorizon: 0x9ba6ad,
    fogColor: 0x9aa4a6,
    fogDensity: 0.0085,
    sunColor: 0xd9dee3,
    sunIntensity: 1.25,
    sunElevation: 0.6,
    sunAzimuth: 1.0,
    hemiSky: 0x8ea0b2,
    hemiGround: 0x493f34,
    hemiIntensity: 1.05,
    rainIntensity: 0,
    windStrength: 0.65,
    cloudOpacity: 0.72,
    cloudColor: 0xc8cfd4,
    wetness: 0.15,
    antSpeedMult: 1.0,
    fungusMult: 1.15,
    waterGainRate: 0.6,
    visibilityLabel: 'Средняя',
  },
  rain: {
    type: 'rain',
    label: 'Дождь',
    skyTop: 0x2d3c4a,
    skyHorizon: 0x6f7f8a,
    fogColor: 0x6d7b82,
    fogDensity: 0.0125,
    sunColor: 0xb7c7d8,
    sunIntensity: 0.9,
    sunElevation: 0.55,
    sunAzimuth: 1.2,
    hemiSky: 0x718599,
    hemiGround: 0x352e27,
    hemiIntensity: 0.92,
    rainIntensity: 0.68,
    windStrength: 0.95,
    cloudOpacity: 0.86,
    cloudColor: 0x8e99a3,
    wetness: 0.78,
    antSpeedMult: 0.86,
    fungusMult: 1.8,
    waterGainRate: 4.5,
    visibilityLabel: 'Снижена',
  },
  storm: {
    type: 'storm',
    label: 'Гроза',
    skyTop: 0x17202b,
    skyHorizon: 0x3f4c58,
    fogColor: 0x3d4852,
    fogDensity: 0.017,
    sunColor: 0x9ab0c8,
    sunIntensity: 0.52,
    sunElevation: 0.42,
    sunAzimuth: 1.5,
    hemiSky: 0x4f6174,
    hemiGround: 0x241e19,
    hemiIntensity: 0.72,
    rainIntensity: 1.0,
    windStrength: 1.65,
    cloudOpacity: 0.95,
    cloudColor: 0x56616c,
    wetness: 1.0,
    antSpeedMult: 0.76,
    fungusMult: 2.1,
    waterGainRate: 8.5,
    visibilityLabel: 'Низкая',
  },
  fog: {
    type: 'fog',
    label: 'Туман',
    skyTop: 0x7f8e94,
    skyHorizon: 0xc2cbc9,
    fogColor: 0xbcc5c2,
    fogDensity: 0.025,
    sunColor: 0xe6e8e0,
    sunIntensity: 1.0,
    sunElevation: 0.45,
    sunAzimuth: 0.6,
    hemiSky: 0xb2bec0,
    hemiGround: 0x50473c,
    hemiIntensity: 1.15,
    rainIntensity: 0,
    windStrength: 0.25,
    cloudOpacity: 0.68,
    cloudColor: 0xd9dfdc,
    wetness: 0.42,
    antSpeedMult: 0.92,
    fungusMult: 1.55,
    waterGainRate: 1.6,
    visibilityLabel: 'Плотный туман',
  },
  sunset: {
    type: 'sunset',
    label: 'Закат',
    skyTop: 0x2b3661,
    skyHorizon: 0xe58a4b,
    fogColor: 0xc87f52,
    fogDensity: 0.0082,
    sunColor: 0xffa657,
    sunIntensity: 2.35,
    sunElevation: 0.2,
    sunAzimuth: 2.35,
    hemiSky: 0xbe7f73,
    hemiGround: 0x452d20,
    hemiIntensity: 0.85,
    rainIntensity: 0,
    windStrength: 0.45,
    cloudOpacity: 0.56,
    cloudColor: 0xf4b082,
    wetness: 0.08,
    antSpeedMult: 1.02,
    fungusMult: 1.1,
    waterGainRate: 0.3,
    visibilityLabel: 'Золотой час',
  },
};

export const WEATHER_ORDER: WeatherType[] = ['clear', 'cloudy', 'rain', 'storm', 'fog', 'sunset'];

export const COLONY_TIERS: ColonyTier[] = [
  { level: 1, name: 'Рой-основатель', requiredStructures: 0, requiredAnts: 0, requiredFood: 0 },
  { level: 2, name: 'Лесная стоянка', requiredStructures: 2, requiredAnts: 12, requiredFood: 60 },
  { level: 3, name: 'Укреплённый курган', requiredStructures: 4, requiredAnts: 18, requiredFood: 140 },
  { level: 4, name: 'Царство поляны', requiredStructures: 6, requiredAnts: 26, requiredFood: 260 },
  { level: 5, name: 'Империя муравьёв', requiredStructures: 8, requiredAnts: 34, requiredFood: 420 },
];
